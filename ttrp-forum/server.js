"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
require("dotenv").config({ path: path.join(ROOT, ".env") });
const PUBLIC_DIR = path.join(ROOT, "public");
const CRIME_FORUM_DIR = path.join(ROOT, "prototype");
const crimeForumStructure = require("./prototype/structure.json");
const activeCrimeServerNumbers = new Set(crimeForumStructure.servers.map(server => server.number));
const DATA_DIR = path.resolve(process.env.FORUM_DATA_DIR || path.join(ROOT, "data"));
const PORT = Number(process.env.PORT || 4177);
const HOST = process.env.HOST || "127.0.0.1";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const PASSWORD_SALT_BYTES = 16;
const PASSWORD_KEY_BYTES = 64;

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("PORT must be a valid TCP port");
}

fs.mkdirSync(DATA_DIR, { recursive: true });

const database = new DatabaseSync(path.join(DATA_DIR, "forum.sqlite"));
database.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,
    sort_order INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL,
    username_key TEXT NOT NULL UNIQUE,
    email TEXT,
    email_key TEXT,
    rules_accepted_at TEXT,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'moderator', 'admin')),
    is_banned INTEGER NOT NULL DEFAULT 0 CHECK (is_banned IN (0, 1)),
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS topics (
    id INTEGER PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS replies (
    id INTEGER PRIMARY KEY,
    topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS topics_category_created
    ON topics(category_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS replies_topic_created
    ON replies(topic_id, created_at);
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS crime_forum_sections (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    group_name TEXT NOT NULL,
    parent_id INTEGER REFERENCES crime_forum_sections(id),
    server_number INTEGER,
    sort_order INTEGER NOT NULL,
    is_closed INTEGER NOT NULL DEFAULT 0 CHECK (is_closed IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS crime_forum_topics (
    id INTEGER PRIMARY KEY,
    section_id INTEGER NOT NULL REFERENCES crime_forum_sections(id),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    view_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
    is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
    is_locked INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS crime_forum_replies (
    id INTEGER PRIMARY KEY,
    topic_id INTEGER NOT NULL REFERENCES crime_forum_topics(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS crime_forum_announcements (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS crime_forum_admin_audit (
    id INTEGER PRIMARY KEY,
    actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id INTEGER,
    details TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS crime_sections_parent_order
    ON crime_forum_sections(parent_id, sort_order);
  CREATE INDEX IF NOT EXISTS crime_sections_server
    ON crime_forum_sections(server_number, sort_order);
  CREATE INDEX IF NOT EXISTS crime_topics_section_created
    ON crime_forum_topics(section_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS crime_replies_topic_created
    ON crime_forum_replies(topic_id, created_at);
`);

const userColumns = new Set(database.prepare("PRAGMA table_info(users)").all().map(column => column.name));
[
  ["email", "TEXT"],
  ["email_key", "TEXT"],
  ["rules_accepted_at", "TEXT"],
  ["server_numbers", "TEXT"],
  ["static_id", "TEXT"],
  ["role", "TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'moderator', 'admin'))"],
  ["is_banned", "INTEGER NOT NULL DEFAULT 0 CHECK (is_banned IN (0, 1))"]
].forEach(([name, definition]) => {
  if (!userColumns.has(name)) {
    database.exec(`ALTER TABLE users ADD COLUMN ${name} ${definition}`);
  }
});

function ensureColumns(table, columns) {
  const existing = new Set(database.prepare(`PRAGMA table_info(${table})`).all().map(column => column.name));
  columns.forEach(([name, definition]) => {
    if (!existing.has(name)) {
      database.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    }
  });
}

ensureColumns("crime_forum_sections", [
  ["is_closed", "INTEGER NOT NULL DEFAULT 0 CHECK (is_closed IN (0, 1))"]
]);
ensureColumns("crime_forum_topics", [
  ["is_hidden", "INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1))"],
  ["is_pinned", "INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1))"],
  ["is_locked", "INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0, 1))"]
]);
ensureColumns("crime_forum_replies", [
  ["is_hidden", "INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1))"]
]);
database.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS users_email_key_unique
    ON users(email_key)
    WHERE email_key IS NOT NULL;
`);

function sectionSlugPart(value) {
  return value.toLocaleLowerCase("ru-RU")
    .replace(/[^a-zа-яё0-9]+/giu, "-")
    .replace(/^-|-$/gu, "");
}

function seedCrimeForumSections() {
  if (database.prepare("SELECT COUNT(*) AS count FROM crime_forum_sections").get().count > 0) {
    return;
  }

  const insertSection = database.prepare(`
    INSERT INTO crime_forum_sections
      (slug, name, group_name, parent_id, server_number, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  let sortOrder = 0;
  const insertTree = (entry, groupName, serverNumber, parentId, parentParts) => {
    const slugPart = sectionSlugPart(entry.name);
    const slug = [
      serverNumber ? `server-${serverNumber}` : sectionSlugPart(groupName),
      ...parentParts,
      slugPart
    ].join("-");
    const result = insertSection.run(
      slug,
      entry.name,
      groupName,
      parentId,
      serverNumber,
      sortOrder++
    );
    const sectionId = Number(result.lastInsertRowid);
    (entry.children || []).forEach(child => {
      insertTree(child, groupName, serverNumber, sectionId, [...parentParts, slugPart]);
    });
  };

  database.exec("BEGIN IMMEDIATE");
  try {
    for (const group of crimeForumStructure.groups) {
      if (!group.servers) {
        group.sections.forEach(section => insertTree(section, group.title, null, null, []));
      }
    }

    const serverGroup = crimeForumStructure.groups.find(group => group.servers);
    for (const server of crimeForumStructure.servers) {
      crimeForumStructure.serverTemplate.forEach(section => {
        insertTree(section, serverGroup.title, server.number, null, []);
      });
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

seedCrimeForumSections();

const categories = [
  ["news", "Новости проекта", "Объявления и важные события TTRP-Тула", "✦"],
  ["community", "Общение", "Знакомства, обсуждения и жизнь сообщества", "◈"],
  ["rules", "Общие правила проекта", "Общий список правил TTRP-Тула. Соблюдайте правила сервера и уважайте других участников.", "§"],
  ["support", "Поддержка", "Технические вопросы и помощь игрокам", "?"],
  ["ideas", "Предложения", "Идеи и улучшения от игроков", "＋"]
];

const insertCategory = database.prepare(`
  INSERT INTO categories (slug, name, description, icon, sort_order)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(slug) DO NOTHING
`);

categories.forEach(([slug, name, description, icon], index) => {
  insertCategory.run(slug, name, description, icon, index);
});
database.prepare("UPDATE categories SET name = ?, description = ? WHERE slug = 'rules'")
  .run(
    "Общие правила проекта",
    "Общий список правил TTRP-Тула. Соблюдайте правила сервера и уважайте других участников."
  );

const categoryIds = new Map(
  database.prepare("SELECT id, slug FROM categories").all().map(row => [row.slug, row.id])
);

if (database.prepare("SELECT COUNT(*) AS count FROM topics").get().count === 0) {
  const now = Date.now();
  const seedTopics = [
    {
      category: "news",
      title: "Добро пожаловать на форум TTRP-Тула",
      body: "Рады видеть вас в официальном сообществе TTRP-Тула. Здесь публикуются новости проекта, обсуждаются игровые события и можно получить помощь команды.",
      age: 1000 * 60 * 35,
      pinned: true
    },
    {
      category: "news",
      title: "Новости и ближайшие обновления",
      body: "Следите за этой темой: здесь команда будет делиться новостями сервера, планами и важными изменениями.",
      age: 1000 * 60 * 60 * 5,
      pinned: false
    },
    {
      category: "community",
      title: "Знакомимся: расскажи о своём персонаже",
      body: "Кем живёт ваш персонаж в Туле? Расскажите, чем он занимается и какие истории успел пережить.",
      age: 1000 * 60 * 60 * 9,
      pinned: false
    },
    {
      category: "rules",
      title: "Основные правила проекта",
      body: "Перед игрой ознакомьтесь с правилами сервера и уважайте других участников. Актуальная редакция правил будет опубликована администрацией в этом разделе.",
      age: 1000 * 60 * 60 * 20,
      pinned: true
    },
    {
      category: "support",
      title: "Нужна помощь? Напишите в поддержку",
      body: "Опишите проблему подробно: укажите игровой ник, время возникновения и шаги, после которых появилась ошибка. Не публикуйте пароли и другие секретные данные.",
      age: 1000 * 60 * 60 * 24,
      pinned: false
    },
    {
      category: "ideas",
      title: "Предложения по развитию TTRP-Тула",
      body: "Поделитесь идеями для проекта. Коротко опишите предложение и объясните, как оно улучшит игровой процесс.",
      age: 1000 * 60 * 60 * 30,
      pinned: false
    }
  ];

  const insertTopic = database.prepare(`
    INSERT INTO topics
      (category_id, title, body, user_id, author_name, is_pinned, created_at)
    VALUES (?, ?, ?, NULL, 'Команда TTRP', ?, ?)
  `);

  for (const topic of seedTopics) {
    insertTopic.run(
      categoryIds.get(topic.category),
      topic.title,
      topic.body,
      topic.pinned ? 1 : 0,
      new Date(now - topic.age).toISOString()
    );
  }

  const topicIds = database.prepare("SELECT id, title FROM topics").all();
  const welcomeId = topicIds.find(topic => topic.title === "Добро пожаловать на форум TTRP-Тула").id;
  const rulesId = topicIds.find(topic => topic.title === "Основные правила проекта").id;
  const insertReply = database.prepare(`
    INSERT INTO replies (topic_id, user_id, author_name, body, created_at)
    VALUES (?, NULL, 'Команда TTRP', ?, ?)
  `);
  insertReply.run(
    welcomeId,
    "Задавайте вопросы, делитесь идеями и помогайте друг другу — рады каждому жителю!",
    new Date(now - 1000 * 60 * 20).toISOString()
  );
  insertReply.run(
    rulesId,
    "Пожалуйста, проверяйте этот раздел перед началом игры. Спасибо за уважительное общение!",
    new Date(now - 1000 * 60 * 60 * 18).toISOString()
  );
}

const ruleTopicDrafts = [
  "Правила поведения на сервере",
  "Правила общения в чате и на форуме",
  "Правила ролевых ситуаций",
  "Правила государственных организаций",
  "Правила криминальных организаций",
  "Права и обязанности лидеров",
  "Правила проведения мероприятий",
  "Правила торговли и обмена",
  "Порядок подачи жалоб",
  "Правила ограблений и похищений",
  "Правила взаимодействия с администрацией"
];
const findRuleTopic = database.prepare(
  "SELECT id FROM topics WHERE category_id = ? AND title = ?"
);
const insertRuleDraft = database.prepare(`
  INSERT INTO topics
    (category_id, title, body, user_id, author_name, is_pinned, created_at)
  VALUES (?, ?, ?, NULL, 'Черновик', 0, ?)
`);
const rulesCategoryId = categoryIds.get("rules");
const ruleDraftBody = "Это заготовка темы для списка. Официальный текст правила TTRP-Тула ещё не добавлен.";
ruleTopicDrafts.forEach((title, index) => {
  if (!findRuleTopic.get(rulesCategoryId, title)) {
    const createdAt = new Date(Date.UTC(2024, 8, 21, 12) - index * 24 * 60 * 60 * 1000).toISOString();
    insertRuleDraft.run(rulesCategoryId, title, ruleDraftBody, createdAt);
  }
});

database.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const rateLimits = new Map();

function sendJson(response, status, value, extraHeaders = {}) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    ...extraHeaders
  });
  response.end(body);
}

function parseCookies(header = "") {
  const cookies = new Map();
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator > 0) {
      cookies.set(part.slice(0, separator).trim(), part.slice(separator + 1).trim());
    }
  }
  return cookies;
}

function getUserFromSession(request) {
  const token = parseCookies(request.headers.cookie).get("ttrp_session");
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const row = database.prepare(`
    SELECT users.id, users.username, users.role
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.is_banned = 0
  `).get(tokenHash, Date.now());
  return row || null;
}

function sessionCookie(request, token, maxAge) {
  const secure = request.socket.encrypted || process.env.FORUM_COOKIE_SECURE === "true";
  return [
    `ttrp_session=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    secure ? "Secure" : ""
  ].filter(Boolean).join("; ");
}

function issueSession(request, response, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  database.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"
  ).run(tokenHash, userId, expiresAt);
  response.setHeader("Set-Cookie", sessionCookie(request, token, SESSION_TTL_SECONDS));
}

function enforceSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin || !request.headers.host) {
    throw new HttpError(403, "Запрос должен быть отправлен с сайта форума.");
  }

  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new HttpError(403, "Недопустимый источник запроса.");
  }

  if (!["http:", "https:"].includes(originUrl.protocol) || originUrl.host !== request.headers.host) {
    throw new HttpError(403, "Запрос должен быть отправлен с сайта форума.");
  }
}

function enforceJson(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] || "")) {
    throw new HttpError(415, "Ожидается запрос в формате JSON.");
  }
}

function readBody(request, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let rejected = false;

    request.on("data", chunk => {
      size += chunk.length;
      if (size > limit) {
        rejected = true;
        chunks.length = 0;
      } else if (!rejected) {
        chunks.push(chunk);
      }
    });
    request.on("end", () => {
      if (rejected) {
        reject(new HttpError(413, "Тело запроса слишком большое."));
      } else {
        resolve(Buffer.concat(chunks).toString("utf8"));
      }
    });
    request.on("error", reject);
  });
}

async function readJson(request) {
  const rawBody = await readBody(request);
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new HttpError(400, "Не удалось прочитать данные запроса.");
  }
}

function requireUser(request) {
  const user = getUserFromSession(request);
  if (!user) {
    throw new HttpError(401, "Войдите в аккаунт, чтобы продолжить.");
  }
  return user;
}

function requireRole(request, roles) {
  const user = requireUser(request);
  if (!roles.includes(user.role)) {
    throw new HttpError(403, "Недостаточно прав для этого действия.");
  }
  return user;
}

function limitRequests(request, name, maximum, windowMs) {
  const key = `${request.socket.remoteAddress || "unknown"}:${name}`;
  const now = Date.now();
  if (rateLimits.size > 2000) {
    for (const [rateKey, value] of rateLimits) {
      if (value.expiresAt <= now) {
        rateLimits.delete(rateKey);
      }
    }
  }
  const entry = rateLimits.get(key);

  if (!entry || entry.expiresAt <= now) {
    rateLimits.set(key, { count: 1, expiresAt: now + windowMs });
    return;
  }
  if (entry.count >= maximum) {
    throw new HttpError(429, "Слишком много попыток. Попробуйте позже.");
  }
  entry.count += 1;
}

function requireText(value, label, minLength, maxLength) {
  if (typeof value !== "string") {
    throw new HttpError(400, `Поле «${label}» заполнено некорректно.`);
  }
  const text = value.trim();
  if (text.length < minLength || text.length > maxLength) {
    throw new HttpError(400, `Поле «${label}» должно содержать от ${minLength} до ${maxLength} символов.`);
  }
  return text;
}

function requireEmail(value) {
  const email = requireText(value, "электронную почту", 6, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw new HttpError(400, "Введите корректный адрес электронной почты.");
  }
  return email;
}

function forumOverview(url) {
  const search = (url.searchParams.get("q") || "").trim().toLocaleLowerCase("ru-RU");
  if (search.length > 80) {
    throw new HttpError(400, "Поисковый запрос не должен превышать 80 символов.");
  }
  const category = url.searchParams.get("category") || "";
  const offset = Number(url.searchParams.get("offset") || 0);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) {
    throw new HttpError(400, "Некорректная страница форума.");
  }

  const categoryRows = database.prepare(`
    SELECT categories.slug, categories.name, categories.description, categories.icon,
      COUNT(topics.id) AS topic_count
    FROM categories
    LEFT JOIN topics ON topics.category_id = categories.id
    GROUP BY categories.id
    ORDER BY categories.sort_order
  `).all();
  const topicLimit = category || search ? "" : "LIMIT 30";
  const topicRows = database.prepare(`
    SELECT topics.id, topics.title, topics.body, topics.is_pinned, topics.created_at,
      categories.slug AS category_slug, categories.name AS category_name,
      COALESCE(users.username, topics.author_name) AS author_name,
      (SELECT COUNT(*) FROM replies WHERE replies.topic_id = topics.id) AS reply_count,
      COALESCE(
        (SELECT replies.created_at FROM replies
          WHERE replies.topic_id = topics.id
          ORDER BY replies.created_at DESC, replies.id DESC LIMIT 1),
        topics.created_at
      ) AS last_activity_at,
      COALESCE(
        (SELECT COALESCE(reply_users.username, replies.author_name) FROM replies
          LEFT JOIN users AS reply_users ON reply_users.id = replies.user_id
          WHERE replies.topic_id = topics.id
          ORDER BY replies.created_at DESC, replies.id DESC LIMIT 1),
        COALESCE(users.username, topics.author_name)
      ) AS last_activity_author
    FROM topics
    JOIN categories ON categories.id = topics.category_id
    LEFT JOIN users ON users.id = topics.user_id
    WHERE (? = '' OR categories.slug = ?)
    ORDER BY topics.is_pinned DESC, topics.created_at DESC
    ${topicLimit}
  `).all(category, category);
  const stats = database.prepare(`
    SELECT
      (SELECT COUNT(*) FROM topics) AS topics,
      (SELECT COUNT(*) FROM replies) AS replies,
      (SELECT COUNT(*) FROM users) AS members
  `).get();
  const matchingTopics = topicRows.filter(topic => {
    if (category && topic.category_slug !== category) {
      return false;
    }
    if (!search) {
      return true;
    }
    const searchableText = [
      topic.title,
      topic.body,
      topic.author_name,
      topic.category_name
    ].join(" ").toLocaleLowerCase("ru-RU");
    return searchableText.includes(search);
  });
  const topics = matchingTopics.slice(offset, offset + 30);
  return {
    categories: categoryRows,
    topics,
    totalTopics: matchingTopics.length,
    hasMore: offset + topics.length < matchingTopics.length,
    stats
  };
}

function getTopic(topicId) {
  const topic = database.prepare(`
    SELECT topics.id, topics.title, topics.body, topics.created_at,
      categories.name AS category_name, categories.slug AS category_slug,
      COALESCE(users.username, topics.author_name) AS author_name
    FROM topics
    JOIN categories ON categories.id = topics.category_id
    LEFT JOIN users ON users.id = topics.user_id
    WHERE topics.id = ?
  `).get(topicId);

  if (!topic) {
    throw new HttpError(404, "Тема не найдена.");
  }

  const replies = database.prepare(`
    SELECT replies.id, replies.body, replies.created_at,
      COALESCE(users.username, replies.author_name) AS author_name
    FROM replies
    LEFT JOIN users ON users.id = replies.user_id
    WHERE replies.topic_id = ?
    ORDER BY replies.created_at, replies.id
    LIMIT 200
  `).all(topicId);
  return { ...topic, replies };
}

function getCrimeForumTree() {
  const rows = database.prepare(`
    SELECT sections.id, sections.slug, sections.name, sections.group_name,
      sections.parent_id, sections.server_number, sections.sort_order, sections.is_closed,
      (SELECT COUNT(*) FROM crime_forum_topics topics
        WHERE topics.section_id = sections.id AND topics.is_hidden = 0) AS topic_count,
      (SELECT COUNT(*) FROM crime_forum_replies replies
        JOIN crime_forum_topics topics ON topics.id = replies.topic_id
        WHERE topics.section_id = sections.id
          AND topics.is_hidden = 0 AND replies.is_hidden = 0) AS reply_count
    FROM crime_forum_sections sections
    ORDER BY sections.sort_order
  `).all().filter(row => row.server_number === null || activeCrimeServerNumbers.has(row.server_number));
  const rowsByParent = new Map();
  rows.forEach(row => {
    const siblings = rowsByParent.get(row.parent_id) || [];
    siblings.push(row);
    rowsByParent.set(row.parent_id, siblings);
  });

  const buildChildren = (parentId, parentClosed = false) => (rowsByParent.get(parentId) || []).map(row => {
    const isClosed = parentClosed || Boolean(row.is_closed);
    const children = buildChildren(row.id, isClosed);
    return {
      dbId: row.id,
      id: row.slug,
      name: row.name,
      group_name: row.group_name,
      server_number: row.server_number,
      topic_count: Number(row.topic_count) + children.reduce((sum, child) => sum + child.topic_count, 0),
      reply_count: Number(row.reply_count) + children.reduce((sum, child) => sum + child.reply_count, 0),
      message_count: Number(row.topic_count) + Number(row.reply_count) +
        children.reduce((sum, child) => sum + child.message_count, 0),
      is_closed: isClosed,
      children
    };
  });

  return buildChildren(null);
}

function publicCrimeSection(section) {
  return {
    id: section.id,
    name: section.name,
    topic_count: section.topic_count,
    message_count: section.message_count,
    is_closed: section.is_closed,
    children: section.children.map(publicCrimeSection)
  };
}

function flattenCrimeSections(sections) {
  return sections.flatMap(section => [section, ...flattenCrimeSections(section.children)]);
}

function getCrimeTopicRows(sectionIds, limit) {
  if (!sectionIds.length) {
    return [];
  }
  const placeholders = sectionIds.map(() => "?").join(", ");
  return database.prepare(`
    SELECT topics.id, topics.title, topics.created_at, topics.view_count,
      sections.slug AS section_slug, sections.name AS section_name,
      sections.group_name, sections.server_number,
      COALESCE(users.username, topics.author_name) AS author_name,
      COALESCE(
        (SELECT COALESCE(reply_users.username, replies.author_name)
          FROM crime_forum_replies replies
          LEFT JOIN users AS reply_users ON reply_users.id = replies.user_id
          WHERE replies.topic_id = topics.id AND replies.is_hidden = 0
          ORDER BY replies.created_at DESC, replies.id DESC LIMIT 1),
        COALESCE(users.username, topics.author_name)
      ) AS last_activity_author,
      (SELECT COUNT(*) FROM crime_forum_replies replies
        WHERE replies.topic_id = topics.id AND replies.is_hidden = 0) AS reply_count,
      COALESCE(
        (SELECT replies.created_at FROM crime_forum_replies replies
          WHERE replies.topic_id = topics.id AND replies.is_hidden = 0
          ORDER BY replies.created_at DESC, replies.id DESC LIMIT 1),
        topics.created_at
      ) AS last_activity_at
    FROM crime_forum_topics topics
    JOIN crime_forum_sections sections ON sections.id = topics.section_id
    LEFT JOIN users ON users.id = topics.user_id
    WHERE topics.section_id IN (${placeholders}) AND topics.is_hidden = 0
    ORDER BY topics.is_pinned DESC, last_activity_at DESC, topics.id DESC
    LIMIT ?
  `).all(...sectionIds, limit);
}

function getCrimeOverview() {
  const tree = getCrimeForumTree();
  const groups = crimeForumStructure.groups.map(group => {
    if (group.servers) {
      const servers = crimeForumStructure.servers.map(server => {
        const sections = tree.filter(section => section.server_number === server.number);
        return {
          ...server,
          sections: sections.map(publicCrimeSection),
          topic_count: sections.reduce((sum, section) => sum + section.topic_count, 0),
          message_count: sections.reduce((sum, section) => sum + section.message_count, 0)
        };
      });
      return { title: group.title, servers };
    }

    const sections = tree.filter(section => section.group_name === group.title && section.server_number === null);
    return {
      title: group.title,
      sections: sections.map(publicCrimeSection),
      topic_count: sections.reduce((sum, section) => sum + section.topic_count, 0),
      message_count: sections.reduce((sum, section) => sum + section.message_count, 0)
    };
  });
  const sectionIds = flattenCrimeSections(tree).map(section => section.dbId);
  const placeholders = sectionIds.map(() => "?").join(", ");
  const contentStats = sectionIds.length
    ? database.prepare(`
        SELECT COUNT(DISTINCT CASE WHEN topics.is_hidden = 0 THEN topics.id END) AS topics,
          COUNT(CASE WHEN topics.is_hidden = 0 AND replies.is_hidden = 0 THEN replies.id END) AS replies
        FROM crime_forum_topics topics
        LEFT JOIN crime_forum_replies replies ON replies.topic_id = topics.id
        WHERE topics.section_id IN (${placeholders})
      `).get(...sectionIds)
    : { topics: 0, replies: 0 };
  const stats = {
    ...contentStats,
    members: database.prepare("SELECT COUNT(*) AS members FROM users").get().members
  };
  const latest = getCrimeTopicRows(sectionIds, 4);

  return { groups, latest, stats, announcements: getCrimeAnnouncements() };
}

function findCrimeSection(sections, slug) {
  for (const section of sections) {
    if (section.id === slug) {
      return section;
    }
    const nested = findCrimeSection(section.children, slug);
    if (nested) {
      return nested;
    }
  }
  return null;
}

function getCrimeSectionPage(slug) {
  const tree = getCrimeForumTree();
  const section = findCrimeSection(tree, slug);
  if (!section) {
    throw new HttpError(404, "Раздел не найден.");
  }
  const descendantIds = flattenCrimeSections([section]).map(item => item.dbId);
  const topics = getCrimeTopicRows(descendantIds, 30);
  const { dbId, group_name, server_number, children, ...publicDetails } = section;
  const serverGroup = crimeForumStructure.groups.find(group => group.servers);
  return {
    section: {
      ...publicDetails,
      group_name: server_number === null ? group_name : serverGroup.title,
      server_number
    },
    sections: section.children.map(publicCrimeSection),
    topics
  };
}

function getCrimeServerPage(serverNumber) {
  if (!Number.isInteger(serverNumber) || !activeCrimeServerNumbers.has(serverNumber)) {
    throw new HttpError(400, "Неизвестный игровой сервер.");
  }
  const sections = getCrimeForumTree().filter(section => section.server_number === serverNumber);
  const server = crimeForumStructure.servers.find(item => item.number === serverNumber);
  const sectionIds = flattenCrimeSections(sections).map(section => section.dbId);
  return {
    server: {
      ...server,
      topic_count: sections.reduce((sum, section) => sum + section.topic_count, 0),
      message_count: sections.reduce((sum, section) => sum + section.message_count, 0)
    },
    sections: sections.map(publicCrimeSection),
    topics: getCrimeTopicRows(sectionIds, 30)
  };
}

function getCrimeTopic(topicId, incrementViews = false) {
  if (!Number.isSafeInteger(topicId) || topicId < 1) {
    throw new HttpError(404, "Тема не найдена.");
  }
  const section = database.prepare(`
    SELECT sections.server_number
    FROM crime_forum_topics topics
    JOIN crime_forum_sections sections ON sections.id = topics.section_id
    WHERE topics.id = ? AND topics.is_hidden = 0
  `).get(topicId);
  if (!section || (section.server_number !== null && !activeCrimeServerNumbers.has(section.server_number))) {
    throw new HttpError(404, "Тема не найдена.");
  }
  if (incrementViews) database.prepare("UPDATE crime_forum_topics SET view_count = view_count + 1 WHERE id = ?").run(topicId);
  const topic = database.prepare(`
    SELECT topics.id, topics.title, topics.body, topics.created_at, topics.view_count,
      topics.is_locked, topics.section_id,
      sections.slug AS section_slug, sections.name AS section_name,
      sections.group_name, sections.server_number,
      COALESCE(users.username, topics.author_name) AS author_name
    FROM crime_forum_topics topics
    JOIN crime_forum_sections sections ON sections.id = topics.section_id
    LEFT JOIN users ON users.id = topics.user_id
    WHERE topics.id = ? AND topics.is_hidden = 0
  `).get(topicId);
  if (!topic) {
    throw new HttpError(404, "Тема не найдена.");
  }
  const replies = database.prepare(`
    SELECT replies.id, replies.body, replies.created_at,
      COALESCE(users.username, replies.author_name) AS author_name
    FROM crime_forum_replies replies
    LEFT JOIN users ON users.id = replies.user_id
    WHERE replies.topic_id = ? AND replies.is_hidden = 0
    ORDER BY replies.created_at, replies.id
  `).all(topicId);
  const serverGroup = crimeForumStructure.groups.find(group => group.servers);
  return {
    ...topic,
    is_locked: Boolean(topic.is_locked),
    section_is_closed: isCrimeSectionClosed(topic.section_id),
    group_name: topic.server_number === null ? topic.group_name : serverGroup.title,
    replies
  };
}

function getCrimeAnnouncements() {
  return database.prepare(`
    SELECT announcements.id, announcements.title, announcements.body, announcements.created_at,
      users.username AS author_name
    FROM crime_forum_announcements announcements
    LEFT JOIN users ON users.id = announcements.user_id
    WHERE announcements.is_active = 1
    ORDER BY announcements.created_at DESC, announcements.id DESC
    LIMIT 5
  `).all();
}

function getCrimeAdminOverview(user) {
  const serverNumbers = [...activeCrimeServerNumbers];
  const serverPlaceholders = serverNumbers.map(() => "?").join(", ");
  const availableSections = database.prepare(`
    SELECT id, slug, name, group_name, parent_id, server_number, sort_order, is_closed
    FROM crime_forum_sections
    WHERE server_number IS NULL OR server_number IN (${serverPlaceholders})
    ORDER BY group_name, server_number, sort_order, id
  `).all(...serverNumbers);
  const topics = database.prepare(`
    SELECT topics.id, topics.title, topics.is_hidden, topics.is_pinned, topics.is_locked,
      topics.created_at, sections.name AS section_name,
      (SELECT COUNT(*) FROM crime_forum_replies replies
        WHERE replies.topic_id = topics.id AND replies.is_hidden = 0) AS reply_count
    FROM crime_forum_topics topics
    JOIN crime_forum_sections sections ON sections.id = topics.section_id
    WHERE sections.server_number IS NULL OR sections.server_number IN (${serverPlaceholders})
    ORDER BY topics.created_at DESC, topics.id DESC
    LIMIT 100
  `).all(...serverNumbers);
  const replies = database.prepare(`
    SELECT replies.id, replies.topic_id, replies.body, replies.author_name,
      replies.is_hidden, replies.created_at, topics.title AS topic_title
    FROM crime_forum_replies replies
    JOIN crime_forum_topics topics ON topics.id = replies.topic_id
    JOIN crime_forum_sections sections ON sections.id = topics.section_id
    WHERE sections.server_number IS NULL OR sections.server_number IN (${serverPlaceholders})
    ORDER BY replies.created_at DESC, replies.id DESC
    LIMIT 100
  `).all(...serverNumbers);
  const result = { topics, replies };

  if (user.role === "admin") {
    result.users = database.prepare(`
      SELECT id, username, role, is_banned, created_at
      FROM users
      ORDER BY created_at DESC, id DESC
      LIMIT 200
    `).all();
    result.sections = availableSections.map(section => ({
      ...section,
      is_closed: Boolean(section.is_closed)
    }));
    result.groups = crimeForumStructure.groups.map(group => ({
      title: group.title,
      servers: group.servers ? crimeForumStructure.servers : []
    }));
    result.announcements = database.prepare(`
      SELECT announcements.id, announcements.title, announcements.body, announcements.is_active,
        announcements.created_at, announcements.updated_at,
        users.username AS author_name
      FROM crime_forum_announcements announcements
      LEFT JOIN users ON users.id = announcements.user_id
      ORDER BY announcements.created_at DESC, announcements.id DESC
      LIMIT 100
    `).all().map(announcement => ({
      ...announcement,
      is_active: Boolean(announcement.is_active)
    }));
    result.audit = database.prepare(`
      SELECT audit.id, audit.action, audit.entity_type, audit.entity_id, audit.details,
        audit.created_at, users.username AS actor_name
      FROM crime_forum_admin_audit audit
      LEFT JOIN users ON users.id = audit.actor_id
      ORDER BY audit.id DESC
      LIMIT 100
    `).all().map(entry => ({
      ...entry,
      details: JSON.parse(entry.details)
    }));
  }

  return result;
}

function recordAdminAction(actorId, action, entityType, entityId, details = {}) {
  database.prepare(`
    INSERT INTO crime_forum_admin_audit (actor_id, action, entity_type, entity_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actorId, action, entityType, entityId, JSON.stringify(details), new Date().toISOString());
}

function runAdminTransaction(operation) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function getActiveCrimeSection(sectionId) {
  const section = database.prepare(`
    SELECT id, group_name, server_number
    FROM crime_forum_sections
    WHERE id = ?
  `).get(sectionId);
  if (!section || (section.server_number !== null && !activeCrimeServerNumbers.has(section.server_number))) {
    throw new HttpError(404, "Раздел не найден.");
  }
  return section;
}

function isCrimeSectionClosed(sectionId) {
  return Boolean(database.prepare(`
    WITH RECURSIVE ancestors(id, parent_id, is_closed) AS (
      SELECT id, parent_id, is_closed FROM crime_forum_sections WHERE id = ?
      UNION ALL
      SELECT parent.id, parent.parent_id, parent.is_closed
      FROM crime_forum_sections parent
      JOIN ancestors child ON parent.id = child.parent_id
    )
    SELECT MAX(is_closed) AS is_closed FROM ancestors
  `).get(sectionId).is_closed);
}

function getAdminTopic(topicId) {
  const topic = database.prepare(`
    SELECT topics.id, topics.title, sections.server_number
    FROM crime_forum_topics topics
    JOIN crime_forum_sections sections ON sections.id = topics.section_id
    WHERE topics.id = ?
  `).get(topicId);
  if (!topic || (topic.server_number !== null && !activeCrimeServerNumbers.has(topic.server_number))) {
    throw new HttpError(404, "Тема не найдена.");
  }
  return topic;
}

function getAdminReply(replyId) {
  const reply = database.prepare(`
    SELECT replies.id, replies.topic_id, sections.server_number
    FROM crime_forum_replies replies
    JOIN crime_forum_topics topics ON topics.id = replies.topic_id
    JOIN crime_forum_sections sections ON sections.id = topics.section_id
    WHERE replies.id = ?
  `).get(replyId);
  if (!reply || (reply.server_number !== null && !activeCrimeServerNumbers.has(reply.server_number))) {
    throw new HttpError(404, "Ответ не найден.");
  }
  return reply;
}

function createCrimeSection(body) {
  const name = requireText(body.name, "название раздела", 2, 80);
  const parentId = body.parent_id === null || body.parent_id === undefined || body.parent_id === ""
    ? null
    : Number(body.parent_id);
  let groupName;
  let serverNumber = null;
  if (parentId !== null) {
    if (!Number.isSafeInteger(parentId) || parentId < 1) {
      throw new HttpError(400, "Выберите корректный родительский раздел.");
    }
    const parent = getActiveCrimeSection(parentId);
    groupName = parent.group_name;
    serverNumber = parent.server_number;
  } else {
    groupName = requireText(body.group_name, "группу разделов", 2, 100);
    const group = crimeForumStructure.groups.find(item => item.title === groupName);
    if (!group) {
      throw new HttpError(400, "Выберите существующую группу разделов.");
    }
    if (group.servers) {
      serverNumber = Number(body.server_number);
      if (!Number.isInteger(serverNumber) || !activeCrimeServerNumbers.has(serverNumber)) {
        throw new HttpError(400, "Выберите существующий игровой сервер.");
      }
    }
  }

  const slug = `${sectionSlugPart(name) || "section"}-${crypto.randomBytes(4).toString("hex")}`;
  const sortOrder = database.prepare(`
    SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order
    FROM crime_forum_sections
    WHERE parent_id IS ? AND group_name = ? AND server_number IS ?
  `).get(parentId, groupName, serverNumber).next_order;
  const result = database.prepare(`
    INSERT INTO crime_forum_sections
      (slug, name, group_name, parent_id, server_number, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(slug, name, groupName, parentId, serverNumber, sortOrder);
  return { id: Number(result.lastInsertRowid), slug, name };
}

async function handleApi(request, response, url) {
  const route = url.pathname;

  if (request.method === "POST") {
    enforceSameOrigin(request);
    enforceJson(request);
  }

  if (request.method === "GET" && route === "/api/crime-forum/admin") {
    const user = requireRole(request, ["admin", "moderator"]);
    sendJson(response, 200, getCrimeAdminOverview(user));
    return;
  }

  if (request.method === "POST" && route.startsWith("/api/crime-forum/admin/")) {
    const user = requireRole(request, ["admin", "moderator"]);
    limitRequests(request, `admin:${user.id}`, 120, 10 * 60 * 1000);
    const body = await readJson(request);
    const topicMatch = route.match(/^\/api\/crime-forum\/admin\/topics\/(\d+)$/);
    if (topicMatch) {
      const topicId = Number(topicMatch[1]);
      if (!Number.isSafeInteger(topicId) || topicId < 1) {
        throw new HttpError(400, "Некорректный номер темы.");
      }
      const actions = {
        hide: ["UPDATE crime_forum_topics SET is_hidden = 1 WHERE id = ?", "topic.hidden"],
        show: ["UPDATE crime_forum_topics SET is_hidden = 0 WHERE id = ?", "topic.restored"],
        pin: ["UPDATE crime_forum_topics SET is_pinned = 1 WHERE id = ?", "topic.pinned"],
        unpin: ["UPDATE crime_forum_topics SET is_pinned = 0 WHERE id = ?", "topic.unpinned"],
        lock: ["UPDATE crime_forum_topics SET is_locked = 1 WHERE id = ?", "topic.locked"],
        unlock: ["UPDATE crime_forum_topics SET is_locked = 0 WHERE id = ?", "topic.unlocked"]
      };
      runAdminTransaction(() => {
        const topic = getAdminTopic(topicId);
        if (body.action === "delete") {
          database.prepare("DELETE FROM crime_forum_topics WHERE id = ?").run(topicId);
          recordAdminAction(user.id, "topic.deleted", "topic", topicId, { title: topic.title });
          return;
        }
        const action = Object.hasOwn(actions, body.action) ? actions[body.action] : null;
        if (!action) {
          throw new HttpError(400, "Неизвестное действие с темой.");
        }
        database.prepare(action[0]).run(topicId);
        recordAdminAction(user.id, action[1], "topic", topicId);
      });
      sendJson(response, 200, getCrimeAdminOverview(user));
      return;
    }

    const replyMatch = route.match(/^\/api\/crime-forum\/admin\/replies\/(\d+)$/);
    if (replyMatch) {
      const replyId = Number(replyMatch[1]);
      if (!Number.isSafeInteger(replyId) || replyId < 1) {
        throw new HttpError(400, "Некорректный номер ответа.");
      }
      runAdminTransaction(() => {
        const reply = getAdminReply(replyId);
        if (body.action === "delete") {
          database.prepare("DELETE FROM crime_forum_replies WHERE id = ?").run(replyId);
          recordAdminAction(user.id, "reply.deleted", "reply", replyId, { topicId: reply.topic_id });
          return;
        }
        if (body.action !== "hide" && body.action !== "show") {
          throw new HttpError(400, "Неизвестное действие с ответом.");
        }
        database.prepare("UPDATE crime_forum_replies SET is_hidden = ? WHERE id = ?")
          .run(body.action === "hide" ? 1 : 0, replyId);
        recordAdminAction(
          user.id,
          body.action === "hide" ? "reply.hidden" : "reply.restored",
          "reply",
          replyId,
          { topicId: reply.topic_id }
        );
      });
      sendJson(response, 200, getCrimeAdminOverview(user));
      return;
    }

    if (route === "/api/crime-forum/admin/users" || /^\/api\/crime-forum\/admin\/users\/\d+$/.test(route)) {
      requireRole(request, ["admin"]);
      const userMatch = route.match(/^\/api\/crime-forum\/admin\/users\/(\d+)$/);
      if (!userMatch) {
        throw new HttpError(404, "Маршрут не найден.");
      }
      const targetId = Number(userMatch[1]);
      if (!Number.isSafeInteger(targetId) || targetId < 1 || targetId === user.id) {
        throw new HttpError(400, "Нельзя изменить эту учётную запись.");
      }
      if (!["member", "moderator", "admin"].includes(body.role) || typeof body.is_banned !== "boolean") {
        throw new HttpError(400, "Укажите допустимую роль и статус блокировки.");
      }
      runAdminTransaction(() => {
        const target = database.prepare("SELECT id, username, role, is_banned FROM users WHERE id = ?").get(targetId);
        if (!target) {
          throw new HttpError(404, "Пользователь не найден.");
        }
        if (target.role === "admin" &&
            (body.role !== "admin" || body.is_banned) &&
            database.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_banned = 0").get().count <= 1) {
          throw new HttpError(409, "Нельзя заблокировать или понизить последнего активного администратора.");
        }
        database.prepare("UPDATE users SET role = ?, is_banned = ? WHERE id = ?")
          .run(body.role, body.is_banned ? 1 : 0, targetId);
        if (body.is_banned) {
          database.prepare("DELETE FROM sessions WHERE user_id = ?").run(targetId);
        }
        recordAdminAction(user.id, "user.updated", "user", targetId, {
          role: body.role,
          isBanned: body.is_banned
        });
      });
      sendJson(response, 200, getCrimeAdminOverview(user));
      return;
    }

    if (route === "/api/crime-forum/admin/sections") {
      requireRole(request, ["admin"]);
      const created = runAdminTransaction(() => {
        const section = createCrimeSection(body);
        recordAdminAction(user.id, "section.created", "section", section.id, { name: section.name });
        return section;
      });
      sendJson(response, 201, { section: created, ...getCrimeAdminOverview(user) });
      return;
    }

    const sectionMatch = route.match(/^\/api\/crime-forum\/admin\/sections\/(\d+)$/);
    if (sectionMatch) {
      requireRole(request, ["admin"]);
      const sectionId = Number(sectionMatch[1]);
      if (!Number.isSafeInteger(sectionId) || sectionId < 1) {
        throw new HttpError(400, "Некорректный номер раздела.");
      }
      const name = requireText(body.name, "название раздела", 2, 80);
      if (typeof body.is_closed !== "boolean") {
        throw new HttpError(400, "Укажите состояние раздела.");
      }
      runAdminTransaction(() => {
        const section = getActiveCrimeSection(sectionId);
        database.prepare("UPDATE crime_forum_sections SET name = ?, is_closed = ? WHERE id = ?")
          .run(name, body.is_closed ? 1 : 0, sectionId);
        recordAdminAction(user.id, "section.updated", "section", sectionId, {
          name,
          isClosed: body.is_closed
        });
      });
      sendJson(response, 200, getCrimeAdminOverview(user));
      return;
    }

    if (route === "/api/crime-forum/admin/announcements") {
      requireRole(request, ["admin"]);
      const title = requireText(body.title, "заголовок объявления", 4, 100);
      const text = requireText(body.body, "текст объявления", 2, 4000);
      const announcement = runAdminTransaction(() => {
        const now = new Date().toISOString();
        const result = database.prepare(`
          INSERT INTO crime_forum_announcements
            (title, body, user_id, created_at, updated_at, is_active)
          VALUES (?, ?, ?, ?, ?, 1)
        `).run(title, text, user.id, now, now);
        const id = Number(result.lastInsertRowid);
        recordAdminAction(user.id, "announcement.created", "announcement", id, { title });
        return { id, title, body: text, created_at: now, author_name: user.username };
      });
      sendJson(response, 201, { announcement, ...getCrimeAdminOverview(user) });
      return;
    }

    const announcementMatch = route.match(/^\/api\/crime-forum\/admin\/announcements\/(\d+)$/);
    if (announcementMatch) {
      requireRole(request, ["admin"]);
      const announcementId = Number(announcementMatch[1]);
      if (!Number.isSafeInteger(announcementId) || announcementId < 1 ||
          typeof body.is_active !== "boolean") {
        throw new HttpError(400, "Укажите корректные данные объявления.");
      }
      const title = requireText(body.title, "заголовок объявления", 4, 100);
      const text = requireText(body.body, "текст объявления", 2, 4000);
      runAdminTransaction(() => {
        if (!database.prepare("SELECT id FROM crime_forum_announcements WHERE id = ?").get(announcementId)) {
          throw new HttpError(404, "Объявление не найдено.");
        }
        database.prepare(`
          UPDATE crime_forum_announcements
          SET title = ?, body = ?, is_active = ?, updated_at = ?
          WHERE id = ?
        `).run(title, text, body.is_active ? 1 : 0, new Date().toISOString(), announcementId);
        recordAdminAction(user.id, "announcement.updated", "announcement", announcementId, {
          title,
          isActive: body.is_active
        });
      });
      sendJson(response, 200, getCrimeAdminOverview(user));
      return;
    }

    throw new HttpError(404, "Маршрут не найден.");
  }

  if (request.method === "GET" && route === "/api/crime-forum") {
    sendJson(response, 200, getCrimeOverview());
    return;
  }

  if (request.method === "GET" && route === "/api/crime-forum/section") {
    const slug = requireText(url.searchParams.get("slug"), "раздел", 3, 512);
    sendJson(response, 200, getCrimeSectionPage(slug));
    return;
  }

  if (request.method === "GET" && route === "/api/crime-forum/server") {
    const serverNumber = Number(url.searchParams.get("number"));
    sendJson(response, 200, getCrimeServerPage(serverNumber));
    return;
  }

  const crimeTopicMatch = route.match(/^\/api\/crime-forum\/topics\/(\d+)$/);
  if (request.method === "GET" && crimeTopicMatch) {
    sendJson(response, 200, getCrimeTopic(Number(crimeTopicMatch[1]), true));
    return;
  }

  if (request.method === "POST" && route === "/api/crime-forum/topics") {
    const user = requireUser(request);
    limitRequests(request, `crime-topic:${user.id}`, 5, 10 * 60 * 1000);
    const body = await readJson(request);
    const title = requireText(body.title, "заголовок", 8, 100);
    const text = requireText(body.body, "сообщение", 20, 4000);
    const sectionSlug = requireText(body.section, "раздел", 3, 512);
    const section = database.prepare(`
      SELECT id, server_number FROM crime_forum_sections WHERE slug = ?
    `).get(sectionSlug);
    if (!section || (section.server_number !== null && !activeCrimeServerNumbers.has(section.server_number))) {
      throw new HttpError(400, "Выберите существующий раздел.");
    }
    if (isCrimeSectionClosed(section.id)) {
      throw new HttpError(403, "Этот раздел закрыт для новых тем.");
    }
    const result = database.prepare(`
      INSERT INTO crime_forum_topics
        (section_id, title, body, user_id, author_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(section.id, title, text, user.id, user.username, new Date().toISOString());
    sendJson(response, 201, getCrimeTopic(Number(result.lastInsertRowid)));
    return;
  }

  const crimeReplyMatch = route.match(/^\/api\/crime-forum\/topics\/(\d+)\/replies$/);
  if (request.method === "POST" && crimeReplyMatch) {
    const user = requireUser(request);
    limitRequests(request, `crime-reply:${user.id}`, 12, 10 * 60 * 1000);
    const topicId = Number(crimeReplyMatch[1]);
    const topic = getCrimeTopic(topicId);
    if (topic.is_locked || isCrimeSectionClosed(topic.section_id)) {
      throw new HttpError(403, "Тема или раздел закрыты для ответов.");
    }
    const body = await readJson(request);
    const text = requireText(body.body, "ответ", 2, 3000);
    const createdAt = new Date().toISOString();
    const result = database.prepare(`
      INSERT INTO crime_forum_replies (topic_id, user_id, author_name, body, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(topicId, user.id, user.username, text, createdAt);
    sendJson(response, 201, {
      id: Number(result.lastInsertRowid),
      author_name: user.username,
      body: text,
      created_at: createdAt
    });
    return;
  }

  if (request.method === "GET" && route === "/api/forum") {
    sendJson(response, 200, forumOverview(url));
    return;
  }

  if (request.method === "GET" && route === "/api/auth/me") {
    sendJson(response, 200, { user: getUserFromSession(request) });
    return;
  }

  if (request.method === "POST" && route === "/api/auth/register") {
    limitRequests(request, "register", 8, 15 * 60 * 1000);
    const body = await readJson(request);
    const username = requireText(body.username, "имя пользователя", 3, 24);
    if (!/^[\p{L}\p{N} -]+$/u.test(username) ||
        /^\s|\s$/.test(username) ||
        /\s{2}/u.test(username)) {
      throw new HttpError(400, "Используйте буквы, цифры, пробелы или дефис.");
    }
    const email = requireEmail(body.email);
    if (body.acceptedRules !== true) {
      throw new HttpError(400, "Для регистрации необходимо принять правила форума.");
    }
    if (!Array.isArray(body.servers) ||
        body.servers.length < 1 ||
        body.servers.length > 7 ||
        new Set(body.servers).size !== body.servers.length ||
        body.servers.some(server => !Number.isInteger(server) || server < 1 || server > 7)) {
      throw new HttpError(400, "Выберите хотя бы один сервер.");
    }
    const staticId = requireText(body.staticId, "статический ID", 7, 7);
    if (!/^\d{3}-\d{3}$/.test(staticId)) {
      throw new HttpError(400, "Введите статический ID в формате 123-456.");
    }
    const password = requireText(body.password, "пароль", 10, 72);
    if (Buffer.byteLength(password, "utf8") > 72) {
      throw new HttpError(400, "Пароль не должен превышать 72 байта.");
    }

    const salt = crypto.randomBytes(PASSWORD_SALT_BYTES);
    const passwordHash = crypto.scryptSync(password, salt, PASSWORD_KEY_BYTES);
    const acceptedAt = new Date().toISOString();
    let result;
    try {
      result = database.prepare(`
        INSERT INTO users
          (username, username_key, email, email_key, rules_accepted_at, server_numbers, static_id, password_salt, password_hash, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        username,
        username.toLocaleLowerCase("ru-RU"),
        email,
        email.toLowerCase(),
        acceptedAt,
        JSON.stringify([...body.servers].sort((left, right) => left - right)),
        staticId,
        salt.toString("hex"),
        passwordHash.toString("hex"),
        acceptedAt
      );
    } catch (error) {
      if (error.errcode === 2067) {
        throw new HttpError(409, "Имя пользователя или электронная почта уже зарегистрированы.");
      }
      throw error;
    }

    issueSession(request, response, Number(result.lastInsertRowid));
    sendJson(response, 201, {
      user: { id: Number(result.lastInsertRowid), username, role: "member" }
    });
    return;
  }

  if (request.method === "POST" && route === "/api/auth/login") {
    limitRequests(request, "login", 10, 15 * 60 * 1000);
    const body = await readJson(request);
    const username = requireText(body.username, "имя пользователя", 3, 24);
    const password = requireText(body.password, "пароль", 1, 72);
    const row = database.prepare(`
      SELECT id, username, role, is_banned, password_salt, password_hash
      FROM users WHERE username_key = ?
    `).get(username.toLocaleLowerCase("ru-RU"));

    const salt = row ? Buffer.from(row.password_salt, "hex") : Buffer.alloc(PASSWORD_SALT_BYTES);
    const expectedHash = row
      ? Buffer.from(row.password_hash, "hex")
      : Buffer.alloc(PASSWORD_KEY_BYTES);
    const actualHash = crypto.scryptSync(password, salt, PASSWORD_KEY_BYTES);
    if (!row || !crypto.timingSafeEqual(actualHash, expectedHash)) {
      throw new HttpError(401, "Неверное имя пользователя или пароль.");
    }
    if (row.is_banned) {
      throw new HttpError(403, "Ваша учётная запись заблокирована.");
    }

    issueSession(request, response, row.id);
    sendJson(response, 200, { user: { id: row.id, username: row.username, role: row.role } });
    return;
  }

  if (request.method === "POST" && route === "/api/auth/logout") {
    const token = parseCookies(request.headers.cookie).get("ttrp_session");
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    }
    response.setHeader("Set-Cookie", sessionCookie(request, "", 0));
    sendJson(response, 200, { user: null });
    return;
  }

  if (request.method === "GET" && /^\/api\/topics\/\d+$/.test(route)) {
    sendJson(response, 200, getTopic(Number(route.split("/").pop())));
    return;
  }

  if (request.method === "POST" && route === "/api/topics") {
    const user = requireUser(request);
    limitRequests(request, `topic:${user.id}`, 5, 10 * 60 * 1000);
    const body = await readJson(request);
    const title = requireText(body.title, "заголовок", 8, 100);
    const text = requireText(body.body, "сообщение", 20, 4000);
    const categorySlug = requireText(body.category, "раздел", 1, 32);
    const category = database.prepare("SELECT id FROM categories WHERE slug = ?").get(categorySlug);
    if (!category) {
      throw new HttpError(400, "Выберите существующий раздел.");
    }

    const result = database.prepare(`
      INSERT INTO topics
        (category_id, title, body, user_id, author_name, is_pinned, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `).run(category.id, title, text, user.id, user.username, new Date().toISOString());
    sendJson(response, 201, getTopic(Number(result.lastInsertRowid)));
    return;
  }

  const replyMatch = route.match(/^\/api\/topics\/(\d+)\/replies$/);
  if (request.method === "POST" && replyMatch) {
    const user = requireUser(request);
    limitRequests(request, `reply:${user.id}`, 12, 10 * 60 * 1000);
    const topicId = Number(replyMatch[1]);
    if (!database.prepare("SELECT id FROM topics WHERE id = ?").get(topicId)) {
      throw new HttpError(404, "Тема не найдена.");
    }
    const body = await readJson(request);
    const text = requireText(body.body, "ответ", 2, 3000);
    const result = database.prepare(`
      INSERT INTO replies (topic_id, user_id, author_name, body, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(topicId, user.id, user.username, text, new Date().toISOString());
    sendJson(response, 201, {
      id: Number(result.lastInsertRowid),
      author_name: user.username,
      body: text,
      created_at: new Date().toISOString()
    });
    return;
  }

  sendJson(response, 404, { error: "Маршрут не найден." });
}

const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"]
]);

function serveStatic(request, response, url) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    throw new HttpError(405, "Метод не поддерживается.");
  }
  if (url.pathname === "/crime-forum") {
    response.writeHead(308, { Location: "/crime-forum/" });
    response.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    throw new HttpError(400, "Некорректный путь.");
  }
  const isCrimeForumPath = pathname === "/crime-forum" || pathname.startsWith("/crime-forum/");
  const staticRoot = isCrimeForumPath ? CRIME_FORUM_DIR : PUBLIC_DIR;
  if (pathname === "/" || pathname === "/crime-forum/") {
    pathname = "/index.html";
  } else if (isCrimeForumPath) {
    pathname = pathname.slice("/crime-forum".length);
  }

  const filePath = path.resolve(staticRoot, `.${pathname.replace(/\//g, path.sep)}`);
  if (!filePath.startsWith(staticRoot + path.sep)) {
    throw new HttpError(404, "Страница не найдена.");
  }

  let file;
  try {
    file = fs.statSync(filePath);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      throw new HttpError(404, "Страница не найдена.");
    }
    throw error;
  }
  if (!file.isFile()) {
    throw new HttpError(404, "Страница не найдена.");
  }

  const extension = path.extname(filePath).toLowerCase();
  response.writeHead(200, {
    "Content-Type": contentTypes.get(extension) || "application/octet-stream",
    "Content-Length": file.size,
    "Cache-Control": [".html", ".js", ".css"].includes(extension) ? "no-cache" : "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  fs.createReadStream(filePath).pipe(response);
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
    } else {
      serveStatic(request, response, url);
    }
  } catch (error) {
    if (response.headersSent) {
      response.destroy(error);
      return;
    }
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 500) {
      console.error("Request failed:", error);
    }
    sendJson(response, status, {
      error: status === 500 ? "Внутренняя ошибка сервера." : error.message
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`TTRP Forum is running at http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

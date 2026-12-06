"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { after, before, test } = require("node:test");

let serverProcess;
let dataDirectory;
let baseUrl;
let origin;
let sessionCookie;

async function reservePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  const port = listener.address().port;
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

async function waitForServer() {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error("Forum server exited before becoming ready.");
    }
    try {
      const response = await fetch(`${baseUrl}/api/forum`);
      if (response.ok) {
        return;
      }
    } catch {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  throw new Error("Forum server did not become ready.");
}

async function apiRequest(route, { method = "GET", body, cookie, requestOrigin = origin } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (requestOrigin) {
    headers.Origin = requestOrigin;
  }
  if (cookie) {
    headers.Cookie = cookie;
  }

  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json();
  return { response, payload };
}

before(async () => {
  dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ttrp-forum-test-"));
  const legacyDatabase = new DatabaseSync(path.join(dataDirectory, "forum.sqlite"));
  legacyDatabase.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL,
      username_key TEXT NOT NULL UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  const legacySalt = Buffer.alloc(16, 7);
  const legacyPassword = "LegacyResidentPassword1";
  const legacyPasswordHash = crypto.scryptSync(legacyPassword, legacySalt, 64);
  legacyDatabase.prepare(`
    INSERT INTO users (username, username_key, password_salt, password_hash, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    "LegacyResident",
    "legacyresident",
    legacySalt.toString("hex"),
    legacyPasswordHash.toString("hex"),
    new Date().toISOString()
  );
  legacyDatabase.close();
  const port = await reservePort();
  baseUrl = `http://127.0.0.1:${port}`;
  origin = baseUrl;
  serverProcess = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      FORUM_DATA_DIR: dataDirectory
    },
    stdio: ["ignore", "ignore", "pipe"]
  });
  let serverError = "";
  serverProcess.stderr.on("data", chunk => {
    serverError += chunk.toString();
  });
  try {
    await waitForServer();
  } catch (error) {
    throw new Error(`${error.message}\n${serverError}`);
  }
});

after(async () => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill("SIGTERM");
    await new Promise(resolve => serverProcess.once("exit", resolve));
  }
  if (dataDirectory && fs.existsSync(dataDirectory)) {
    fs.rmSync(dataDirectory, { recursive: true, force: true });
  }
});

test("serves the forum and persists a complete account/topic/reply flow", async () => {
  const page = await fetch(baseUrl);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);

  const logo = await fetch(`${baseUrl}/ttrp-logo.webp?v=1`);
  assert.equal(logo.status, 200);
  assert.equal(logo.headers.get("content-type"), "image/webp");
  assert.ok(Number(logo.headers.get("content-length")) > 0);

  const forumBefore = await apiRequest("/api/forum");
  assert.equal(forumBefore.payload.categories.length, 5);
  assert.equal(forumBefore.payload.stats.replies, 2);

  const rulesForum = await apiRequest("/api/forum?category=rules");
  assert.equal(
    rulesForum.payload.categories.find(category => category.slug === "rules").name,
    "Общие правила проекта"
  );
  assert.equal(rulesForum.payload.totalTopics, 12);
  assert.equal(rulesForum.payload.topics[0].category_slug, "rules");
  assert.equal(rulesForum.payload.topics[0].last_activity_author, "Команда TTRP");
  assert.ok(rulesForum.payload.topics[0].last_activity_at);

  const legacyLogin = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { username: "LegacyResident", password: "LegacyResidentPassword1" }
  });
  assert.equal(legacyLogin.response.status, 200);
  assert.equal(legacyLogin.payload.user.username, "LegacyResident");

  const crossOriginAttempt = await apiRequest("/api/auth/register", {
    method: "POST",
    requestOrigin: "https://attacker.example",
    body: {
      username: "Tula Resident",
      email: "resident@example.com",
      password: "StrongPassword91",
      servers: [1],
      staticId: "123-456",
      acceptedRules: true
    }
  });
  assert.equal(crossOriginAttempt.response.status, 403);

  const invalidEmail = await apiRequest("/api/auth/register", {
    method: "POST",
    body: {
      username: "InvalidEmail",
      email: "not-an-email",
      password: "StrongPassword91",
      acceptedRules: true
    }
  });
  assert.equal(invalidEmail.response.status, 400);

  const missingConsent = await apiRequest("/api/auth/register", {
    method: "POST",
    body: {
      username: "NoConsent",
      email: "no-consent@example.com",
      password: "StrongPassword91"
    }
  });
  assert.equal(missingConsent.response.status, 400);

  const unauthenticatedTopic = await apiRequest("/api/topics", {
    method: "POST",
    body: {
      category: "community",
      title: "Тема без аккаунта",
      body: "Попытка публикации без входа в форум."
    }
  });
  assert.equal(unauthenticatedTopic.response.status, 401);

  const registration = await apiRequest("/api/auth/register", {
    method: "POST",
    body: {
      username: "Tula Resident",
      email: "resident@example.com",
      password: "StrongPassword91",
      servers: [1],
      staticId: "123-456",
      acceptedRules: true
    }
  });
  assert.equal(registration.response.status, 201);
  sessionCookie = registration.response.headers.get("set-cookie").split(";")[0];
  assert.equal(registration.payload.user.username, "Tula Resident");
  assert.equal(Object.hasOwn(registration.payload.user, "email"), false);

  const removedEmailRoutes = await Promise.all([
    apiRequest("/api/auth/resend-verification", {
      method: "POST",
      body: { email: "resident@example.com" }
    }),
    apiRequest("/api/auth/verify", {
      method: "POST",
      body: { token: "unused" }
    })
  ]);
  assert.deepEqual(removedEmailRoutes.map(result => result.response.status), [404, 404]);

  const duplicate = await apiRequest("/api/auth/register", {
    method: "POST",
    body: {
      username: "tula resident",
      email: "other@example.com",
      password: "AnotherPassword92",
      servers: [1],
      staticId: "123-457",
      acceptedRules: true
    }
  });
  assert.equal(duplicate.response.status, 409);

  const duplicateEmail = await apiRequest("/api/auth/register", {
    method: "POST",
    body: {
      username: "AnotherResident",
      email: "RESIDENT@example.com",
      password: "AnotherPassword92",
      servers: [2, 3],
      staticId: "123-458",
      acceptedRules: true
    }
  });
  assert.equal(duplicateEmail.response.status, 409);

  const createdTopic = await apiRequest("/api/topics", {
    method: "POST",
    cookie: sessionCookie,
    body: {
      category: "community",
      title: "История моего персонажа",
      body: "Рассказываю, как мой персонаж оказался в Туле."
    }
  });
  assert.equal(createdTopic.response.status, 201);
  assert.equal(createdTopic.payload.author_name, "Tula Resident");

  const search = await apiRequest("/api/forum?q=ПЕРСОНАЖА");
  assert.equal(search.payload.totalTopics, 1);
  assert.equal(search.payload.topics[0].id, createdTopic.payload.id);

  const reply = await apiRequest(`/api/topics/${createdTopic.payload.id}/replies`, {
    method: "POST",
    cookie: sessionCookie,
    body: { body: "Спасибо, что поделились своей историей!" }
  });
  assert.equal(reply.response.status, 201);

  const categoryActivity = await apiRequest("/api/forum?category=community&q=ПЕРСОНАЖА");
  assert.equal(categoryActivity.payload.topics[0].last_activity_author, "Tula Resident");
  assert.notEqual(
    categoryActivity.payload.topics[0].last_activity_at,
    categoryActivity.payload.topics[0].created_at
  );

  const supportRequest = await apiRequest("/api/topics", {
    method: "POST",
    cookie: sessionCookie,
    body: {
      category: "support",
      title: "Обращение к администрации",
      body: "Прошу помочь разобраться с вопросом по проекту."
    }
  });
  assert.equal(supportRequest.response.status, 201);
  assert.equal(supportRequest.payload.category_slug, "support");

  const topicDetails = await apiRequest(`/api/topics/${createdTopic.payload.id}`);
  assert.equal(topicDetails.payload.replies.length, 1);
  assert.equal(topicDetails.payload.replies[0].author_name, "Tula Resident");

  const logout = await apiRequest("/api/auth/logout", {
    method: "POST",
    cookie: sessionCookie,
    body: {}
  });
  assert.equal(logout.response.status, 200);

  const loggedOut = await apiRequest("/api/auth/me", { cookie: sessionCookie });
  assert.equal(loggedOut.payload.user, null);

  const login = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { username: "TULA RESIDENT", password: "StrongPassword91" }
  });
  assert.equal(login.response.status, 200);
  assert.equal(login.payload.user.username, "Tula Resident");
});

test("serves the crime forum and persists authenticated topics and replies", async () => {
  const crimeForumPage = await fetch(`${baseUrl}/crime-forum/`);
  assert.equal(crimeForumPage.status, 200);
  assert.match(await crimeForumPage.text(), /data-page="home"/);

  const structure = await fetch(`${baseUrl}/crime-forum/structure.json`);
  assert.equal(structure.status, 200);
  assert.match(structure.headers.get("content-type"), /application\/json/);

  const crimeForumLogo = await fetch(`${baseUrl}/crime-forum/ttrp-tula-logo.jpg`);
  assert.equal(crimeForumLogo.status, 200);
  assert.equal(crimeForumLogo.headers.get("content-type"), "image/jpeg");
  assert.ok(Number(crimeForumLogo.headers.get("content-length")) > 0);

  const overview = await apiRequest("/api/crime-forum");
  assert.equal(overview.response.status, 200);
  assert.equal(overview.payload.groups.length, 8);
  const serversGroup = overview.payload.groups.find(group => group.title === "TTRP игровые сервера");
  assert.equal(serversGroup.servers.length, 1);
  assert.equal(serversGroup.servers[0].name, "Сервер №1 | Центральный");
  const removedServer = await apiRequest("/api/crime-forum/server?number=2");
  assert.equal(removedServer.response.status, 400);

  const serverPage = await apiRequest("/api/crime-forum/server?number=1");
  const findSection = (sections, name) => {
    for (const section of sections) {
      if (section.name === name) return section;
      const nested = findSection(section.children, name);
      if (nested) return nested;
    }
    return null;
  };
  const complaintSection = findSection(serverPage.payload.sections, "Жалобы на игроков");
  assert.ok(complaintSection);
  assert.ok(findSection(serverPage.payload.sections, "Электронное заявление в Академию ФСБ"));

  const unauthenticatedTopic = await apiRequest("/api/crime-forum/topics", {
    method: "POST",
    body: {
      section: complaintSection.id,
      title: "Тема без авторизации",
      body: "Попытка создать тему без входа в форум."
    }
  });
  assert.equal(unauthenticatedTopic.response.status, 401);

  const login = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { username: "LegacyResident", password: "LegacyResidentPassword1" }
  });
  assert.equal(login.response.status, 200);
  const cookie = login.response.headers.get("set-cookie").split(";")[0];

  const createdTopic = await apiRequest("/api/crime-forum/topics", {
    method: "POST",
    cookie,
    body: {
      section: complaintSection.id,
      title: "Проверка работы жалоб",
      body: "Проверяем сохранение нового обращения в базе данных."
    }
  });
  assert.equal(createdTopic.response.status, 201);
  assert.equal(createdTopic.payload.author_name, "LegacyResident");

  const reply = await apiRequest(`/api/crime-forum/topics/${createdTopic.payload.id}/replies`, {
    method: "POST",
    cookie,
    body: { body: "Подтверждаю, ответ сохранён в базе форума." }
  });
  assert.equal(reply.response.status, 201);
  assert.equal(reply.payload.author_name, "LegacyResident");

  const topicDetails = await apiRequest(`/api/crime-forum/topics/${createdTopic.payload.id}`);
  assert.equal(topicDetails.response.status, 200);
  assert.equal(topicDetails.payload.replies.length, 1);
  assert.equal(topicDetails.payload.view_count, 1);
});

test("admin panel protects permissions and supports moderation and forum management", async () => {
  const adminPage = await fetch(`${baseUrl}/crime-forum/admin.html`);
  assert.equal(adminPage.status, 200);
  assert.match(await adminPage.text(), /data-page="admin"/);

  const anonymousAccess = await apiRequest("/api/crime-forum/admin");
  assert.equal(anonymousAccess.response.status, 401);

  const memberLogin = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { username: "LegacyResident", password: "LegacyResidentPassword1" }
  });
  assert.equal(memberLogin.response.status, 200);
  const memberCookie = memberLogin.response.headers.get("set-cookie").split(";")[0];
  const memberAccess = await apiRequest("/api/crime-forum/admin", { cookie: memberCookie });
  assert.equal(memberAccess.response.status, 403);

  const adminDatabase = new DatabaseSync(path.join(dataDirectory, "forum.sqlite"));
  adminDatabase.prepare("UPDATE users SET role = 'admin' WHERE username_key = ?").run("legacyresident");
  adminDatabase.prepare("UPDATE users SET role = 'moderator' WHERE username_key = ?").run("tula resident");
  const moderator = adminDatabase.prepare("SELECT id FROM users WHERE username_key = ?").get("tula resident");
  adminDatabase.close();

  const adminLogin = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { username: "LegacyResident", password: "LegacyResidentPassword1" }
  });
  assert.equal(adminLogin.response.status, 200);
  assert.equal(adminLogin.payload.user.role, "admin");
  const adminCookie = adminLogin.response.headers.get("set-cookie").split(";")[0];
  const adminOverview = await apiRequest("/api/crime-forum/admin", { cookie: adminCookie });
  assert.equal(adminOverview.response.status, 200);
  assert.ok(Array.isArray(adminOverview.payload.users));
  assert.ok(Array.isArray(adminOverview.payload.audit));

  const forgedAdminAction = await apiRequest("/api/crime-forum/admin/sections", {
    method: "POST",
    cookie: adminCookie,
    requestOrigin: "https://attacker.example",
    body: { name: "Поддельный раздел", group_name: "Общение" }
  });
  assert.equal(forgedAdminAction.response.status, 403);

  const announcement = await apiRequest("/api/crime-forum/admin/announcements", {
    method: "POST",
    cookie: adminCookie,
    body: { title: "Важное объявление", body: "Проверка работы объявлений." }
  });
  assert.equal(announcement.response.status, 201);
  const publicAnnouncements = await apiRequest("/api/crime-forum");
  assert.equal(publicAnnouncements.payload.announcements[0].title, "Важное объявление");
  const announcementId = announcement.payload.announcement.id;
  const disableAnnouncement = await apiRequest(`/api/crime-forum/admin/announcements/${announcementId}`, {
    method: "POST",
    cookie: adminCookie,
    body: { title: "Важное объявление", body: "Проверка работы объявлений.", is_active: false }
  });
  assert.equal(disableAnnouncement.response.status, 200);
  assert.equal((await apiRequest("/api/crime-forum")).payload.announcements.length, 0);

  const createdSection = await apiRequest("/api/crime-forum/admin/sections", {
    method: "POST",
    cookie: adminCookie,
    body: { name: "Служебное тестирование", group_name: "Общение" }
  });
  assert.equal(createdSection.response.status, 201);
  const sectionId = createdSection.payload.section.id;
  const closeSection = await apiRequest(`/api/crime-forum/admin/sections/${sectionId}`, {
    method: "POST",
    cookie: adminCookie,
    body: { name: "Служебное тестирование", is_closed: true }
  });
  assert.equal(closeSection.response.status, 200);
  const closedPost = await apiRequest("/api/crime-forum/topics", {
    method: "POST",
    cookie: adminCookie,
    body: {
      section: createdSection.payload.section.slug,
      title: "Публикация в закрытый раздел",
      body: "Это сообщение не должно появиться в закрытом разделе."
    }
  });
  assert.equal(closedPost.response.status, 403);
  await apiRequest(`/api/crime-forum/admin/sections/${sectionId}`, {
    method: "POST",
    cookie: adminCookie,
    body: { name: "Служебное тестирование", is_closed: false }
  });

  const createdTopic = await apiRequest("/api/crime-forum/topics", {
    method: "POST",
    cookie: adminCookie,
    body: {
      section: createdSection.payload.section.slug,
      title: "Тема для проверки модерации",
      body: "Тестовое сообщение для проверки действий администратора и модератора."
    }
  });
  assert.equal(createdTopic.response.status, 201);
  const createdReply = await apiRequest(`/api/crime-forum/topics/${createdTopic.payload.id}/replies`, {
    method: "POST",
    cookie: adminCookie,
    body: { body: "Тестовый ответ для проверки модерации." }
  });
  assert.equal(createdReply.response.status, 201);

  const moderatorLogin = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { username: "Tula Resident", password: "StrongPassword91" }
  });
  assert.equal(moderatorLogin.response.status, 200);
  const moderatorCookie = moderatorLogin.response.headers.get("set-cookie").split(";")[0];
  const moderatorOverview = await apiRequest("/api/crime-forum/admin", { cookie: moderatorCookie });
  assert.equal(moderatorOverview.response.status, 200);
  assert.equal("users" in moderatorOverview.payload, false);
  const forbiddenUserEdit = await apiRequest(`/api/crime-forum/admin/users/${moderator.id}`, {
    method: "POST",
    cookie: moderatorCookie,
    body: { role: "admin", is_banned: false }
  });
  assert.equal(forbiddenUserEdit.response.status, 403);

  const hideTopic = await apiRequest(`/api/crime-forum/admin/topics/${createdTopic.payload.id}`, {
    method: "POST",
    cookie: moderatorCookie,
    body: { action: "hide" }
  });
  assert.equal(hideTopic.response.status, 200);
  assert.equal((await apiRequest(`/api/crime-forum/topics/${createdTopic.payload.id}`)).response.status, 404);
  await apiRequest(`/api/crime-forum/admin/topics/${createdTopic.payload.id}`, {
    method: "POST",
    cookie: moderatorCookie,
    body: { action: "show" }
  });
  await apiRequest(`/api/crime-forum/admin/topics/${createdTopic.payload.id}`, {
    method: "POST",
    cookie: moderatorCookie,
    body: { action: "lock" }
  });
  const lockedReply = await apiRequest(`/api/crime-forum/topics/${createdTopic.payload.id}/replies`, {
    method: "POST",
    cookie: moderatorCookie,
    body: { body: "Ответ в закрытой теме." }
  });
  assert.equal(lockedReply.response.status, 403);
  await apiRequest(`/api/crime-forum/admin/replies/${createdReply.payload.id}`, {
    method: "POST",
    cookie: moderatorCookie,
    body: { action: "hide" }
  });
  const hiddenReply = await apiRequest(`/api/crime-forum/topics/${createdTopic.payload.id}`);
  assert.equal(hiddenReply.payload.replies.length, 0);

  const banModerator = await apiRequest(`/api/crime-forum/admin/users/${moderator.id}`, {
    method: "POST",
    cookie: adminCookie,
    body: { role: "moderator", is_banned: true }
  });
  assert.equal(banModerator.response.status, 200);
  assert.equal((await apiRequest("/api/auth/me", { cookie: moderatorCookie })).payload.user, null);
  const bannedLogin = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { username: "Tula Resident", password: "StrongPassword91" }
  });
  assert.equal(bannedLogin.response.status, 403);

  const audit = await apiRequest("/api/crime-forum/admin", { cookie: adminCookie });
  assert.ok(audit.payload.audit.some(entry => entry.action === "topic.hidden"));
  assert.ok(audit.payload.audit.some(entry => entry.action === "user.updated"));
});

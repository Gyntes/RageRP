"use strict";

const API_ROOT = "/api/crime-forum";
const state = { user: null, overview: null, topic: null };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/gu, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function timeAgo(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} мин. назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч. назад`;
  return `${Math.floor(hours / 24)} дн. назад`;
}

function formatCount(value) {
  return Number(value).toLocaleString("ru-RU");
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Сервер вернул ответ в неподдерживаемом формате.");
  }
  if (!response.ok) {
    throw new Error(payload.error || "Не удалось выполнить запрос.");
  }
  return payload;
}

function showPageError(message) {
  const error = document.querySelector("[data-page-error]");
  if (error) {
    error.textContent = message;
    error.hidden = false;
  }
}

function renderSharedLayout() {
  const header = document.querySelector("[data-site-header]");
  const footer = document.querySelector("[data-site-footer]");
  if (header) {
    header.innerHTML = `
      <header class="site-header">
        <div class="header-inner">
          <a class="brand" href="index.html"><img class="brand-logo" src="ttrp-tula-logo.jpg" alt="TTRP-Тула"></a>
          <nav class="main-nav" aria-label="Основная навигация">
            <a href="index.html#latest">Новые сообщения</a><a href="index.html#latest">Что нового</a><a href="index.html#forum-search">Поиск</a>
            <div class="header-account" data-auth-actions></div>
          </nav>
          <button class="theme-toggle" type="button" data-theme-toggle aria-pressed="false">Тёмная тема</button>
        </div>
      </header>`;
  }
  if (footer) {
    const team = [
      "Moscow_Admin (Главный администратор)",
      "Vladimir_Orlov (Куратор гос. структур)",
      "Anna_Smirnova (Куратор организаций)",
      "Maxim_Stone (Старший модератор)",
      "Daria_Volkova (Модератор)",
      "Sergey_Morozov (Технический специалист)",
      "Ivan_Belov (Модератор)"
    ];
    footer.innerHTML = `
      <footer class="site-footer">
        <div class="footer-inner">
          <section><h2>Команда онлайн <span class="online-count">7</span></h2><ul class="team-list">${team.map(person => `<li>${escapeHtml(person)}</li>`).join("")}</ul></section>
          <section class="footer-links"><h2>Полезные ссылки</h2><a href="#discord">Наш Discord</a><a href="#start">Как начать играть?</a><a href="#why-us">Почему именно мы?</a></section>
        </div>
        <div class="footer-bottom"><span>© TTRP-Тула</span><span>Игровое сообщество TTRP-Тула</span></div>
      </footer>`;
  }
  document.body.insertAdjacentHTML("beforeend", `
    <dialog class="forum-dialog" data-auth-dialog aria-labelledby="auth-title">
      <form class="dialog-card" data-auth-form>
        <button class="dialog-close" type="button" data-dialog-close aria-label="Закрыть">×</button>
        <div class="eyebrow">АККАУНТ ФОРУМА</div>
        <h2 id="auth-title" data-auth-title>Вход</h2>
        <label class="dialog-label" for="auth-username">Имя пользователя</label>
        <input class="dialog-input" id="auth-username" name="username" autocomplete="username" minlength="3" maxlength="24" required>
        <label class="dialog-label" for="auth-email" data-register-only hidden>Электронная почта</label>
        <input class="dialog-input" id="auth-email" name="email" type="email" autocomplete="email" maxlength="254" data-register-only hidden>
        <label class="dialog-label" for="auth-password">Пароль</label>
        <input class="dialog-input" id="auth-password" name="password" type="password" autocomplete="current-password" minlength="10" maxlength="72" required>
        <label class="dialog-consent" data-register-only hidden><input name="acceptedRules" type="checkbox"><span>Принимаю правила форума</span></label>
        <p class="dialog-error" data-auth-error role="alert" hidden></p>
        <div class="dialog-actions">
          <button class="text-link" type="button" data-auth-switch>Нет аккаунта? Регистрация</button>
          <button class="button button-primary" type="submit" data-auth-submit>Войти</button>
        </div>
      </form>
    </dialog>
    <dialog class="forum-dialog" data-create-dialog aria-labelledby="create-title">
      <form class="dialog-card" data-create-form>
        <button class="dialog-close" type="button" data-dialog-close aria-label="Закрыть">×</button>
        <div class="eyebrow">НОВОЕ ОБСУЖДЕНИЕ</div>
        <h2 id="create-title">Создать тему</h2>
        <label class="dialog-label" for="topic-section">Раздел</label>
        <select class="dialog-input" id="topic-section" name="section" required></select>
        <label class="dialog-label" for="new-topic-title">Заголовок</label>
        <input class="dialog-input" id="new-topic-title" name="title" minlength="8" maxlength="100" required>
        <label class="dialog-label" for="new-topic-body">Сообщение</label>
        <textarea class="dialog-input dialog-textarea" id="new-topic-body" name="body" minlength="20" maxlength="4000" rows="6" required></textarea>
        <p class="dialog-error" data-create-error role="alert" hidden></p>
        <div class="dialog-actions"><span class="muted-label">Публикация доступна авторизованным участникам</span><button class="button button-primary" type="submit">Опубликовать</button></div>
      </form>
    </dialog>`);
}

function applySavedTheme() {
  if (localStorage.getItem("crime-forum-theme") === "light") {
    document.body.classList.add("light-theme");
  }
  const button = document.querySelector("[data-theme-toggle]");
  const updateLabel = () => {
    const light = document.body.classList.contains("light-theme");
    button.textContent = light ? "Светлая тема" : "Тёмная тема";
    button.setAttribute("aria-pressed", String(light));
  };
  updateLabel();
  button.addEventListener("click", () => {
    document.body.classList.toggle("light-theme");
    localStorage.setItem("crime-forum-theme", document.body.classList.contains("light-theme") ? "light" : "dark");
    updateLabel();
  });
}

function renderAuthActions() {
  const container = document.querySelector("[data-auth-actions]");
  if (!container) return;
  if (state.user) {
    const adminLink = ["admin", "moderator"].includes(state.user.role)
      ? `<a class="header-action" href="admin.html">Панель управления</a>`
      : "";
    container.innerHTML = `${adminLink}<span class="header-username">${escapeHtml(state.user.username)}</span><button class="header-action" type="button" data-logout>Выйти</button>`;
  } else {
    container.innerHTML = `<button class="header-action" type="button" data-auth-open="login">Вход</button><button class="header-action register-link" type="button" data-auth-open="register">Регистрация</button>`;
  }
}

function setAuthMode(mode) {
  const register = mode === "register";
  const dialog = document.querySelector("[data-auth-dialog]");
  dialog.dataset.mode = mode;
  document.querySelector("[data-auth-title]").textContent = register ? "Регистрация" : "Вход";
  document.querySelector("[data-auth-submit]").textContent = register ? "Создать аккаунт" : "Войти";
  document.querySelector("[data-auth-switch]").textContent = register ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Регистрация";
  document.querySelectorAll("[data-register-only]").forEach(field => { field.hidden = !register; });
  document.querySelector("#auth-email").required = register;
  document.querySelector('[name="acceptedRules"]').required = register;
  document.querySelector("#auth-password").autocomplete = register ? "new-password" : "current-password";
  document.querySelector("[data-auth-error]").hidden = true;
  dialog.showModal();
}

function findSectionPath(slug) {
  const visit = (sections, parents) => {
    for (const section of sections) {
      if (section.id === slug) return [...parents, section];
      const nested = visit(section.children, [...parents, section]);
      if (nested) return nested;
    }
    return null;
  };
  for (const group of state.overview.groups) {
    const groupSections = group.sections || (group.servers || []).flatMap(server => server.sections);
    const path = visit(groupSections, []);
    if (path) return { group, path };
  }
  return null;
}

function topicHref(id) {
  return `topic.html?id=${encodeURIComponent(id)}`;
}

function sectionHref(section) {
  return `forum.html?section=${encodeURIComponent(section.id)}`;
}

function renderSectionCard(section, icon = "✦") {
  return `<a class="forum-card" href="${sectionHref(section)}" data-forum-name="${escapeHtml(section.name.toLocaleLowerCase("ru"))}">
    <span class="forum-icon" aria-hidden="true">${icon}</span>
    <span class="forum-card-main"><strong>${escapeHtml(section.name)}</strong><small>Темы: ${formatCount(section.topic_count)} / Сообщения: ${formatCount(section.message_count)}</small></span>
    <span class="card-arrow" aria-hidden="true">›</span>
  </a>`;
}

function renderHome(data) {
  state.overview = data;
  const groups = document.querySelector("[data-forum-groups]");
  groups.innerHTML = data.groups.map((group, index) => {
    const items = group.servers
      ? group.servers.map(server => `<a class="forum-card" href="forum.html?server=${server.number}" data-forum-name="${escapeHtml(server.name.toLocaleLowerCase("ru"))}">
          <span class="forum-icon" aria-hidden="true">⌂</span>
          <span class="forum-card-main"><strong>${escapeHtml(server.name)}</strong><small>Темы: ${formatCount(server.topic_count)} / Сообщения: ${formatCount(server.message_count)}</small></span>
          <span class="card-arrow" aria-hidden="true">›</span>
        </a>`).join("")
      : group.sections.map(section => renderSectionCard(section, index === 0 ? "§" : "✦")).join("");
    const topics = group.servers
      ? group.servers.reduce((sum, server) => sum + server.topic_count, 0)
      : group.topic_count;
    const messages = group.servers
      ? group.servers.reduce((sum, server) => sum + server.message_count, 0)
      : group.message_count;
    return `<section class="forum-group"><header class="forum-group-heading"><h3>${escapeHtml(group.title)}</h3><span>Темы: ${formatCount(topics)} / Сообщения: ${formatCount(messages)}</span></header><div class="forum-card-grid">${items}</div></section>`;
  }).join("");

  const latest = document.querySelector("[data-home-latest]");
  const empty = document.querySelector("[data-home-latest-empty]");
  latest.innerHTML = data.latest.map(topic => {
    const server = topic.server_number
      ? data.groups.find(group => group.servers)?.servers.find(item => item.number === topic.server_number)?.name
      : topic.group_name;
    return `<a class="latest-row" href="${topicHref(topic.id)}">
      <span class="latest-title">${escapeHtml(topic.title)}</span>
      <span class="latest-forum">${escapeHtml(server)} · ${escapeHtml(topic.section_name)}</span>
      <span class="latest-author">${escapeHtml(topic.last_activity_author || topic.author_name)}</span>
      <time datetime="${escapeHtml(topic.last_activity_at)}">${escapeHtml(timeAgo(topic.last_activity_at))}</time>
    </a>`;
  }).join("");
  empty.hidden = data.latest.length > 0;
  const announcements = document.querySelector("[data-announcements]");
  announcements.innerHTML = (data.announcements || []).map(announcement => `
    <article class="announcement-card">
      <div><h3>${escapeHtml(announcement.title)}</h3><span>${escapeHtml(announcement.author_name || "Администрация")} · ${escapeHtml(formatDate(announcement.created_at))}</span></div>
      <p>${escapeHtml(announcement.body).replace(/\r?\n/gu, "<br>")}</p>
    </article>`).join("");
  announcements.hidden = !data.announcements?.length;
  setupSearch();
  populateCategoryOptions();
}

function setupSearch() {
  const input = document.querySelector("#forum-search");
  if (!input) return;
  const empty = document.querySelector("[data-search-empty]");
  input.addEventListener("input", () => {
    const query = input.value.trim().toLocaleLowerCase("ru");
    let visible = 0;
    document.querySelectorAll(".forum-group").forEach(group => {
      const cards = [...group.querySelectorAll(".forum-card")];
      let groupVisible = 0;
      cards.forEach(card => {
        const matches = card.dataset.forumName.includes(query);
        card.hidden = !matches;
        if (matches) groupVisible += 1;
      });
      group.hidden = groupVisible === 0;
      visible += groupVisible;
    });
    empty.hidden = visible !== 0;
  });
}

function renderSectionTree(sections, depth = 0) {
  return sections.map(section => {
    const children = section.children.length
      ? `<div class="subforum-children">${renderSectionTree(section.children, depth + 1)}</div>`
      : "";
    return `<article class="server-forum-row ${depth ? "is-nested" : ""}">
      <a class="server-forum-link" href="${sectionHref(section)}">
        <span class="forum-icon" aria-hidden="true">${depth ? "↳" : "✦"}</span>
        <span><strong>${escapeHtml(section.name)}</strong><small>${section.is_closed ? "Раздел закрыт" : "Открыть подраздел и обсуждения"}</small></span>
      </a>
      <span class="server-forum-stats">Темы: ${formatCount(section.topic_count)}<br>Сообщения: ${formatCount(section.message_count)}</span>
      ${children}
    </article>`;
  }).join("");
}

function renderTopicRows(topics) {
  return topics.map(topic => `<a class="topic-table-row" role="row" href="${topicHref(topic.id)}">
    <span class="topic-name" role="cell">${escapeHtml(topic.title)}</span>
    <span role="cell">${escapeHtml(topic.author_name)}</span>
    <time role="cell" datetime="${escapeHtml(topic.created_at)}">${escapeHtml(formatDate(topic.created_at))}</time>
    <span role="cell">${formatCount(topic.reply_count)} / ${formatCount(topic.view_count)}</span>
  </a>`).join("");
}

async function renderForum() {
  const query = new URLSearchParams(location.search);
  const serverNumber = Number(query.get("server"));
  const sectionSlug = query.get("section");
  const isServerPage = !sectionSlug;
  const payload = isServerPage
    ? await requestJson(`${API_ROOT}/server?number=${serverNumber || 1}`)
    : await requestJson(`${API_ROOT}/section?slug=${encodeURIComponent(sectionSlug)}`);
  const title = isServerPage ? payload.server.name : payload.section.name;
  const topicCount = isServerPage ? payload.server.topic_count : payload.section.topic_count;
  const messageCount = isServerPage ? payload.server.message_count : payload.section.message_count;
  document.querySelector("[data-server-title]").textContent = title;
  document.querySelector("[data-server-crumb]").textContent = title;
  document.querySelector("[data-forum-eyebrow]").textContent = isServerPage
    ? "TTRP ИГРОВОЙ СЕРВЕР"
    : payload.section.group_name.toLocaleUpperCase("ru");
  document.querySelector("[data-server-stats]").textContent = `Темы: ${formatCount(topicCount)} / Сообщения: ${formatCount(messageCount)}`;
  document.title = `${title} — TTRP-Тула`;

  const breadcrumb = document.querySelector(".breadcrumbs");
  if (isServerPage) {
    breadcrumb.innerHTML = `<a href="index.html">Главная</a><span>›</span><span>${escapeHtml(title)}</span>`;
  } else {
    const sectionPath = findSectionPath(sectionSlug);
    const serverName = payload.section.server_number
      ? state.overview.groups.find(group => group.servers)?.servers.find(server => server.number === payload.section.server_number)?.name
      : null;
    const labels = [
      ...(serverName ? [serverName] : [sectionPath?.group.title]),
      ...(sectionPath ? sectionPath.path.slice(0, -1).map(item => item.name) : []),
      title
    ].filter(Boolean);
    breadcrumb.innerHTML = `<a href="index.html">Главная</a>${labels.map(label => `<span>›</span><span>${escapeHtml(label)}</span>`).join("")}`;
  }

  const sections = payload.sections;
  document.querySelector("[data-server-forums]").innerHTML = renderSectionTree(sections);
  document.querySelector("[data-topic-rows]").innerHTML = renderTopicRows(payload.topics);
  document.querySelector("[data-topic-count]").textContent = `${payload.topics.length} тем`;
  document.querySelector("[data-topic-empty]").hidden = payload.topics.length > 0;
  document.querySelector("#topics-title").textContent = isServerPage ? "Последние темы сервера" : "Последние темы раздела";
  populateCategoryOptions(sectionSlug);
}

function renderPost(post, index) {
  const isTopic = index === 0;
  const initial = Array.from(post.author_name)[0]?.toLocaleUpperCase("ru") || "?";
  return `<article class="post-card">
    <aside class="post-author"><div class="avatar">${escapeHtml(initial)}</div><strong>${escapeHtml(post.author_name)}</strong><span>Участник</span></aside>
    <div class="post-content">
      <header><span>${isTopic ? "Автор темы" : `#${index + 1}`}</span><time datetime="${escapeHtml(post.created_at)}">${escapeHtml(formatDate(post.created_at))}</time></header>
      <div class="post-text">${escapeHtml(post.body).replace(/\r?\n/gu, "<br>")}</div>
    </div>
  </article>`;
}

function renderTopic(topic) {
  state.topic = topic;
  document.title = `${topic.title} — TTRP-Тула`;
  document.querySelector("[data-topic-title]").textContent = topic.title;
  const path = findSectionPath(topic.section_slug);
  const group = path?.group.title || topic.group_name;
  const server = topic.server_number
    ? state.overview.groups.find(item => item.servers)?.servers.find(item => item.number === topic.server_number)?.name
    : null;
  document.querySelector("[data-topic-category]").textContent =
    `${server || group} · ${topic.section_name} · ${formatCount(topic.view_count)} просмотров`;
  const breadcrumb = document.querySelector("[data-topic-breadcrumb]");
  const crumbs = [];
  if (server) {
    crumbs.push({ label: server, href: `forum.html?server=${topic.server_number}` });
  } else {
    crumbs.push({ label: group, href: "index.html" });
  }
  if (path) {
    path.path.forEach((section, index) => {
      crumbs.push({
        label: section.name,
        href: index === path.path.length - 1 ? null : sectionHref(section)
      });
    });
  } else {
    crumbs.push({ label: topic.section_name, href: null });
  }
  crumbs.push({ label: topic.title, href: null });
  breadcrumb.innerHTML = crumbs.map((crumb, index) => {
    const label = crumb.href
      ? `<a href="${crumb.href}">${escapeHtml(crumb.label)}</a>`
      : `<span>${escapeHtml(crumb.label)}</span>`;
    return `${index ? "<span>›</span>" : ""}${label}`;
  }).join("");
  document.querySelector("[data-topic-posts]").innerHTML = [
    renderPost(topic, 0),
    ...topic.replies.map((reply, index) => renderPost(reply, index + 1))
  ].join("");
  const replyHint = document.querySelector("[data-reply-hint]");
  const closed = topic.is_locked || topic.section_is_closed;
  document.querySelector("#reply-message").disabled = closed;
  document.querySelector('[data-reply-form] button[type="submit"]').disabled = closed;
  replyHint.textContent = closed
    ? "Обсуждение закрыто."
    : state.user ? `Ответ будет опубликован от имени ${state.user.username}.` : "Войдите в аккаунт, чтобы оставить ответ.";
}

function populateCategoryOptions(selectedSlug) {
  if (!state.overview) return;
  const select = document.querySelector("#topic-section");
  if (!select) return;
  const options = [];
  for (const group of state.overview.groups) {
    if (group.servers) {
      for (const server of group.servers) {
        const append = (sections, parents = []) => sections.forEach(section => {
          options.push({ id: section.id, label: `${server.name} · ${[...parents, section.name].join(" › ")}` });
          append(section.children, [...parents, section.name]);
        });
        append(server.sections);
      }
    } else {
      const append = (sections, parents = []) => sections.forEach(section => {
        options.push({ id: section.id, label: `${group.title} · ${[...parents, section.name].join(" › ")}` });
        append(section.children, [...parents, section.name]);
      });
      append(group.sections);
    }
  }
  select.innerHTML = options.map(option => `<option value="${escapeHtml(option.id)}">${escapeHtml(option.label)}</option>`).join("");
  if (selectedSlug && options.some(option => option.id === selectedSlug)) {
    select.value = selectedSlug;
  }
}

function setupDialogActions() {
  document.body.addEventListener("click", event => {
    const authButton = event.target.closest("[data-auth-open]");
    if (authButton) {
      event.preventDefault();
      setAuthMode(authButton.dataset.authOpen);
      return;
    }
    if (event.target.closest("[data-auth-switch]")) {
      setAuthMode(document.querySelector("[data-auth-dialog]").dataset.mode === "register" ? "login" : "register");
      return;
    }
    if (event.target.closest("[data-dialog-close]")) {
      event.target.closest("dialog").close();
      return;
    }
    if (event.target.closest("[data-create-topic]")) {
      if (!state.user) {
        setAuthMode("login");
        return;
      }
      const query = new URLSearchParams(location.search);
      populateCategoryOptions(query.get("section"));
      document.querySelector("[data-create-dialog]").showModal();
    }
    if (event.target.matches("dialog.forum-dialog")) {
      event.target.close();
    }
    if (event.target.closest("[data-logout]")) {
      logout();
    }
  });
}

async function logout() {
  try {
    await requestJson("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    state.user = null;
    renderAuthActions();
    if (state.topic) renderTopic(state.topic);
  } catch (error) {
    showPageError(error.message);
  }
}

function setupAuthForm() {
  const form = document.querySelector("[data-auth-form]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const mode = document.querySelector("[data-auth-dialog]").dataset.mode;
    const formData = new FormData(form);
    const payload = {
      username: formData.get("username"),
      password: formData.get("password")
    };
    if (mode === "register") {
      payload.email = formData.get("email");
      payload.acceptedRules = formData.get("acceptedRules") === "on";
    }
    try {
      const result = await requestJson(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      state.user = result.user;
      renderAuthActions();
      document.querySelector("[data-auth-dialog]").close();
      form.reset();
      if (state.topic) renderTopic(state.topic);
    } catch (error) {
      const message = document.querySelector("[data-auth-error]");
      message.textContent = error.message;
      message.hidden = false;
    }
  });
}

function setupCreateForm() {
  const form = document.querySelector("[data-create-form]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    try {
      const topic = await requestJson(`${API_ROOT}/topics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      location.href = topicHref(topic.id);
    } catch (error) {
      const message = document.querySelector("[data-create-error]");
      message.textContent = error.message;
      message.hidden = false;
    }
  });
}

function setupReplyForm() {
  const form = document.querySelector("[data-reply-form]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!state.user) {
      setAuthMode("login");
      return;
    }
    const body = new FormData(form).get("reply");
    try {
      const reply = await requestJson(`${API_ROOT}/topics/${state.topic.id}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body })
      });
      state.topic.replies.push(reply);
      renderTopic(state.topic);
      form.reset();
    } catch (error) {
      showPageError(error.message);
    }
  });
}

function renderAdminDashboard(data) {
  const root = document.querySelector("[data-admin-root]");
  const isAdmin = state.user.role === "admin";
  const topicRows = data.topics.map(topic => `
    <article class="admin-row">
      <div class="admin-row-main"><strong>${escapeHtml(topic.title)}</strong><small>${escapeHtml(topic.section_name)} · ${topic.reply_count} ответов · ${topic.is_hidden ? "скрыта" : "видна"}${topic.is_locked ? " · закрыта" : ""}</small></div>
      <div class="admin-actions">
        <button class="button button-small" data-admin-action="topic:${topic.is_hidden ? "show" : "hide"}:${topic.id}">${topic.is_hidden ? "Показать" : "Скрыть"}</button>
        <button class="button button-small" data-admin-action="topic:${topic.is_pinned ? "unpin" : "pin"}:${topic.id}">${topic.is_pinned ? "Открепить" : "Закрепить"}</button>
        <button class="button button-small" data-admin-action="topic:${topic.is_locked ? "unlock" : "lock"}:${topic.id}">${topic.is_locked ? "Открыть" : "Закрыть"}</button>
        <button class="button button-small button-danger" data-admin-action="topic:delete:${topic.id}">Удалить</button>
      </div>
    </article>`).join("");
  const replyRows = data.replies.map(reply => `
    <article class="admin-row">
      <div class="admin-row-main"><strong>${escapeHtml(reply.author_name)} · ${escapeHtml(reply.topic_title)}</strong><small>${escapeHtml(reply.body.slice(0, 180))}${reply.body.length > 180 ? "…" : ""} · ${reply.is_hidden ? "скрыт" : "виден"}</small></div>
      <div class="admin-actions">
        <button class="button button-small" data-admin-action="reply:${reply.is_hidden ? "show" : "hide"}:${reply.id}">${reply.is_hidden ? "Показать" : "Скрыть"}</button>
        <button class="button button-small button-danger" data-admin-action="reply:delete:${reply.id}">Удалить</button>
      </div>
    </article>`).join("");

  const adminOnly = isAdmin ? `
    <section class="admin-panel">
      <div class="section-heading"><div><div class="eyebrow">ДОСТУП</div><h2>Пользователи и роли</h2></div></div>
      <div class="admin-list">${data.users.filter(user => user.id !== state.user.id).map(user => `
        <form class="admin-row admin-edit-form" data-user-form="${user.id}">
          <div class="admin-row-main"><strong>${escapeHtml(user.username)}</strong><small>Регистрация: ${escapeHtml(formatDate(user.created_at))}${user.is_banned ? " · заблокирован" : ""}</small></div>
          <label>Роль<select class="dialog-input" name="role"><option value="member" ${user.role === "member" ? "selected" : ""}>Участник</option><option value="moderator" ${user.role === "moderator" ? "selected" : ""}>Модератор</option><option value="admin" ${user.role === "admin" ? "selected" : ""}>Администратор</option></select></label>
          <label class="dialog-consent"><input type="checkbox" name="is_banned" ${user.is_banned ? "checked" : ""}> Заблокирован</label>
          <button class="button button-small" type="submit">Сохранить</button>
        </form>`).join("") || '<p class="empty-state">Других пользователей пока нет.</p>'}</div>
    </section>
    <section class="admin-panel">
      <div class="section-heading"><div><div class="eyebrow">СТРУКТУРА</div><h2>Разделы</h2></div></div>
      <form class="admin-create-form" data-section-create>
        <label>Название<input class="dialog-input" name="name" minlength="2" maxlength="80" required></label>
        <label>Родитель или группа<select class="dialog-input" name="location" required>
          ${data.groups.flatMap((group, index) => group.servers.length
            ? group.servers.map(server => `<option value="group:${index}:${server.number}">${escapeHtml(group.title)} · ${escapeHtml(server.name)}</option>`)
            : [`<option value="group:${index}:0">${escapeHtml(group.title)}</option>`]).join("")}
          ${data.sections.map(section => `<option value="section:${section.id}">└ ${escapeHtml(section.group_name)} · ${escapeHtml(section.name)}</option>`).join("")}
        </select></label>
        <button class="button button-primary" type="submit">Добавить раздел</button>
      </form>
      <div class="admin-list">${data.sections.map(section => `
        <form class="admin-row admin-edit-form" data-section-form="${section.id}">
          <div class="admin-row-main"><small>${escapeHtml(section.group_name)}${section.server_number ? ` · сервер №${section.server_number}` : ""} · ${escapeHtml(section.slug)}</small></div>
          <input class="dialog-input" name="name" value="${escapeHtml(section.name)}" minlength="2" maxlength="80" required>
          <label class="dialog-consent"><input type="checkbox" name="is_closed" ${section.is_closed ? "checked" : ""}> Закрыт</label>
          <button class="button button-small" type="submit">Сохранить</button>
        </form>`).join("")}</div>
    </section>
    <section class="admin-panel">
      <div class="section-heading"><div><div class="eyebrow">СООБЩЕНИЕ СООБЩЕСТВУ</div><h2>Объявления</h2></div></div>
      <form class="admin-create-form" data-announcement-create>
        <label>Заголовок<input class="dialog-input" name="title" minlength="4" maxlength="100" required></label>
        <label>Текст<textarea class="dialog-input dialog-textarea" name="body" minlength="2" maxlength="4000" required></textarea></label>
        <button class="button button-primary" type="submit">Опубликовать объявление</button>
      </form>
      <div class="admin-list">${data.announcements.map(announcement => `
        <form class="admin-row admin-announcement-form" data-announcement-form="${announcement.id}">
          <label>Заголовок<input class="dialog-input" name="title" value="${escapeHtml(announcement.title)}" minlength="4" maxlength="100" required></label>
          <label>Текст<textarea class="dialog-input dialog-textarea" name="body" minlength="2" maxlength="4000" required>${escapeHtml(announcement.body)}</textarea></label>
          <label class="dialog-consent"><input type="checkbox" name="is_active" ${announcement.is_active ? "checked" : ""}> Показывать на главной</label>
          <button class="button button-small" type="submit">Сохранить</button>
        </form>`).join("") || '<p class="empty-state">Объявлений пока нет.</p>'}</div>
    </section>
    <section class="admin-panel">
      <div class="section-heading"><div><div class="eyebrow">ИСТОРИЯ</div><h2>Журнал действий</h2></div></div>
      <div class="admin-list">${data.audit.map(entry => `
        <article class="admin-row"><div class="admin-row-main"><strong>${escapeHtml(entry.action)} · ${escapeHtml(entry.entity_type)} #${entry.entity_id ?? "—"}</strong><small>${escapeHtml(entry.actor_name || "Удалённый пользователь")} · ${escapeHtml(formatDate(entry.created_at))} · ${escapeHtml(JSON.stringify(entry.details))}</small></div></article>`).join("") || '<p class="empty-state">Действий пока нет.</p>'}</div>
    </section>` : "";

  root.innerHTML = `
    <section class="admin-panel">
      <div class="section-heading"><div><div class="eyebrow">МОДЕРАЦИЯ</div><h2>Темы</h2></div></div>
      <div class="admin-list">${topicRows || '<p class="empty-state">Тем пока нет.</p>'}</div>
    </section>
    <section class="admin-panel">
      <div class="section-heading"><div><div class="eyebrow">ОТВЕТЫ</div><h2>Сообщения</h2></div></div>
      <div class="admin-list">${replyRows || '<p class="empty-state">Ответов пока нет.</p>'}</div>
    </section>
    ${adminOnly}`;
}

async function renderAdminPage() {
  if (!state.user || !["admin", "moderator"].includes(state.user.role)) {
    showPageError(state.user ? "Доступно только администраторам и модераторам." : "Войдите в аккаунт с правами администратора или модератора.");
    return;
  }
  const root = document.querySelector("[data-admin-root]");
  let dashboardData;
  try {
    dashboardData = await requestJson(`${API_ROOT}/admin`);
    renderAdminDashboard(dashboardData);
  } catch (error) {
    showPageError(error.message);
    return;
  }

  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-admin-action]");
    if (!button) return;
    const [entity, action, id] = button.dataset.adminAction.split(":");
    if (action === "delete" && !confirm("Удалить без возможности восстановления?")) return;
    try {
      dashboardData = await requestJson(`${API_ROOT}/admin/${entity === "topic" ? "topics" : "replies"}/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action })
      });
      renderAdminDashboard(dashboardData);
    } catch (error) {
      showPageError(error.message);
    }
  });

  root.addEventListener("submit", async event => {
    const form = event.target;
    if (!form.matches("form[data-user-form], form[data-section-form], form[data-section-create], form[data-announcement-create], form[data-announcement-form]")) return;
    event.preventDefault();
    const values = new FormData(form);
    let url = "";
    let body;
    if (form.matches("[data-user-form]")) {
      url = `${API_ROOT}/admin/users/${form.dataset.userForm}`;
      body = { role: values.get("role"), is_banned: values.get("is_banned") === "on" };
    } else if (form.matches("[data-section-form]")) {
      url = `${API_ROOT}/admin/sections/${form.dataset.sectionForm}`;
      body = { name: values.get("name"), is_closed: values.get("is_closed") === "on" };
    } else if (form.matches("[data-section-create]")) {
      url = `${API_ROOT}/admin/sections`;
      const [type, first, second] = values.get("location").split(":");
      body = type === "group"
        ? { name: values.get("name"), group_name: dashboardData.groups[Number(first)].title, server_number: Number(second) || null }
        : { name: values.get("name"), parent_id: Number(first) };
    } else if (form.matches("[data-announcement-create]")) {
      url = `${API_ROOT}/admin/announcements`;
      body = { title: values.get("title"), body: values.get("body") };
    } else {
      url = `${API_ROOT}/admin/announcements/${form.dataset.announcementForm}`;
      body = { title: values.get("title"), body: values.get("body"), is_active: values.get("is_active") === "on" };
    }
    try {
      dashboardData = await requestJson(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      renderAdminDashboard(dashboardData);
    } catch (error) {
      showPageError(error.message);
    }
  });
}

async function initialize() {
  renderSharedLayout();
  applySavedTheme();
  renderAuthActions();
  setupDialogActions();
  setupAuthForm();
  setupCreateForm();
  if (document.querySelector("[data-reply-form]")) setupReplyForm();

  try {
    const account = await requestJson("/api/auth/me");
    state.user = account.user;
    renderAuthActions();
    state.overview = await requestJson(API_ROOT);
    populateCategoryOptions();

    if (document.body.dataset.page === "home") {
      renderHome(state.overview);
    } else if (document.body.dataset.page === "forum") {
      await renderForum();
    } else if (document.body.dataset.page === "topic") {
      const id = Number(new URLSearchParams(location.search).get("id"));
      const topic = await requestJson(`${API_ROOT}/topics/${id}`);
      renderTopic(topic);
    } else if (document.body.dataset.page === "admin") {
      await renderAdminPage();
    }
  } catch (error) {
    showPageError(error.message);
  }
}

initialize();

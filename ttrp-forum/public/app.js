"use strict";

const state = {
  categories: [],
  topics: [],
  selectedCategory: "",
  view: "home",
  search: "",
  totalTopics: 0,
  hasMore: false,
  requestId: 0,
  searchTimer: null,
  user: null,
  authMode: "login",
  topicComposerMode: "topic",
  topicDialogId: null
};

const elements = {
  hero: document.querySelector(".hero"),
  forumSection: document.querySelector(".forum-section"),
  categoryView: document.getElementById("category-view"),
  communityStrip: document.getElementById("community-strip"),
  categoryList: document.getElementById("category-list"),
  topicList: document.getElementById("topic-list"),
  categoryTitle: document.getElementById("category-page-title"),
  categoryDescription: document.getElementById("category-page-description"),
  categoryBreadcrumb: document.getElementById("category-breadcrumb-name"),
  categoryTopicList: document.getElementById("category-topic-list"),
  categoryEmptyState: document.getElementById("category-empty-state"),
  categoryCountLabel: document.getElementById("category-count-label"),
  categoryPageSummary: document.getElementById("category-page-summary"),
  categoryMore: document.getElementById("category-more"),
  categorySearchInput: document.getElementById("category-search-input"),
  categoryNewTopic: document.getElementById("category-new-topic"),
  supportContactNote: document.getElementById("support-contact-note"),
  topicCount: document.getElementById("topic-count-label"),
  activeCategory: document.getElementById("active-category-label"),
  emptyState: document.getElementById("empty-state"),
  authDialog: document.getElementById("auth-dialog"),
  authForm: document.getElementById("auth-form"),
  authError: document.getElementById("auth-error"),
  authEmail: document.getElementById("auth-email"),
  authStaticId: document.getElementById("auth-static-id"),
  authServerList: document.getElementById("auth-server-list"),
  authRulesConsent: document.getElementById("auth-accepted-rules"),
  authPassword: document.getElementById("auth-password"),
  authPasswordToggle: document.getElementById("auth-password-toggle"),
  authPasswordStrength: document.getElementById("password-strength"),
  authPasswordStrengthFill: document.getElementById("password-strength-fill"),
  authPasswordHint: document.getElementById("password-hint"),
  authUsernameHint: document.getElementById("username-hint"),
  authSubmit: document.getElementById("auth-submit"),
  authSwitch: document.getElementById("auth-switch"),
  newTopicDialog: document.getElementById("new-topic-dialog"),
  newTopicForm: document.getElementById("new-topic-form"),
  topicError: document.getElementById("topic-error"),
  topicModalKicker: document.getElementById("topic-modal-kicker"),
  topicModalTitle: document.getElementById("topic-modal-title"),
  topicModalDescription: document.getElementById("topic-modal-description"),
  topicCategory: document.getElementById("topic-category"),
  topicCategoryLabel: document.getElementById("topic-category-label"),
  topicTitle: document.getElementById("topic-title"),
  topicBody: document.getElementById("topic-body"),
  topicEditor: document.getElementById("topic-body-editor"),
  topicSubmit: document.getElementById("topic-submit"),
  topicDialog: document.getElementById("topic-dialog"),
  topicDetail: document.getElementById("topic-detail"),
  toast: document.getElementById("toast")
};

const messageFormats = {
  heading: { command: "formatBlock", value: "h3" },
  bold: { command: "bold" },
  italic: { command: "italic" },
  underline: { command: "underline" },
  red: { command: "foreColor", value: "#e26053" },
  orderedList: { command: "insertOrderedList" },
  unorderedList: { command: "insertUnorderedList" },
  undo: { command: "undo" },
  redo: { command: "redo" },
  clear: { command: "removeFormat" }
};

const topicTemplates = {
  news: '<h3>1. Информация о новости</h3><ol><li>Заголовок новости:</li><li>Дата публикации:</li><li>Подробности:</li></ol>',
  community: '<h3>1. Тема обсуждения</h3><ol><li>О чём хотите поговорить?</li><li>Ваше мнение:</li><li>Вопрос к участникам:</li></ol>',
  rules: '<h3>1. Предложение по правилам</h3><ol><li>Раздел и номер пункта:</li><li>Текущая формулировка:</li><li>Предлагаемое изменение:</li><li>Причина изменения:</li></ol>',
  support: '<h3>1. Информация об обращении</h3><ol><li>Ваш игровой никнейм:</li><li>Тема обращения:</li><li>Подробное описание ситуации:</li><li>Дата и время:</li><li>Доказательства (ссылки):</li></ol>',
  ideas: '<h3>1. Суть предложения</h3><ol><li>Ваша идея:</li><li>Какую проблему решает:</li><li>Почему это улучшит игру:</li></ol>'
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function renderMessageBody(value) {
  return escapeHtml(value)
    .replace(/\[h\]([\s\S]*?)\[\/h\]/gi, '<h3 class="message-section-heading">$1</h3>')
    .replace(/\[b\]([\s\S]*?)\[\/b\]/gi, "<strong>$1</strong>")
    .replace(/\[i\]([\s\S]*?)\[\/i\]/gi, "<em>$1</em>")
    .replace(/\[u\]([\s\S]*?)\[\/u\]/gi, "<u>$1</u>")
    .replace(/\[red\]([\s\S]*?)\[\/red\]/gi, '<span class="message-red">$1</span>');
}

function isRedMessageElement(element) {
  const color = `${element.getAttribute("color") || ""}${element.style.color || ""}`
    .replace(/\s/g, "")
    .toLowerCase();
  return element.classList.contains("message-red")
    || ["#e26053", "#ff8875", "rgb(226,96,83)", "rgb(255,136,117)"].includes(color);
}

function serializeMessageNodes(nodes) {
  return Array.from(nodes, serializeMessageNode).join("");
}

function serializeMessageNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.nodeValue.replace(/\u00a0/g, " ");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  const tagName = node.tagName.toLowerCase();
  if (tagName === "br") {
    return "\n";
  }
  if (tagName === "ol" || tagName === "ul") {
    const items = Array.from(node.children).filter(child => child.tagName.toLowerCase() === "li");
    return `${items.map((item, index) => {
      const marker = tagName === "ol" ? `${index + 1}.` : "•";
      return `${marker} ${serializeMessageNodes(item.childNodes).trim()}`;
    }).join("\n")}\n`;
  }

  const content = serializeMessageNodes(node.childNodes);
  if (tagName === "b" || tagName === "strong") {
    return `[b]${content}[/b]`;
  }
  if (tagName === "i" || tagName === "em") {
    return `[i]${content}[/i]`;
  }
  if (tagName === "u") {
    return `[u]${content}[/u]`;
  }
  if (/^h[1-6]$/.test(tagName)) {
    return `[h]${content}[/h]\n`;
  }
  if ((tagName === "span" || tagName === "font") && isRedMessageElement(node)) {
    return `[red]${content}[/red]`;
  }
  if (tagName === "div" || tagName === "p" || tagName === "blockquote") {
    return `${content}\n`;
  }
  return content;
}

function serializeMessageEditor(editor) {
  return serializeMessageNodes(editor.childNodes)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function syncMessageEditor(form) {
  const editor = form.querySelector("[data-message-editor-input]");
  const bodyField = form.querySelector("[data-message-body]");
  bodyField.value = serializeMessageEditor(editor);
  return bodyField.value;
}

function applyMessageFormatting(editor, format) {
  const formatting = messageFormats[format];
  if (formatting) {
    editor.focus();
    document.execCommand(formatting.command, false, formatting.value);
    editor.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function renderMessagePreview(editor) {
  const preview = editor.closest(".message-editor").querySelector("[data-message-preview]");
  const message = serializeMessageEditor(editor);
  if (!message) {
    preview.textContent = "Здесь появится оформление сообщения.";
    preview.classList.add("is-empty");
    return;
  }
  preview.innerHTML = renderMessageBody(message);
  preview.classList.remove("is-empty");
}

function updateTopicTemplate(categorySlug) {
  const editor = elements.topicEditor;
  const current = serializeMessageEditor(editor);
  const previousTemplate = editor.dataset.templateValue || "";
  const template = topicTemplates[categorySlug] || topicTemplates.community;
  if (!current || (previousTemplate && current === previousTemplate)) {
    editor.innerHTML = template;
    editor.dataset.templateValue = serializeMessageEditor(editor);
  } else {
    editor.dataset.templateValue = "";
  }
  renderMessagePreview(editor);
}

function renderMessagePost(post, number) {
  const isOfficial = post.author_name === "Команда TTRP";
  const isDraft = post.author_name === "Черновик";
  const role = isOfficial ? "Команда проекта" : isDraft ? "Заготовка" : "Участник форума";
  return `
    <article class="message-post">
      <aside class="message-author-card">
        <span class="message-author-avatar ${isOfficial ? "is-official" : ""}">${escapeHtml(post.author_name.slice(0, 1).toUpperCase())}</span>
        <strong class="message-author-name">${escapeHtml(post.author_name)}</strong>
        <span class="message-author-role ${isDraft ? "is-draft" : ""}">${role}</span>
      </aside>
      <div class="message-post-content">
        <div class="message-post-meta">
          <time datetime="${escapeHtml(post.created_at)}">${escapeHtml(formatShortDate(post.created_at))}</time>
          <span>#${number}</span>
        </div>
        <div class="message-post-body">${renderMessageBody(post.body)}</div>
      </div>
    </article>
  `;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "недавно";
  }
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function formatShortDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "недавно";
  }
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(date);
}

function replyLabel(count) {
  const remainder100 = count % 100;
  if (remainder100 >= 11 && remainder100 <= 14) {
    return "ответов";
  }
  const remainder10 = count % 10;
  if (remainder10 === 1) {
    return "ответ";
  }
  return remainder10 >= 2 && remainder10 <= 4 ? "ответа" : "ответов";
}

function topicLabel(count) {
  const remainder100 = count % 100;
  if (remainder100 >= 11 && remainder100 <= 14) {
    return "тем";
  }
  const remainder10 = count % 10;
  if (remainder10 === 1) {
    return "тема";
  }
  return remainder10 >= 2 && remainder10 <= 4 ? "темы" : "тем";
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Сервер вернул некорректный ответ.");
  }
  if (!response.ok) {
    throw new Error(payload.error || "Не удалось выполнить запрос.");
  }
  return payload;
}

function notify(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.clearTimeout(notify.timeout);
  notify.timeout = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 3200);
}

function updateUser() {
  const isLoggedIn = Boolean(state.user);
  document.getElementById("login-open").classList.toggle("is-hidden", isLoggedIn);
  document.getElementById("register-open").classList.toggle("is-hidden", isLoggedIn);
  document.getElementById("user-menu").classList.toggle("is-hidden", !isLoggedIn);
  if (isLoggedIn) {
    document.getElementById("user-name").textContent = state.user.username;
    document.getElementById("user-avatar").textContent = state.user.username.slice(0, 1).toUpperCase();
  }
}

function renderCategories() {
  const activeCategory = state.categories.find(category => category.slug === state.selectedCategory);
  elements.activeCategory.textContent = activeCategory ? activeCategory.name : "Все разделы";
  document.getElementById("category-count").textContent = String(state.categories.length).padStart(2, "0");
  document.getElementById("all-topic-count").textContent = state.categories.reduce((sum, item) => sum + item.topic_count, 0);
  elements.categoryList.innerHTML = state.categories.map(category => `
    <button class="category-link ${state.selectedCategory === category.slug ? "is-selected" : ""}" type="button" data-category="${escapeHtml(category.slug)}">
      <span class="category-icon">${escapeHtml(category.icon)}</span>
      <span class="category-name">${escapeHtml(category.name)}</span>
      <span class="category-total">${category.topic_count}</span>
    </button>
  `).join("");
  document.querySelectorAll(".category-link[data-category='']").forEach(button => {
    button.classList.toggle("is-selected", !state.selectedCategory);
  });
  document.getElementById("topic-category").innerHTML = state.categories.map(category => `
    <option value="${escapeHtml(category.slug)}">${escapeHtml(category.name)}</option>
  `).join("");
}

function renderTopics() {
  elements.topicList.classList.toggle("is-hidden", state.topics.length === 0);
  elements.emptyState.classList.toggle("is-hidden", state.topics.length > 0);
  const shown = state.topics.length;
  const shownLabel = shown % 10 === 1 && shown % 100 !== 11
    ? "тема"
    : shown % 10 >= 2 && shown % 10 <= 4 && (shown % 100 < 12 || shown % 100 > 14)
      ? "темы"
      : "тем";
  elements.topicCount.textContent = `${shown} из ${state.totalTopics} ${shownLabel}`;
  document.getElementById("show-all").classList.toggle("is-hidden", !state.hasMore);
  elements.topicList.innerHTML = state.topics.map(topic => {
    const isOfficial = topic.author_name === "Команда TTRP";
    const isDraft = topic.author_name === "Черновик";
    const initials = topic.author_name.slice(0, 1).toUpperCase();
    const opensRulesSection = state.view === "home" && topic.category_slug === "rules";
    return `
      <article class="topic-card ${topic.is_pinned ? "is-pinned" : ""}" data-topic-id="${topic.id}" data-topic-category="${escapeHtml(topic.category_slug)}" tabindex="0" role="button" aria-label="${opensRulesSection ? "Открыть раздел" : "Открыть тему"}: ${escapeHtml(opensRulesSection ? topic.category_name : topic.title)}">
        <div class="topic-avatar ${isOfficial ? "is-official" : ""}">${escapeHtml(initials)}</div>
        <div class="topic-main">
          <div class="topic-title-line">
            <span class="topic-title">${escapeHtml(topic.title)}</span>
            ${topic.is_pinned ? '<span class="pin-label" aria-label="Закреплено">◆</span>' : ""}
            ${isDraft ? '<span class="category-draft-label">ЗАГОТОВКА</span>' : ""}
          </div>
          <div class="topic-meta">
            <span>${escapeHtml(topic.author_name)}</span><span class="meta-dot">·</span>
            <span>${escapeHtml(formatDate(topic.created_at))}</span><span class="meta-dot">·</span>
            <span class="meta-category">${escapeHtml(topic.category_name)}</span>
          </div>
        </div>
        <div class="topic-last"><span class="reply-count">${topic.reply_count}</span><small>${replyLabel(topic.reply_count)}</small></div>
      </article>
    `;
  }).join("");
}

function renderCategoryTopics() {
  const hasTopics = state.topics.length > 0;
  elements.categoryTopicList.classList.toggle("is-hidden", !hasTopics);
  elements.categoryEmptyState.classList.toggle("is-hidden", hasTopics);
  elements.categoryCountLabel.textContent = `· ${state.totalTopics} ${topicLabel(state.totalTopics)}`;
  elements.categoryPageSummary.textContent = `Показано ${state.topics.length} из ${state.totalTopics}`;
  elements.categoryMore.classList.toggle("is-hidden", !state.hasMore);
  elements.categoryTopicList.innerHTML = state.topics.map(topic => {
    const isOfficial = topic.author_name === "Команда TTRP";
    const isDraft = topic.author_name === "Черновик";
    return `
      <article class="category-topic-row ${topic.is_pinned ? "is-pinned" : ""}" data-topic-id="${topic.id}" tabindex="0" role="button" aria-label="Открыть тему: ${escapeHtml(topic.title)}">
        <div class="category-topic-main">
          <div class="category-topic-avatar ${isOfficial ? "is-official" : ""}">${escapeHtml(topic.author_name.slice(0, 1).toUpperCase())}</div>
          <div class="category-topic-copy">
            <div class="category-topic-title-line">
              <span class="category-topic-title">${escapeHtml(topic.title)}</span>
              ${topic.is_pinned ? '<span class="category-pin-label">ВАЖНО</span>' : isDraft ? '<span class="category-draft-label">ЗАГОТОВКА</span>' : ""}
            </div>
            <div class="category-topic-meta"><span>${escapeHtml(topic.author_name)}</span><span aria-hidden="true">·</span><time>${escapeHtml(formatShortDate(topic.created_at))}</time></div>
          </div>
        </div>
        <div class="category-topic-replies"><strong>${topic.reply_count}</strong><span>${replyLabel(topic.reply_count)}</span></div>
        <div class="category-topic-last"><time>${escapeHtml(formatShortDate(topic.last_activity_at || topic.created_at))}</time><span>${escapeHtml(topic.last_activity_author || topic.author_name)}</span></div>
      </article>
    `;
  }).join("");
}

function renderStats(stats) {
  document.getElementById("stat-topics").textContent = stats.topics.toLocaleString("ru-RU");
  document.getElementById("stat-replies").textContent = stats.replies.toLocaleString("ru-RU");
  document.getElementById("stat-members").textContent = stats.members.toLocaleString("ru-RU");
}

async function loadForum({ append = false } = {}) {
  const requestId = ++state.requestId;
  const query = new URLSearchParams();
  if (state.selectedCategory) {
    query.set("category", state.selectedCategory);
  }
  if (state.search) {
    query.set("q", state.search);
  }
  const offset = append ? state.topics.length : 0;
  if (offset) {
    query.set("offset", String(offset));
  }
  const forum = await request(`/api/forum?${query}`);
  if (requestId !== state.requestId) {
    return;
  }
  state.categories = forum.categories;
  state.topics = append ? [...state.topics, ...forum.topics] : forum.topics;
  state.totalTopics = forum.totalTopics;
  state.hasMore = forum.hasMore;
  renderCategories();
  renderTopics();
  renderStats(forum.stats);
}

async function refreshForum() {
  try {
    await loadForum();
    if (state.view === "category") {
      renderCategoryTopics();
    }
  } catch (error) {
    notify(error.message);
  }
}

function setPageView(view) {
  state.view = view;
  const showCategory = view === "category";
  elements.hero.classList.toggle("is-hidden", showCategory);
  elements.forumSection.classList.toggle("is-hidden", showCategory);
  elements.communityStrip.classList.toggle("is-hidden", showCategory);
  elements.categoryView.classList.toggle("is-hidden", !showCategory);
  document.querySelectorAll(".main-nav .nav-link").forEach(link => {
    const isHomeLink = view === "home" && link.hasAttribute("data-home-link");
    const isCategoryLink = showCategory && link.dataset.categoryLink === state.selectedCategory;
    link.classList.toggle("is-active", isHomeLink || isCategoryLink);
  });
}

async function openCategory(slug, { push = true, scroll = true } = {}) {
  const category = state.categories.find(item => item.slug === slug);
  if (!category) {
    notify("Раздел не найден.");
    return;
  }
  state.selectedCategory = category.slug;
  state.search = "";
  elements.categorySearchInput.value = "";
  elements.categoryTitle.textContent = category.name;
  elements.categoryDescription.textContent = category.description;
  elements.categoryBreadcrumb.textContent = category.name;
  const isSupport = category.slug === "support";
  elements.supportContactNote.classList.toggle("is-hidden", !isSupport);
  elements.categoryNewTopic.innerHTML = isSupport
    ? 'Написать команде <span aria-hidden="true">↗</span>'
    : 'Новая тема <span aria-hidden="true">＋</span>';
  elements.categoryTopicList.innerHTML = '<div class="loading-state"><span class="loader"></span> Загружаем темы…</div>';
  elements.categoryTopicList.classList.remove("is-hidden");
  elements.categoryEmptyState.classList.add("is-hidden");
  setPageView("category");
  document.title = `${category.name} — Форум TTRP-Тула`;
  if (push && window.location.hash !== `#section/${category.slug}`) {
    window.history.pushState({ view: "category", slug: category.slug }, "", `#section/${category.slug}`);
  }
  renderCategories();
  if (scroll) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  try {
    await loadForum();
    renderCategoryTopics();
  } catch (error) {
    notify(error.message);
  }
}

function showHome({ push = true, scroll = true } = {}) {
  state.selectedCategory = "";
  state.search = "";
  document.getElementById("search-input").value = "";
  elements.categorySearchInput.value = "";
  setPageView("home");
  document.title = "Форум TTRP-Тула";
  if (push && window.location.hash !== "#forum") {
    window.history.pushState({ view: "home" }, "", "#forum");
  }
  renderCategories();
  if (scroll) {
    document.getElementById("forum").scrollIntoView({ behavior: "smooth" });
  }
  refreshForum();
}

function openNewTopic({ supportRequest = false } = {}) {
  if (!requireLogin()) {
    return;
  }
  elements.topicError.textContent = "";
  state.topicComposerMode = supportRequest ? "support" : "topic";
  elements.topicModalKicker.textContent = supportRequest ? "ПУБЛИЧНОЕ ОБРАЩЕНИЕ" : "НАЧНИ ОБСУЖДЕНИЕ";
  elements.topicModalTitle.textContent = supportRequest ? "Обращение к команде" : "Новая тема";
  elements.topicModalDescription.textContent = supportRequest
    ? "Опишите вопрос администраторам и лидерам проекта. Тема будет видна всем участникам форума."
    : "Выбери раздел и расскажи, что думаешь.";
  elements.topicCategoryLabel.classList.toggle("is-hidden", supportRequest);
  elements.topicCategory.classList.toggle("is-hidden", supportRequest);
  elements.topicCategory.value = supportRequest ? "support" : state.selectedCategory || elements.topicCategory.value;
  elements.topicTitle.placeholder = supportRequest ? "Кратко опишите вопрос или обращение" : "О чём поговорим?";
  elements.topicEditor.dataset.placeholder = supportRequest
    ? "Опишите обращение подробно…"
    : "Напишите текст темы…";
  elements.topicSubmit.innerHTML = supportRequest
    ? 'Опубликовать обращение <span aria-hidden="true">↗</span>'
    : 'Опубликовать тему <span aria-hidden="true">↗</span>';
  updateTopicTemplate(elements.topicCategory.value);
  elements.newTopicDialog.showModal();
}

function setAuthMode(mode) {
  state.authMode = mode;
  const registering = mode === "register";
  elements.authForm.classList.toggle("is-registering", registering);
  document.getElementById("auth-email-row").classList.toggle("is-hidden", !registering);
  document.getElementById("auth-server-row").classList.toggle("is-hidden", !registering);
  document.getElementById("auth-static-id-row").classList.toggle("is-hidden", !registering);
  document.getElementById("auth-consent-row").classList.toggle("is-hidden", !registering);
  elements.authUsernameHint.classList.toggle("is-hidden", !registering);
  elements.authPasswordStrength.classList.toggle("is-hidden", !registering);
  elements.authPasswordHint.classList.toggle("is-hidden", !registering);
  elements.authEmail.required = registering;
  elements.authStaticId.required = registering;
  elements.authRulesConsent.required = registering;
  if (!registering) {
    elements.authEmail.value = "";
    elements.authStaticId.value = "";
    elements.authServerList.querySelectorAll("input").forEach(input => { input.checked = false; });
    elements.authRulesConsent.checked = false;
  }
  document.getElementById("auth-title").textContent = registering ? "Регистрация" : "Вход";
  document.getElementById("auth-description").textContent = registering
    ? "Создайте аккаунт сообщества TTRP-Тула."
    : "Войдите, чтобы продолжить общение.";
  document.getElementById("auth-description").classList.toggle("is-hidden", registering);
  elements.authSubmit.innerHTML = registering
    ? 'Зарегистрироваться <span aria-hidden="true">↗</span>'
    : 'Войти в аккаунт <span aria-hidden="true">↗</span>';
  elements.authPassword.autocomplete = registering ? "new-password" : "current-password";
  elements.authPassword.minLength = registering ? 10 : 1;
  elements.authSwitch.innerHTML = registering
    ? 'Уже есть аккаунт? <strong>Войти</strong>'
    : 'Нет аккаунта? <strong>Зарегистрироваться</strong>';
  elements.authPassword.type = "password";
  elements.authPasswordToggle.textContent = "Показать";
  elements.authPasswordToggle.setAttribute("aria-pressed", "false");
  updatePasswordStrength();
  elements.authError.textContent = "";
}

function updatePasswordStrength() {
  const password = elements.authPassword.value;
  const score = [
    password.length >= 10,
    /[a-zа-яё]/i.test(password) && /[A-ZА-ЯЁ]/.test(password),
    /\d/.test(password),
    /[^a-zа-яё0-9]/i.test(password)
  ].filter(Boolean).length;
  elements.authPasswordStrength.dataset.strength = String(score);
  elements.authPasswordStrength.setAttribute("aria-valuenow", String(score));
  elements.authPasswordStrengthFill.style.width = `${score * 25}%`;
}

function openAuth(mode = "login") {
  setAuthMode(mode);
  elements.authDialog.showModal();
  window.setTimeout(() => document.getElementById("auth-username").focus(), 0);
}

function requireLogin() {
  if (!state.user) {
    openAuth("login");
    return false;
  }
  return true;
}

async function openTopic(topicId) {
  const topic = await request(`/api/topics/${topicId}`);
  state.topicDialogId = topic.id;
  const replies = topic.replies.length
    ? topic.replies.map((reply, index) => renderMessagePost(reply, index + 2)).join("")
    : '<p class="form-hint">Пока нет ответов. Начните обсуждение.</p>';

  elements.topicDetail.innerHTML = `
    <button class="modal-close" type="button" data-close-dialog aria-label="Закрыть">×</button>
    <div class="topic-detail-category">${escapeHtml(topic.category_name)}</div>
    <h2>${escapeHtml(topic.title)}</h2>
    ${renderMessagePost(topic, 1)}
    <h3 class="replies-heading">Ответы (${topic.replies.length})</h3>
    <div class="replies-list">${replies}</div>
    ${state.user ? `
      <form class="reply-form" id="reply-form">
        <label class="form-label" id="reply-body-label">Ваш ответ</label>
        <div class="message-editor">
          <div class="message-format-toolbar" role="toolbar" aria-label="Форматирование ответа">
            <button type="button" class="message-format-button" data-message-format="heading" title="Добавить заголовок раздела">Заголовок</button>
            <button type="button" class="message-format-button" data-message-format="bold" title="Выделить текст жирным"><strong>Жирный</strong></button>
            <button type="button" class="message-format-button" data-message-format="italic" title="Выделить текст курсивом"><em>Курсив</em></button>
            <button type="button" class="message-format-button" data-message-format="underline" title="Подчеркнуть текст"><u>Подчёркнутый</u></button>
            <button type="button" class="message-format-button message-format-red" data-message-format="red" title="Выделить текст цветом">Цвет</button>
            <button type="button" class="message-format-button" data-message-format="orderedList" title="Нумерованный список">1. Список</button>
            <button type="button" class="message-format-button" data-message-format="unorderedList" title="Маркированный список">• Список</button>
            <button type="button" class="message-format-button" data-message-format="undo" title="Отменить действие">↶</button>
            <button type="button" class="message-format-button" data-message-format="redo" title="Повторить действие">↷</button>
          </div>
          <div class="form-input form-textarea message-editor-input" id="reply-body-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="reply-body-label" data-message-editor-input data-placeholder="Напишите ответ…"></div>
          <textarea class="message-editor-value" id="reply-body" name="body" data-message-body aria-hidden="true" tabindex="-1"></textarea>
          <div class="message-preview-panel">
            <span class="message-preview-label">Предпросмотр</span>
            <div class="message-preview is-empty" data-message-preview>Здесь появится оформление ответа.</div>
          </div>
        </div>
        <p class="form-error" id="reply-error" aria-live="polite"></p>
        <button class="button button-gold" type="submit">Отправить ответ <span aria-hidden="true">↗</span></button>
      </form>
    ` : '<p class="signin-prompt">Чтобы ответить, <button class="text-link" type="button" data-open-login>войдите в аккаунт</button>.</p>'}
  `;
  if (!elements.topicDialog.open) {
    elements.topicDialog.showModal();
  }
}

async function activateTopic(topicId) {
  const topic = state.topics.find(item => String(item.id) === String(topicId));
  if (state.view === "home" && topic && topic.category_slug === "rules") {
    await openCategory("rules");
    return;
  }
  await openTopic(topicId);
}

function closeDialog(dialog) {
  if (dialog.open) {
    dialog.close();
  }
}

document.getElementById("login-open").addEventListener("click", () => openAuth("login"));
document.getElementById("register-open").addEventListener("click", () => openAuth("register"));
document.getElementById("hero-register").addEventListener("click", () => openAuth("register"));
document.getElementById("new-topic-open").addEventListener("click", openNewTopic);
elements.categoryNewTopic.addEventListener("click", () => {
  openNewTopic({ supportRequest: state.selectedCategory === "support" });
});

document.getElementById("auth-switch").addEventListener("click", () => {
  setAuthMode(state.authMode === "login" ? "register" : "login");
});

elements.authPasswordToggle.addEventListener("click", () => {
  const showPassword = elements.authPassword.type === "password";
  elements.authPassword.type = showPassword ? "text" : "password";
  elements.authPasswordToggle.textContent = showPassword ? "Скрыть" : "Показать";
  elements.authPasswordToggle.setAttribute("aria-pressed", String(showPassword));
});

elements.authPassword.addEventListener("input", updatePasswordStrength);
elements.authStaticId.addEventListener("input", () => {
  const digits = elements.authStaticId.value.replace(/\D/g, "").slice(0, 6);
  elements.authStaticId.value = digits.length > 3
    ? `${digits.slice(0, 3)}-${digits.slice(3)}`
    : digits;
});

document.getElementById("logout-button").addEventListener("click", async () => {
  try {
    await request("/api/auth/logout", { method: "POST", body: "{}" });
    state.user = null;
    updateUser();
    await loadForum();
    notify("Вы вышли из аккаунта.");
  } catch (error) {
    notify(error.message);
  }
});

elements.authForm.addEventListener("submit", async event => {
  event.preventDefault();
  elements.authError.textContent = "";
  const formData = new FormData(elements.authForm);
  const registering = state.authMode === "register";
  const endpoint = registering ? "/api/auth/register" : "/api/auth/login";
  const credentials = {
    username: formData.get("username"),
    password: formData.get("password")
  };
  if (registering) {
    credentials.email = formData.get("email");
    credentials.servers = formData.getAll("server").map(Number).filter(Number.isInteger);
    credentials.staticId = formData.get("staticId");
    credentials.acceptedRules = elements.authRulesConsent.checked;
    if (!credentials.servers.length) {
      elements.authError.textContent = "Выберите хотя бы один сервер.";
      return;
    }
    if (!/^\d{3}-\d{3}$/.test(credentials.staticId)) {
      elements.authError.textContent = "Введите статический ID в формате 123-456.";
      return;
    }
  }
  try {
    const result = await request(endpoint, {
      method: "POST",
      body: JSON.stringify(credentials)
    });
    state.user = result.user;
    updateUser();
    elements.authForm.reset();
    elements.authPassword.type = "password";
    elements.authPasswordToggle.textContent = "Показать";
    elements.authPasswordToggle.setAttribute("aria-pressed", "false");
    updatePasswordStrength();
    closeDialog(elements.authDialog);
    await loadForum();
    notify(registering ? "Добро пожаловать в TTRP-Тула!" : "Вы вошли в аккаунт.");
  } catch (error) {
    elements.authError.textContent = error.message;
  }
});

elements.newTopicForm.addEventListener("submit", async event => {
  event.preventDefault();
  elements.topicError.textContent = "";
  const body = syncMessageEditor(elements.newTopicForm);
  if (body.length < 20 || body.length > 4000) {
    elements.topicError.textContent = "Сообщение должно содержать от 20 до 4000 символов.";
    return;
  }
  const formData = new FormData(elements.newTopicForm);
  const supportRequest = state.topicComposerMode === "support";
  const submittedCategory = supportRequest ? "support" : String(formData.get("category"));
  const wasCategoryView = state.view === "category";
  try {
    const topic = await request("/api/topics", {
      method: "POST",
      body: JSON.stringify({
        category: submittedCategory,
        title: formData.get("title"),
        body: formData.get("body")
      })
    });
    elements.newTopicForm.reset();
    elements.topicEditor.innerHTML = "";
    elements.topicEditor.dataset.templateValue = "";
    renderMessagePreview(elements.topicEditor);
    closeDialog(elements.newTopicDialog);
    if (wasCategoryView && submittedCategory !== state.selectedCategory) {
      await openCategory(submittedCategory);
    } else {
      if (!wasCategoryView) {
        state.selectedCategory = "";
      }
      state.search = "";
      document.getElementById("search-input").value = "";
      elements.categorySearchInput.value = "";
      await loadForum();
      if (state.view === "category") {
        renderCategoryTopics();
      }
    }
    await openTopic(topic.id);
    notify(supportRequest ? "Обращение опубликовано в разделе «Поддержка»." : "Тема опубликована.");
  } catch (error) {
    elements.topicError.textContent = error.message;
  }
});

document.getElementById("search-form").addEventListener("submit", event => {
  event.preventDefault();
  state.search = document.getElementById("search-input").value.trim();
  refreshForum();
});

document.getElementById("search-input").addEventListener("input", event => {
  state.search = event.target.value.trim();
  window.clearTimeout(state.searchTimer);
  state.searchTimer = window.setTimeout(refreshForum, 220);
});

document.getElementById("category-search-form").addEventListener("submit", event => {
  event.preventDefault();
  state.search = elements.categorySearchInput.value.trim();
  refreshForum();
});

elements.categorySearchInput.addEventListener("input", event => {
  state.search = event.target.value.trim();
  window.clearTimeout(state.searchTimer);
  state.searchTimer = window.setTimeout(refreshForum, 220);
});

document.getElementById("clear-filters").addEventListener("click", () => {
  showHome();
});

document.getElementById("show-all").addEventListener("click", () => {
  loadForum({ append: true }).catch(error => notify(error.message));
});

elements.categoryMore.addEventListener("click", () => {
  loadForum({ append: true })
    .then(renderCategoryTopics)
    .catch(error => notify(error.message));
});

elements.topicCategory.addEventListener("change", () => {
  updateTopicTemplate(elements.topicCategory.value);
});

document.addEventListener("input", event => {
  if (event.target.matches("[data-message-editor-input]")) {
    renderMessagePreview(event.target);
  }
});

document.addEventListener("mousedown", event => {
  if (event.target.closest("[data-message-format]")) {
    event.preventDefault();
  }
});

document.addEventListener("paste", event => {
  const editor = event.target.closest("[data-message-editor-input]");
  if (!editor) {
    return;
  }
  event.preventDefault();
  const text = event.clipboardData ? event.clipboardData.getData("text/plain") : "";
  document.execCommand("insertText", false, text);
  editor.dispatchEvent(new Event("input", { bubbles: true }));
});

document.addEventListener("click", async event => {
  const formatButton = event.target.closest("[data-message-format]");
  if (formatButton) {
    const editor = formatButton.closest(".message-editor").querySelector("[data-message-editor-input]");
    applyMessageFormatting(editor, formatButton.dataset.messageFormat);
    return;
  }

  const closeButton = event.target.closest("[data-close-dialog]");
  if (closeButton) {
    closeDialog(closeButton.closest("dialog"));
    return;
  }

  if (event.target.closest("[data-open-login]")) {
    closeDialog(elements.topicDialog);
    openAuth("login");
    return;
  }

  if (event.target.closest("[data-home-link]")) {
    event.preventDefault();
    showHome();
    return;
  }

  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton) {
    const categorySlug = categoryButton.dataset.category || "";
    if (categorySlug) {
      await openCategory(categorySlug);
    } else {
      showHome();
    }
    return;
  }

  const categoryLink = event.target.closest("[data-category-link]");
  if (categoryLink) {
    await openCategory(categoryLink.dataset.categoryLink);
    return;
  }

  const topicCard = event.target.closest("[data-topic-id]");
  if (topicCard) {
    try {
      await activateTopic(topicCard.dataset.topicId);
    } catch (error) {
      notify(error.message);
    }
  }
});

window.addEventListener("popstate", () => {
  const route = window.location.hash.match(/^#section\/([a-z0-9-]+)$/);
  if (route) {
    openCategory(route[1], { push: false, scroll: false });
  } else {
    showHome({ push: false, scroll: false });
  }
});

document.addEventListener("keydown", async event => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-topic-id]")) {
    event.preventDefault();
    try {
      await activateTopic(event.target.dataset.topicId);
    } catch (error) {
      notify(error.message);
    }
  }
});

document.addEventListener("submit", async event => {
  if (event.target.id !== "reply-form") {
    return;
  }
  event.preventDefault();
  const errorElement = document.getElementById("reply-error");
  errorElement.textContent = "";
  const body = syncMessageEditor(event.target);
  if (body.length < 2 || body.length > 3000) {
    errorElement.textContent = "Ответ должен содержать от 2 до 3000 символов.";
    return;
  }
  const formData = new FormData(event.target);
  try {
    await request(`/api/topics/${state.topicDialogId}/replies`, {
      method: "POST",
      body: JSON.stringify({ body: formData.get("body") })
    });
    await openTopic(state.topicDialogId);
    notify("Ответ опубликован.");
  } catch (error) {
    errorElement.textContent = error.message;
  }
});

document.querySelectorAll("dialog").forEach(dialog => {
  dialog.addEventListener("click", event => {
    if (event.target === dialog) {
      closeDialog(dialog);
    }
  });
});

async function initialize() {
  try {
    const [session] = await Promise.all([
      request("/api/auth/me"),
      loadForum()
    ]);
    state.user = session.user;
    updateUser();
    const route = window.location.hash.match(/^#section\/([a-z0-9-]+)$/);
    if (route) {
      await openCategory(route[1], { push: false, scroll: false });
    }
  } catch (error) {
    elements.topicList.innerHTML = "";
    elements.emptyState.classList.remove("is-hidden");
    elements.emptyState.innerHTML = `<span>!</span><strong>Не удалось загрузить форум</strong><p>${escapeHtml(error.message)}</p>`;
  }
}

initialize();

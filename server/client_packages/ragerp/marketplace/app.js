(function () {
  const categoryList = document.getElementById('category-list');
  const listingGrid = document.getElementById('listing-grid');
  const emptyState = document.getElementById('empty-state');
  const searchInput = document.getElementById('search');
  const sortInput = document.getElementById('sort');
  const createModal = document.getElementById('create-modal');
  const createForm = document.getElementById('create-form');
  const createCategory = document.getElementById('create-category');
  const createFields = document.getElementById('create-fields');
  const createPrice = document.getElementById('create-price');
  const createHint = document.getElementById('create-hint');
  const toast = document.getElementById('toast');
  const currency = new Intl.NumberFormat('ru-RU');
  const vehicleIllustration = [
    '<svg viewBox="0 0 260 90" role="img" aria-label="Автомобиль">',
    '<path class="car-body" d="M25 57 38 43q7-8 20-10l26-4 26-18q5-4 13-4h39q11 0 19 8l19 18 27 7q9 2 11 11l2 11q1 6-7 6h-8a17 17 0 0 0-34 0H82a17 17 0 0 0-34 0h-17q-9 0-8-7l2-6q1-5 0-9z"/>',
    '<path class="car-window" d="m93 31 19-16q3-3 9-3h37q7 0 12 5l15 14z"/>',
    '<circle class="car-wheel" cx="65" cy="68" r="13"/><circle class="car-hub" cx="65" cy="68" r="5"/>',
    '<circle class="car-wheel" cx="206" cy="68" r="13"/><circle class="car-hub" cx="206" cy="68" r="5"/>',
    '</svg>'
  ].join('');
  const glyphs = {
    realty: '⌂',
    business: '▦',
    items: '◇',
    clothing: '◈',
    services: '✳',
    numbers: '#'
  };
  let state = null;
  let currentView = { type: 'category', value: 'transport' };
  let toastTimer = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(value) {
    const amount = Math.max(0, Math.trunc(Number(value) || 0));
    return `${currency.format(amount)} ₽`;
  }

  function formatDate(value) {
    const date = new Date(Number(value) || 0);
    if (!Number.isFinite(date.getTime())) return 'Дата неизвестна';
    return date.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function sendAction(action, data) {
    if (typeof mp === 'undefined' || !mp || typeof mp.trigger !== 'function') {
      showNotice('Маркетплейс работает только при подключении к серверу.');
      return;
    }
    mp.trigger('ragerp:marketplace:action', action, JSON.stringify(data || {}));
  }

  function showNotice(message) {
    toast.textContent = String(message || '');
    toast.classList.add('visible');
    listingGrid.querySelectorAll('button[data-action="purchase"]').forEach((button) => {
      button.disabled = false;
    });
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastTimer = null;
      toast.classList.remove('visible');
    }, 3000);
  }

  function categoryById(categoryId) {
    return state.categories.find((category) => category.id === categoryId) || null;
  }

  function selectedListings() {
    let listings = state.listings.slice();
    if (currentView.type === 'category') {
      listings = listings.filter((listing) => listing.category === currentView.value);
    } else if (currentView.type === 'favorites') {
      listings = listings.filter((listing) => listing.isFavorite);
    } else if (currentView.type === 'own') {
      listings = listings.filter((listing) => listing.sellerId === state.staticId);
    }

    const query = searchInput.value.trim().toLocaleLowerCase('ru-RU');
    if (query) {
      listings = listings.filter((listing) =>
        [
          listing.title,
          listing.description,
          listing.sellerName,
          listing.sellerId,
          listing.vehicleName,
          listing.plate,
          listing.itemName
        ].join(' ').toLocaleLowerCase('ru-RU').includes(query)
      );
    }

    if (sortInput.value === 'price-low') {
      listings.sort((first, second) => first.price - second.price);
    } else if (sortInput.value === 'price-high') {
      listings.sort((first, second) => second.price - first.price);
    } else if (sortInput.value === 'name') {
      listings.sort((first, second) =>
        first.title.localeCompare(second.title, 'ru-RU')
      );
    } else {
      listings.sort((first, second) => second.createdAt - first.createdAt);
    }
    return listings;
  }

  function updateHeading() {
    let title = 'Транспорт';
    let description = 'Объявления игроков с покупкой через сервер';
    let eyebrow = 'BLUEBERRIES MARKET';
    if (currentView.type === 'category') {
      const category = categoryById(currentView.value);
      if (category) {
        title = category.name;
        description = category.type === 'asset'
          ? 'Объявления игроков с покупкой через сервер'
          : 'Объявления игроков · свяжись с продавцом для сделки';
      }
    } else if (currentView.type === 'favorites') {
      title = 'Избранное';
      description = 'Объявления, которые ты сохранил';
      eyebrow = 'МОИ СОХРАНЕНИЯ';
    } else if (currentView.type === 'own') {
      title = 'Мои объявления';
      description = 'Срок публикации не ограничен; объявление можно снять в любой момент';
      eyebrow = 'УПРАВЛЕНИЕ ПУБЛИКАЦИЯМИ';
    } else if (currentView.type === 'history') {
      title = 'История сделок';
      description = 'Недавние покупки и продажи';
      eyebrow = 'ИСТОРИЯ';
    }
    document.getElementById('section-title').textContent = title;
    document.getElementById('section-description').textContent = description;
    document.getElementById('section-eyebrow').textContent = eyebrow;
  }

  function renderNavigation() {
    categoryList.innerHTML = state.categories.map((category) =>
      `<button class="side-link${currentView.type === 'category' && currentView.value === category.id ? ' active' : ''}" data-category="${escapeHtml(category.id)}" type="button">
        <span class="nav-icon">${escapeHtml(glyphs[category.id] || '•')}</span>${escapeHtml(category.name)}
      </button>`
    ).join('');
    document.querySelectorAll('.secondary-list [data-view]').forEach((button) => {
      button.classList.toggle(
        'active',
        currentView.type === button.dataset.view
      );
    });
    document.getElementById('favorite-count').textContent = String(state.favorites.length);
  }

  function cardArt(listing) {
    if (listing.kind === 'vehicle') {
      return `<div class="card-art"><span class="card-category">ТРАНСПОРТ</span>${vehicleIllustration}</div>`;
    }
    const glyph = glyphs[listing.category] || '•';
    return `<div class="card-art"><span class="card-category">${escapeHtml(categoryById(listing.category).name)}</span><span class="${listing.kind === 'item' ? 'item-glyph' : 'contact-glyph'}">${escapeHtml(glyph)}</span></div>`;
  }

  function cardMeta(listing) {
    if (listing.kind === 'vehicle') {
      return `<span>Госномер <strong>${escapeHtml(listing.plate)}</strong></span><span>Продавец <strong>${escapeHtml(listing.sellerId)}</strong></span>`;
    }
    if (listing.kind === 'item') {
      return `<span>Количество <strong>${Number(listing.itemQuantity) || 1} шт.</strong></span><span>Продавец <strong>${escapeHtml(listing.sellerId)}</strong></span>`;
    }
    return `<span>Продавец <strong>${escapeHtml(listing.sellerId)}</strong></span><span>${formatDate(listing.createdAt)}</span>`;
  }

  function cardActions(listing) {
    const isOwner = listing.sellerId === state.staticId;
    if (isOwner) {
      return `<button class="action-button remove" data-action="cancel" type="button">Снять</button>`;
    }
    if (listing.kind === 'contact') {
      return `<button class="action-button contact" data-action="contact" type="button">Связаться</button>`;
    }
    return `<label class="sr-only" for="payment-${escapeHtml(listing.id)}">Способ оплаты</label>
      <select class="payment-select" id="payment-${escapeHtml(listing.id)}" aria-label="Способ оплаты">
        <option value="cash">Наличные</option><option value="bank">Банк</option>
      </select>
      <button class="action-button" data-action="purchase" type="button">Купить</button>`;
  }

  function listingCard(listing) {
    const price = listing.price > 0 ? formatMoney(listing.price) : 'Договорная';
    const favoriteClass = listing.isFavorite ? ' is-favorite' : '';
    return `<article class="listing-card" data-listing-id="${escapeHtml(listing.id)}">
      ${cardArt(listing)}
      <button class="favorite-button${favoriteClass}" data-action="favorite" type="button" aria-label="${listing.isFavorite ? 'Убрать из избранного' : 'В избранное'}">${listing.isFavorite ? '♥' : '♡'}</button>
      <div class="card-copy">
        <div class="card-title-row"><h2 class="card-title" title="${escapeHtml(listing.title)}">${escapeHtml(listing.title)}</h2><span class="card-favorites">♡ ${Number(listing.favoriteCount) || 0}</span></div>
        <div class="card-meta">${cardMeta(listing)}</div>
        <p class="card-description">${escapeHtml(listing.description)}</p>
        <div class="card-footer">
          <div class="price-copy"><small>${listing.kind === 'contact' ? 'Условия' : 'Цена'}</small><strong>${price}</strong></div>
          <div class="card-actions">${cardActions(listing)}</div>
        </div>
      </div>
    </article>`;
  }

  function renderHistory() {
    const query = searchInput.value.trim().toLocaleLowerCase('ru-RU');
    const entries = state.history.filter((entry) =>
      `${entry.title} ${entry.otherName} ${entry.otherId}`
        .toLocaleLowerCase('ru-RU').includes(query)
    );
    if (!entries.length) {
      emptyState.hidden = false;
      emptyState.innerHTML = '<span class="empty-icon">◷</span><strong>История пока пуста</strong><small>Завершённые покупки и продажи появятся здесь.</small>';
      listingGrid.replaceChildren();
      return;
    }
    emptyState.hidden = true;
    listingGrid.innerHTML = '';
    listingGrid.className = 'history-list';
    listingGrid.innerHTML = entries.map((entry) =>
      `<article class="history-row">
        <span class="history-mark">${entry.type === 'sale' ? '↑' : '↓'}</span>
        <span class="history-row-copy"><strong>${escapeHtml(entry.title)}</strong><small>${entry.type === 'sale' ? 'Продано' : 'Куплено'} · ${escapeHtml(entry.otherName)} (${escapeHtml(entry.otherId)}) · ${formatDate(entry.createdAt)}</small></span>
        <strong class="history-amount">${entry.type === 'sale' ? '+' : '−'}${formatMoney(entry.amount)}</strong>
      </article>`
    ).join('');
  }

  function renderListings() {
    updateHeading();
    if (currentView.type === 'history') {
      renderHistory();
      return;
    }
    listingGrid.className = 'listing-grid';
    const listings = selectedListings();
    listingGrid.innerHTML = listings.map(listingCard).join('');
    emptyState.hidden = listings.length > 0;
    emptyState.innerHTML = '<span class="empty-icon">⌕</span><strong>Здесь пока пусто</strong><small>Попробуй изменить поиск или опубликуй своё объявление.</small>';
  }

  function render() {
    if (!state) return;
    document.getElementById('cash-balance').textContent = formatMoney(state.cash);
    document.getElementById('bank-balance').textContent = formatMoney(state.bank);
    document.getElementById('player-id').textContent = `ID ${state.staticId || '—'}`;
    const playerName = state.name || 'Игрок';
    document.getElementById('player-name').textContent = playerName;
    document.getElementById('avatar').textContent = playerName.slice(0, 1).toLocaleUpperCase('ru-RU');
    renderNavigation();
    renderListings();
  }

  function closeCreate() {
    createModal.hidden = true;
    createForm.reset();
  }

  function createFieldsFor(categoryId) {
    const category = categoryById(categoryId);
    const isAsset = category && category.type === 'asset';
    createPrice.min = isAsset ? '1' : '0';
    createPrice.value = isAsset ? '' : '0';
    createPrice.placeholder = isAsset ? 'Укажи цену' : '0 = договорная';
    createHint.classList.toggle('warning', !isAsset);

    if (categoryId === 'transport') {
      const vehicles = state.vehicles.filter((vehicle) =>
        !vehicle.impounded && !vehicle.isOut
      );
      createFields.innerHTML = `<label class="field-label" for="asset-select">Твоя машина</label>
        <select class="field-input" id="asset-select" name="vehicleId" required${vehicles.length ? '' : ' disabled'}>
          ${vehicles.map((vehicle) => `<option value="${escapeHtml(vehicle.vehicleId)}">${escapeHtml(vehicle.name)} · ${escapeHtml(vehicle.plate)}</option>`).join('')}
        </select>
        <label class="field-label" for="asset-description">Описание</label>
        <textarea class="field-input" id="asset-description" name="description" maxlength="400" placeholder="Состояние, комплектация, особенности"></textarea>`;
      createHint.textContent = vehicles.length
        ? 'Выставленная машина будет временно помещена в хранилище сделки. Она должна находиться в гараже.'
        : 'Нет купленных и припаркованных машин для публикации. Стартовую Blista выставить нельзя.';
      document.getElementById('submit-create').disabled = vehicles.length === 0;
      return;
    }
    if (categoryId === 'items') {
      const items = state.items;
      createFields.innerHTML = `<label class="field-label" for="asset-select">Предмет</label>
        <select class="field-input" id="asset-select" name="itemId" required${items.length ? '' : ' disabled'}>
          ${items.map((item) => `<option value="${escapeHtml(item.id)}" data-quantity="${Number(item.quantity)}">${escapeHtml(item.name)} · доступно ${Number(item.quantity)} шт.</option>`).join('')}
        </select>
        <label class="field-label" for="item-quantity">Количество</label>
        <input class="field-input" id="item-quantity" name="quantity" type="number" min="1" max="${items.length ? Number(items[0].quantity) : 1}" step="1" value="1" required${items.length ? '' : ' disabled'}>
        <label class="field-label" for="asset-description">Описание</label>
        <textarea class="field-input" id="asset-description" name="description" maxlength="400" placeholder="Дополнительная информация (необязательно)"></textarea>`;
      createHint.textContent = items.length
        ? 'Предметы резервируются при публикации и передаются покупателю после оплаты.'
        : 'В инвентаре нет предметов для публикации.';
      document.getElementById('submit-create').disabled = items.length === 0;
      return;
    }
    createFields.innerHTML = `<label class="field-label" for="contact-title">Название</label>
      <input class="field-input" id="contact-title" name="title" type="text" minlength="2" maxlength="60" placeholder="Например: продаю телефонный номер" required>
      <label class="field-label" for="contact-description">Описание и условия</label>
      <textarea class="field-input" id="contact-description" name="description" maxlength="400" placeholder="Опиши предложение и как с тобой связаться" required></textarea>`;
    createHint.textContent = categoryId === 'numbers'
      ? 'Номера публикуются как контактное объявление. Отдельная передача номера через сервер не выполняется; госномер автомобиля продаётся только вместе с машиной.'
      : 'Это контактное объявление: покупатель связывается с продавцом, оплата через маркетплейс не проводится.';
    createHint.classList.add('warning');
    document.getElementById('submit-create').disabled = false;
  }

  function openCreate() {
    const preferred = currentView.type === 'category' ? currentView.value : 'transport';
    createCategory.innerHTML = state.categories.map((category) =>
      `<option value="${escapeHtml(category.id)}"${category.id === preferred ? ' selected' : ''}>${escapeHtml(category.name)}</option>`
    ).join('');
    createFieldsFor(createCategory.value);
    createModal.hidden = false;
    const firstInput = createFields.querySelector('input, select, textarea');
    if (firstInput && !firstInput.disabled) firstInput.focus();
  }

  function setState(nextState) {
    if (!nextState || typeof nextState !== 'object' ||
        !Array.isArray(nextState.categories) || !Array.isArray(nextState.listings) ||
        !Array.isArray(nextState.favorites) || !Array.isArray(nextState.history) ||
        !Array.isArray(nextState.vehicles) || !Array.isArray(nextState.items)) {
      showNotice('Не удалось загрузить объявления. Попробуй закрыть и открыть маркетплейс.');
      return;
    }
    state = nextState;
    if (currentView.type === 'category' && !categoryById(currentView.value)) {
      currentView = { type: 'category', value: 'transport' };
    }
    render();
  }

  categoryList.addEventListener('click', function (event) {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    currentView = { type: 'category', value: button.dataset.category };
    renderNavigation();
    renderListings();
  });

  document.querySelector('.secondary-list').addEventListener('click', function (event) {
    const button = event.target.closest('[data-view]');
    if (!button) return;
    currentView = { type: button.dataset.view, value: '' };
    renderNavigation();
    renderListings();
  });

  listingGrid.addEventListener('click', function (event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const card = button.closest('[data-listing-id]');
    if (!card) return;
    const listingId = card.dataset.listingId;
    const listing = state.listings.find((entry) => entry.id === listingId);
    if (!listing) return;

    if (button.dataset.action === 'favorite') {
      sendAction('favorite', { listingId });
    } else if (button.dataset.action === 'cancel') {
      if (window.confirm(`Снять «${listing.title}» с публикации?`)) {
        sendAction('cancel', { listingId });
      }
    } else if (button.dataset.action === 'contact') {
      showNotice(`Свяжись с продавцом ${listing.sellerName}, статик ID ${listing.sellerId}.`);
    } else if (button.dataset.action === 'purchase') {
      const paymentMethod = card.querySelector('.payment-select').value;
      if (window.confirm(`Купить «${listing.title}» за ${formatMoney(listing.price)}?`)) {
        button.disabled = true;
        sendAction('purchase', { listingId, paymentMethod });
      }
    }
  });

  document.getElementById('close-market').addEventListener('click', function () {
    if (typeof mp !== 'undefined' && mp && typeof mp.trigger === 'function') {
      mp.trigger('ragerp:marketplace:close-request');
    }
  });
  document.getElementById('open-create').addEventListener('click', openCreate);
  document.querySelectorAll('[data-close-modal]').forEach((button) => {
    button.addEventListener('click', closeCreate);
  });
  createModal.addEventListener('click', function (event) {
    if (event.target === createModal) closeCreate();
  });
  createCategory.addEventListener('change', function () {
    createFieldsFor(createCategory.value);
  });
  createFields.addEventListener('change', function (event) {
    if (event.target.name !== 'itemId') return;
    const option = event.target.selectedOptions[0];
    const quantity = document.getElementById('item-quantity');
    if (option && quantity) {
      quantity.max = String(Number(option.dataset.quantity) || 1);
      quantity.value = '1';
    }
  });
  createForm.addEventListener('submit', function (event) {
    event.preventDefault();
    if (!createForm.reportValidity()) return;
    const category = createCategory.value;
    const data = {
      category,
      price: Number(createPrice.value),
      description: (createFields.querySelector('[name="description"]') || {}).value || ''
    };
    if (category === 'transport') {
      data.vehicleId = (createFields.querySelector('[name="vehicleId"]') || {}).value || '';
    } else if (category === 'items') {
      data.itemId = (createFields.querySelector('[name="itemId"]') || {}).value || '';
      data.quantity = Number((createFields.querySelector('[name="quantity"]') || {}).value);
    } else {
      data.title = (createFields.querySelector('[name="title"]') || {}).value || '';
    }
    document.getElementById('submit-create').disabled = true;
    sendAction('create', data);
    closeCreate();
    window.setTimeout(function () {
      const button = document.getElementById('submit-create');
      if (button) button.disabled = false;
    }, 700);
  });
  searchInput.addEventListener('input', renderListings);
  sortInput.addEventListener('change', renderListings);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (!createModal.hidden) {
        closeCreate();
      } else if (typeof mp !== 'undefined' && mp && typeof mp.trigger === 'function') {
        mp.trigger('ragerp:marketplace:close-request');
      }
    }
  });

  window.ragerpMarketplace = {
    setState,
    showNotice
  };
  if (typeof mp !== 'undefined' && mp && typeof mp.trigger === 'function') {
    mp.trigger('ragerp:marketplace:ui-ready');
  }
})();

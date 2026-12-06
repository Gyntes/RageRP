(function () {
  const categoryLabels = {
    admin_online: 'Админы онлайн',
    family_logs: 'Лог фракций',
    auth_logs: 'Лог авторизаций',
    house_inventory: 'Лог инвентаря дома',
    car_inventory: 'Лог инвентаря машины',
    taxi_inventory: 'Лог инвентаря такси',
    item_transfer: 'Передача предметов',
    appeals: 'Обращения',
    family_search: 'Лог инвентаря фракции',
    inventory_search: 'Лог инвентаря игрока',
    universal_inventory: 'Универсальный инвентарь',
    house_search: 'Поиск дома',
    appeal_search: 'Поиск обращений'
  };

  let state = {
    players: [],
    logs: [],
    staticId: '',
    commandHelp: [],
    vehicleCatalog: [],
    adminVehicles: []
  };
  let selectedPlayer = null;
  let selectedCategory = 'all';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function trigger(eventName, payload) {
    if (typeof mp === 'undefined' || !mp || typeof mp.trigger !== 'function') return;
    mp.trigger(eventName, typeof payload === 'string' ? payload : JSON.stringify(payload));
  }

  function formatTime(timestamp) {
    const date = new Date(Number(timestamp));
    if (!Number.isFinite(date.getTime())) return '--';
    return date.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function renderCategories(categories) {
    const list = document.getElementById('category-list');
    list.innerHTML = '';
    const items = Array.isArray(categories) && categories.length
      ? categories
      : Object.keys(categoryLabels);
    items.forEach(function (category) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'category-button';
      button.dataset.category = category;
      button.innerHTML = `<span>${escapeHtml(categoryLabels[category] || category)}</span><b>LOG</b>`;
      button.addEventListener('click', function () {
        selectCategory(category);
      });
      list.appendChild(button);
    });
  }

  function selectCategory(category) {
    selectedCategory = category;
    document.querySelectorAll('[data-category]').forEach(function (button) {
      button.classList.toggle('is-active', button.dataset.category === category);
    });
    document.getElementById('logs-heading').textContent =
      category === 'all' ? 'Лог всех событий' : (categoryLabels[category] || category);
    trigger('ragerp:admin:logs', {
      category: category === 'all' ? null : category,
      search: document.getElementById('log-search').value
    });
  }

  function renderPlayers() {
    const search = document.getElementById('player-search').value.trim().toLowerCase();
    const players = (state.players || []).filter(function (player) {
      const text = `${player.name} ${player.staticId}`.toLowerCase();
      return !search || text.includes(search);
    });
    document.getElementById('online-count').textContent = String(players.length);
    const list = document.getElementById('player-list');
    list.innerHTML = '';
    if (!players.length) {
      list.innerHTML = '<p class="empty-log">Игроки не найдены</p>';
      return;
    }
    players.forEach(function (player) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'player-card';
      if (player.isFrozen) button.classList.add('is-frozen');
      if (selectedPlayer && selectedPlayer.staticId === player.staticId) {
        button.classList.add('is-selected');
      }
      button.innerHTML =
        `<span><strong>${escapeHtml(player.name)}</strong>` +
        `<small>${escapeHtml(player.faction)} · ${escapeHtml(player.staticId)}</small></span>` +
        `<b>${player.isAdmin ? 'ADMIN' : (player.isFrozen ? 'FREEZE' : 'ONLINE')}</b>`;
      button.addEventListener('click', function () {
        selectedPlayer = player;
        document.getElementById('selected-player').textContent =
          `${player.name} · ${player.staticId}`;
        renderPlayers();
      });
      list.appendChild(button);
    });
  }

  function renderLogs(logs) {
    const list = document.getElementById('log-list');
    list.innerHTML = '';
    if (!Array.isArray(logs) || !logs.length) {
      list.innerHTML = '<p class="empty-log">Записей пока нет</p>';
      return;
    }
    logs.forEach(function (log) {
      const row = document.createElement('article');
      row.className = 'log-row';
      row.innerHTML =
        `<time>${escapeHtml(formatTime(log.createdAt))}</time>` +
        `<div><strong>${escapeHtml(categoryLabels[log.category] || log.category)} · ${escapeHtml(log.action)}</strong>` +
        `<p>${escapeHtml(log.details)}${log.targetStaticId ? ` · Игрок ${escapeHtml(log.targetStaticId)}` : ''}</p></div>`;
      list.appendChild(row);
    });
  }

  function createVehicleEntry(title, description, buttonLabel, buttonClass, onClick, disabled) {
    const row = document.createElement('article');
    row.className = 'vehicle-entry';
    const details = document.createElement('div');
    details.className = 'vehicle-entry-details';
    const name = document.createElement('strong');
    name.textContent = title;
    const subtitle = document.createElement('small');
    subtitle.textContent = description;
    details.append(name, subtitle);

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = buttonLabel;
    if (buttonClass) button.className = buttonClass;
    button.disabled = Boolean(disabled);
    button.addEventListener('click', onClick);
    row.append(details, button);
    return row;
  }

  function renderVehicleManager() {
    const catalogList = document.getElementById('vehicle-catalog-list');
    const activeList = document.getElementById('admin-vehicle-list');
    if (!catalogList || !activeList) return;
    catalogList.innerHTML = '';
    activeList.innerHTML = '';

    const catalog = Array.isArray(state.vehicleCatalog) ? state.vehicleCatalog : [];
    const adminVehicles = Array.isArray(state.adminVehicles) ? state.adminVehicles : [];
    document.getElementById('vehicle-catalog-heading').textContent =
      `Автомобили сервера · ${catalog.length}`;
    document.getElementById('admin-vehicles-heading').textContent =
      `Тестовые машины в мире · ${adminVehicles.length}`;

    if (!catalog.length) {
      const empty = document.createElement('p');
      empty.className = 'vehicle-manager-empty';
      empty.textContent = 'Нет зарегистрированных моделей для спавна.';
      catalogList.appendChild(empty);
    } else {
      catalog.forEach(function (vehicle) {
        const spawnable = vehicle.spawnable === true && Boolean(vehicle.modelId);
        catalogList.appendChild(createVehicleEntry(
          String(vehicle.name || vehicle.modelId || 'Автомобиль'),
          spawnable
            ? String(vehicle.modelId)
            : `Нет modelId · ${String(vehicle.catalogId || 'модель не настроена')}`,
          spawnable ? 'Создать' : 'Нет модели',
          '',
          function () {
            trigger('ragerp:admin:action', {
              action: 'spawn_test_vehicle',
              modelId: String(vehicle.modelId || '')
            });
          },
          !spawnable
        ));
      });
    }

    if (!adminVehicles.length) {
      const empty = document.createElement('p');
      empty.className = 'vehicle-manager-empty';
      empty.textContent = 'Тестовых машин администраторов в мире нет.';
      activeList.appendChild(empty);
    } else {
      adminVehicles.forEach(function (vehicle) {
        activeList.appendChild(createVehicleEntry(
          String(vehicle.name || 'Тестовый автомобиль'),
          `${String(vehicle.plate || 'Без номера')} · ${String(vehicle.ownerName || vehicle.ownerStaticId || 'Администратор')} · ${String(vehicle.modelId || '')}`,
          'Удалить',
          'danger',
          function () {
            trigger('ragerp:admin:action', {
              action: 'delete_test_vehicle',
              ownerStaticId: String(vehicle.ownerStaticId || '')
            });
          }
        ));
      });
    }
  }

  function openVehicleManager() {
    const modal = document.getElementById('admin-modal');
    const form = document.getElementById('admin-modal-form');
    const fields = document.getElementById('admin-modal-fields');
    form.classList.add('vehicle-manager-form');
    fields.classList.add('vehicle-manager-fields');
    document.getElementById('admin-modal-title').textContent = 'Автомобили сервера';
    document.getElementById('cancel-modal').textContent = 'Закрыть';
    fields.innerHTML =
      '<p class="vehicle-manager-hint">Здесь показан весь каталог сервера. Для спавна модели в её конфигурации должен быть указан реальный modelId.</p>' +
      '<div class="vehicle-manager-grid">' +
        '<section class="vehicle-manager-section">' +
          '<h3 id="vehicle-catalog-heading">Автомобили сервера</h3>' +
          '<div id="vehicle-catalog-list" class="vehicle-manager-list"></div>' +
        '</section>' +
        '<section class="vehicle-manager-section">' +
          '<h3 id="admin-vehicles-heading">Тестовые машины в мире</h3>' +
          '<div id="admin-vehicle-list" class="vehicle-manager-list"></div>' +
        '</section>' +
      '</div>';
    modal.dataset.action = 'vehicles';
    modal.dataset.targetStaticId = '';
    modal.hidden = false;
    renderVehicleManager();
  }

  function renderCommandHelp(commands) {
    const list = document.getElementById('command-help-list');
    list.innerHTML = '';
    if (!Array.isArray(commands) || !commands.length) {
      list.textContent = 'Справка команд недоступна.';
      return;
    }
    commands.forEach(function (entry) {
      if (!entry || typeof entry.command !== 'string' ||
          typeof entry.description !== 'string') return;
      const row = document.createElement('article');
      row.className = 'command-help-row';
      const command = document.createElement('code');
      command.textContent = entry.command;
      const description = document.createElement('p');
      description.textContent = entry.description;
      row.appendChild(command);
      row.appendChild(description);
      if (typeof entry.action === 'string') {
        const runButton = document.createElement('button');
        runButton.type = 'button';
        runButton.className = 'command-run-button';
        runButton.textContent = 'Открыть';
        runButton.addEventListener('click', function () {
          if (entry.action !== 'vehicles' && !selectedPlayer) return;
          document.getElementById('command-help-modal').hidden = true;
          if (entry.action === 'vehicles') {
            openVehicleManager();
          } else {
            openModal(entry.action);
          }
        });
        row.appendChild(runButton);
      }
      list.appendChild(row);
    });
  }

  function closeModal() {
    document.getElementById('admin-modal').hidden = true;
    document.getElementById('admin-modal-form').classList.remove('vehicle-manager-form');
    document.getElementById('admin-modal-fields').classList.remove('vehicle-manager-fields');
    document.getElementById('cancel-modal').textContent = 'Отмена';
  }

  function openModal(action) {
    if (!selectedPlayer && ['spectate', 'teleport', 'freeze', 'warn', 'kick', 'ban',
        'give_money', 'give_item', 'player_info'].includes(action)) return;

    const modal = document.getElementById('admin-modal');
    document.getElementById('admin-modal-form').classList.remove('vehicle-manager-form');
    document.getElementById('admin-modal-fields').classList.remove('vehicle-manager-fields');
    document.getElementById('cancel-modal').textContent = 'Отмена';
    const title = document.getElementById('admin-modal-title');
    const fields = document.getElementById('admin-modal-fields');
    fields.innerHTML = '';
    modal.hidden = false;

    const targetStaticId = selectedPlayer ? selectedPlayer.staticId : '';
    const labels = {
      spectate: 'Следить за игроком',
      teleport: 'Телепорт к игроку',
      freeze: 'Заморозить или разморозить',
      warn: 'Предупреждение',
      kick: 'Кикнуть игрока',
      ban: 'Выдать блокировку',
      give_money: 'Выдать наличные',
      give_item: 'Выдать предмет',
      player_info: 'Информация о игроке'
    };
    title.textContent = labels[action] || 'Действие';

    if (['warn', 'kick', 'ban'].includes(action)) {
      fields.insertAdjacentHTML('beforeend',
        '<label>Причина<input name="reason" maxlength="500" required></label>');
    }
    if (action === 'ban') {
      fields.insertAdjacentHTML('beforeend',
        '<label>Срок блокировки, дней<input name="durationDays" type="number" min="1" max="3650" value="7" required></label>');
    }
    if (action === 'give_money') {
      fields.insertAdjacentHTML('beforeend',
        '<label>Сумма ₽<input name="amount" type="number" min="1" max="10000000" value="1000" required></label>');
    }
    if (action === 'give_item') {
      fields.insertAdjacentHTML('beforeend',
        '<label>Предмет<select name="itemId"><option value="medkit">Аптечка</option><option value="adrenaline">Адреналин</option><option value="armor_vest">Бронежилет</option><option value="pistol">Пистолет</option><option value="carbine">Карабин</option></select></label>' +
        '<label>Количество<input name="quantity" type="number" min="1" max="100" value="1" required></label>');
    }
    if (action === 'spectate' || action === 'teleport' || action === 'freeze' ||
        action === 'player_info') {
      fields.insertAdjacentHTML('beforeend',
        `<label>Цель<input name="targetStaticId" value="${escapeHtml(targetStaticId)}" readonly></label>`);
    }

    modal.dataset.action = action;
    modal.dataset.targetStaticId = targetStaticId;
  }

  document.getElementById('close-admin').addEventListener('click', function () {
    trigger('ragerp:admin:close');
  });
  document.getElementById('open-vehicles').addEventListener('click', openVehicleManager);
  document.getElementById('open-command-help').addEventListener('click', function () {
    document.getElementById('command-help-modal').hidden = false;
  });
  document.getElementById('close-command-help').addEventListener('click', function () {
    document.getElementById('command-help-modal').hidden = true;
  });
  document.getElementById('close-modal').addEventListener('click', closeModal);
  document.getElementById('cancel-modal').addEventListener('click', closeModal);
  document.getElementById('player-search').addEventListener('input', renderPlayers);
  document.getElementById('log-search').addEventListener('input', function () {
    selectCategory(selectedCategory);
  });
  document.querySelectorAll('[data-action]').forEach(function (button) {
    button.addEventListener('click', function () {
      openModal(button.dataset.action);
    });
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      const helpModal = document.getElementById('command-help-modal');
      if (!helpModal.hidden) {
        helpModal.hidden = true;
        return;
      }
      trigger('ragerp:admin:close');
    }
  });
  document.querySelectorAll('[data-category]').forEach(function (button) {
    button.addEventListener('click', function () {
      selectCategory(button.dataset.category);
    });
  });
  document.getElementById('admin-modal-form').addEventListener('submit', function (event) {
    event.preventDefault();
    const modal = document.getElementById('admin-modal');
    const action = modal.dataset.action;
    if (action === 'vehicles') return;
    const targetStaticId = modal.dataset.targetStaticId;
    const formData = new FormData(event.currentTarget);
    const payload = { action, targetStaticId };
    formData.forEach(function (value, key) {
      payload[key] = value;
    });
    trigger('ragerp:admin:action', payload);
    closeModal();
  });

  window.ragerpAdmin = {
    setState: function (payload) {
      const value = typeof payload === 'string' ? JSON.parse(payload) : payload;
      state = value && typeof value === 'object' ? value : state;
      renderCategories(state.categories);
      renderPlayers();
      renderLogs(state.logs);
      renderCommandHelp(state.commandHelp);
      selectCategory('all');
    },
    setLogs: function (payload) {
      const value = typeof payload === 'string' ? JSON.parse(payload) : payload;
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value.players)) state.players = value.players;
      renderPlayers();
      renderLogs(value.logs);
    },
    setVehicles: function (payload) {
      const value = typeof payload === 'string' ? JSON.parse(payload) : payload;
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value.vehicleCatalog)) state.vehicleCatalog = value.vehicleCatalog;
      if (Array.isArray(value.adminVehicles)) state.adminVehicles = value.adminVehicles;
      if (document.getElementById('admin-modal').dataset.action === 'vehicles') {
        renderVehicleManager();
      }
    },
    setPlayerInfo: function (payload) {
      const value = typeof payload === 'string' ? JSON.parse(payload) : payload;
      if (!value || typeof value !== 'object') return;
      const fields = document.getElementById('admin-modal-fields');
      fields.innerHTML =
        `<label>Статик ID<input value="${escapeHtml(value.staticId)}" readonly></label>` +
        `<label>Имя<input value="${escapeHtml(value.name)}" readonly></label>` +
        `<label>Фракция<input value="${escapeHtml(value.faction)}" readonly></label>` +
        `<label>Наличные<input value="${escapeHtml(value.cash)} ₽" readonly></label>` +
        `<label>Банк<input value="${escapeHtml(value.bank)} ₽" readonly></label>` +
        `<label>Блокировка<input value="${escapeHtml(value.ban ? value.ban.reason : 'Нет')}" readonly></label>`;
      document.getElementById('admin-modal').hidden = false;
      document.getElementById('admin-modal-title').textContent = 'Информация о игроке';
    },
    close: function () {
      closeModal();
    }
  };

  renderCategories(Object.keys(categoryLabels));
})();

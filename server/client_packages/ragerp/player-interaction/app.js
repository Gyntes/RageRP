(function () {
  const overlay = document.getElementById('interaction-overlay');
  const options = document.getElementById('wheel-options');
  const interactionType = document.getElementById('interaction-type');
  const targetName = document.getElementById('target-name');
  const selectionName = document.getElementById('selection-name');
  const closeButton = document.getElementById('close-menu');
  const actionDialogOverlay = document.getElementById('action-dialog-overlay');
  const actionDialog = document.getElementById('action-dialog');
  const actionDialogTitle = document.getElementById('action-dialog-title');
  const cashField = document.getElementById('cash-field');
  const cashAmount = document.getElementById('cash-amount');
  const inviteField = document.getElementById('invite-field');
  const inviteScope = document.getElementById('invite-scope');
  const dialogError = document.getElementById('dialog-error');
  const dialogCancel = document.getElementById('dialog-cancel');

  const playerActions = [
    { id: 'vehicle-passport', icon: 'ПТС', label: 'Показать ПТС' },
    { id: 'medical-treat', icon: '+35', label: 'Оказать помощь' },
    { id: 'identity-card', icon: 'ID', label: 'Показать удостоверение' },
    { id: 'cash-transfer', icon: '₽', label: 'Передать наличные' },
    { id: 'faction-invite', icon: '+', label: 'Пригласить' },
    { id: 'police-detain', icon: 'У', label: 'Сопроводить / оформить (УВД)' },
    { id: 'police-cuffs', icon: 'Н', label: 'Наручники' },
    { id: 'police-search', icon: 'ОБ', label: 'Обыск' }
  ];
  const vehicleActions = [
    { id: 'trunk', icon: '▣', label: 'Багажник' },
    { id: 'hood', icon: '▲', label: 'Капот' },
    { id: 'lock', icon: '⌑', label: 'Замок' },
    { id: 'lockpick', icon: '⌁', label: 'Взломать' }
  ];
  const emoteActions = [
    { id: 'emote:wave', icon: '01', label: 'Помахать' },
    { id: 'emote:salute', icon: '02', label: 'Отдать честь' },
    { id: 'emote:point', icon: '03', label: 'Указать' },
    { id: 'emote:finger', icon: '04', label: 'Показать жест' }
  ];
  const quickSlotActions = [0, 1, 2, 3].map(function (slot) {
    return {
      id: 'quick-slot:' + slot,
      icon: String(slot + 1),
      label: 'Быстрый слот ' + (slot + 1)
    };
  });

  let visibleActions = [];
  let pendingDialogAction = null;

  function triggerClient(eventName, value) {
    if (typeof mp === 'undefined' || !mp || typeof mp.trigger !== 'function') {
      console.error('[RageRP radial menu] The client bridge is unavailable.');
      return false;
    }
    const args = Array.prototype.slice.call(arguments, 1);
    mp.trigger.apply(mp, [eventName].concat(args));
    return true;
  }

  function closeActionDialog() {
    pendingDialogAction = null;
    actionDialogOverlay.hidden = true;
    dialogError.textContent = '';
  }

  function openActionDialog(action) {
    pendingDialogAction = action;
    const isCashTransfer = action === 'cash-transfer';
    cashField.hidden = !isCashTransfer;
    inviteField.hidden = isCashTransfer;
    actionDialogTitle.textContent = isCashTransfer
      ? 'Предложить передачу наличных'
      : 'Приглашение игрока';
    dialogError.textContent = '';
    actionDialogOverlay.hidden = false;
    if (isCashTransfer) {
      cashAmount.value = '';
      cashAmount.focus();
    } else {
      inviteScope.focus();
    }
  }

  function closeMenu() {
    triggerClient('ragerp:player-interaction:close-request');
  }

  function selectAction(action) {
    if (!action || !action.id) return;
    if (action.id === 'cash-transfer' || action.id === 'faction-invite') {
      openActionDialog(action.id);
      return;
    }
    triggerClient('ragerp:player-interaction:action', action.id);
  }

  function highlightAction(action, button) {
    options.querySelectorAll('.interaction-action').forEach(function (item) {
      item.classList.toggle('is-selected', item === button);
    });
    selectionName.textContent = action ? action.label : 'Наведи курсор';
  }

  function renderActions(actions) {
    visibleActions = actions;
    while (options.firstChild) options.removeChild(options.firstChild);

    actions.forEach(function (action, index) {
      const angle = -90 + (360 * index / actions.length);
      const radians = angle * Math.PI / 180;
      const button = document.createElement('button');
      const icon = document.createElement('span');
      const label = document.createElement('span');

      button.className = 'interaction-action';
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.setAttribute('aria-label', action.label);
      button.style.left = (50 + Math.cos(radians) * 36) + '%';
      button.style.top = (50 + Math.sin(radians) * 36) + '%';

      icon.className = 'action-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = action.icon;
      label.className = 'action-label';
      label.textContent = action.label;
      button.appendChild(icon);
      button.appendChild(label);

      button.addEventListener('mouseenter', function () {
        highlightAction(action, button);
      });
      button.addEventListener('focus', function () {
        highlightAction(action, button);
      });
      button.addEventListener('click', function () {
        selectAction(action);
      });
      options.appendChild(button);
    });

    highlightAction(null, null);
    if (actions.length > 0) options.firstElementChild.focus();
  }

  function setTarget(type, name) {
    interactionType.textContent = type;
    targetName.textContent = String(name || '').slice(0, 48);
  }

  function setPlayerMode(name) {
    setTarget('ИГРОК', name || 'Игрок');
    renderActions(playerActions);
  }

  function setVehicleMode(name) {
    setTarget('АВТОМОБИЛЬ', name || 'Автомобиль');
    renderActions(vehicleActions);
  }

  function setGeneralMode(allowEmotes) {
    setTarget('ДЕЙСТВИЯ', 'Выбери действие');
    const actions = allowEmotes === true
      ? emoteActions.concat(quickSlotActions)
      : quickSlotActions;
    renderActions(actions);
    if (allowEmotes !== true) {
      selectionName.textContent = 'Жесты доступны пешком';
    }
  }

  actionDialog.addEventListener('submit', function (event) {
    event.preventDefault();
    if (!pendingDialogAction) return;
    const value = pendingDialogAction === 'cash-transfer'
      ? cashAmount.value.trim()
      : inviteScope.value;
    if (pendingDialogAction === 'cash-transfer' &&
        !/^[1-9]\d{0,14}$/.test(value)) {
      dialogError.textContent = 'Введи целую сумму больше нуля.';
      return;
    }

    const action = pendingDialogAction;
    closeActionDialog();
    triggerClient('ragerp:player-interaction:action', action, value);
  });
  dialogCancel.addEventListener('click', closeActionDialog);
  closeButton.addEventListener('click', closeMenu);
  overlay.addEventListener('click', function (event) {
    if (event.target === overlay) closeMenu();
  });
  document.addEventListener('contextmenu', function (event) {
    event.preventDefault();
    closeMenu();
  });
  document.addEventListener('keydown', function (event) {
    if (!actionDialogOverlay.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeActionDialog();
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }

    if (/^[1-8]$/.test(event.key)) {
      const action = visibleActions[Number(event.key) - 1];
      if (action) {
        event.preventDefault();
        selectAction(action);
      }
    }
  });

  window.ragerpPlayerInteraction = {
    setTargetName: function (name) {
      targetName.textContent = String(name || 'Игрок').slice(0, 48);
    },
    setPlayerMode: setPlayerMode,
    setVehicleMode: setVehicleMode,
    setGeneralMode: setGeneralMode
  };
})();

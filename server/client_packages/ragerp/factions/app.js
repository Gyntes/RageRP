(function () {
  const content = document.getElementById('faction-content');
  const playerName = document.getElementById('player-name');
  const notice = document.getElementById('notice');
  let state = null;
  let noticeTimer = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sendAction(action, data) {
    if (typeof mp === 'undefined' || typeof mp.trigger !== 'function') {
      showNotice('Планшет работает только при подключении к серверу.');
      return;
    }
    mp.trigger('ragerp:factions:action', action, JSON.stringify(data || {}));
  }

  function rankName(rank) {
    return state && state.rankNames && state.rankNames[rank]
      ? state.rankNames[rank]
      : 'Участник';
  }

  function rankTierOptions(selectedTier) {
    return [
      { id: 'member', name: 'Участник' },
      { id: 'senior', name: 'Старший состав' },
      { id: 'leader', name: 'Лидер' }
    ].map(function (tier) {
      return `<option value="${tier.id}"${tier.id === selectedTier ? ' selected' : ''}>${tier.name}</option>`;
    }).join('');
  }

  function renderMembers(group, scope, canManage) {
    if (!group.members || group.members.length === 0) {
      return '<div class="empty">Состав пока пуст.</div>';
    }

    return `<div class="member-list">${group.members.map(function (member) {
      const rankOptions = (group.rankOptions || []).filter(function (rank) {
        return rank.tier !== 'leader';
      });
      const controls = canManage && member.staticId !== state.staticId &&
          member.rankTier !== 'leader' && rankOptions.length > 0
        ? `<div class="member-controls">
             <select class="rank-select" aria-label="Ранг участника">
               ${rankOptions.map(function (rank) {
                 return `<option value="${escapeHtml(rank.id)}"${member.rank === rank.id ? ' selected' : ''}>${escapeHtml(rank.name)}</option>`;
               }).join('')}
             </select>
             <button class="button secondary" data-action="set-rank" data-scope="${scope}" data-target="${escapeHtml(member.staticId)}">Сохранить</button>
           </div>`
        : `<span class="tag">${escapeHtml(member.rankName || rankName(member.rank))}</span>`;

      return `<div class="member">
        <div class="member-name">${escapeHtml(member.name)}
          <span class="member-meta">${escapeHtml(member.staticId)}</span>
        </div>
        ${controls}
      </div>`;
    }).join('')}</div>`;
  }

  function renderGroup(group, scope, title, canInvite, canManage) {
    if (!group) {
      return `<section class="card">
        <div class="card-heading"><h2>${title}</h2></div>
        <div class="empty">Ты пока не состоишь в этой группе.</div>
      </section>`;
    }

    const inviteForm = canInvite
      ? `<form class="inline-form" data-form="invite" data-scope="${scope}">
           <input name="targetStaticId" inputmode="numeric" maxlength="7" placeholder="Статик ID игрока" autocomplete="off" required>
           <button class="button" type="submit">Пригласить</button>
         </form>`
      : '';
    const leaveButton = `<div class="leave-row">
      <button class="button danger" data-action="leave" data-scope="${scope}">Покинуть</button>
    </div>`;

    return `<section class="card">
      <div class="card-heading">
        <div>
          <h2>${title}</h2>
          <div class="group-name">${escapeHtml(group.name)}</div>
        </div>
        <span class="rank-badge">${escapeHtml(group.rankName || rankName(group.rank))}</span>
      </div>
      ${renderMembers(group, scope, canManage)}
      ${inviteForm}
      ${leaveButton}
    </section>`;
  }

  function renderInvitations() {
    const invitations = state.incomingInvitations || [];
    if (invitations.length === 0) {
      return '<div class="empty">Нет активных приглашений.</div>';
    }

    return `<div class="invitation-list">${invitations.map(function (invitation) {
      return `<div class="invitation">
        <div class="member-name">
          ${escapeHtml(invitation.entityName)}
          <span class="member-meta">От: ${escapeHtml(invitation.inviterName)} · ${escapeHtml(invitation.inviterStaticId)}</span>
        </div>
        <div class="invitation-actions">
          <button class="button" data-action="accept" data-invitation="${escapeHtml(invitation.id)}">Принять</button>
          <button class="button secondary" data-action="decline" data-invitation="${escapeHtml(invitation.id)}">Отклонить</button>
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  function renderDirectory() {
    const factions = (state.availableFactions || []).map(function (faction) {
      return `<span class="tag">${escapeHtml(faction.name)}</span>`;
    }).join(' ');
    const organizations = (state.availableOrganizations || []).map(function (organization) {
      return `<span class="tag">${escapeHtml(organization.name)} · ${escapeHtml(organization.id)}</span>`;
    }).join(' ');

    return `<section class="card wide">
      <div class="card-heading"><h2>Список организаций</h2></div>
      <div class="empty">Фракции: ${factions || 'пока нет'}<br><br>
        Криминальные организации: ${organizations || 'пока нет'}.
        Вступление доступно только по приглашению.
      </div>
    </section>`;
  }

  function renderFactionRankEditor(factionId, title) {
    if (!state.canEditFactionRanks) return '';
    const ranks = state.rankSetOptions && state.rankSetOptions[factionId] || [];
    return `<section class="card wide">
      <div class="card-heading">
        <div>
          <h2>Звания: ${escapeHtml(title)}</h2>
          <div class="group-name">Права приглашения и управления задаются для каждого звания</div>
        </div>
      </div>
      <form class="inline-form faction-rank-add" data-form="faction-rank-add" data-faction-id="${factionId}">
        <input name="name" maxlength="48" placeholder="Новое звание" autocomplete="off" required>
        <select name="tier" aria-label="Уровень доступа">${rankTierOptions('member')}</select>
        <button class="button" type="submit">Добавить</button>
      </form>
      <div class="faction-rank-list">${ranks.map(function (rank, index) {
        return `<div class="faction-rank-row" data-rank-row="${escapeHtml(rank.id)}">
          <input data-rank-name value="${escapeHtml(rank.name)}" maxlength="48" aria-label="Название звания">
          <select data-rank-tier aria-label="Уровень доступа">${rankTierOptions(rank.tier)}</select>
          <div class="faction-rank-actions">
            <button class="button secondary" data-action="faction-rank-up" data-faction-id="${factionId}" data-rank-id="${escapeHtml(rank.id)}" aria-label="Переместить выше"${index === 0 ? ' disabled' : ''}>↑</button>
            <button class="button secondary" data-action="faction-rank-down" data-faction-id="${factionId}" data-rank-id="${escapeHtml(rank.id)}" aria-label="Переместить ниже"${index === ranks.length - 1 ? ' disabled' : ''}>↓</button>
            <button class="button secondary" data-action="faction-rank-update" data-faction-id="${factionId}" data-rank-id="${escapeHtml(rank.id)}">Сохранить</button>
            <button class="button danger" data-action="faction-rank-remove" data-faction-id="${factionId}" data-rank-id="${escapeHtml(rank.id)}">Удалить</button>
          </div>
        </div>`;
      }).join('')}</div>
    </section>`;
  }

  function renderFactionRankEditors() {
    return [
      ['army', 'ВС РФ'],
      ['police', 'УВД'],
      ['gibdd', 'ГИБДД'],
      ['fsb', 'ФСБ'],
      ['rosgvardiya', 'Росгвардия (ФСВНГ)'],
      ['fsin', 'ФСИН'],
      ['mchs', 'МЧС'],
      ['prosecutor', 'Прокуратура'],
      ['investigative_committee', 'Следственный комитет']
    ].map(function (entry) {
      return renderFactionRankEditor(entry[0], entry[1]);
    }).join('');
  }

  function render() {
    if (!state) return;
    playerName.textContent = `${state.name} · ${state.staticId}`;
    content.innerHTML = [
      renderGroup(
        state.faction,
        'faction',
        'Основная фракция',
        state.canInviteFaction,
        state.canManageFaction
      ),
      renderGroup(
        state.organization,
        'organization',
        'Криминальная организация',
        state.canInviteOrganization,
        state.canManageOrganization
      ),
      `<section class="card wide">
        <div class="card-heading"><h2>Приглашения</h2></div>
        ${renderInvitations()}
      </section>`,
      renderFactionRankEditors(),
      renderDirectory()
    ].join('');
  }

  function setState(value) {
    try {
      state = typeof value === 'string' ? JSON.parse(value) : value;
      if (!state || typeof state !== 'object' || !Array.isArray(state.incomingInvitations)) {
        throw new Error('Invalid faction state.');
      }
      render();
    } catch (error) {
      console.error('[RageRP factions] Could not read panel state:', error);
      showNotice('Не удалось загрузить данные фракций.');
    }
  }

  function showNotice(text) {
    notice.textContent = String(text || '');
    notice.classList.add('visible');
    if (noticeTimer !== null) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () {
      notice.classList.remove('visible');
      noticeTimer = null;
    }, 2600);
  }

  document.getElementById('close-button').addEventListener('click', function () {
    sendAction('close');
  });
  document.getElementById('refresh-button').addEventListener('click', function () {
    sendAction('refresh');
  });

  content.addEventListener('submit', function (event) {
    const form = event.target.closest('form[data-form]');
    if (!form) return;
    event.preventDefault();
    if (form.dataset.form === 'faction-rank-add') {
      sendAction('faction-rank-add', {
        factionId: form.dataset.factionId,
        name: String(form.elements.name.value || '').trim(),
        tier: form.elements.tier.value
      });
      form.reset();
      return;
    }

    const input = form.elements.targetStaticId;
    const targetStaticId = String(input.value || '').trim();
    if (!/^\d{3}-\d{3}$/.test(targetStaticId)) {
      showNotice('Введи статик ID в формате 000-000.');
      input.focus();
      return;
    }
    sendAction('invite', {
      scope: form.dataset.scope,
      targetStaticId
    });
    input.value = '';
  });

  content.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'accept' || action === 'decline') {
      sendAction(action, { invitationId: button.dataset.invitation });
    } else if (action === 'leave') {
      sendAction('leave', { scope: button.dataset.scope });
    } else if (action === 'set-rank') {
      const row = button.closest('.member');
      const rankSelect = row && row.querySelector('.rank-select');
      if (!rankSelect) return;
      sendAction('set-rank', {
        scope: button.dataset.scope,
        targetStaticId: button.dataset.target,
        rank: rankSelect.value
      });
    } else if (action.indexOf('faction-rank-') === 0) {
      const row = button.closest('[data-rank-row]');
      const rankId = button.dataset.rankId;
      const factionId = button.dataset.factionId;
      if (action === 'faction-rank-remove' &&
          typeof window.confirm === 'function' &&
          !window.confirm('Удалить это звание? Назначенные звания сначала нужно сменить.')) {
        return;
      }
      if (action === 'faction-rank-update') {
        const name = row && row.querySelector('[data-rank-name]');
        const tier = row && row.querySelector('[data-rank-tier]');
        if (!name || !tier) return;
        sendAction(action, {
          factionId,
          rankId,
          name: String(name.value || '').trim(),
          tier: tier.value
        });
      } else if (action === 'faction-rank-up' || action === 'faction-rank-down') {
        sendAction('faction-rank-move', {
          factionId,
          rankId,
          direction: action === 'faction-rank-up' ? 'up' : 'down'
        });
      } else {
        sendAction(action, { factionId, rankId });
      }
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') sendAction('close');
  });

  window.ragerpFactions = { setState, showNotice };
}());

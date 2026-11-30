(function () {
  const screen = document.getElementById('medical-screen');
  const downedPanel = document.getElementById('downed-panel');
  const defibPanel = document.getElementById('defib-panel');
  const patientName = document.getElementById('patient-name');
  const downedStatus = document.getElementById('downed-status');
  const callButton = document.getElementById('call-ambulance');
  const callTitle = document.getElementById('call-title');
  const callStatus = document.getElementById('call-status');
  const hospitalButton = document.getElementById('hospital-respawn');
  const countdown = document.getElementById('respawn-countdown');
  const adrenalineButton = document.getElementById('adrenaline-use');
  const adrenalineTitle = document.getElementById('adrenaline-title');
  const adrenalineCountLabel = document.getElementById('adrenaline-count');
  const defibPatient = document.getElementById('defib-patient');
  const greenZone = document.getElementById('green-zone');
  const scanLine = document.getElementById('scan-line');
  const instruction = document.getElementById('defib-instruction');
  const shockButton = document.getElementById('shock-button');
  const result = document.getElementById('defib-result');
  const doneButton = document.getElementById('defib-done');

  let mode = '';
  let incidentId = '';
  let respawnDeadline = 0;
  let adrenalineDeadline = 0;
  let adrenalineCount = 0;
  let respawnFocused = false;
  let shockSubmitted = false;
  let shockDeadline = 0;
  let countdownTimer = null;
  let shockTimer = null;

  function trigger(eventName, value) {
    if (typeof mp === 'undefined' || !mp || typeof mp.trigger !== 'function') {
      console.error('[RageRP medical UI] Client bridge is unavailable.');
      return;
    }
    if (value === undefined) mp.trigger(eventName);
    else mp.trigger(eventName, value);
  }

  function setMode(nextMode) {
    mode = nextMode;
    screen.hidden = false;
    screen.classList.toggle('downed-mode', nextMode === 'downed');
    downedPanel.hidden = nextMode !== 'downed';
    defibPanel.hidden = nextMode !== 'defib';
  }

  function updateDownedTimer() {
    if (mode !== 'downed') return;
    const remaining = Math.max(0, respawnDeadline - performance.now());
    const seconds = Math.ceil(remaining / 1000);
    hospitalButton.disabled = seconds > 0;
    countdown.textContent = seconds > 0
      ? `Ожидание: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      : 'Можно отправиться в ЦГБ №7';
    const injectionSeconds = Math.ceil(
      Math.max(0, adrenalineDeadline - performance.now()) / 1000
    );
    const injecting = injectionSeconds > 0;
    adrenalineButton.disabled = injecting || adrenalineCount < 1;
    adrenalineTitle.textContent = injecting
      ? 'Идёт укол адреналина…'
      : 'Использовать адреналин';
    adrenalineCountLabel.textContent = injecting
      ? `Осталось: ${injectionSeconds} сек.`
      : adrenalineCount > 0
        ? `У вас в инвентаре: ${adrenalineCount} шт.`
        : 'Адреналина нет в инвентаре';
    if (seconds === 0 && !respawnFocused) {
      hospitalButton.focus();
      respawnFocused = true;
    } else if (seconds > 0) {
      respawnFocused = false;
    }
  }

  function showDowned(state) {
    if (!state || typeof state !== 'object') return;
    if (shockTimer) clearTimeout(shockTimer);
    setMode('downed');
    patientName.textContent = String(state.name || '');
    const remainingMs = Number(state.remainingMs);
    respawnDeadline = performance.now() +
      (Number.isFinite(remainingMs) ? Math.max(0, remainingMs) : 0);
    const injectionRemainingMs = Number(state.injectionRemainingMs);
    adrenalineDeadline = performance.now() +
      (Number.isFinite(injectionRemainingMs) ? Math.max(0, injectionRemainingMs) : 0);
    const count = Number(state.adrenalineCount);
    adrenalineCount = Number.isSafeInteger(count) ? Math.max(0, count) : 0;
    const waiting = state.status === 'waiting' || state.hasIncident === true;
    callButton.disabled = waiting;
    callTitle.textContent = waiting ? 'Вызов отправлен' : 'Вызвать медиков';
    callStatus.textContent = waiting ? 'Ожидай врача ЦГБ №7' : 'Передать вызов в ЦГБ №7';
    downedStatus.textContent = String(state.notice || (waiting
      ? 'Диспетчерская ЦГБ №7 получила вызов. Ожидай врача.'
      : 'Ты без сознания. Можно вызвать скорую и дождаться помощи.'));
    downedStatus.hidden = !state.notice;
    updateDownedTimer();
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(updateDownedTimer, 250);
  }

  function updateDownedState(state) {
    if (mode !== 'downed' || !state) return;
    showDowned(Object.assign({
      name: patientName.textContent
    }, state));
  }

  function shock() {
    if (mode !== 'defib' || shockSubmitted || doneButton.hidden === false) return;
    shockSubmitted = true;
    shockButton.disabled = true;
    instruction.textContent = 'Разряд подан. Проверяем ритм…';
    trigger('ragerp:medical:defib:shock', incidentId);
  }

  function showDefib(state) {
    if (!state || typeof state !== 'object' ||
        typeof state.incidentId !== 'string' ||
        !/^[a-f0-9]{24}$/i.test(state.incidentId)) return;
    setMode('defib');
    incidentId = state.incidentId;
    shockSubmitted = false;
    result.textContent = '';
    result.style.color = '#73f5a1';
    doneButton.hidden = true;
    shockButton.disabled = false;
    instruction.textContent = 'Нажми ПРОБЕЛ, когда импульс окажется в зелёной зоне';
    defibPatient.textContent = String(state.patientName || 'Пациент');

    const delayMs = Number(state.delayMs);
    const windowMs = Number(state.windowMs);
    const elapsedMs = Number(state.elapsedMs) || 0;
    if (!Number.isFinite(delayMs) || !Number.isFinite(windowMs) ||
        delayMs < 0 || windowMs <= 0) return;
    if (countdownTimer) clearInterval(countdownTimer);
    const totalMs = delayMs + windowMs + 700;
    const zoneStart = Math.max(0, delayMs / totalMs * 100);
    const zoneWidth = Math.max(2, windowMs / totalMs * 100);
    greenZone.style.left = zoneStart + '%';
    greenZone.style.width = zoneWidth + '%';
    scanLine.style.animation = 'none';
    void scanLine.offsetWidth;
    scanLine.style.animationDuration = totalMs + 'ms';
    scanLine.style.animationDelay = `-${elapsedMs}ms`;
    scanLine.style.animationName = 'scan';

    shockDeadline = performance.now() + Math.max(0, totalMs - elapsedMs + 3000);
    if (shockTimer) clearTimeout(shockTimer);
    shockTimer = setTimeout(function () {
      if (mode === 'defib' && !shockSubmitted) {
        shockSubmitted = true;
        shockButton.disabled = true;
        instruction.textContent = 'Импульс прошёл. Подойди к пациенту и попробуй снова.';
        result.textContent = 'Время для разряда истекло.';
        doneButton.hidden = false;
      }
    }, Math.max(0, shockDeadline - performance.now()));
  }

  function showResult(state) {
    if (mode !== 'defib' || !state || typeof state !== 'object') return;
    shockSubmitted = true;
    shockButton.disabled = true;
    if (shockTimer) clearTimeout(shockTimer);
    instruction.textContent = state.success
      ? 'Реанимация завершена'
      : 'Попробуй ещё раз';
    result.textContent = String(state.message || '');
    result.style.color = state.success ? '#73f5a1' : '#ff9b8e';
    doneButton.hidden = false;
  }

  function sendDownedAction(action) {
    if (mode !== 'downed') return;
    if (action === 'call-ambulance') {
      callButton.disabled = true;
      callTitle.textContent = 'Отправляем вызов…';
      callStatus.textContent = 'Связываемся с диспетчерской';
    } else if (action === 'use-adrenaline') {
      adrenalineButton.disabled = true;
      adrenalineTitle.textContent = 'Начинается укол…';
      adrenalineCountLabel.textContent = 'Предмет расходуется при любом исходе';
    }
    trigger('ragerp:medical:action', action);
  }

  callButton.addEventListener('click', function () {
    sendDownedAction('call-ambulance');
  });
  hospitalButton.addEventListener('click', function () {
    if (!hospitalButton.disabled) sendDownedAction('hospital');
  });
  adrenalineButton.addEventListener('click', function () {
    if (!adrenalineButton.disabled) sendDownedAction('use-adrenaline');
  });
  shockButton.addEventListener('click', shock);
  doneButton.addEventListener('click', function () {
    trigger('ragerp:medical:close-request');
  });
  document.addEventListener('keydown', function (event) {
    if (event.code === 'Space' && mode === 'defib' && !shockSubmitted) {
      event.preventDefault();
      shock();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
    }
  });

  window.ragerpMedical = {
    showDowned: showDowned,
    updateDownedState: updateDownedState,
    showDefib: showDefib,
    showResult: showResult
  };
  trigger('ragerp:medical:ui-ready');
})();

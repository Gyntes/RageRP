(function () {
  const stationNameElement = document.getElementById('station-name');
  const vehicleNameElement = document.getElementById('vehicle-name');
  const currentLitersElement = document.getElementById('current-liters');
  const tankCapacityElement = document.getElementById('tank-capacity');
  const tankLevelElement = document.getElementById('tank-level');
  const fuelPercentElement = document.getElementById('fuel-percent');
  const stationStockElement = document.getElementById('station-stock');
  const litersInput = document.getElementById('liters-input');
  const litersSlider = document.getElementById('liters-slider');
  const maxLitersLabel = document.getElementById('max-liters-label');
  const cashBalanceElement = document.getElementById('cash-balance');
  const bankBalanceElement = document.getElementById('bank-balance');
  const totalPriceElement = document.getElementById('total-price');
  const confirmButton = document.getElementById('confirm-refuel');
  const noticeElement = document.getElementById('notice');
  let state = null;
  let paymentMethod = 'cash';
  let noticeTimer = null;

  function formatMoney(amount) {
    return `${Math.trunc(Number(amount) || 0).toLocaleString('ru-RU')} ₽`;
  }

  function formatLiters(amount) {
    return (Math.round(Number(amount) * 10) / 10).toLocaleString('ru-RU');
  }

  function send(action, payload) {
    if (typeof mp === 'undefined' || !mp || typeof mp.trigger !== 'function') {
      setNotice('Это окно доступно только на игровом сервере.');
      return;
    }
    mp.trigger(action, JSON.stringify(payload || {}));
  }

  function setNotice(text) {
    noticeElement.textContent = String(text || '');
    if (noticeTimer !== null) window.clearTimeout(noticeTimer);
    if (noticeElement.textContent) {
      noticeTimer = window.setTimeout(function () {
        noticeTimer = null;
        noticeElement.textContent = '';
      }, 3500);
    }
  }

  function clampLiters(value) {
    const number = Number(value);
    if (!state || !Number.isFinite(number)) return 0;
    return Math.max(0, Math.min(state.maxLiters, Math.trunc(number)));
  }

  function selectedLiters() {
    return clampLiters(litersInput.value);
  }

  function renderSelection() {
    if (!state) return;
    const liters = selectedLiters();
    litersInput.value = String(liters);
    litersSlider.value = String(liters);
    totalPriceElement.textContent = formatMoney(liters * state.pricePerLiter);
    const balance = Number(state.player[paymentMethod]) || 0;
    confirmButton.disabled = liters < 1 || balance < liters * state.pricePerLiter;
  }

  function setLiters(value) {
    const liters = clampLiters(value);
    litersInput.value = String(liters);
    litersSlider.value = String(liters);
    renderSelection();
  }

  function setState(payload) {
    let value = payload;
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch (error) {
        console.error('[RageRP refuel] Could not parse state:', error);
        setNotice('Не удалось загрузить данные заправки.');
        return;
      }
    }
    if (!value || typeof value !== 'object' ||
        typeof value.stationName !== 'string' ||
        typeof value.vehicleName !== 'string' ||
        !Number.isFinite(Number(value.currentFuelLiters)) ||
        !Number.isFinite(Number(value.tankCapacityLiters)) ||
        !Number.isSafeInteger(value.maxLiters) ||
        !Number.isSafeInteger(value.stationStockLiters) ||
        !Number.isSafeInteger(value.pricePerLiter) ||
        !value.player || typeof value.player !== 'object') {
      console.error('[RageRP refuel] Invalid state received.');
      setNotice('Сервер прислал некорректные данные заправки.');
      return;
    }

    state = value;
    stationNameElement.textContent = value.stationName;
    vehicleNameElement.textContent = value.vehicleName;
    currentLitersElement.textContent = formatLiters(value.currentFuelLiters);
    tankCapacityElement.textContent = formatLiters(value.tankCapacityLiters);
    stationStockElement.textContent = `${Number(value.stationStockLiters).toLocaleString('ru-RU')} л`;
    const percent = Math.max(0, Math.min(100,
      Number(value.currentFuelLiters) / Number(value.tankCapacityLiters) * 100
    ));
    tankLevelElement.style.width = `${percent}%`;
    fuelPercentElement.textContent = `${Math.round(percent)}%`;
    litersInput.max = String(value.maxLiters);
    litersSlider.max = String(value.maxLiters);
    maxLitersLabel.textContent = `${value.maxLiters} л`;
    cashBalanceElement.textContent = formatMoney(value.player.cash);
    bankBalanceElement.textContent = formatMoney(value.player.bank);
    setLiters(Math.min(1, value.maxLiters));
  }

  document.querySelectorAll('[data-step]').forEach(function (button) {
    button.addEventListener('click', function () {
      setLiters(selectedLiters() + Number(button.dataset.step));
    });
  });

  litersInput.addEventListener('input', function () {
    setLiters(litersInput.value);
  });

  litersSlider.addEventListener('input', function () {
    setLiters(litersSlider.value);
  });

  document.getElementById('full-tank').addEventListener('click', function () {
    setLiters(state ? state.maxLiters : 0);
  });

  document.querySelectorAll('[data-payment]').forEach(function (button) {
    button.addEventListener('click', function () {
      paymentMethod = button.dataset.payment;
      document.querySelectorAll('[data-payment]').forEach(function (option) {
        option.classList.toggle('selected', option === button);
      });
      renderSelection();
    });
  });

  confirmButton.addEventListener('click', function () {
    const liters = selectedLiters();
    if (!state || liters < 1) {
      setNotice('Выбери объём топлива.');
      return;
    }
    send('ragerp:refuel:purchase', { liters, paymentMethod });
  });

  document.getElementById('close-refuel').addEventListener('click', function () {
    send('ragerp:refuel:close-request', {});
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      send('ragerp:refuel:close-request', {});
    }
  });

  window.ragerpRefuel = { setState, setNotice };
}());

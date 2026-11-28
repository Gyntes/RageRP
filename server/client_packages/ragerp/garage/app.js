(function () {
  const vehicleList = document.getElementById('vehicle-list');

  function triggerClient(eventName, value) {
    if (typeof mp === 'undefined' || !mp || typeof mp.trigger !== 'function') return;
    mp.trigger(eventName, value);
  }

  function closeGarage() {
    triggerClient('ragerp:garage:close-request');
  }

  function renderVehicles(vehicles) {
    vehicleList.replaceChildren();
    if (!Array.isArray(vehicles) || vehicles.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'У тебя пока нет личных автомобилей.';
      vehicleList.appendChild(empty);
      return;
    }

    vehicles.forEach(function (vehicle) {
      const card = document.createElement('article');
      card.className = 'vehicle-card';

      const details = document.createElement('div');
      details.className = 'vehicle-details';
      const name = document.createElement('h2');
      name.textContent = String(vehicle.name || 'Личный автомобиль');
      const plate = document.createElement('p');
      plate.textContent = `Госномер: ${String(vehicle.plate || '—')}`;
      details.append(name, plate);

      const action = document.createElement('button');
      action.className = 'retrieve-button';
      action.type = 'button';
      action.disabled = Boolean(vehicle.isOut);
      action.textContent = vehicle.isOut ? 'Уже в городе' : 'Забрать';
      if (!vehicle.isOut) {
        action.addEventListener('click', function () {
          triggerClient('ragerp:garage:retrieve', String(vehicle.vehicleId || ''));
        });
      }

      card.append(details, action);
      vehicleList.appendChild(card);
    });
  }

  document.getElementById('close-garage').addEventListener('click', closeGarage);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeGarage();
  });

  window.ragerpGarage = {
    setState: function (payload) {
      let state = payload;
      if (typeof state === 'string') {
        try {
          state = JSON.parse(state);
        } catch (error) {
          return;
        }
      }
      renderVehicles(state && state.vehicles);
    }
  };
})();

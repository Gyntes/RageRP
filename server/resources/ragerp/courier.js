const DELIVERY_RADIUS_METERS = 4;
const DELIVERIES_PER_ROUTE = 3;
const PAY_PER_DELIVERY = 600;
const MIN_DELIVERY_INTERVAL_MS = 2 * 60 * 1000;
const ROUTE_TIMEOUT_MS = 45 * 60 * 1000;
const OFFICE_INTERACTION_RADIUS = 8;

const OFFICE = Object.freeze({
  name: 'Курьерская служба',
  position: Object.freeze({ x: 148.35, y: -1011.82, z: 29.37 })
});

const UNIFORMS = Object.freeze([
  Object.freeze({
    id: 'set-1',
    name: 'Комплект 1',
    male: Object.freeze({ torso: 0, legs: 0, shoes: 0, undershirt: 0, top: 1 }),
    female: Object.freeze({ torso: 0, legs: 0, shoes: 0, undershirt: 0, top: 1 })
  }),
  Object.freeze({
    id: 'set-2',
    name: 'Комплект 2',
    male: Object.freeze({ torso: 0, legs: 1, shoes: 1, undershirt: 0, top: 2 }),
    female: Object.freeze({ torso: 0, legs: 1, shoes: 1, undershirt: 0, top: 2 })
  }),
  Object.freeze({
    id: 'set-3',
    name: 'Комплект 3',
    male: Object.freeze({ torso: 0, legs: 2, shoes: 2, undershirt: 0, top: 3 }),
    female: Object.freeze({ torso: 0, legs: 2, shoes: 2, undershirt: 0, top: 3 })
  })
]);

const DELIVERY_STOPS = Object.freeze([
  Object.freeze({
    id: 'legion-square',
    name: 'Площадь Легиона',
    position: Object.freeze({ x: 195.17, y: -933.77, z: 30.69 })
  }),
  Object.freeze({
    id: 'strawberry',
    name: 'Строберри',
    position: Object.freeze({ x: 74.7, y: -1547.9, z: 29.3 })
  }),
  Object.freeze({
    id: 'la-mesa',
    name: 'Ла-Меса',
    position: Object.freeze({ x: 754.5, y: -966.7, z: 24.6 })
  }),
  Object.freeze({
    id: 'hawick',
    name: 'Хавик',
    position: Object.freeze({ x: 347.7, y: -206.5, z: 54.1 })
  }),
  Object.freeze({
    id: 'little-seoul',
    name: 'Литл-Сеул',
    position: Object.freeze({ x: -696.7, y: -883.6, z: 24.5 })
  }),
  Object.freeze({
    id: 'vespucci',
    name: 'Веспуччи',
    position: Object.freeze({ x: -1150.7, y: -1520, z: 10.6 })
  }),
  Object.freeze({
    id: 'mirror-park',
    name: 'Миррор-Парк',
    position: Object.freeze({ x: 1131.1, y: -465, z: 66.5 })
  }),
  Object.freeze({
    id: 'del-perro',
    name: 'Дель-Перро',
    position: Object.freeze({ x: -1444.9, y: -531.5, z: 34.7 })
  })
]);

const deliveryStopById = new Map(DELIVERY_STOPS.map((stop) => [stop.id, stop]));

function isValidPosition(position) {
  return position &&
    [position.x, position.y, position.z].every((value) =>
      Number.isFinite(Number(value))
    ) &&
    Math.abs(Number(position.x)) <= 10000 &&
    Math.abs(Number(position.y)) <= 10000 &&
    Math.abs(Number(position.z)) <= 1000;
}

function distanceSquared(first, second) {
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function isValidRoute(route) {
  return route && typeof route === 'object' &&
    Array.isArray(route.stopIds) &&
    route.stopIds.length === DELIVERIES_PER_ROUTE &&
    new Set(route.stopIds).size === route.stopIds.length &&
    route.stopIds.every((stopId) => deliveryStopById.has(stopId)) &&
    Number.isSafeInteger(route.nextStopIndex) &&
    route.nextStopIndex >= 0 &&
    route.nextStopIndex < route.stopIds.length &&
    Number.isSafeInteger(route.startedAt) &&
    (route.lastDeliveryAt === null ||
      Number.isSafeInteger(route.lastDeliveryAt));
}

function createRoute(startPosition, now, random) {
  const startedAt = Number(now);
  if (!isValidPosition(startPosition) || !Number.isSafeInteger(startedAt)) {
    throw new TypeError('A valid start position and timestamp are required.');
  }

  const randomValue = typeof random === 'function' ? random : Math.random;
  const remainingStops = DELIVERY_STOPS.slice();
  const selectedStops = [];
  let previousPosition = {
    x: Number(startPosition.x),
    y: Number(startPosition.y),
    z: Number(startPosition.z)
  };

  while (selectedStops.length < DELIVERIES_PER_ROUTE) {
    remainingStops.sort((left, right) =>
      distanceSquared(previousPosition, left.position) -
      distanceSquared(previousPosition, right.position)
    );
    const nearestCandidates = remainingStops.slice(
      0,
      selectedStops.length === 0 ? 1 : 3
    );
    const sample = Number(randomValue());
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
      throw new TypeError('The route randomizer must return a value in [0, 1).');
    }
    const selectedIndex = Math.floor(sample * nearestCandidates.length);
    const [selected] = nearestCandidates.splice(selectedIndex, 1);
    selectedStops.push(selected);
    remainingStops.splice(remainingStops.indexOf(selected), 1);
    previousPosition = selected.position;
  }

  return {
    stopIds: selectedStops.map((stop) => stop.id),
    nextStopIndex: 0,
    startedAt,
    lastDeliveryAt: null
  };
}

function currentStop(route) {
  if (!isValidRoute(route)) return null;
  return deliveryStopById.get(route.stopIds[route.nextStopIndex]) || null;
}

function uniformFor(id, gender) {
  const preset = UNIFORMS.find((uniform) => uniform.id === id);
  if (!preset || (gender !== 'male' && gender !== 'female')) return null;
  return preset[gender];
}

function publicUniforms() {
  return UNIFORMS.map(({ id, name }) => ({ id, name }));
}

function publicRouteState(route) {
  const stop = currentStop(route);
  if (!stop) return { active: false };
  return {
    active: true,
    deliveryNumber: route.nextStopIndex + 1,
    totalDeliveries: route.stopIds.length,
    rewardPerDelivery: PAY_PER_DELIVERY,
    stop: {
      id: stop.id,
      name: stop.name,
      position: stop.position
    }
  };
}

function deliveryQuote(route, options, now) {
  const currentTime = Number(now);
  const state = options && typeof options === 'object' ? options : {};
  const cash = Number(state.cash);
  if (!isValidRoute(route)) return { error: 'no-active-route' };
  if (!Number.isSafeInteger(currentTime) || currentTime < route.startedAt) {
    return { error: 'invalid-time' };
  }
  if (currentTime - route.startedAt > ROUTE_TIMEOUT_MS) {
    return { error: 'route-expired' };
  }
  if (state.dimension !== 0) return { error: 'invalid-dimension' };
  if (state.inVehicle) return { error: 'exit-vehicle' };
  if (!isValidPosition(state.position)) return { error: 'invalid-position' };

  const stop = currentStop(route);
  if (!stop || distanceSquared(state.position, stop.position) >
      DELIVERY_RADIUS_METERS * DELIVERY_RADIUS_METERS) {
    return { error: 'too-far' };
  }

  const lastDeliveryAt = route.lastDeliveryAt === null
    ? route.startedAt
    : route.lastDeliveryAt;
  const retryAfterMs = lastDeliveryAt + MIN_DELIVERY_INTERVAL_MS - currentTime;
  if (retryAfterMs > 0) return { error: 'too-soon', retryAfterMs };
  if (!Number.isSafeInteger(cash) || cash < 0 ||
      !Number.isSafeInteger(cash + PAY_PER_DELIVERY)) {
    return { error: 'invalid-balance' };
  }

  return {
    reward: PAY_PER_DELIVERY,
    cashAfter: cash + PAY_PER_DELIVERY,
    nextStopIndex: route.nextStopIndex + 1,
    completed: route.nextStopIndex + 1 >= route.stopIds.length,
    stopId: stop.id
  };
}

function advanceRoute(route, now) {
  if (!isValidRoute(route) || !Number.isSafeInteger(Number(now))) {
    throw new TypeError('A valid courier route and timestamp are required.');
  }
  route.nextStopIndex += 1;
  route.lastDeliveryAt = Number(now);
  return route.nextStopIndex >= route.stopIds.length;
}

module.exports = {
  DELIVERY_RADIUS_METERS,
  DELIVERY_STOPS,
  DELIVERIES_PER_ROUTE,
  MIN_DELIVERY_INTERVAL_MS,
  PAY_PER_DELIVERY,
  ROUTE_TIMEOUT_MS,
  OFFICE,
  OFFICE_INTERACTION_RADIUS,
  UNIFORMS,
  advanceRoute,
  createRoute,
  currentStop,
  deliveryQuote,
  publicRouteState,
  publicUniforms,
  uniformFor
};

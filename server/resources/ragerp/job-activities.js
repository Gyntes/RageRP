const EMPLOYER_RADIUS = 8;
const TASK_RADIUS = 7;
const ROUTE_TIMEOUT_MS = 60 * 60 * 1000;
const MAX_SAFE_CASH = Number.MAX_SAFE_INTEGER;

const WORKS = Object.freeze({
  'waste-collector': Object.freeze({
    employer: Object.freeze({ x: -350.4, y: -1530.1, z: 27.7 }),
    mode: 'route',
    requiresVehicle: true,
    vehicleModel: 'trash',
    finishStopId: 'waste-8',
    routeLength: 6,
    minStepMs: 45000,
    rewardPerStep: 150,
    completionBonus: 300,
    stops: Object.freeze([
      { id: 'waste-1', name: 'Строберри', position: { x: 288.3, y: -1746.2, z: 29.2 } },
      { id: 'waste-2', name: 'Дэвис', position: { x: 111.2, y: -1940.4, z: 20.8 } },
      { id: 'waste-3', name: 'Ла-Пуэрта', position: { x: -674.1, y: -1207.6, z: 10.6 } },
      { id: 'waste-4', name: 'Веспуччи', position: { x: -1057.2, y: -1138.4, z: 2.2 } },
      { id: 'waste-5', name: 'Литл-Сеул', position: { x: -712.8, y: -875.5, z: 23.5 } },
      { id: 'waste-6', name: 'Ла-Меса', position: { x: 822.1, y: -1048.4, z: 27.2 } },
      { id: 'waste-7', name: 'Миррор-Парк', position: { x: 1041.6, y: -501.3, z: 63.8 } },
      { id: 'waste-8', name: 'Разгрузка на свалке', reward: 0, position: { x: -427.8, y: -1719.4, z: 19.0 } }
    ])
  }),
  'cash-collector': Object.freeze({
    employer: Object.freeze({ x: 149.8, y: -1040.6, z: 29.4 }),
    mode: 'route',
    requiresVehicle: true,
    vehicleModel: 'stockade',
    finishStopId: 'cash-1',
    routeLength: 5,
    minStepMs: 60000,
    rewardPerStep: 250,
    completionBonus: 500,
    stops: Object.freeze([
      { id: 'cash-1', name: 'Сдача наличности в банке', reward: 0, position: { x: 147.8, y: -1035.8, z: 29.3 } },
      { id: 'cash-2', name: 'Строберри', position: { x: 296.5, y: -894.2, z: 29.2 } },
      { id: 'cash-3', name: 'Дэвис', position: { x: 119.1, y: -883.8, z: 31.1 } },
      { id: 'cash-4', name: 'Ла-Меса', position: { x: 1126.7, y: -980.1, z: 45.4 } },
      { id: 'cash-5', name: 'Хавик', position: { x: 314.2, y: -278.7, z: 54.2 } },
      { id: 'cash-6', name: 'Веспуччи', position: { x: -821.6, y: -1081.9, z: 11.1 } },
      { id: 'cash-7', name: 'Дель-Перро', position: { x: -1305.4, y: -706.2, z: 25.3 } }
    ])
  }),
  driver: Object.freeze({
    employer: Object.freeze({ x: 453.1, y: -600.2, z: 28.6 }),
    mode: 'route',
    requiresVehicle: true,
    vehicleTiers: Object.freeze([
      { level: 0, model: 'utillitruck' },
      { level: 5, model: 'bus' },
      { level: 10, model: 'mule' },
      { level: 15, model: 'bus' },
      { level: 25, model: 'airbus' }
    ]),
    routeLength: 5,
    minStepMs: 45000,
    rewardPerStep: 250,
    completionBonus: 400,
    stops: Object.freeze([
      { id: 'driver-1', name: 'Пиллбокс-Хилл', position: { x: 190.6, y: -707.8, z: 33.1 } },
      { id: 'driver-2', name: 'Строберри', position: { x: 302.8, y: -1205.3, z: 29.3 } },
      { id: 'driver-3', name: 'Веспуччи', position: { x: -700.5, y: -915.6, z: 19.2 } },
      { id: 'driver-4', name: 'Дель-Перро', position: { x: -1211.4, y: -1022.7, z: 8.3 } },
      { id: 'driver-5', name: 'Рокфорд-Хиллз', position: { x: -552.3, y: -213.7, z: 37.6 } },
      { id: 'driver-6', name: 'Миррор-Парк', position: { x: 1137.6, y: -468.3, z: 66.7 } },
      { id: 'driver-7', name: 'Ла-Меса', position: { x: 832.4, y: -1025.3, z: 27.2 } }
    ])
  }),
  sweeper: Object.freeze({
    employer: Object.freeze({ x: 129.4, y: -303.2, z: 46.5 }),
    mode: 'route',
    requiresVehicle: true,
    vehicleModel: 'utillitruck2',
    routeLength: 6,
    minStepMs: 60000,
    rewardPerStep: 200,
    completionBonus: 400,
    stops: Object.freeze([
      { id: 'sweep-1', name: 'Пиллбокс-Хилл', position: { x: 169.4, y: -517.1, z: 33.2 } },
      { id: 'sweep-2', name: 'Строберри', position: { x: 302.4, y: -1351.1, z: 31.3 } },
      { id: 'sweep-3', name: 'Ла-Пуэрта', position: { x: -888.3, y: -1232.7, z: 5.2 } },
      { id: 'sweep-4', name: 'Веспуччи', position: { x: -1153.3, y: -803.4, z: 15.0 } },
      { id: 'sweep-5', name: 'Рокфорд-Хиллз', position: { x: -592.9, y: -154.5, z: 38.2 } },
      { id: 'sweep-6', name: 'Миррор-Парк', position: { x: 933.8, y: -172.3, z: 74.4 } },
      { id: 'sweep-7', name: 'Ла-Меса', position: { x: 777.1, y: -1057.4, z: 27.2 } }
    ])
  }),
  mechanic: Object.freeze({
    employer: Object.freeze({ x: 734.2, y: -1087.3, z: 22.2 }),
    mode: 'route',
    requiresVehicle: true,
    vehicleModel: 'towtruck',
    routeLength: 6,
    minStepMs: 180000,
    rewardPerStep: 700,
    completionBonus: 0,
    stops: Object.freeze([
      { id: 'mechanic-1', name: 'Ремонтный вызов · Строберри', reward: 700, position: { x: 348.2, y: -1717.8, z: 29.3 } },
      { id: 'mechanic-2', name: 'Эвакуация · Ла-Пуэрта', reward: 1200, position: { x: -780.4, y: -1338.1, z: 5.0 } },
      { id: 'mechanic-3', name: 'Ремонтный вызов · Веспуччи', reward: 700, position: { x: -1198.4, y: -1077.6, z: 7.8 } },
      { id: 'mechanic-4', name: 'Эвакуация · Рокфорд-Хиллз', reward: 1200, position: { x: -489.1, y: 297.3, z: 83.3 } },
      { id: 'mechanic-5', name: 'Ремонтный вызов · Ла-Меса', reward: 700, position: { x: 1018.2, y: -778.2, z: 57.9 } },
      { id: 'mechanic-6', name: 'Эвакуация · Миррор-Парк', reward: 1200, position: { x: 1176.3, y: -355.8, z: 69.2 } }
    ])
  }),
  clown: Object.freeze({
    employer: Object.freeze({ x: -1284.5, y: -567.0, z: 30.6 }),
    mode: 'route',
    requiresVehicle: false,
    routeLength: 3,
    minStepMs: 120000,
    rewardPerStep: 500,
    completionBonus: 0,
    stops: Object.freeze([
      { id: 'clown-1', name: 'Парк Миррор-Парк', position: { x: 1031.8, y: -765.9, z: 57.9 } },
      { id: 'clown-2', name: 'Пляж Дель-Перро', position: { x: -1501.2, y: -1026.5, z: 6.1 } },
      { id: 'clown-3', name: 'Парк Строберри', position: { x: 181.2, y: -1217.3, z: 29.3 } },
      { id: 'clown-4', name: 'Площадь Легиона', position: { x: 196.2, y: -934.2, z: 30.7 } }
    ])
  }),
  diver: Object.freeze({
    employer: Object.freeze({ x: -1472.8, y: -1030.3, z: 6.1 }),
    sellPoint: Object.freeze({ x: -1472.8, y: -1030.3, z: 6.1 }),
    mode: 'collect',
    collectCooldownMs: 300000,
    zones: Object.freeze([
      { name: 'Побережье Дель-Перро', x: -1610.0, y: -1120.0, z: -5.0, radius: 100 },
      { name: 'Открытый берег', x: -1820.0, y: -900.0, z: -5.0, radius: 120 }
    ]),
    loot: Object.freeze([
      { id: 'diver_relic', name: 'Морская реликвия', value: 1200, weight: 65 },
      { id: 'diver_watch', name: 'Найденные часы', value: 1800, weight: 25 },
      { id: 'diver_jewel', name: 'Старое украшение', value: 3000, weight: 10 }
    ]),
    gear: Object.freeze([
      { id: 'diving_suit', name: 'Комплект для погружений', price: 2500, level: 0 }
    ])
  }),
  'mushroom-picker': Object.freeze({
    employer: Object.freeze({ x: -679.1, y: 583.6, z: 143.0 }),
    sellPoint: Object.freeze({ x: -679.1, y: 583.6, z: 143.0 }),
    mode: 'collect',
    collectCooldownMs: 60000,
    zones: Object.freeze([
      { name: 'Лес Вайнвуд', x: -510.0, y: 540.0, z: 120.0, radius: 240 },
      { name: 'Холмы Ричман', x: -310.0, y: 700.0, z: 150.0, radius: 180 }
    ]),
    loot: Object.freeze([
      { id: 'mushroom_common', name: 'Лесной гриб', value: 100, weight: 48 },
      { id: 'mushroom_good', name: 'Отборный гриб', value: 220, weight: 30 },
      { id: 'mushroom_rare', name: 'Редкий гриб', value: 480, weight: 17 },
      { id: 'mushroom_poisonous', name: 'Ядовитый гриб', value: 70, weight: 5 }
    ]),
    products: Object.freeze([
      { id: 'mushroom_extract', name: 'Грибной экстракт', value: 700 }
    ]),
    gear: Object.freeze([
      { id: 'knife_1', name: 'Нож грибника', price: 500, level: 0 },
      { id: 'knife_2', name: 'Усиленный нож', price: 1500, level: 5 },
      { id: 'knife_3', name: 'Профессиональный нож', price: 3000, level: 10 },
      { id: 'knife_4', name: 'Мастерский нож', price: 5000, level: 20 }
    ])
  }),
  prospector: Object.freeze({
    employer: Object.freeze({ x: -1710.9, y: -1055.6, z: 13.0 }),
    sellPoint: Object.freeze({ x: 102.1, y: -1941.4, z: 20.8 }),
    mode: 'collect',
    collectCooldownMs: 90000,
    zones: Object.freeze([
      { name: 'Пляж Дель-Перро', x: -1570.0, y: -1100.0, z: 3.0, radius: 180 },
      { name: 'Берег Веспуччи', x: -1300.0, y: -1220.0, z: 4.0, radius: 160 }
    ]),
    loot: Object.freeze([
      { id: 'treasure_scrap', name: 'Старый металл', value: 120, weight: 45 },
      { id: 'treasure_coin', name: 'Старинная монета', value: 280, weight: 30 },
      { id: 'treasure_watch', name: 'Карманные часы', value: 650, weight: 18 },
      { id: 'treasure_gold', name: 'Золотой самородок', value: 1400, weight: 7 }
    ]),
    gear: Object.freeze([
      { id: 'detector_1', name: 'Базовый металлоискатель', price: 1750, level: 0 },
      { id: 'detector_2', name: 'Металлоискатель MK1', price: 2500, level: 5 },
      { id: 'detector_3', name: 'Металлоискатель MK2', price: 3900, level: 10 },
      { id: 'detector_4', name: 'Металлоискатель MK3', price: 5200, level: 15 },
      { id: 'detector_5', name: 'Профессиональный металлоискатель', price: 7750, level: 20 },
      { id: 'shovel', name: 'Лопата', price: 800, level: 0 }
    ])
  }),
  fishing: Object.freeze({
    employer: Object.freeze({ x: -1200.0, y: -1500.0, z: 4.3 }),
    sellPoint: Object.freeze({ x: -1200.0, y: -1500.0, z: 4.3 }),
    mode: 'collect',
    collectCooldownMs: 60000,
    zones: Object.freeze([
      { name: 'Пирс Дель-Перро', x: -1200.0, y: -1500.0, z: 2.0, radius: 75 },
      { name: 'Пляж Веспуччи', x: -1810.0, y: -1220.0, z: 2.0, radius: 90 },
      { name: 'Порт Лос-Сантоса', x: 850.0, y: -3000.0, z: 2.0, radius: 100 }
    ]),
    loot: Object.freeze([
      { id: 'fish_sardine', name: 'Сардина', value: 100, weight: 45 },
      { id: 'fish_bass', name: 'Окунь', value: 220, weight: 30 },
      { id: 'fish_salmon', name: 'Лосось', value: 450, weight: 18 },
      { id: 'fish_tuna', name: 'Тунец', value: 950, weight: 7 }
    ]),
    gear: Object.freeze([
      { id: 'rod_1', name: 'Удочка', price: 500, level: 0 },
      { id: 'rod_2', name: 'Спиннинг', price: 1500, level: 5 },
      { id: 'rod_3', name: 'Профессиональная снасть', price: 3000, level: 10 },
      { id: 'bait', name: 'Наживка ×10', price: 100, level: 0, quantity: 10 }
    ])
  }),
  shawarma: Object.freeze({
    employer: Object.freeze({ x: -537.8, y: -192.4, z: 38.2 }),
    mode: 'vendor',
    minSaleMs: 60000,
    ingredientPackPrice: 500,
    ingredientPackQuantity: 5,
    salePrice: 300
  })
});

const workById = new Map(Object.entries(WORKS));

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

function isNear(position, target, radius) {
  return isValidPosition(position) && isValidPosition(target) &&
    distanceSquared(position, target) <= radius * radius;
}

function workFor(jobId) {
  return workById.get(jobId) || null;
}

function employerFor(jobId) {
  const work = workFor(jobId);
  return work ? work.employer : null;
}

function vehicleModelFor(jobId, level) {
  const work = workFor(jobId);
  if (!work || !work.requiresVehicle) return null;
  if (!Array.isArray(work.vehicleTiers)) return work.vehicleModel || null;
  const currentLevel = Math.max(0, Math.trunc(Number(level) || 0));
  const tier = work.vehicleTiers.reduce((selected, entry) =>
    currentLevel >= entry.level && (!selected || entry.level > selected.level)
      ? entry
      : selected,
  null);
  return tier ? tier.model : null;
}

function isAtEmployer(jobId, position, dimension) {
  const employer = employerFor(jobId);
  return dimension === 0 && Boolean(employer) &&
    isNear(position, employer, EMPLOYER_RADIUS);
}

function currentStop(route) {
  if (!route || !Array.isArray(route.stopIds)) return null;
  const work = workFor(route.jobId);
  if (!work || !Array.isArray(work.stops) ||
      !Number.isInteger(route.nextStopIndex) ||
      route.nextStopIndex < 0 ||
      route.nextStopIndex >= route.stopIds.length) return null;
  return work.stops.find((stop) =>
    stop.id === route.stopIds[route.nextStopIndex]
  ) || null;
}

function createRoute(jobId, startPosition, now, level, random) {
  const work = workFor(jobId);
  const startedAt = Number(now);
  if (!work || work.mode !== 'route' || !isValidPosition(startPosition) ||
      !Number.isSafeInteger(startedAt)) {
    throw new TypeError('A valid route job, position, and timestamp are required.');
  }

  const available = work.stops.slice();
  const finishStop = work.finishStopId
    ? available.find((stop) => stop.id === work.finishStopId)
    : null;
  if (work.finishStopId && !finishStop) {
    throw new TypeError('The configured route finish point does not exist.');
  }
  const routeStops = finishStop
    ? available.filter((stop) => stop.id !== finishStop.id)
    : available;
  const routeLength = Math.min(
    available.length,
    work.routeLength + Math.floor(Math.max(0, Number(level) || 0) / 10)
  );
  const selectedStopCount = routeLength - (finishStop ? 1 : 0);
  const randomValue = typeof random === 'function' ? random : Math.random;
  const stopIds = [];
  let previousPosition = startPosition;

  while (stopIds.length < selectedStopCount) {
    routeStops.sort((left, right) =>
      distanceSquared(previousPosition, left.position) -
      distanceSquared(previousPosition, right.position)
    );
    const candidates = routeStops.slice(0, stopIds.length === 0 ? 1 : 3);
    const sample = Number(randomValue());
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
      throw new TypeError('The route randomizer must return a value in [0, 1).');
    }
    const selected = candidates[Math.floor(sample * candidates.length)];
    stopIds.push(selected.id);
    routeStops.splice(routeStops.indexOf(selected), 1);
    previousPosition = selected.position;
  }
  if (finishStop) stopIds.push(finishStop.id);

  return { jobId, stopIds, nextStopIndex: 0, startedAt, lastStepAt: null };
}

function isValidRoute(route) {
  const work = route && workFor(route.jobId);
  return Boolean(work && work.mode === 'route' &&
    Array.isArray(route.stopIds) && route.stopIds.length > 0 &&
    new Set(route.stopIds).size === route.stopIds.length &&
    route.stopIds.every((id) => work.stops.some((stop) => stop.id === id)) &&
    Number.isInteger(route.nextStopIndex) &&
    route.nextStopIndex >= 0 &&
    route.nextStopIndex < route.stopIds.length &&
    Number.isSafeInteger(route.startedAt) &&
    (route.lastStepAt === null || Number.isSafeInteger(route.lastStepAt)));
}

function routeQuote(route, options, now, level) {
  const work = route && workFor(route.jobId);
  const state = options && typeof options === 'object' ? options : {};
  const currentTime = Number(now);
  const rankLevel = Math.max(0, Math.trunc(Number(level) || 0));
  const cash = Number(state.cash);
  if (!isValidRoute(route)) return { error: 'no-active-route' };
  if (!Number.isSafeInteger(currentTime) || currentTime < route.startedAt) {
    return { error: 'invalid-time' };
  }
  if (currentTime - route.startedAt > ROUTE_TIMEOUT_MS) {
    return { error: 'route-expired' };
  }
  if (state.dimension !== 0) return { error: 'invalid-dimension' };
  if (Boolean(state.inVehicle) !== Boolean(work.requiresVehicle)) {
    return { error: work.requiresVehicle ? 'enter-vehicle' : 'exit-vehicle' };
  }
  if (!isValidPosition(state.position)) return { error: 'invalid-position' };

  const stop = currentStop(route);
  if (!stop || !isNear(state.position, stop.position, TASK_RADIUS)) {
    return { error: 'too-far' };
  }
  const lastStepAt = route.lastStepAt === null
    ? route.startedAt
    : route.lastStepAt;
  const retryAfterMs = lastStepAt + work.minStepMs - currentTime;
  if (retryAfterMs > 0) return { error: 'too-soon', retryAfterMs };

  const completed = route.nextStopIndex + 1 >= route.stopIds.length;
  const baseReward = (Number.isSafeInteger(stop.reward) ? stop.reward : work.rewardPerStep) +
    (completed ? work.completionBonus : 0);
  const reward = Math.floor(baseReward * (1 + Math.min(rankLevel, 40) * 0.005));
  if (!Number.isSafeInteger(cash) || cash < 0 ||
      !Number.isSafeInteger(cash + reward) || cash + reward > MAX_SAFE_CASH) {
    return { error: 'invalid-balance' };
  }

  return {
    reward,
    completed,
    nextStopIndex: route.nextStopIndex + 1,
    stopName: stop.name,
    retryAfterMs: work.minStepMs,
    cashAfter: cash + reward
  };
}

function advanceRoute(route, now) {
  if (!isValidRoute(route) || !Number.isSafeInteger(Number(now))) {
    throw new TypeError('A valid work route and timestamp are required.');
  }
  route.nextStopIndex += 1;
  route.lastStepAt = Number(now);
  return route.nextStopIndex >= route.stopIds.length;
}

function normalizeJobData(character, jobId) {
  const allData = character && character.jobData &&
    typeof character.jobData === 'object' &&
    !Array.isArray(character.jobData)
    ? character.jobData
    : {};
  const source = allData[jobId] &&
    typeof allData[jobId] === 'object' &&
    !Array.isArray(allData[jobId])
    ? allData[jobId]
    : {};
  const inventory = source.inventory &&
    typeof source.inventory === 'object' &&
    !Array.isArray(source.inventory)
    ? source.inventory
    : {};
  const gear = source.gear &&
    typeof source.gear === 'object' &&
    !Array.isArray(source.gear)
    ? source.gear
    : {};
  return {
    inventory: Object.keys(inventory).reduce((result, id) => {
      const quantity = Number(inventory[id]);
      if (Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 10000) {
        result[id] = quantity;
      }
      return result;
    }, {}),
    gear: Object.assign({}, gear),
    lastActionAt: Number.isSafeInteger(source.lastActionAt)
      ? source.lastActionAt
      : 0,
    bait: Number.isSafeInteger(source.bait) && source.bait > 0
      ? Math.min(source.bait, 1000)
      : 0,
    servings: Number.isSafeInteger(source.servings) && source.servings > 0
      ? Math.min(source.servings, 1000)
      : 0
  };
}

function storeJobData(character, jobId, data) {
  if (!character.jobData || typeof character.jobData !== 'object' ||
      Array.isArray(character.jobData)) character.jobData = {};
  character.jobData[jobId] = data;
}

function weightedItem(items, random) {
  const randomValue = Number((typeof random === 'function' ? random : Math.random)());
  if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue >= 1) {
    throw new TypeError('The loot randomizer must return a value in [0, 1).');
  }
  const totalWeight = items.reduce((total, item) => total + item.weight, 0);
  let remaining = randomValue * totalWeight;
  for (const item of items) {
    remaining -= item.weight;
    if (remaining < 0) return item;
  }
  return items[items.length - 1];
}

function collect(jobId, character, options, now, random) {
  const work = workFor(jobId);
  const state = options && typeof options === 'object' ? options : {};
  const currentTime = Number(now);
  if (!work || work.mode !== 'collect') return { error: 'invalid-job' };
  if (state.dimension !== 0 || state.inVehicle || !isValidPosition(state.position)) {
    return { error: 'invalid-state' };
  }
  const zone = work.zones.find((entry) =>
    isNear(state.position, entry, entry.radius)
  );
  if (!zone) return { error: 'outside-zone' };
  if (jobId === 'diver' && Number(state.position.z) > -1) {
    return { error: 'not-underwater' };
  }

  const data = normalizeJobData(character, jobId);
  if (jobId === 'prospector' && !data.gear.detectorLevel) {
    return { error: 'need-detector' };
  }
  if (jobId === 'fishing' && (!data.gear.rodLevel || data.bait < 1)) {
    return { error: data.bait < 1 ? 'need-bait' : 'need-rod' };
  }
  if (jobId === 'diver' && !data.gear.divingSuit) {
    return { error: 'need-diving-suit' };
  }
  const cooldown = jobId === 'prospector' && data.gear.shovel
    ? 60000
    : work.collectCooldownMs;
  const retryAfterMs = data.lastActionAt + cooldown - currentTime;
  if (!Number.isSafeInteger(currentTime) || retryAfterMs > 0) {
    return {
      error: retryAfterMs > 0 ? 'too-soon' : 'invalid-time',
      retryAfterMs: Math.max(0, retryAfterMs)
    };
  }

  let lootTable = work.loot;
  if (jobId === 'mushroom-picker' && data.gear.knifeLevel >= 2) {
    lootTable = work.loot.map((item) => ({
      ...item,
      weight: item.weight * (item.id === 'mushroom_rare' ? 1.6 : 1)
    }));
  } else if (jobId === 'prospector' && data.gear.detectorLevel >= 3) {
    lootTable = work.loot.map((item) => ({
      ...item,
      weight: item.weight * (item.id === 'treasure_gold' ? 1.5 : 1)
    }));
  } else if (jobId === 'fishing' && data.gear.rodLevel >= 2) {
    lootTable = work.loot.map((item) => ({
      ...item,
      weight: item.weight * (item.id === 'fish_tuna' ? 1.5 : 1)
    }));
  }

  const item = weightedItem(lootTable, random);
  const inventory = Object.assign({}, data.inventory);
  const doubleChance = jobId === 'mushroom-picker'
    ? Math.min(30, Math.max(0, Number(data.gear.knifeLevel) || 0) * 5)
    : 0;
  const doubleRoll = Number((typeof random === 'function' ? random : Math.random)());
  if (!Number.isFinite(doubleRoll) || doubleRoll < 0 || doubleRoll >= 1) {
    throw new TypeError('The loot randomizer must return a value in [0, 1).');
  }
  const quantity = doubleRoll * 100 < doubleChance ? 2 : 1;
  if ((inventory[item.id] || 0) + quantity > 10000) {
    return { error: 'inventory-limit' };
  }
  inventory[item.id] = (inventory[item.id] || 0) + quantity;
  data.inventory = inventory;
  data.lastActionAt = currentTime;
  if (jobId === 'fishing') data.bait -= 1;

  return {
    data,
    itemId: item.id,
    itemName: item.name,
    quantity,
    xp: 100
  };
}

function sellAll(jobId, character, position, dimension) {
  const work = workFor(jobId);
  if (!work || !work.sellPoint || dimension !== 0 ||
      !isNear(position, work.sellPoint, EMPLOYER_RADIUS)) {
    return { error: 'not-at-market' };
  }
  const data = normalizeJobData(character, jobId);
  const lootValues = new Map(
    work.loot.concat(work.products || []).map((item) => [item.id, item.value])
  );
  let total = 0;
  let quantity = 0;
  Object.keys(data.inventory).forEach((itemId) => {
    const value = lootValues.get(itemId);
    if (!value) return;
    const count = data.inventory[itemId];
    total += value * count;
    quantity += count;
    delete data.inventory[itemId];
  });
  if (quantity < 1) return { error: 'nothing-to-sell' };
  if (!Number.isSafeInteger(total) || total < 1) return { error: 'invalid-sale' };
  return { data, total, quantity, xp: Math.min(1000, quantity * 20) };
}

function purchaseGear(jobId, character, itemId, position, dimension, level) {
  const work = workFor(jobId);
  if (!work || !Array.isArray(work.gear) ||
      !isAtEmployer(jobId, position, dimension)) {
    return { error: 'not-at-shop' };
  }
  const item = work.gear.find((entry) => entry.id === itemId);
  if (!item) return { error: 'invalid-item' };
  if (Number(level) < item.level) return { error: 'level-required', level: item.level };
  const cash = Number(character.cash);
  if (!Number.isSafeInteger(cash) || cash < item.price) {
    return { error: 'insufficient-cash' };
  }

  const data = normalizeJobData(character, jobId);
  if (item.id === 'bait') {
    if (data.bait > 990) return { error: 'inventory-limit' };
    data.bait += item.quantity;
  } else {
    const gearKey = jobId === 'mushroom-picker'
      ? 'knifeLevel'
      : jobId === 'prospector'
        ? item.id === 'shovel' ? 'shovel' : 'detectorLevel'
        : jobId === 'fishing'
          ? 'rodLevel'
        : jobId === 'diver'
          ? 'divingSuit'
          : item.id;
    const gearLevel = Number(item.id.match(/_(\d+)$/) && item.id.match(/_(\d+)$/)[1]) || 1;
    if (data.gear[gearKey] && Number(data.gear[gearKey]) >= gearLevel) {
      return { error: 'already-owned' };
    }
    data.gear[gearKey] = item.id === 'diving_suit' || item.id === 'shovel'
      ? true
      : gearLevel;
  }

  return { data, cashAfter: cash - item.price, itemName: item.name };
}

function buyIngredients(jobId, character, position, dimension) {
  const work = workFor(jobId);
  if (!work || work.mode !== 'vendor' ||
      !isAtEmployer(jobId, position, dimension)) return { error: 'not-at-shop' };
  const cash = Number(character.cash);
  if (!Number.isSafeInteger(cash) || cash < work.ingredientPackPrice) {
    return { error: 'insufficient-cash' };
  }
  const data = normalizeJobData(character, jobId);
  if (data.servings > 995) return { error: 'inventory-limit' };
  data.servings += work.ingredientPackQuantity;
  return {
    data,
    cashAfter: cash - work.ingredientPackPrice,
    quantity: work.ingredientPackQuantity
  };
}

function sellServing(jobId, character, position, dimension, now) {
  const work = workFor(jobId);
  if (!work || work.mode !== 'vendor' ||
      !isAtEmployer(jobId, position, dimension)) return { error: 'not-at-stall' };
  const currentTime = Number(now);
  const data = normalizeJobData(character, jobId);
  const retryAfterMs = data.lastActionAt + work.minSaleMs - currentTime;
  if (!Number.isSafeInteger(currentTime) || retryAfterMs > 0) {
    return {
      error: retryAfterMs > 0 ? 'too-soon' : 'invalid-time',
      retryAfterMs: Math.max(0, retryAfterMs)
    };
  }
  if (data.servings < 1) return { error: 'out-of-stock' };
  const cash = Number(character.cash);
  if (!Number.isSafeInteger(cash) ||
      !Number.isSafeInteger(cash + work.salePrice) ||
      cash + work.salePrice > MAX_SAFE_CASH) {
    return { error: 'invalid-balance' };
  }
  data.servings -= 1;
  data.lastActionAt = currentTime;
  return {
    data,
    cashAfter: cash + work.salePrice,
    reward: work.salePrice,
    xp: 100
  };
}

function craftMushroomExtract(character, position, dimension) {
  const jobId = 'mushroom-picker';
  const work = workFor(jobId);
  if (!character || character.job !== jobId || dimension !== 0 ||
      !isNear(position, work.employer, EMPLOYER_RADIUS)) {
    return { error: 'not-at-workbench' };
  }
  const data = normalizeJobData(character, jobId);
  const recipe = { mushroom_common: 2, mushroom_good: 1 };
  for (const itemId of Object.keys(recipe)) {
    if ((data.inventory[itemId] || 0) < recipe[itemId]) {
      return { error: 'missing-ingredients' };
    }
  }
  Object.keys(recipe).forEach((itemId) => {
    data.inventory[itemId] -= recipe[itemId];
    if (data.inventory[itemId] === 0) delete data.inventory[itemId];
  });
  data.inventory.mushroom_extract = (data.inventory.mushroom_extract || 0) + 1;
  return { data, itemName: 'Грибной экстракт', xp: 100 };
}

function publicState(jobId, character, route) {
  const work = workFor(jobId);
  if (!work) return null;
  const data = normalizeJobData(character, jobId);
  const stop = currentStop(route);
  return {
    workplace: work.employer,
    market: work.sellPoint || null,
    atWorkplace: false,
    mode: work.mode,
    zones: (work.zones || []).map((zone) => ({
      name: zone.name,
      position: { x: zone.x, y: zone.y, z: zone.z }
    })),
    route: stop
      ? {
        active: true,
        stopName: stop.name,
        position: stop.position,
        step: route.nextStopIndex + 1,
        total: route.stopIds.length
      }
      : { active: false },
    inventory: data.inventory,
    inventoryLabels: (work.loot || []).concat(work.products || []).reduce((result, item) => {
      result[item.id] = item.name;
      return result;
    }, {}),
    gear: data.gear,
    bait: data.bait,
    servings: data.servings,
    gearShop: (work.gear || []).map(({ id, name, price, level }) => ({
      id,
      name,
      price,
      level
    })),
    salary: work.rewardPerStep
      ? `${work.rewardPerStep} ₽ за точку${work.completionBonus ? ` + ${work.completionBonus} ₽ за маршрут` : ''}`
      : work.mode === 'vendor'
        ? `${work.salePrice} ₽ за порцию`
        : ''
  };
}

function publicStopState(route) {
  const stop = currentStop(route);
  return stop
    ? { active: true, position: stop.position, name: stop.name }
    : { active: false };
}

module.exports = {
  EMPLOYER_RADIUS,
  ROUTE_TIMEOUT_MS,
  TASK_RADIUS,
  WORKS,
  advanceRoute,
  buyIngredients,
  collect,
  createRoute,
  craftMushroomExtract,
  currentStop,
  employerFor,
  isAtEmployer,
  isNear,
  publicState,
  publicStopState,
  purchaseGear,
  routeQuote,
  sellAll,
  sellServing,
  storeJobData,
  vehicleModelFor
};

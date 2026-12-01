const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const STATE_VERSION = 4;
const STATIC_ID_PATTERN = /^\d{3}-\d{3}$/;
const ID_PATTERN = /^[a-f0-9]{24}$/i;
const MAX_ACTIVE_SUPPLY_ORDERS = 50;
const MAX_STORED_RECORDS = 200;
const MAX_ORDER_QUANTITY = 20;
const MAX_STOCK_PER_ITEM = 999;
const MAX_AGENCY_POSTS = 100;
const SUPPLY_ORDER_TTL_MS = 30 * 60 * 1000;
const PENDING_ORDER_TTL_MS = 24 * 60 * 60 * 1000;
const ESCORT_TTL_MS = 30 * 60 * 1000;
const DEPOT_RADIUS_METERS = 18;
const ESCORT_RADIUS_METERS = 25;
const MIN_TRAVEL_TIME_MS = 30 * 1000;
const TRAVEL_TIME_PER_METER_MS = 75;
const MAX_TRAVEL_TIME_MS = 20 * 60 * 1000;

const FACTION_IDS = new Set([
  'police',
  'gibdd',
  'fsb',
  'fsin',
  'mchs',
  'prosecutor',
  'investigative_committee',
  'medical',
  'government',
  'army',
  'fso'
]);
const UNIFORM_FACTION_IDS = new Set([...FACTION_IDS, 'rosgvardiya']);
const SUPPLY_FACTION_IDS = new Set(FACTION_IDS);
const SUPPLY_ITEMS = Object.freeze({
  medkit: 'Аптечка',
  armor_vest: 'Бронежилет',
  pistol: 'Пистолет',
  carbine: 'Карабин'
});
const ORDER_STATUSES = new Set(['pending', 'assigned', 'delivered', 'cancelled']);
const ESCORT_STATUSES = new Set(['pending', 'active', 'completed', 'cancelled']);
const AGENCY_POST_TYPES = Object.freeze({
  army: new Set(['base', 'range']),
  rosgvardiya: new Set(['checkpoint', 'tower', 'headquarters'])
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidPosition(position) {
  return isRecord(position) &&
    Number.isFinite(Number(position.x)) &&
    Number.isFinite(Number(position.y)) &&
    Number.isFinite(Number(position.z)) &&
    Math.abs(Number(position.x)) <= 10000 &&
    Math.abs(Number(position.y)) <= 10000 &&
    Math.abs(Number(position.z)) <= 1000;
}

function copyPosition(position) {
  return {
    x: Number(position.x),
    y: Number(position.y),
    z: Number(position.z)
  };
}

function distanceSquared(first, second) {
  if (!isValidPosition(first) || !isValidPosition(second)) return Infinity;
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function minimumTravelTimeMs(first, second) {
  const distance = Math.sqrt(distanceSquared(first, second));
  if (!Number.isFinite(distance)) return Infinity;
  return Math.max(
    MIN_TRAVEL_TIME_MS,
    Math.min(MAX_TRAVEL_TIME_MS, distance * TRAVEL_TIME_PER_METER_MS)
  );
}

function copyOrder(order) {
  return {
    ...order,
    origin: order.origin ? copyPosition(order.origin) : null,
    destination: copyPosition(order.destination)
  };
}

function copyEscort(escort) {
  return {
    ...escort,
    startPosition: copyPosition(escort.startPosition),
    destination: copyPosition(escort.destination)
  };
}

function validAgencyPost(post) {
  return isRecord(post) &&
    ID_PATTERN.test(String(post.id || '')) &&
    Object.prototype.hasOwnProperty.call(AGENCY_POST_TYPES, post.factionId) &&
    AGENCY_POST_TYPES[post.factionId].has(post.type) &&
    typeof post.name === 'string' &&
    post.name.trim().length >= 2 && post.name.length <= 40 &&
    isValidPosition(post.position) &&
    Number.isFinite(post.heading) &&
    post.heading >= 0 && post.heading < 360 &&
    Number.isSafeInteger(post.createdAt);
}

function initialState() {
  return {
    version: STATE_VERSION,
    depots: {},
    supplyHub: null,
    stocks: {},
    supplyOrders: [],
    escorts: [],
    posts: [],
    uniformRooms: {}
  };
}

function validSupplyOrder(order) {
  return isRecord(order) &&
    ID_PATTERN.test(String(order.id || '')) &&
    SUPPLY_FACTION_IDS.has(order.factionId) &&
    STATIC_ID_PATTERN.test(String(order.requesterStaticId || '')) &&
    Object.prototype.hasOwnProperty.call(SUPPLY_ITEMS, order.itemId) &&
    Number.isSafeInteger(order.quantity) &&
    order.quantity >= 1 && order.quantity <= MAX_ORDER_QUANTITY &&
    ORDER_STATUSES.has(order.status) &&
    Number.isSafeInteger(order.createdAt) &&
    isValidPosition(order.destination) &&
    (order.origin === null || isValidPosition(order.origin)) &&
    (order.assignedAt === null || Number.isSafeInteger(order.assignedAt)) &&
    (order.status !== 'assigned' ||
      (order.origin !== null && order.assignedAt !== null)) &&
    (order.assignedStaticId === null ||
      STATIC_ID_PATTERN.test(String(order.assignedStaticId || ''))) &&
    Number.isSafeInteger(order.expiresAt) &&
    (order.deliveredAt === null || Number.isSafeInteger(order.deliveredAt));
}

function validEscort(escort, legacy) {
  if (!isRecord(escort)) return false;
  const validOfficerId = STATIC_ID_PATTERN.test(String(escort.officerStaticId || ''));
  const officerAssignmentValid = legacy
    ? validOfficerId
    : escort.status === 'pending'
      ? escort.officerStaticId === null
      : escort.status === 'active' || escort.status === 'completed'
        ? validOfficerId
        : escort.officerStaticId === null || validOfficerId;
  return ID_PATTERN.test(String(escort.id || '')) &&
    officerAssignmentValid &&
    STATIC_ID_PATTERN.test(String(escort.vipStaticId || '')) &&
    ESCORT_STATUSES.has(escort.status) &&
    Number.isSafeInteger(escort.createdAt) &&
    Number.isSafeInteger(escort.expiresAt) &&
    (escort.acceptedAt === null || Number.isSafeInteger(escort.acceptedAt)) &&
    (escort.status !== 'active' && escort.status !== 'completed' ||
      Number.isSafeInteger(escort.acceptedAt)) &&
    isValidPosition(escort.startPosition) &&
    isValidPosition(escort.destination);
}

function validState(state) {
  if (!isRecord(state) || ![1, 2, 3, STATE_VERSION].includes(state.version) ||
      !isRecord(state.depots) || !isRecord(state.stocks) ||
      !(state.supplyHub === undefined || state.supplyHub === null ||
        isValidPosition(state.supplyHub)) ||
      !Array.isArray(state.supplyOrders) ||
      state.supplyOrders.length > MAX_STORED_RECORDS ||
      !state.supplyOrders.every(validSupplyOrder) ||
      !Array.isArray(state.escorts) ||
      state.escorts.length > MAX_STORED_RECORDS ||
      !state.escorts.every((escort) => validEscort(escort, state.version === 1)) ||
      (state.version >= 3 &&
        (!Array.isArray(state.posts) ||
          state.posts.length > MAX_AGENCY_POSTS ||
          !state.posts.every(validAgencyPost))) ||
      (state.version === STATE_VERSION && !isRecord(state.uniformRooms))) {
    return false;
  }

  const depotsValid = Object.entries(state.depots).every(([factionId, position]) =>
    FACTION_IDS.has(factionId) && isValidPosition(position)
  );
  const stocksValid = Object.entries(state.stocks).every(([factionId, stock]) =>
    SUPPLY_FACTION_IDS.has(factionId) &&
    isRecord(stock) &&
    Object.entries(stock).every(([itemId, quantity]) =>
      Object.prototype.hasOwnProperty.call(SUPPLY_ITEMS, itemId) &&
      Number.isSafeInteger(quantity) &&
      quantity >= 0 && quantity <= MAX_STOCK_PER_ITEM
    )
  );
  const uniformRoomsValid = Object.entries(state.uniformRooms || {}).every(
    ([factionId, position]) =>
      UNIFORM_FACTION_IDS.has(factionId) && isValidPosition(position)
  );
  return depotsValid && stocksValid && uniformRoomsValid;
}

class AgencyOperationsManager {
  constructor(options) {
    if (!options || typeof options.filePath !== 'string' || !options.filePath) {
      throw new TypeError('AgencyOperationsManager requires a file path.');
    }

    this.filePath = options.filePath;
    this.state = this.loadState();
  }

  loadState() {
    let state;
    try {
      state = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return initialState();
      throw error;
    }

    if (!validState(state)) {
      throw new Error('Agency operations storage has an invalid format.');
    }

    const legacy = state.version === 1;
    let changed = state.version !== STATE_VERSION;
    const currentTime = Date.now();
    const recovered = {
      ...state,
      version: STATE_VERSION,
      depots: Object.fromEntries(
        Object.entries(state.depots).map(([factionId, position]) =>
          [factionId, copyPosition(position)]
        )
      ),
      supplyHub: state.supplyHub ? copyPosition(state.supplyHub) : null,
      stocks: Object.fromEntries(
        Object.entries(state.stocks).map(([factionId, stock]) =>
          [factionId, { ...stock }]
        )
      ),
      supplyOrders: state.supplyOrders.map((order) => {
        if (order.status !== 'assigned') {
          return {
            ...order,
            origin: order.origin ? copyPosition(order.origin) : null,
            destination: copyPosition(order.destination)
          };
        }
        changed = true;
        return {
          ...order,
          status: 'pending',
          assignedStaticId: null,
          assignedAt: null,
          origin: null,
          expiresAt: 0,
          destination: copyPosition(order.destination)
        };
      }),
      escorts: state.escorts.map((escort) => {
        if (legacy && (escort.status === 'pending' || escort.status === 'active')) {
          changed = true;
          return {
            ...escort,
            status: 'cancelled',
            startPosition: copyPosition(escort.startPosition),
            destination: copyPosition(escort.destination)
          };
        }
        if (escort.status === 'pending' || escort.status === 'cancelled') {
          return {
            ...escort,
            startPosition: copyPosition(escort.startPosition),
            destination: copyPosition(escort.destination)
          };
        }
        changed = true;
        return {
          ...escort,
          status: 'pending',
          officerStaticId: null,
          acceptedAt: null,
          expiresAt: currentTime + ESCORT_TTL_MS,
          startPosition: copyPosition(escort.startPosition),
          destination: copyPosition(escort.destination)
        };
      }),
      uniformRooms: Object.fromEntries(
        Object.entries(state.uniformRooms || {}).map(([factionId, position]) =>
          [factionId, copyPosition(position)]
        )
      ),
      posts: Array.isArray(state.posts)
        ? state.posts.map((post) => ({
          ...post,
          position: copyPosition(post.position)
        }))
        : []
    };

    if (changed) this.saveState(recovered);
    return recovered;
  }

  saveState(state) {
    const temporaryPath = `${this.filePath}.tmp`;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(temporaryPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(temporaryPath, this.filePath);
    this.state = state;
  }

  setDepot(factionId, position) {
    if (!FACTION_IDS.has(factionId) || !isValidPosition(position)) {
      return { error: 'invalid-depot' };
    }

    const depots = {
      ...this.state.depots,
      [factionId]: copyPosition(position)
    };
    this.saveState({ ...this.state, depots });
    return { position: copyPosition(depots[factionId]) };
  }

  setUniformRoom(factionId, position) {
    if (!UNIFORM_FACTION_IDS.has(factionId) || !isValidPosition(position)) {
      return { error: 'invalid-uniform-room' };
    }

    const uniformRooms = {
      ...(this.state.uniformRooms || {}),
      [factionId]: copyPosition(position)
    };
    this.saveState({ ...this.state, uniformRooms });
    return { position: copyPosition(uniformRooms[factionId]) };
  }

  uniformRoom(factionId) {
    const position = (this.state.uniformRooms || {})[factionId];
    return position ? copyPosition(position) : null;
  }

  uniformRooms() {
    return Object.fromEntries(
      Object.entries(this.state.uniformRooms || {}).map(([factionId, position]) =>
        [factionId, copyPosition(position)]
      )
    );
  }

  setPost(factionId, type, name, position, heading) {
    const normalizedName = String(name || '').trim();
    const normalizedHeading = Number(heading);
    if (!Object.prototype.hasOwnProperty.call(AGENCY_POST_TYPES, factionId) ||
        !AGENCY_POST_TYPES[factionId].has(type) ||
        normalizedName.length < 2 || normalizedName.length > 40 ||
        !isValidPosition(position) ||
        !Number.isFinite(normalizedHeading) ||
        normalizedHeading < 0 || normalizedHeading >= 360) {
      return { error: 'invalid-post' };
    }

    const posts = this.state.posts || [];
    const existingIndex = posts.findIndex((post) =>
      post.factionId === factionId &&
      post.type === type &&
      post.name.toLowerCase() === normalizedName.toLowerCase()
    );
    if (existingIndex < 0 && posts.length >= MAX_AGENCY_POSTS) {
      return { error: 'too-many-posts' };
    }

    const currentTime = Date.now();
    const post = existingIndex >= 0
      ? {
        ...posts[existingIndex],
        position: copyPosition(position),
        heading: normalizedHeading
      }
      : {
        id: crypto.randomBytes(12).toString('hex'),
        factionId,
        type,
        name: normalizedName,
        position: copyPosition(position),
        heading: normalizedHeading,
        createdAt: currentTime
      };
    const nextPosts = posts.slice();
    if (existingIndex >= 0) nextPosts[existingIndex] = post;
    else nextPosts.push(post);
    this.saveState({ ...this.state, posts: nextPosts });
    return { post: { ...post, position: copyPosition(post.position) } };
  }

  postsFor(factionId) {
    return (this.state.posts || [])
      .filter((post) => !factionId || post.factionId === factionId)
      .map((post) => ({ ...post, position: copyPosition(post.position) }));
  }

  post(postId) {
    const post = (this.state.posts || []).find((entry) => entry.id === postId);
    return post ? { ...post, position: copyPosition(post.position) } : null;
  }

  removePost(postId) {
    const post = this.post(postId);
    if (!post) return { error: 'post-not-found' };
    this.saveState({
      ...this.state,
      posts: this.state.posts.filter((entry) => entry.id !== postId)
    });
    return { post };
  }

  setSupplyHub(position) {
    if (!isValidPosition(position)) return { error: 'invalid-depot' };
    const supplyHub = copyPosition(position);
    this.saveState({ ...this.state, supplyHub });
    return { position: copyPosition(supplyHub) };
  }

  supplyHub() {
    return this.state.supplyHub ? copyPosition(this.state.supplyHub) : null;
  }

  depot(factionId) {
    const position = this.state.depots[factionId];
    return position ? copyPosition(position) : null;
  }

  requestSupply(input, now) {
    const request = input || {};
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    this.expire(currentTime);
    const factionId = String(request.factionId || '');
    const itemId = String(request.itemId || '');
    const quantity = Number(request.quantity);
    if (!SUPPLY_FACTION_IDS.has(factionId) ||
        !STATIC_ID_PATTERN.test(String(request.requesterStaticId || '')) ||
        !Object.prototype.hasOwnProperty.call(SUPPLY_ITEMS, itemId) ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 || quantity > MAX_ORDER_QUANTITY) {
      return { error: 'invalid-request' };
    }
    if (!this.state.supplyHub) return { error: 'supply-hub-not-set' };
    if (!this.state.depots[factionId]) return { error: 'faction-depot-not-set' };
    const activeCount = this.state.supplyOrders.filter((order) =>
      order.status === 'pending' || order.status === 'assigned'
    ).length;
    if (activeCount >= MAX_ACTIVE_SUPPLY_ORDERS) return { error: 'too-many-orders' };

    const order = {
      id: crypto.randomBytes(12).toString('hex'),
      factionId,
      requesterStaticId: request.requesterStaticId,
      itemId,
      quantity,
      status: 'pending',
      createdAt: currentTime,
      assignedStaticId: null,
      assignedAt: null,
      expiresAt: 0,
      deliveredAt: null,
      origin: null,
      destination: copyPosition(this.state.depots[factionId])
    };
    const supplyOrders = [...this.state.supplyOrders, order].slice(-MAX_STORED_RECORDS);
    this.saveState({ ...this.state, supplyOrders });
    return { order: copyOrder(order) };
  }

  activeSupplyOrders(now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    this.expire(currentTime);
    return this.state.supplyOrders
      .filter((order) =>
        order.status === 'pending' ||
        (order.status === 'assigned' && order.expiresAt > currentTime)
      )
      .map(copyOrder);
  }

  supplyOrder(orderId) {
    const order = this.state.supplyOrders.find((entry) => entry.id === orderId);
    return order ? copyOrder(order) : null;
  }

  acceptSupplyOrder(orderId, armyStaticId, position, inVehicle, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    if (!STATIC_ID_PATTERN.test(String(armyStaticId || '')) ||
        !isValidPosition(position) || inVehicle !== true) {
      return { error: 'invalid-request' };
    }
    const supplyHub = this.state.supplyHub;
    if (!supplyHub) return { error: 'supply-hub-not-set' };
    if (distanceSquared(position, supplyHub) > DEPOT_RADIUS_METERS * DEPOT_RADIUS_METERS) {
      return { error: 'not-at-supply-hub' };
    }
    const index = this.state.supplyOrders.findIndex((order) => order.id === orderId);
    if (index < 0) return { error: 'order-not-found' };
    const order = this.state.supplyOrders[index];
    if (order.status === 'assigned' && order.expiresAt > currentTime) {
      return { error: 'order-already-assigned' };
    }
    if (order.status !== 'pending' &&
        !(order.status === 'assigned' && order.expiresAt <= currentTime)) {
      return { error: 'order-not-open' };
    }

    const supplyOrders = this.state.supplyOrders.slice();
    supplyOrders[index] = {
      ...order,
      status: 'assigned',
      assignedStaticId: armyStaticId,
      assignedAt: currentTime,
      expiresAt: currentTime + SUPPLY_ORDER_TTL_MS,
      origin: copyPosition(supplyHub)
    };
    this.saveState({ ...this.state, supplyOrders });
    return { order: copyOrder(supplyOrders[index]) };
  }

  completeSupplyOrder(orderId, armyStaticId, position, inVehicle, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    if (!STATIC_ID_PATTERN.test(String(armyStaticId || '')) ||
        !isValidPosition(position) || inVehicle !== true) {
      return { error: 'invalid-request' };
    }
    const index = this.state.supplyOrders.findIndex((order) => order.id === orderId);
    if (index < 0) return { error: 'order-not-found' };
    const order = this.state.supplyOrders[index];
    if (order.status !== 'assigned') return { error: 'order-not-assigned' };
    if (order.assignedStaticId !== armyStaticId) return { error: 'not-assigned-to-you' };
    if (order.expiresAt <= currentTime) return { error: 'order-expired' };
    if (order.assignedAt === null ||
        currentTime - order.assignedAt < minimumTravelTimeMs(order.origin, order.destination)) {
      return { error: 'delivery-too-fast' };
    }
    if (distanceSquared(position, order.destination) >
        DEPOT_RADIUS_METERS * DEPOT_RADIUS_METERS) {
      return { error: 'not-at-faction-depot' };
    }

    const stock = { ...(this.state.stocks[order.factionId] || {}) };
    const nextQuantity = (stock[order.itemId] || 0) + order.quantity;
    if (nextQuantity > MAX_STOCK_PER_ITEM) return { error: 'warehouse-capacity' };
    stock[order.itemId] = nextQuantity;
    const supplyOrders = this.state.supplyOrders.slice();
    supplyOrders[index] = {
      ...order,
      status: 'delivered',
      deliveredAt: currentTime
    };
    this.saveState({
      ...this.state,
      stocks: { ...this.state.stocks, [order.factionId]: stock },
      supplyOrders
    });
    return {
      order: copyOrder(supplyOrders[index]),
      stock: { ...stock }
    };
  }

  cancelSupplyOrder(orderId, requesterStaticId) {
    const index = this.state.supplyOrders.findIndex((order) => order.id === orderId);
    if (index < 0) return { error: 'order-not-found' };
    const order = this.state.supplyOrders[index];
    if (order.status !== 'pending' || order.requesterStaticId !== requesterStaticId) {
      return { error: 'cannot-cancel-order' };
    }
    const supplyOrders = this.state.supplyOrders.slice();
    supplyOrders[index] = { ...order, status: 'cancelled' };
    this.saveState({ ...this.state, supplyOrders });
    return { order: copyOrder(supplyOrders[index]) };
  }

  stock(factionId) {
    return { ...(this.state.stocks[factionId] || {}) };
  }

  withdrawStock(factionId, itemId, quantity) {
    if (!SUPPLY_FACTION_IDS.has(factionId) ||
        !Object.prototype.hasOwnProperty.call(SUPPLY_ITEMS, itemId) ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY) {
      return { error: 'invalid-request' };
    }
    const stock = { ...(this.state.stocks[factionId] || {}) };
    if ((stock[itemId] || 0) < quantity) return { error: 'not-enough-stock' };
    stock[itemId] -= quantity;
    this.saveState({
      ...this.state,
      stocks: { ...this.state.stocks, [factionId]: stock }
    });
    return { stock: { ...stock } };
  }

  restoreStock(factionId, itemId, quantity) {
    if (!SUPPLY_FACTION_IDS.has(factionId) ||
        !Object.prototype.hasOwnProperty.call(SUPPLY_ITEMS, itemId) ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY) {
      return { error: 'invalid-request' };
    }
    const stock = { ...(this.state.stocks[factionId] || {}) };
    const nextQuantity = (stock[itemId] || 0) + quantity;
    if (nextQuantity > MAX_STOCK_PER_ITEM) return { error: 'warehouse-capacity' };
    stock[itemId] = nextQuantity;
    this.saveState({
      ...this.state,
      stocks: { ...this.state.stocks, [factionId]: stock }
    });
    return { stock: { ...stock } };
  }

  requestEscort(input, now) {
    const request = input || {};
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    const destination = this.state.depots.government;
    if (!STATIC_ID_PATTERN.test(String(request.vipStaticId || '')) ||
        !isValidPosition(request.vipPosition)) {
      return { error: 'invalid-request' };
    }
    if (!destination) return { error: 'government-depot-not-set' };
    if (distanceSquared(request.vipPosition, destination) <=
        ESCORT_RADIUS_METERS * ESCORT_RADIUS_METERS) {
      return { error: 'vip-already-at-destination' };
    }
    const hasActiveEscort = this.state.escorts.some((escort) =>
      escort.vipStaticId === request.vipStaticId &&
      (escort.status === 'pending' || escort.status === 'active') &&
      escort.expiresAt > currentTime
    );
    if (hasActiveEscort) return { error: 'escort-already-active' };
    const activeCount = this.state.escorts.filter((escort) =>
      (escort.status === 'pending' || escort.status === 'active') &&
      escort.expiresAt > currentTime
    ).length;
    if (activeCount >= 25) return { error: 'too-many-escorts' };

    const escort = {
      id: crypto.randomBytes(12).toString('hex'),
      officerStaticId: null,
      vipStaticId: request.vipStaticId,
      status: 'pending',
      createdAt: currentTime,
      expiresAt: currentTime + ESCORT_TTL_MS,
      acceptedAt: null,
      startPosition: copyPosition(request.vipPosition),
      destination: copyPosition(destination)
    };
    const escorts = [...this.state.escorts, escort].slice(-MAX_STORED_RECORDS);
    this.saveState({ ...this.state, escorts });
    return { escort: copyEscort(escort) };
  }

  acceptEscort(escortId, officerStaticId, vipPosition, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    const index = this.state.escorts.findIndex((escort) => escort.id === escortId);
    if (index < 0) return { error: 'escort-not-found' };
    const escort = this.state.escorts[index];
    if (!STATIC_ID_PATTERN.test(String(officerStaticId || '')) ||
        escort.vipStaticId === officerStaticId) {
      return { error: 'invalid-request' };
    }
    if (!isValidPosition(vipPosition)) return { error: 'invalid-position' };
    if (escort.status !== 'pending' || escort.expiresAt <= currentTime) {
      return { error: 'escort-not-open' };
    }

    const escorts = this.state.escorts.slice();
    escorts[index] = {
      ...escort,
      status: 'active',
      officerStaticId,
      acceptedAt: currentTime,
      startPosition: copyPosition(vipPosition)
    };
    this.saveState({ ...this.state, escorts });
    return { escort: copyEscort(escorts[index]) };
  }

  completeEscort(escortId, officerStaticId, vipStaticId, officerPosition, vipPosition, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    const index = this.state.escorts.findIndex((escort) => escort.id === escortId);
    if (index < 0) return { error: 'escort-not-found' };
    const escort = this.state.escorts[index];
    if (escort.status !== 'active' ||
        escort.officerStaticId !== officerStaticId ||
        escort.vipStaticId !== vipStaticId) {
      return { error: 'escort-not-active' };
    }
    if (escort.expiresAt <= currentTime) return { error: 'escort-expired' };
    if (!isValidPosition(officerPosition) || !isValidPosition(vipPosition)) {
      return { error: 'invalid-position' };
    }
    const radiusSquared = ESCORT_RADIUS_METERS * ESCORT_RADIUS_METERS;
    if (distanceSquared(officerPosition, escort.destination) > radiusSquared ||
        distanceSquared(vipPosition, escort.destination) > radiusSquared ||
        distanceSquared(officerPosition, vipPosition) > radiusSquared) {
      return { error: 'not-at-destination' };
    }
    if (escort.acceptedAt === null ||
        currentTime - escort.acceptedAt <
          minimumTravelTimeMs(escort.startPosition, escort.destination)) {
      return { error: 'escort-too-fast' };
    }

    const escorts = this.state.escorts.slice();
    escorts[index] = { ...escort, status: 'completed' };
    this.saveState({ ...this.state, escorts });
    return { escort: copyEscort(escorts[index]) };
  }

  cancelEscort(escortId, actorStaticId) {
    const index = this.state.escorts.findIndex((escort) => escort.id === escortId);
    if (index < 0) return { error: 'escort-not-found' };
    const escort = this.state.escorts[index];
    if (escort.status !== 'pending' && escort.status !== 'active') {
      return { error: 'escort-not-open' };
    }
    if (actorStaticId !== escort.officerStaticId &&
        actorStaticId !== escort.vipStaticId) {
      return { error: 'not-involved' };
    }
    const escorts = this.state.escorts.slice();
    escorts[index] = { ...escort, status: 'cancelled' };
    this.saveState({ ...this.state, escorts });
    return { escort: copyEscort(escorts[index]) };
  }

  escortsFor(staticId, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    this.expire(currentTime);
    return this.state.escorts
      .filter((escort) =>
        (escort.status === 'pending' || escort.status === 'active') &&
        (escort.vipStaticId === staticId ||
          (escort.status === 'active' && escort.officerStaticId === staticId))
      )
      .map(copyEscort);
  }

  pendingEscorts(now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    this.expire(currentTime);
    return this.state.escorts
      .filter((escort) => escort.status === 'pending')
      .map(copyEscort);
  }

  releaseAssignmentsFor(staticId, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    let changed = false;
    const reopenedEscorts = [];
    const cancelledEscorts = [];
    const supplyOrders = this.state.supplyOrders.map((order) => {
      if (order.status !== 'assigned' || order.assignedStaticId !== staticId) return order;
      changed = true;
      return {
        ...order,
        status: 'pending',
        assignedStaticId: null,
        assignedAt: null,
        origin: null,
        expiresAt: 0
      };
    });
    const escorts = this.state.escorts.map((escort) => {
      if ((escort.status !== 'pending' && escort.status !== 'active') ||
          (escort.officerStaticId !== staticId && escort.vipStaticId !== staticId)) {
        return escort;
      }
      changed = true;
      if (escort.vipStaticId === staticId) {
        const cancelled = { ...escort, status: 'cancelled' };
        cancelledEscorts.push(copyEscort(cancelled));
        return cancelled;
      }
      const reopened = {
        ...escort,
        status: 'pending',
        officerStaticId: null,
        acceptedAt: null,
        expiresAt: currentTime + ESCORT_TTL_MS
      };
      reopenedEscorts.push(copyEscort(reopened));
      return reopened;
    });
    if (changed) this.saveState({ ...this.state, supplyOrders, escorts });
    return { reopenedEscorts, cancelledEscorts };
  }

  expire(now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    let changed = false;
    const supplyOrders = this.state.supplyOrders.map((order) => {
      if (order.status === 'assigned' && order.expiresAt <= currentTime) {
        changed = true;
        return {
          ...order,
          status: 'pending',
          assignedStaticId: null,
          assignedAt: null,
          origin: null,
          expiresAt: 0
        };
      }
      if (order.status === 'pending' &&
          order.createdAt + PENDING_ORDER_TTL_MS <= currentTime) {
        changed = true;
        return { ...order, status: 'cancelled' };
      }
      return order;
    });
    const escorts = this.state.escorts.map((escort) => {
      if ((escort.status === 'pending' || escort.status === 'active') &&
          escort.expiresAt <= currentTime) {
        changed = true;
        return { ...escort, status: 'cancelled' };
      }
      return escort;
    });
    if (changed) this.saveState({ ...this.state, supplyOrders, escorts });
  }
}

module.exports = {
  AGENCY_POST_TYPES,
  AgencyOperationsManager,
  DEPOT_RADIUS_METERS,
  ESCORT_RADIUS_METERS,
  MAX_AGENCY_POSTS,
  MAX_ORDER_QUANTITY,
  UNIFORM_FACTION_IDS: Object.freeze(Array.from(UNIFORM_FACTION_IDS)),
  SUPPLY_FACTION_IDS: Object.freeze(Array.from(SUPPLY_FACTION_IDS)),
  SUPPLY_ITEMS
};

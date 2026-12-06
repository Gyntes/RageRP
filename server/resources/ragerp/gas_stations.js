const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const VERSION = 1;
const MAX_TRANSACTIONS = 500;
const MAX_ORDERS_PER_STATION = 1000;
const MAX_STATION_BALANCE = Number.MAX_SAFE_INTEGER;
const MAX_CITY_BUDGET = Number.MAX_SAFE_INTEGER;
const PURCHASE_PRICE = 2000000;
const INITIAL_STOCK_LITERS = 7000;
const CAPACITY_LITERS = 10000;
const FUEL_PRICE_PER_LITER = 300;
const FUEL_ORDER_LITERS = 1000;
const FUEL_WHOLESALE_COST = 5000;
const TRUCKER_REWARD = 10000;
const FUEL_ORDER_RESERVE = FUEL_WHOLESALE_COST + TRUCKER_REWARD;
const FUEL_TAX_PERCENT = 10;
const INTERACTION_RADIUS = 8;
const DEPOT = Object.freeze({
  position: Object.freeze({ x: 844.8, y: -3202.7, z: 5.9 }),
  vehicleSpawnPosition: Object.freeze({ x: 812.42, y: -3218.94, z: 5.9 }),
  employmentPosition: Object.freeze({ x: 844.8, y: -3207.7, z: 5.9 }),
  heading: 90,
  radius: 8
});

const stationIdPattern = /^biz-[a-f0-9]{16}$/;
const staticIdPattern = /^\d{3}-\d{3}$/;
const orderIdPattern = /^[a-f0-9]{24}$/;
const transactionTypes = new Set([
  'purchase',
  'deposit',
  'withdraw',
  'fuel-order',
  'fuel-order-cancel',
  'fuel-delivery',
  'fuel-sale',
  'fuel-tax'
]);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function validPosition(position) {
  return position && [position.x, position.y, position.z].every((value) =>
    Number.isFinite(Number(value))
  ) && Math.abs(Number(position.x)) <= 10000 &&
    Math.abs(Number(position.y)) <= 10000 &&
    Math.abs(Number(position.z)) <= 1000;
}

function validOrder(order) {
  return order && typeof order === 'object' &&
    orderIdPattern.test(order.id) &&
    ['open', 'assigned', 'delivered', 'cancelled'].includes(order.status) &&
    typeof order.createdAt === 'string' &&
    Number.isFinite(Date.parse(order.createdAt)) &&
    (order.status === 'assigned'
      ? staticIdPattern.test(String(order.driverStaticId || ''))
      : order.status === 'delivered'
        ? order.driverStaticId === null ||
          staticIdPattern.test(String(order.driverStaticId || ''))
        : order.driverStaticId === null) &&
    (order.completedAt === null ||
      (typeof order.completedAt === 'string' &&
        Number.isFinite(Date.parse(order.completedAt))));
}

function validStation(station) {
  return station && typeof station === 'object' &&
    stationIdPattern.test(station.id) &&
    typeof station.name === 'string' && station.name.length >= 2 &&
    station.name.length <= 48 &&
    validPosition(station.position) &&
    Number.isSafeInteger(station.purchasePrice) &&
    station.purchasePrice === PURCHASE_PRICE &&
    (station.ownerStaticId === null
      ? station.ownerName === null
      : staticIdPattern.test(String(station.ownerStaticId || '')) &&
        typeof station.ownerName === 'string' && station.ownerName.length <= 80) &&
    Number.isSafeInteger(station.balance) && station.balance >= 0 &&
    station.balance <= MAX_STATION_BALANCE &&
    Number.isSafeInteger(station.salesCount) && station.salesCount >= 0 &&
    Number.isSafeInteger(station.salesRevenue) && station.salesRevenue >= 0 &&
    Number.isSafeInteger(station.fuelStockLiters) &&
    station.fuelStockLiters >= 0 &&
    station.fuelStockLiters <= CAPACITY_LITERS &&
    Array.isArray(station.orders) &&
    station.orders.length <= MAX_ORDERS_PER_STATION &&
    station.orders.every(validOrder);
}

function validTransaction(transaction) {
  return transaction && typeof transaction === 'object' &&
    stationIdPattern.test(transaction.stationId) &&
    transactionTypes.has(transaction.type) &&
    typeof transaction.description === 'string' &&
    transaction.description.length <= 120 &&
    Number.isSafeInteger(transaction.amount) && transaction.amount >= 0 &&
    (transaction.actorStaticId === null ||
      staticIdPattern.test(transaction.actorStaticId)) &&
    (transaction.quantity === null ||
      (Number.isSafeInteger(transaction.quantity) &&
        transaction.quantity > 0 && transaction.quantity <= CAPACITY_LITERS)) &&
    typeof transaction.createdAt === 'string' &&
    Number.isFinite(Date.parse(transaction.createdAt));
}

function validPaymentMethod(paymentMethod) {
  return paymentMethod === 'cash' || paymentMethod === 'bank';
}

function characterSnapshot(character) {
  return { cash: character.cash, bank: character.bank };
}

function restoreCharacter(character, snapshot) {
  character.cash = snapshot.cash;
  character.bank = snapshot.bank;
}

class GasStationManager {
  constructor(options) {
    if (!options || typeof options.filePath !== 'string' ||
        typeof options.saveAccounts !== 'function' ||
        !Array.isArray(options.locations) ||
        !options.locations.length ||
        options.locations.some((position) => !validPosition(position))) {
      throw new TypeError('GasStationManager requires a file path, saveAccounts, and valid station locations.');
    }

    this.filePath = options.filePath;
    this.saveAccounts = options.saveAccounts;
    this.now = typeof options.now === 'function' ? options.now : Date.now;
    this.canOwnBusiness = typeof options.canOwnBusiness === 'function'
      ? options.canOwnBusiness
      : () => true;
    this.locations = options.locations.map((position) => ({
      x: Number(position.x),
      y: Number(position.y),
      z: Number(position.z)
    }));
    this.state = this.loadState();
    const changed = this.ensureStations();
    if (changed || !fs.existsSync(this.filePath)) this.saveState();
  }

  initialStation(position, index) {
    const hash = crypto.createHash('sha256')
      .update(`ragerp-gas-station-${index}`)
      .digest('hex')
      .slice(0, 16);
    return {
      id: `biz-${hash}`,
      name: `АЗС №${index + 1}`,
      position: { ...position },
      purchasePrice: PURCHASE_PRICE,
      ownerStaticId: null,
      ownerName: null,
      balance: 0,
      salesCount: 0,
      salesRevenue: 0,
      fuelStockLiters: INITIAL_STOCK_LITERS,
      orders: []
    };
  }

  loadState() {
    let contents;
    try {
      contents = fs.readFileSync(this.filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') {
        return {
          version: VERSION,
          cityBudget: 0,
          stations: this.locations.map((position, index) =>
            this.initialStation(position, index)
          ),
          transactions: []
        };
      }
      throw error;
    }

    const state = JSON.parse(contents);
    if (!state || state.version !== VERSION ||
        !Number.isSafeInteger(state.cityBudget) || state.cityBudget < 0 ||
        state.cityBudget > MAX_CITY_BUDGET ||
        !Array.isArray(state.stations) ||
        state.stations.length > this.locations.length ||
        !state.stations.every(validStation) ||
        new Set(state.stations.map((station) => station.id)).size !== state.stations.length ||
        new Set(state.stations
          .filter((station) => station.ownerStaticId !== null)
          .map((station) => station.ownerStaticId)).size !==
          state.stations.filter((station) => station.ownerStaticId !== null).length ||
        !Array.isArray(state.transactions) ||
        state.transactions.length > MAX_TRANSACTIONS ||
        !state.transactions.every(validTransaction)) {
      throw new Error('Gas station storage has an invalid format.');
    }

    return {
      version: VERSION,
      cityBudget: state.cityBudget,
      stations: state.stations,
      transactions: state.transactions.slice(-MAX_TRANSACTIONS)
    };
  }

  ensureStations() {
    let changed = false;
    this.locations.forEach((position, index) => {
      const expected = this.initialStation(position, index);
      if (this.stationById(expected.id)) return;
      if (this.state.stations.some((station) =>
        Math.sqrt(this.distanceSquared(station.position, position)) < 5
      )) {
        throw new Error(`Gas station location ${index + 1} conflicts with stored station data.`);
      }
      if (this.state.stations.length >= this.locations.length) {
        throw new Error('Gas station storage contains more stations than configured.');
      }
      this.state.stations.push(expected);
      changed = true;
    });
    return changed;
  }

  saveState() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporaryFile = `${this.filePath}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(temporaryFile, this.filePath);
  }

  stationById(stationId) {
    return this.state.stations.find((station) => station.id === stationId) || null;
  }

  distanceSquared(first, second) {
    if (!validPosition(first) || !validPosition(second)) return Infinity;
    const dx = Number(first.x) - Number(second.x);
    const dy = Number(first.y) - Number(second.y);
    const dz = Number(first.z) - Number(second.z);
    return dx * dx + dy * dy + dz * dz;
  }

  nearestStation(position, maxDistance) {
    const radius = Number(maxDistance);
    if (!validPosition(position) || !Number.isFinite(radius) || radius <= 0) return null;
    const radiusSquared = radius * radius;
    let nearest = null;
    let nearestDistance = Infinity;
    this.state.stations.forEach((station) => {
      const distance = this.distanceSquared(position, station.position);
      if (distance <= radiusSquared && distance < nearestDistance) {
        nearest = station;
        nearestDistance = distance;
      }
    });
    return nearest ? clone(nearest) : null;
  }

  ownsStation(staticId) {
    return this.state.stations.some((station) =>
      station.ownerStaticId === staticId
    );
  }

  publicLocations() {
    return this.state.stations.map((station) => ({
      id: station.id,
      name: station.name,
      position: { ...station.position },
      purchasePrice: station.purchasePrice,
      ownerName: station.ownerName
    }));
  }

  publicOpenOrders() {
    return this.state.stations.flatMap((station) =>
      station.orders
        .filter((order) => order.status === 'open')
        .map((order) => ({
          orderId: order.id,
          stationId: station.id,
          stationName: station.name,
          position: { ...station.position },
          liters: FUEL_ORDER_LITERS,
          reward: TRUCKER_REWARD
        }))
    );
  }

  stateFor(stationId, staticId, character) {
    const station = this.stationById(stationId);
    if (!station) return null;
    const owned = station.ownerStaticId === staticId;
    const stationOwnedCount = this.state.stations.filter((entry) =>
      entry.ownerStaticId === staticId
    ).length;
    const externalOwnedCount = this.canOwnBusiness(staticId) ? 0 : 1;
    const ownedCount = stationOwnedCount + externalOwnedCount;
    const pendingOrders = station.orders
      .filter((order) => order.status === 'open' || order.status === 'assigned')
      .map((order) => ({
        orderId: order.id,
        status: order.status,
        createdAt: order.createdAt,
        liters: FUEL_ORDER_LITERS
      }));
    const transactions = this.state.transactions
      .filter((entry) => entry.stationId === stationId)
      .slice(-30)
      .reverse();

    return {
      business: {
        id: station.id,
        name: station.name,
        type: 'gas-station',
        purchasePrice: station.purchasePrice,
        ownerName: station.ownerName,
        owned,
        balance: station.balance,
        canPurchase: !station.ownerStaticId && ownedCount === 0,
        ownerLimit: 1,
        ownedCount,
        products: [],
        fuel: {
          stockLiters: station.fuelStockLiters,
          capacityLiters: CAPACITY_LITERS,
          orderLiters: FUEL_ORDER_LITERS,
          orderReserve: FUEL_ORDER_RESERVE,
          wholesaleCost: FUEL_WHOLESALE_COST,
          truckerReward: TRUCKER_REWARD,
          pendingOrders
        },
        statistics: owned ? {
          salesCount: station.salesCount,
          salesRevenue: station.salesRevenue
        } : null,
        transactions: owned ? transactions : []
      },
      player: character ? {
        cash: Number(character.cash) || 0,
        bank: Number(character.bank) || 0
      } : null
    };
  }

  record(station, type, description, amount, actorStaticId, quantity) {
    this.state.transactions.push({
      stationId: station.id,
      type,
      description,
      amount,
      actorStaticId: staticIdPattern.test(String(actorStaticId || ''))
        ? actorStaticId
        : null,
      quantity: Number.isSafeInteger(quantity) ? quantity : null,
      createdAt: new Date(this.now()).toISOString()
    });
    if (this.state.transactions.length > MAX_TRANSACTIONS) {
      this.state.transactions.splice(0, this.state.transactions.length - MAX_TRANSACTIONS);
    }
  }

  commit(character, accountChanged, mutate, rollback) {
    const previousState = clone(this.state);
    const previousCharacter = accountChanged ? characterSnapshot(character) : null;
    let stateSaved = false;
    try {
      const result = mutate();
      this.saveState();
      stateSaved = true;
      if (accountChanged) this.saveAccounts();
      return result;
    } catch (error) {
      this.state = previousState;
      if (previousCharacter) restoreCharacter(character, previousCharacter);
      if (typeof rollback === 'function') rollback();
      if (stateSaved) {
        try {
          this.saveState();
        } catch (rollbackError) {
          const failure = new Error('Gas station transaction failed and its rollback could not be saved.');
          failure.cause = error;
          failure.rollbackError = rollbackError;
          throw failure;
        }
      }
      throw error;
    }
  }

  purchase(stationId, staticId, ownerName, character, paymentMethod) {
    const station = this.stationById(stationId);
    if (!station) return { error: 'station-not-found' };
    if (!staticIdPattern.test(String(staticId || '')) || !character) {
      return { error: 'invalid-request' };
    }
    if (!validPaymentMethod(paymentMethod)) return { error: 'invalid-payment-method' };
    if (station.ownerStaticId) return { error: 'already-owned' };
    if (this.ownsStation(staticId) || !this.canOwnBusiness(staticId)) {
      return { error: 'owner-limit' };
    }
    const balance = Number(character[paymentMethod]);
    if (!Number.isSafeInteger(balance) || balance < station.purchasePrice) {
      return { error: 'insufficient-funds' };
    }

    return this.commit(character, true, () => {
      const current = this.stationById(stationId);
      if (!current || current.ownerStaticId) {
        throw new Error('Gas station availability changed.');
      }
      character[paymentMethod] -= current.purchasePrice;
      current.ownerStaticId = staticId;
      current.ownerName = String(ownerName || '').slice(0, 80) || staticId;
      this.record(current, 'purchase', `АЗС куплена: ${current.name}`, current.purchasePrice, staticId);
      return { price: current.purchasePrice };
    });
  }

  transferBalance(stationId, staticId, character, paymentMethod, amount, direction) {
    const station = this.stationById(stationId);
    const value = Number(amount);
    if (!station || !character || !Number.isSafeInteger(value) ||
        value < 1 || value > 1000000 ||
        !['deposit', 'withdraw'].includes(direction)) return { error: 'invalid-request' };
    if (!validPaymentMethod(paymentMethod)) return { error: 'invalid-payment-method' };
    if (station.ownerStaticId !== staticId) return { error: 'not-owner' };
    if (direction === 'deposit' && character[paymentMethod] < value) {
      return { error: 'insufficient-funds' };
    }
    if (direction === 'withdraw' && station.balance < value) {
      return { error: 'insufficient-business-funds' };
    }

    return this.commit(character, true, () => {
      const current = this.stationById(stationId);
      if (direction === 'deposit') {
        character[paymentMethod] -= value;
        current.balance += value;
      } else {
        current.balance -= value;
        character[paymentMethod] += value;
      }
      if (!Number.isSafeInteger(current.balance) ||
          !Number.isSafeInteger(character[paymentMethod])) {
        throw new Error('Gas station balance exceeded a safe integer.');
      }
      this.record(current, direction, `Перевод средств: ${direction}`, value, staticId);
      return { amount: value, balance: current.balance };
    });
  }

  orderFuel(stationId, staticId) {
    const station = this.stationById(stationId);
    if (!station) return { error: 'station-not-found' };
    if (station.ownerStaticId !== staticId) return { error: 'not-owner' };
    if (station.orders.length >= MAX_ORDERS_PER_STATION) {
      const completed = station.orders.filter((order) =>
        order.status === 'delivered' || order.status === 'cancelled'
      );
      if (!completed.length) return { error: 'order-limit' };
    }
    const pendingLiters = station.orders
      .filter((order) => order.status === 'open' || order.status === 'assigned')
      .length * FUEL_ORDER_LITERS;
    if (station.fuelStockLiters + pendingLiters + FUEL_ORDER_LITERS > CAPACITY_LITERS) {
      return { error: 'station-capacity' };
    }
    if (station.balance < FUEL_ORDER_RESERVE) {
      return { error: 'insufficient-business-funds' };
    }

    return this.commit(null, false, () => {
      const current = this.stationById(stationId);
      if (current.orders.length >= MAX_ORDERS_PER_STATION) {
        const active = current.orders.filter((order) =>
          order.status === 'open' || order.status === 'assigned'
        );
        const completed = current.orders.filter((order) =>
          order.status === 'delivered' || order.status === 'cancelled'
        );
        const completedLimit = Math.max(0, MAX_ORDERS_PER_STATION - 1 - active.length);
        current.orders = active.concat(completedLimit > 0
          ? completed.slice(-completedLimit)
          : []);
      }
      current.balance -= FUEL_ORDER_RESERVE;
      const order = {
        id: crypto.randomBytes(12).toString('hex'),
        status: 'open',
        driverStaticId: null,
        createdAt: new Date(this.now()).toISOString(),
        completedAt: null
      };
      current.orders.push(order);
      this.record(
        current,
        'fuel-order',
        `Заказано топливо: ${FUEL_ORDER_LITERS} л`,
        FUEL_ORDER_RESERVE,
        staticId,
        FUEL_ORDER_LITERS
      );
      return { orderId: order.id, reserve: FUEL_ORDER_RESERVE };
    });
  }

  cancelOrder(stationId, orderId, staticId) {
    const station = this.stationById(stationId);
    if (!station) return { error: 'station-not-found' };
    if (station.ownerStaticId !== staticId) return { error: 'not-owner' };
    const order = station.orders.find((entry) => entry.id === orderId);
    if (!order) return { error: 'order-not-found' };
    if (order.status !== 'open') return { error: 'order-not-cancellable' };
    if (station.balance + FUEL_ORDER_RESERVE > MAX_STATION_BALANCE) {
      return { error: 'invalid-balance' };
    }

    return this.commit(null, false, () => {
      const current = this.stationById(stationId);
      const currentOrder = current.orders.find((entry) => entry.id === orderId);
      currentOrder.status = 'cancelled';
      currentOrder.completedAt = new Date(this.now()).toISOString();
      current.balance += FUEL_ORDER_RESERVE;
      this.record(
        current,
        'fuel-order-cancel',
        'Открытый заказ отменён, резерв возвращён',
        FUEL_ORDER_RESERVE,
        staticId,
        FUEL_ORDER_LITERS
      );
      return { refund: FUEL_ORDER_RESERVE };
    });
  }

  assignOrder(orderId, staticId) {
    if (!orderIdPattern.test(String(orderId || '')) ||
        !staticIdPattern.test(String(staticId || ''))) return { error: 'invalid-request' };
    if (this.state.stations.some((entry) => entry.orders.some((order) =>
      order.status === 'assigned' && order.driverStaticId === staticId
    ))) return { error: 'driver-busy' };
    const station = this.state.stations.find((entry) =>
      entry.orders.some((order) => order.id === orderId)
    );
    if (!station) return { error: 'order-not-found' };
    const order = station.orders.find((entry) => entry.id === orderId);
    if (order.status !== 'open') return { error: 'order-unavailable' };
    return this.commit(null, false, () => {
      const currentOrder = this.stationById(station.id).orders
        .find((entry) => entry.id === orderId);
      currentOrder.status = 'assigned';
      currentOrder.driverStaticId = staticId;
      return {
        stationId: station.id,
        position: { ...station.position },
        stationName: station.name,
        liters: FUEL_ORDER_LITERS
      };
    });
  }

  releaseOrder(orderId, staticId) {
    const station = this.state.stations.find((entry) =>
      entry.orders.some((order) => order.id === orderId)
    );
    if (!station) return { error: 'order-not-found' };
    const order = station.orders.find((entry) => entry.id === orderId);
    if (order.status !== 'assigned' || order.driverStaticId !== staticId) {
      return { error: 'order-unavailable' };
    }
    return this.commit(null, false, () => {
      const currentOrder = this.stationById(station.id).orders
        .find((entry) => entry.id === orderId);
      currentOrder.status = 'open';
      currentOrder.driverStaticId = null;
      return { released: true };
    });
  }

  releaseAllAssignedOrders() {
    const previousState = clone(this.state);
    let changed = false;
    this.state.stations.forEach((station) => {
      station.orders.forEach((order) => {
        if (order.status !== 'assigned') return;
        order.status = 'open';
        order.driverStaticId = null;
        changed = true;
      });
    });
    if (!changed) return;
    try {
      this.saveState();
    } catch (error) {
      this.state = previousState;
      throw error;
    }
  }

  deliverOrder(stationId, orderId, staticId, character) {
    const station = this.stationById(stationId);
    if (!station || !character) return { error: 'station-not-found' };
    if (!staticIdPattern.test(String(staticId || ''))) return { error: 'invalid-request' };
    const order = station.orders.find((entry) => entry.id === orderId);
    if (!order || order.status !== 'assigned' || order.driverStaticId !== staticId) {
      return { error: 'order-unavailable' };
    }
    if (station.fuelStockLiters + FUEL_ORDER_LITERS > CAPACITY_LITERS) {
      return { error: 'station-capacity' };
    }
    if (!Number.isSafeInteger(character.cash) ||
        character.cash + TRUCKER_REWARD > Number.MAX_SAFE_INTEGER) {
      return { error: 'invalid-balance' };
    }

    return this.commit(character, true, () => {
      const current = this.stationById(stationId);
      const currentOrder = current.orders.find((entry) => entry.id === orderId);
      if (!currentOrder || currentOrder.status !== 'assigned' ||
          currentOrder.driverStaticId !== staticId) {
        throw new Error('Fuel order assignment changed.');
      }
      current.fuelStockLiters += FUEL_ORDER_LITERS;
      currentOrder.status = 'delivered';
      currentOrder.completedAt = new Date(this.now()).toISOString();
      character.cash += TRUCKER_REWARD;
      this.record(
        current,
        'fuel-delivery',
        `Доставка топлива: ${FUEL_ORDER_LITERS} л`,
        FUEL_WHOLESALE_COST,
        staticId,
        FUEL_ORDER_LITERS
      );
      return {
        liters: FUEL_ORDER_LITERS,
        reward: TRUCKER_REWARD,
        stockLiters: current.fuelStockLiters
      };
    });
  }

  sellFuel(stationId, staticId, character, paymentMethod, liters, currentFuelLiters, setFuel) {
    const station = this.stationById(stationId);
    const amount = Number(liters);
    const currentLiters = Number(currentFuelLiters);
    if (!station || !character ||
        !Number.isSafeInteger(amount) || amount < 1 ||
        !Number.isFinite(currentLiters) || currentLiters < 0 ||
        typeof setFuel !== 'function') return { error: 'invalid-request' };
    if (!validPaymentMethod(paymentMethod)) return { error: 'invalid-payment-method' };
    if (station.fuelStockLiters < amount) return { error: 'out-of-stock' };
    const total = amount * FUEL_PRICE_PER_LITER;
    const tax = Math.floor(total * FUEL_TAX_PERCENT / 100);
    const revenue = total - tax;
    if (!Number.isSafeInteger(total) ||
        !Number.isSafeInteger(character[paymentMethod]) ||
        character[paymentMethod] < total) return { error: 'insufficient-funds' };
    if (station.balance + revenue > MAX_STATION_BALANCE ||
        this.state.cityBudget + tax > MAX_CITY_BUDGET) return { error: 'invalid-balance' };
    if (!Number.isSafeInteger(station.salesCount + 1) ||
        !Number.isSafeInteger(station.salesRevenue + total)) {
      return { error: 'invalid-balance' };
    }

    const nextFuelLiters = currentLiters + amount;
    return this.commit(character, true, () => {
      const current = this.stationById(stationId);
      if (current.fuelStockLiters < amount) throw new Error('Station fuel stock changed.');
      character[paymentMethod] -= total;
      current.fuelStockLiters -= amount;
      current.balance += revenue;
      current.salesCount += 1;
      current.salesRevenue += total;
      this.state.cityBudget += tax;
      const newFuel = setFuel(nextFuelLiters);
      if (!Number.isFinite(Number(newFuel))) {
        throw new Error('Could not update the vehicle fuel level.');
      }
      this.record(
        current,
        'fuel-sale',
        `Продано топлива: ${amount} л`,
        total,
        staticId,
        amount
      );
      this.record(current, 'fuel-tax', 'Налог с продажи топлива: 10%', tax, staticId, amount);
      return {
        liters: amount,
        total,
        tax,
        revenue,
        stockLiters: current.fuelStockLiters,
        fuelLiters: nextFuelLiters
      };
    }, () => {
      setFuel(currentLiters);
    });
  }
}

module.exports = {
  PURCHASE_PRICE,
  INITIAL_STOCK_LITERS,
  CAPACITY_LITERS,
  FUEL_PRICE_PER_LITER,
  FUEL_ORDER_LITERS,
  FUEL_WHOLESALE_COST,
  TRUCKER_REWARD,
  FUEL_ORDER_RESERVE,
  FUEL_TAX_PERCENT,
  INTERACTION_RADIUS,
  DEPOT,
  GasStationManager
};

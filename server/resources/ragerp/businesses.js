const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Inventory = require('./inventory');

const VERSION = 1;
const MAX_BUSINESSES = 100;
const MAX_OWNED_BUSINESSES = 1;
const MAX_TRANSACTIONS = 500;
const MAX_STOCK_PER_PRODUCT = 500;
const MAX_PRODUCT_PRICE = 1000000;
const MAX_BUSINESS_PRICE = 100000000;
const INTERACTION_RADIUS = 8;

const PRODUCTS = Object.freeze([
  Object.freeze({
    id: 'water',
    name: 'Бутылка воды',
    inventoryId: 'business_water',
    wholesalePrice: 50,
    retailPrice: 100
  }),
  Object.freeze({
    id: 'sandwich',
    name: 'Бутерброд',
    inventoryId: 'business_sandwich',
    wholesalePrice: 100,
    retailPrice: 200
  }),
  Object.freeze({
    id: 'soda',
    name: 'Газировка',
    inventoryId: 'business_soda',
    wholesalePrice: 75,
    retailPrice: 150
  })
]);

const productById = new Map(PRODUCTS.map((product) => [product.id, product]));
const businessIdPattern = /^biz-[a-f0-9]{16}$/;
const staticIdPattern = /^\d{3}-\d{3}$/;
const transactionTypes = new Set([
  'purchase',
  'price',
  'stock-order',
  'deposit',
  'withdraw',
  'sale'
]);

function isValidPosition(position) {
  return position && Number.isFinite(Number(position.x)) &&
    Number.isFinite(Number(position.y)) && Number.isFinite(Number(position.z)) &&
    Math.abs(Number(position.x)) <= 10000 &&
    Math.abs(Number(position.y)) <= 10000 &&
    Math.abs(Number(position.z)) <= 1000;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function validStoredBusiness(business) {
  return business && typeof business === 'object' && !Array.isArray(business) &&
    businessIdPattern.test(business.id) &&
    typeof business.name === 'string' && business.name.length >= 2 &&
    business.name.length <= 48 &&
    isValidPosition(business.position) &&
    Number.isSafeInteger(business.purchasePrice) &&
    business.purchasePrice > 0 && business.purchasePrice <= MAX_BUSINESS_PRICE &&
    (business.ownerStaticId === null
      ? business.ownerName === null
      : staticIdPattern.test(business.ownerStaticId) &&
        typeof business.ownerName === 'string' && business.ownerName.length <= 80) &&
    Number.isSafeInteger(business.balance) && business.balance >= 0 &&
    Number.isSafeInteger(business.salesCount) && business.salesCount >= 0 &&
    Number.isSafeInteger(business.salesRevenue) && business.salesRevenue >= 0 &&
    Array.isArray(business.products) && business.products.length === PRODUCTS.length &&
    PRODUCTS.every((definition) => {
      const product = business.products.find((entry) => entry && entry.id === definition.id);
      return product && Number.isSafeInteger(product.stock) &&
        product.stock >= 0 && product.stock <= MAX_STOCK_PER_PRODUCT &&
        Number.isSafeInteger(product.price) &&
        product.price >= 1 && product.price <= MAX_PRODUCT_PRICE;
    });
}

function validStoredTransaction(transaction) {
  return transaction && typeof transaction === 'object' &&
    businessIdPattern.test(transaction.businessId) &&
    transactionTypes.has(transaction.type) &&
    typeof transaction.description === 'string' &&
    transaction.description.length <= 120 &&
    Number.isSafeInteger(transaction.amount) && transaction.amount >= 0 &&
    (transaction.actorStaticId === null || staticIdPattern.test(transaction.actorStaticId)) &&
    (transaction.productId === null || productById.has(transaction.productId)) &&
    (transaction.quantity === null ||
      (Number.isSafeInteger(transaction.quantity) && transaction.quantity > 0 &&
        transaction.quantity <= 100)) &&
    typeof transaction.createdAt === 'string' &&
    Number.isFinite(Date.parse(transaction.createdAt));
}

function distanceSquared(first, second) {
  if (!isValidPosition(first) || !isValidPosition(second)) return Infinity;
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function validPaymentMethod(paymentMethod) {
  return paymentMethod === 'cash' || paymentMethod === 'bank';
}

function characterSnapshot(character) {
  return {
    cash: character.cash,
    bank: character.bank,
    inventory: Object.prototype.hasOwnProperty.call(character, 'inventory')
      ? clone(character.inventory)
      : undefined,
    hadInventory: Object.prototype.hasOwnProperty.call(character, 'inventory')
  };
}

function restoreCharacter(character, snapshot) {
  character.cash = snapshot.cash;
  character.bank = snapshot.bank;
  if (snapshot.hadInventory) character.inventory = snapshot.inventory;
  else delete character.inventory;
}

class BusinessManager {
  constructor(options) {
    if (!options || typeof options.filePath !== 'string' ||
        typeof options.saveAccounts !== 'function') {
      throw new TypeError('BusinessManager requires a file path and saveAccounts.');
    }

    this.filePath = options.filePath;
    this.saveAccounts = options.saveAccounts;
    this.now = typeof options.now === 'function' ? options.now : Date.now;
    this.state = this.loadState();
  }

  loadState() {
    let contents;
    try {
      contents = fs.readFileSync(this.filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return { version: VERSION, businesses: [], transactions: [] };
      throw error;
    }

    const state = JSON.parse(contents);
    if (!state || state.version !== VERSION ||
        !Array.isArray(state.businesses) || state.businesses.length > MAX_BUSINESSES ||
        !state.businesses.every(validStoredBusiness) ||
        new Set(state.businesses.map((business) => business.id)).size !== state.businesses.length ||
        !Array.isArray(state.transactions) ||
        state.transactions.length > MAX_TRANSACTIONS ||
        !state.transactions.every(validStoredTransaction)) {
      throw new Error('Business storage has an invalid format.');
    }
    const owners = state.businesses
      .filter((business) => business.ownerStaticId !== null)
      .map((business) => business.ownerStaticId);
    if (new Set(owners).size !== owners.length) {
      throw new Error('Business storage contains duplicate owners.');
    }
    return {
      version: VERSION,
      businesses: state.businesses,
      transactions: state.transactions.slice(-MAX_TRANSACTIONS)
    };
  }

  saveState() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporaryFile = `${this.filePath}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(temporaryFile, this.filePath);
  }

  businessById(businessId) {
    return this.state.businesses.find((business) => business.id === businessId) || null;
  }

  allBusinesses() {
    return this.state.businesses.map((business) => clone(business));
  }

  ownsBusiness(staticId) {
    return this.state.businesses.some((business) =>
      business.ownerStaticId === staticId
    );
  }

  nearestBusiness(position, maxDistance) {
    const radius = Number(maxDistance);
    if (!isValidPosition(position) || !Number.isFinite(radius) || radius <= 0) return null;
    const radiusSquared = radius * radius;
    let nearest = null;
    let nearestDistance = Infinity;
    this.state.businesses.forEach((business) => {
      const distance = distanceSquared(position, business.position);
      if (distance <= radiusSquared && distance < nearestDistance) {
        nearest = business;
        nearestDistance = distance;
      }
    });
    return nearest ? clone(nearest) : null;
  }

  createBusiness(name, position, purchasePrice, creatorStaticId) {
    const safeName = String(name || '').trim();
    const price = Number(purchasePrice);
    if (safeName.length < 2 || safeName.length > 48 || /[\u0000-\u001f]/.test(safeName)) {
      return { error: 'invalid-name' };
    }
    if (!isValidPosition(position)) return { error: 'invalid-position' };
    if (!Number.isSafeInteger(price) || price < 1 || price > MAX_BUSINESS_PRICE) {
      return { error: 'invalid-price' };
    }
    if (!staticIdPattern.test(String(creatorStaticId || ''))) {
      return { error: 'invalid-creator' };
    }
    if (this.state.businesses.length >= MAX_BUSINESSES) return { error: 'business-limit' };
    if (this.state.businesses.some((business) =>
      distanceSquared(business.position, position) < 25
    )) return { error: 'location-occupied' };

    const business = {
      id: `biz-${crypto.randomBytes(8).toString('hex')}`,
      name: safeName,
      position: {
        x: Number(position.x),
        y: Number(position.y),
        z: Number(position.z)
      },
      purchasePrice: price,
      ownerStaticId: null,
      ownerName: null,
      balance: 0,
      salesCount: 0,
      salesRevenue: 0,
      products: PRODUCTS.map((product) => ({
        id: product.id,
        stock: 0,
        price: product.retailPrice
      }))
    };

    this.state.businesses.push(business);
    try {
      this.saveState();
    } catch (error) {
      this.state.businesses.pop();
      throw error;
    }
    return { business: clone(business) };
  }

  publicLocations() {
    return this.state.businesses.map((business) => ({
      id: business.id,
      name: business.name,
      position: { ...business.position },
      purchasePrice: business.purchasePrice,
      ownerName: business.ownerName
    }));
  }

  stateFor(businessId, staticId, character, additionalOwnedCount) {
    const business = this.businessById(businessId);
    if (!business) return null;
    const isOwner = business.ownerStaticId === staticId;
    const regularOwnedCount = this.state.businesses.filter((entry) =>
      entry.ownerStaticId === staticId
    ).length;
    const externalOwnedCount = Number.isSafeInteger(additionalOwnedCount) &&
      additionalOwnedCount > 0
      ? additionalOwnedCount
      : 0;
    const ownedCount = regularOwnedCount + externalOwnedCount;
    const transactions = this.state.transactions
      .filter((entry) => entry.businessId === businessId)
      .slice(-30)
      .reverse();
    return {
      business: {
        id: business.id,
        name: business.name,
        purchasePrice: business.purchasePrice,
        ownerName: business.ownerName,
        owned: isOwner,
        balance: business.balance,
        canPurchase: !business.ownerStaticId && ownedCount < MAX_OWNED_BUSINESSES,
        ownerLimit: MAX_OWNED_BUSINESSES,
        ownedCount,
        products: business.products.map((entry) => {
          const definition = productById.get(entry.id);
          return {
            id: entry.id,
            name: definition.name,
            inventoryId: definition.inventoryId,
            stock: entry.stock,
            price: entry.price,
            wholesalePrice: isOwner ? definition.wholesalePrice : null
          };
        }),
        statistics: isOwner ? {
          salesCount: business.salesCount,
          salesRevenue: business.salesRevenue
        } : null,
        transactions: isOwner ? transactions : []
      },
      player: character ? {
        cash: Number(character.cash) || 0,
        bank: Number(character.bank) || 0
      } : null
    };
  }

  record(business, type, description, amount, actorStaticId, productId, quantity) {
    this.state.transactions.push({
      businessId: business.id,
      type,
      description,
      amount,
      actorStaticId: staticIdPattern.test(String(actorStaticId || ''))
        ? actorStaticId
        : null,
      productId: productId || null,
      quantity: Number.isSafeInteger(quantity) ? quantity : null,
      createdAt: new Date(this.now()).toISOString()
    });
    if (this.state.transactions.length > MAX_TRANSACTIONS) {
      this.state.transactions.splice(0, this.state.transactions.length - MAX_TRANSACTIONS);
    }
  }

  commit(character, accountChanged, mutate) {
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
      if (stateSaved) {
        try {
          this.saveState();
        } catch (rollbackError) {
          const failure = new Error('Business transaction failed and its rollback could not be saved.');
          failure.cause = error;
          failure.rollbackError = rollbackError;
          throw failure;
        }
      }
      throw error;
    }
  }

  purchase(businessId, staticId, ownerName, character, paymentMethod) {
    const business = this.businessById(businessId);
    if (!business) return { error: 'business-not-found' };
    if (!staticIdPattern.test(String(staticId || '')) || !character) {
      return { error: 'invalid-request' };
    }
    if (!validPaymentMethod(paymentMethod)) return { error: 'invalid-payment-method' };
    if (business.ownerStaticId) return { error: 'already-owned' };
    if (this.state.businesses.some((entry) => entry.ownerStaticId === staticId)) {
      return { error: 'owner-limit' };
    }
    const balance = Number(character[paymentMethod]);
    if (!Number.isSafeInteger(balance) || balance < business.purchasePrice) {
      return { error: 'insufficient-funds' };
    }

    const result = this.commit(character, true, () => {
      const current = this.businessById(businessId);
      if (!current || current.ownerStaticId) throw new Error('Business availability changed.');
      character[paymentMethod] -= current.purchasePrice;
      current.ownerStaticId = staticId;
      current.ownerName = String(ownerName || '').slice(0, 80) || staticId;
      this.record(current, 'purchase', `Бизнес куплен: ${current.name}`, current.purchasePrice, staticId);
      return { business: clone(current), price: current.purchasePrice };
    });
    return { ...result };
  }

  setProductPrice(businessId, staticId, productId, price) {
    const business = this.businessById(businessId);
    const product = productById.get(productId);
    const amount = Number(price);
    if (!business || !product) return { error: 'invalid-product' };
    if (business.ownerStaticId !== staticId) return { error: 'not-owner' };
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_PRODUCT_PRICE) {
      return { error: 'invalid-price' };
    }
    return this.commit(null, false, () => {
      const current = this.businessById(businessId);
      current.products.find((entry) => entry.id === productId).price = amount;
      this.record(current, 'price', `Цена изменена: ${product.name}`, amount, staticId, productId);
      return { price: amount };
    });
  }

  orderStock(businessId, staticId, productId, quantity) {
    const business = this.businessById(businessId);
    const definition = productById.get(productId);
    const amount = Number(quantity);
    if (!business || !definition) return { error: 'invalid-product' };
    if (business.ownerStaticId !== staticId) return { error: 'not-owner' };
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100) {
      return { error: 'invalid-quantity' };
    }
    const product = business.products.find((entry) => entry.id === productId);
    const cost = definition.wholesalePrice * amount;
    if (product.stock + amount > MAX_STOCK_PER_PRODUCT) return { error: 'stock-limit' };
    if (business.balance < cost) return { error: 'insufficient-business-funds' };

    return this.commit(null, false, () => {
      const current = this.businessById(businessId);
      const currentProduct = current.products.find((entry) => entry.id === productId);
      current.balance -= cost;
      currentProduct.stock += amount;
      this.record(
        current,
        'stock-order',
        `Поставка: ${definition.name} × ${amount}`,
        cost,
        staticId,
        productId,
        amount
      );
      return { cost, stock: currentProduct.stock };
    });
  }

  transferBalance(businessId, staticId, character, paymentMethod, amount, direction) {
    const business = this.businessById(businessId);
    const value = Number(amount);
    if (!business || !character || !Number.isSafeInteger(value) ||
        value < 1 || value > 1000000 ||
        !['deposit', 'withdraw'].includes(direction)) return { error: 'invalid-request' };
    if (!validPaymentMethod(paymentMethod)) return { error: 'invalid-payment-method' };
    if (business.ownerStaticId !== staticId) return { error: 'not-owner' };
    if (direction === 'deposit' && character[paymentMethod] < value) {
      return { error: 'insufficient-funds' };
    }
    if (direction === 'withdraw' && business.balance < value) {
      return { error: 'insufficient-business-funds' };
    }
    if (!Number.isSafeInteger(business.balance + (direction === 'deposit' ? value : -value)) ||
        !Number.isSafeInteger(character[paymentMethod] + (direction === 'withdraw' ? value : -value))) {
      return { error: 'invalid-balance' };
    }

    return this.commit(character, true, () => {
      const current = this.businessById(businessId);
      if (direction === 'deposit') {
        character[paymentMethod] -= value;
        current.balance += value;
      } else {
        current.balance -= value;
        character[paymentMethod] += value;
      }
      this.record(
        current,
        direction,
        direction === 'deposit' ? 'Взнос владельца' : 'Снятие средств владельцем',
        value,
        staticId
      );
      return { amount: value, balance: current.balance };
    });
  }

  sellProduct(businessId, staticId, character, productId, quantity, paymentMethod) {
    const business = this.businessById(businessId);
    const definition = productById.get(productId);
    const amount = Number(quantity);
    if (!business || !definition || !character ||
        !staticIdPattern.test(String(staticId || ''))) {
      return { error: 'invalid-request' };
    }
    if (!validPaymentMethod(paymentMethod)) return { error: 'invalid-payment-method' };
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 20) {
      return { error: 'invalid-quantity' };
    }
    const product = business.products.find((entry) => entry.id === productId);
    if (product.stock < amount) return { error: 'out-of-stock' };
    const total = product.price * amount;
    const balance = Number(character[paymentMethod]);
    if (!Number.isSafeInteger(total) || !Number.isSafeInteger(balance) || balance < total) {
      return { error: 'insufficient-funds' };
    }
    if (!Number.isSafeInteger(business.balance + total) ||
        !Number.isSafeInteger(business.salesRevenue + total) ||
        !Number.isSafeInteger(business.salesCount + 1)) return { error: 'invalid-balance' };

    const inventory = Inventory.addItems(
      Inventory.normalizeInventory(character.inventory),
      definition.inventoryId,
      amount
    );
    if (inventory.error) return { error: inventory.error };

    return this.commit(character, true, () => {
      const current = this.businessById(businessId);
      const currentProduct = current.products.find((entry) => entry.id === productId);
      character[paymentMethod] -= total;
      character.inventory = inventory.inventory;
      currentProduct.stock -= amount;
      current.balance += total;
      current.salesCount += 1;
      current.salesRevenue += total;
      this.record(
        current,
        'sale',
        `Продажа: ${definition.name} × ${amount}`,
        total,
        staticId,
        productId,
        amount
      );
      return { total, stock: currentProduct.stock, balance: current.balance };
    });
  }
}

module.exports = {
  BusinessManager,
  INTERACTION_RADIUS,
  MAX_BUSINESS_PRICE,
  MAX_OWNED_BUSINESSES,
  MAX_PRODUCT_PRICE,
  MAX_STOCK_PER_PRODUCT,
  PRODUCTS,
  isValidPosition
};

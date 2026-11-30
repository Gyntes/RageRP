const crypto = require('crypto');
const Inventory = require('./inventory');
const PersonalVehicles = require('./personal-vehicles');

const VERSION = 1;
const MAX_PRICE = 2000000000;
const MAX_TITLE_LENGTH = 60;
const MAX_DESCRIPTION_LENGTH = 400;
const MAX_HISTORY_ENTRIES = 100;
const staticIdPattern = /^\d{3}-\d{3}$/;
const listingIdPattern = /^[a-f0-9]{24}$/;
const CATEGORIES = Object.freeze([
  Object.freeze({ id: 'transport', name: 'Транспорт', type: 'asset' }),
  Object.freeze({ id: 'realty', name: 'Недвижимость', type: 'contact' }),
  Object.freeze({ id: 'business', name: 'Бизнес', type: 'contact' }),
  Object.freeze({ id: 'items', name: 'Предметы', type: 'asset' }),
  Object.freeze({ id: 'clothing', name: 'Одежда', type: 'contact' }),
  Object.freeze({ id: 'services', name: 'Услуги', type: 'contact' }),
  Object.freeze({ id: 'numbers', name: 'Номера', type: 'contact' })
]);
const categoryById = new Map(CATEGORIES.map((category) => [category.id, category]));

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return text.length <= maxLength ? text : null;
}

function validPrice(value, allowZero) {
  const price = Number(value);
  return Number.isSafeInteger(price) && price >= (allowZero ? 0 : 1) &&
    price <= MAX_PRICE ? price : null;
}

function validStoredListing(listing) {
  if (!isRecord(listing) ||
      !listingIdPattern.test(String(listing.id || '')) ||
      !categoryById.has(listing.category) ||
      !['vehicle', 'item', 'contact'].includes(listing.kind) ||
      (listing.kind === 'vehicle' && listing.category !== 'transport') ||
      (listing.kind === 'item' && listing.category !== 'items') ||
      (listing.kind === 'contact' && categoryById.get(listing.category).type !== 'contact') ||
      !staticIdPattern.test(String(listing.sellerId || '')) ||
      typeof listing.sellerName !== 'string' || listing.sellerName.length > 80 ||
      typeof listing.title !== 'string' || listing.title.length < 2 ||
      listing.title.length > MAX_TITLE_LENGTH ||
      typeof listing.description !== 'string' ||
      listing.description.length > MAX_DESCRIPTION_LENGTH ||
      !Number.isSafeInteger(listing.price) || listing.price < 0 ||
      listing.price > MAX_PRICE ||
      (listing.kind !== 'contact' && listing.price < 1) ||
      !Number.isSafeInteger(listing.createdAt) || listing.createdAt < 0) {
    return false;
  }

  if (listing.kind === 'vehicle') {
    const vehicle = listing.asset;
    return isRecord(vehicle) &&
      /^[a-f0-9]{32}$/.test(String(vehicle.vehicleId || '')) &&
      PersonalVehicles.isSupportedModel(vehicle.model) &&
      PersonalVehicles.PLATE_PATTERN.test(String(vehicle.plate || '')) &&
      /^\d{2,3}$/.test(String(vehicle.region || ''));
  }
  if (listing.kind === 'item') {
    const item = listing.asset;
    return isRecord(item) &&
      Object.prototype.hasOwnProperty.call(Inventory.ITEM_DEFINITIONS, item.itemId) &&
      Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 100 &&
      (item.ammo === undefined ||
        (Number.isInteger(item.ammo) && item.ammo >= 0 && item.ammo <= 999));
  }
  return true;
}

function emptyMarketplace() {
  return {
    version: VERSION,
    listings: [],
    favorites: [],
    history: []
  };
}

function accountMarketplace(account, create) {
  if (!account || typeof account !== 'object') {
    throw new TypeError('An account record is required for marketplace data.');
  }
  if (account.marketplace === undefined) {
    if (!create) return emptyMarketplace();
    account.marketplace = emptyMarketplace();
  }
  const marketplace = account.marketplace;
  if (!isRecord(marketplace) || marketplace.version !== VERSION ||
      !Array.isArray(marketplace.listings) ||
      !marketplace.listings.every(validStoredListing) ||
      new Set(marketplace.listings.map((listing) => listing.id)).size !==
        marketplace.listings.length ||
      !Array.isArray(marketplace.favorites) ||
      !marketplace.favorites.every((id) => listingIdPattern.test(String(id || ''))) ||
      !Array.isArray(marketplace.history) ||
      marketplace.history.length > MAX_HISTORY_ENTRIES ||
      !marketplace.history.every((entry) => isRecord(entry) &&
        ['purchase', 'sale'].includes(entry.type) &&
        typeof entry.title === 'string' && entry.title.length <= MAX_TITLE_LENGTH &&
        Number.isSafeInteger(entry.amount) && entry.amount >= 0 &&
        staticIdPattern.test(String(entry.otherId || '')) &&
        typeof entry.otherName === 'string' && entry.otherName.length <= 80 &&
        Number.isSafeInteger(entry.createdAt) && entry.createdAt >= 0)) {
    throw new Error('Marketplace data has an invalid format.');
  }
  return marketplace;
}

function snapshotAccount(account) {
  return clone(account);
}

function restoreAccount(account, snapshot) {
  Object.keys(account).forEach((key) => delete account[key]);
  Object.assign(account, snapshot);
}

class MarketplaceManager {
  constructor(options) {
    if (!options || !options.accounts || typeof options.accounts !== 'object' ||
        typeof options.saveAccounts !== 'function') {
      throw new TypeError('MarketplaceManager requires accounts and saveAccounts.');
    }
    this.accounts = options.accounts;
    this.saveAccounts = options.saveAccounts;
    this.isVehicleSpawned = typeof options.isVehicleSpawned === 'function'
      ? options.isVehicleSpawned
      : () => false;
    this.now = typeof options.now === 'function' ? options.now : Date.now;
    this.createId = typeof options.createId === 'function'
      ? options.createId
      : () => crypto.randomBytes(12).toString('hex');
  }

  listings() {
    return Object.keys(this.accounts).reduce((entries, accountKey) => {
      const account = this.accounts[accountKey];
      if (!account || account.marketplace === undefined) return entries;
      const marketplace = accountMarketplace(account, false);
      marketplace.listings.forEach((listing) => {
        entries.push({ accountKey, account, listing });
      });
      return entries;
    }, []);
  }

  findListing(listingId) {
    for (const entry of this.listings()) {
      if (entry.listing.id === listingId) return entry;
    }
    return null;
  }

  reservedVehicleCountFor(account) {
    return accountMarketplace(account, false).listings.filter((listing) =>
      listing.kind === 'vehicle'
    ).length;
  }

  vehicleCountFor(account) {
    const vehicles = account && account.character &&
      Array.isArray(account.character.purchasedVehicles)
      ? account.character.purchasedVehicles.length
      : 0;
    return vehicles + this.reservedVehicleCountFor(account);
  }

  stateFor(account, staticId, character, inventory) {
    const marketplace = accountMarketplace(account, false);
    const entries = this.listings();
    const activeListingIds = new Set(entries.map(({ listing }) => listing.id));
    const favorites = marketplace.favorites.filter((listingId) =>
      activeListingIds.has(listingId)
    );
    const favoriteCounts = new Map();
    Object.keys(this.accounts).forEach((accountKey) => {
      const owner = this.accounts[accountKey];
      if (!owner || owner.marketplace === undefined) return;
      accountMarketplace(owner, false).favorites.forEach((listingId) => {
        favoriteCounts.set(listingId, (favoriteCounts.get(listingId) || 0) + 1);
      });
    });
    const listings = entries.map(({ listing }) => ({
      id: listing.id,
      category: listing.category,
      kind: listing.kind,
      title: listing.title,
      description: listing.description,
      price: listing.price,
      sellerId: listing.sellerId,
      sellerName: listing.sellerName,
      createdAt: listing.createdAt,
      favoriteCount: favoriteCounts.get(listing.id) || 0,
      isFavorite: favorites.includes(listing.id),
      vehicleName: listing.kind === 'vehicle' ? listing.asset.name || listing.title : '',
      plate: listing.kind === 'vehicle'
        ? `${listing.asset.plate} ${listing.asset.region}`
        : '',
      itemId: listing.kind === 'item' ? listing.asset.itemId : '',
      itemName: listing.kind === 'item'
        ? Inventory.ITEM_DEFINITIONS[listing.asset.itemId].name
        : '',
      itemQuantity: listing.kind === 'item' ? listing.asset.quantity : 0
    }));
    const normalizedInventory = Inventory.normalizeInventory(inventory);
    const itemCounts = new Map();
    normalizedInventory.slots.forEach((slot) => {
      if (!slot) return;
      itemCounts.set(slot.itemId, (itemCounts.get(slot.itemId) || 0) + slot.quantity);
    });
    const vehicles = character && Array.isArray(character.purchasedVehicles)
      ? character.purchasedVehicles
        .filter((vehicle) => vehicle && PersonalVehicles.isSupportedModel(vehicle.model))
        .map((vehicle) => ({
          vehicleId: vehicle.vehicleId,
          name: vehicle.name || PersonalVehicles.nameForModel(vehicle.model) || 'Автомобиль',
          plate: `${vehicle.plate} ${vehicle.region}`,
          impounded: Boolean(vehicle.impound),
          isOut: this.isVehicleSpawned(vehicle.vehicleId)
        }))
      : [];
    return {
      staticId,
      name: character ? `${character.firstName || ''} ${character.lastName || ''}`.trim() : '',
      cash: Number(character && character.cash) || 0,
      bank: Number(character && character.bank) || 0,
      categories: CATEGORIES,
      listings,
      favorites,
      ownListings: listings.filter((listing) => listing.sellerId === staticId),
      history: marketplace.history.slice().reverse(),
      vehicles,
      items: Array.from(itemCounts.keys()).map((itemId) => ({
        id: itemId,
        name: Inventory.ITEM_DEFINITIONS[itemId].name,
        quantity: itemCounts.get(itemId),
        type: Inventory.ITEM_DEFINITIONS[itemId].type
      }))
    };
  }

  saveMutation(accounts, mutate) {
    const uniqueAccounts = Array.from(new Set(accounts));
    const snapshots = uniqueAccounts.map((account) => ({
      account,
      snapshot: snapshotAccount(account)
    }));
    try {
      const result = mutate();
      this.saveAccounts();
      return result;
    } catch (error) {
      snapshots.forEach(({ account, snapshot }) => restoreAccount(account, snapshot));
      throw error;
    }
  }

  newListing(data) {
    const id = this.createId();
    if (!listingIdPattern.test(String(id || '')) || this.findListing(id)) {
      throw new Error('Could not create a unique marketplace listing ID.');
    }
    return {
      id,
      category: data.category,
      kind: data.kind,
      title: data.title,
      description: data.description,
      price: data.price,
      sellerId: data.sellerId,
      sellerName: data.sellerName,
      createdAt: this.now(),
      ...(data.asset ? { asset: data.asset } : {})
    };
  }

  createContactListing(account, sellerId, sellerName, input) {
    if (!account || !account.character || !staticIdPattern.test(String(sellerId || '')) ||
        !isRecord(input) || !categoryById.has(input.category) ||
        categoryById.get(input.category).type !== 'contact') {
      return { error: 'invalid-listing' };
    }
    const title = cleanText(input.title, MAX_TITLE_LENGTH);
    const description = cleanText(input.description, MAX_DESCRIPTION_LENGTH);
    const price = validPrice(input.price, true);
    if (!title || title.length < 2 || !description || !description.length ||
        price === null) return { error: 'invalid-listing' };
    const listing = this.newListing({
      category: input.category,
      kind: 'contact',
      title,
      description,
      price,
      sellerId,
      sellerName: cleanText(sellerName, 80) || sellerId
    });
    this.saveMutation([account], () => {
      accountMarketplace(account, true).listings.push(listing);
    });
    return { listing };
  }

  createVehicleListing(account, sellerId, sellerName, input) {
    if (!account || !account.character || !isRecord(input) ||
        !/^[a-f0-9]{32}$/.test(String(input.vehicleId || ''))) {
      return { error: 'invalid-listing' };
    }
    const price = validPrice(input.price, false);
    const description = cleanText(input.description || '', MAX_DESCRIPTION_LENGTH);
    if (price === null || description === null) return { error: 'invalid-listing' };
    const vehicles = account.character.purchasedVehicles;
    if (!Array.isArray(vehicles)) return { error: 'vehicle-not-found' };
    const vehicleIndex = vehicles.findIndex((vehicle) =>
      vehicle && vehicle.vehicleId === input.vehicleId &&
      PersonalVehicles.isSupportedModel(vehicle.model)
    );
    if (vehicleIndex < 0) return { error: 'vehicle-not-found' };
    const vehicle = vehicles[vehicleIndex];
    if (vehicle.impound) return { error: 'vehicle-impounded' };
    if (this.isVehicleSpawned(vehicle.vehicleId)) return { error: 'vehicle-not-stored' };
    if (!staticIdPattern.test(String(sellerId || ''))) return { error: 'invalid-listing' };

    const listing = this.newListing({
      category: 'transport',
      kind: 'vehicle',
      title: cleanText(vehicle.name, MAX_TITLE_LENGTH) ||
        PersonalVehicles.nameForModel(vehicle.model) || 'Личный автомобиль',
      description,
      price,
      sellerId,
      sellerName: cleanText(sellerName, 80) || sellerId,
      asset: clone(vehicle)
    });
    if (!validStoredListing(listing)) return { error: 'invalid-listing' };
    this.saveMutation([account], () => {
      account.character.purchasedVehicles = vehicles.filter((_, index) =>
        index !== vehicleIndex
      );
      accountMarketplace(account, true).listings.push(listing);
    });
    return { listing };
  }

  createItemListing(account, sellerId, sellerName, input) {
    if (!account || !account.character || !isRecord(input) ||
        !Object.prototype.hasOwnProperty.call(Inventory.ITEM_DEFINITIONS, input.itemId)) {
      return { error: 'invalid-listing' };
    }
    const quantity = Number(input.quantity);
    const price = validPrice(input.price, false);
    const description = cleanText(input.description || '', MAX_DESCRIPTION_LENGTH);
    const definition = Inventory.ITEM_DEFINITIONS[input.itemId];
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100 ||
        (definition.type === 'weapon' && quantity !== 1) ||
        price === null || description === null ||
        !staticIdPattern.test(String(sellerId || ''))) {
      return { error: 'invalid-listing' };
    }
    const inventory = Inventory.normalizeInventory(account.character.inventory);
    const sourceStack = inventory.slots.find((slot) => slot && slot.itemId === input.itemId);
    const removed = Inventory.removeItems(inventory, input.itemId, quantity);
    if (removed.error) return { error: removed.error };
    const asset = {
      itemId: input.itemId,
      quantity,
      ...(definition.type === 'weapon' && sourceStack
        ? { ammo: sourceStack.ammo }
        : {})
    };
    const listing = this.newListing({
      category: 'items',
      kind: 'item',
      title: definition.name,
      description,
      price,
      sellerId,
      sellerName: cleanText(sellerName, 80) || sellerId,
      asset
    });
    this.saveMutation([account], () => {
      account.character.inventory = removed.inventory;
      accountMarketplace(account, true).listings.push(listing);
    });
    return { listing };
  }

  toggleFavorite(account, listingId) {
    if (!account || !account.character || !listingIdPattern.test(String(listingId || ''))) {
      return { error: 'invalid-listing' };
    }
    if (!this.findListing(listingId)) return { error: 'listing-not-found' };
    const marketplace = accountMarketplace(account, false);
    const isFavorite = marketplace.favorites.includes(listingId);
    this.saveMutation([account], () => {
      const favorites = accountMarketplace(account, true).favorites;
      account.marketplace.favorites = isFavorite
        ? favorites.filter((id) => id !== listingId)
        : favorites.concat([listingId]);
    });
    return { isFavorite: !isFavorite };
  }

  cancelListing(account, sellerId, listingId) {
    if (!account || !account.character || !staticIdPattern.test(String(sellerId || '')) ||
        !listingIdPattern.test(String(listingId || ''))) {
      return { error: 'invalid-listing' };
    }
    const entry = this.findListing(listingId);
    if (!entry || entry.account !== account || entry.listing.sellerId !== sellerId) {
      return { error: 'listing-not-found' };
    }
    const { listing } = entry;
    const character = account.character;
    const currentVehicles = Array.isArray(character.purchasedVehicles)
      ? character.purchasedVehicles
      : [];
    if (listing.kind === 'vehicle') {
      if (character.purchasedVehicles !== undefined &&
          !Array.isArray(character.purchasedVehicles)) {
        return { error: 'invalid-vehicle-list' };
      }
      if (currentVehicles.some((vehicle) =>
        vehicle && vehicle.vehicleId === listing.asset.vehicleId
      )) {
        return { error: 'vehicle-already-owned' };
      }
      if (this.vehicleCountFor(account) > PersonalVehicles.LIMIT) {
        return { error: 'vehicle-limit' };
      }
    }
    let restoredInventory = null;
    if (listing.kind === 'item') {
      const added = Inventory.addItems(
        Inventory.normalizeInventory(character.inventory),
        listing.asset.itemId,
        listing.asset.quantity,
        listing.asset.ammo
      );
      if (added.error) return { error: 'inventory-full' };
      restoredInventory = added.inventory;
    }
    this.saveMutation([account], () => {
      account.marketplace.listings = accountMarketplace(account, true).listings
        .filter((candidate) => candidate.id !== listingId);
      if (listing.kind === 'vehicle') {
        character.purchasedVehicles = currentVehicles.concat([
          clone(listing.asset)
        ]);
      } else if (listing.kind === 'item') {
        character.inventory = restoredInventory;
      }
    });
    return { listing };
  }

  addHistory(account, entry) {
    const history = accountMarketplace(account, true).history;
    history.push(entry);
    if (history.length > MAX_HISTORY_ENTRIES) {
      history.splice(0, history.length - MAX_HISTORY_ENTRIES);
    }
  }

  transferVehicleRecords(sellerAccount, buyerAccount, vehicleId) {
    ['vehicleFuelById', 'vehicleStatsById'].forEach((field) => {
      const sellerRecords = sellerAccount[field];
      if (!isRecord(sellerRecords) ||
          !Object.prototype.hasOwnProperty.call(sellerRecords, vehicleId)) return;
      if (!isRecord(buyerAccount[field])) buyerAccount[field] = {};
      buyerAccount[field][vehicleId] = sellerRecords[vehicleId];
      delete sellerRecords[vehicleId];
    });
  }

  buyListing(buyerAccount, buyerId, buyerName, listingId, paymentMethod) {
    if (!buyerAccount || !buyerAccount.character ||
        !staticIdPattern.test(String(buyerId || '')) ||
        !listingIdPattern.test(String(listingId || ''))) {
      return { error: 'invalid-listing' };
    }
    if (paymentMethod !== 'cash' && paymentMethod !== 'bank') {
      return { error: 'invalid-payment-method' };
    }
    const entry = this.findListing(listingId);
    if (!entry) return { error: 'listing-not-found' };
    const { account: sellerAccount, listing } = entry;
    if (sellerAccount === buyerAccount) return { error: 'own-listing' };
    if (listing.kind === 'contact') return { error: 'contact-only' };
    if (!sellerAccount.character) return { error: 'seller-unavailable' };
    const buyerCharacter = buyerAccount.character;
    const sellerCharacter = sellerAccount.character;
    const price = validPrice(listing.price, false);
    const balance = Number(buyerCharacter[paymentMethod]);
    const sellerBank = Number(sellerCharacter.bank);
    if (price === null || !Number.isSafeInteger(balance) ||
        !Number.isSafeInteger(sellerBank) ||
        !Number.isSafeInteger(sellerBank + price)) return { error: 'invalid-balance' };
    if (balance < price) return { error: 'insufficient-funds' };

    let nextInventory = null;
    let transferredVehicle = null;
    if (listing.kind === 'vehicle') {
      if (this.vehicleCountFor(buyerAccount) >= PersonalVehicles.LIMIT) {
        return { error: 'vehicle-limit' };
      }
      if (buyerCharacter.purchasedVehicles !== undefined &&
          !Array.isArray(buyerCharacter.purchasedVehicles)) {
        return { error: 'invalid-vehicle-list' };
      }
      const vehicles = Array.isArray(buyerCharacter.purchasedVehicles)
        ? buyerCharacter.purchasedVehicles
        : [];
      if (vehicles.some((vehicle) => vehicle && vehicle.vehicleId === listing.asset.vehicleId)) {
        return { error: 'vehicle-already-owned' };
      }
      transferredVehicle = Object.assign({}, clone(listing.asset), {
        keyHolderStaticIds: [],
        locked: false
      });
    } else if (listing.kind === 'item') {
      const added = Inventory.addItems(
        Inventory.normalizeInventory(buyerCharacter.inventory),
        listing.asset.itemId,
        listing.asset.quantity,
        listing.asset.ammo
      );
      if (added.error) return { error: 'inventory-full' };
      nextInventory = added.inventory;
    }

    const transactionTime = this.now();
    const historyForSeller = {
      type: 'sale',
      title: listing.title,
      amount: price,
      otherId: buyerId,
      otherName: cleanText(buyerName, 80) || buyerId,
      createdAt: transactionTime
    };
    const historyForBuyer = {
      type: 'purchase',
      title: listing.title,
      amount: price,
      otherId: listing.sellerId,
      otherName: listing.sellerName,
      createdAt: transactionTime
    };
    this.saveMutation([sellerAccount, buyerAccount], () => {
      sellerAccount.marketplace.listings = accountMarketplace(sellerAccount, true)
        .listings.filter((candidate) => candidate.id !== listingId);
      buyerCharacter[paymentMethod] = balance - price;
      sellerCharacter.bank = sellerBank + price;
      if (listing.kind === 'vehicle') {
        buyerCharacter.purchasedVehicles =
          (Array.isArray(buyerCharacter.purchasedVehicles)
            ? buyerCharacter.purchasedVehicles
            : []).concat([transferredVehicle]);
        this.transferVehicleRecords(
          sellerAccount,
          buyerAccount,
          listing.asset.vehicleId
        );
      } else {
        buyerCharacter.inventory = nextInventory;
      }
      this.addHistory(sellerAccount, historyForSeller);
      this.addHistory(buyerAccount, historyForBuyer);
    });
    return {
      listing,
      price,
      sellerId: listing.sellerId,
      sellerAccount
    };
  }
}

module.exports = {
  CATEGORIES,
  MAX_DESCRIPTION_LENGTH,
  MAX_PRICE,
  MAX_TITLE_LENGTH,
  MarketplaceManager,
  accountMarketplace,
  validStoredListing
};

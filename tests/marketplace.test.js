const test = require('node:test');
const assert = require('node:assert/strict');
const Inventory = require('../server/resources/ragerp/inventory');
const Marketplace = require('../server/resources/ragerp/marketplace');

function account(staticId, character) {
  return {
    staticId,
    character: Object.assign({
      firstName: 'Test',
      lastName: 'Player',
      cash: 1000,
      bank: 1000,
      inventory: Inventory.createEmptyInventory(),
      purchasedVehicles: []
    }, character || {})
  };
}

function purchasedVehicle(vehicleId) {
  return {
    vehicleId,
    model: 'ragerp_vaz2106',
    name: 'ВАЗ-2106',
    plate: 'A123BC',
    region: '97',
    keyHolderStaticIds: ['333-333'],
    locked: true,
    trunkInventory: Inventory.createEmptyInventory()
  };
}

function manager(accounts, options) {
  let saves = 0;
  const instance = new Marketplace.MarketplaceManager(Object.assign({
    accounts,
    saveAccounts() {
      saves += 1;
    },
    now: () => 1700000000000,
    createId: () => 'a'.repeat(24)
  }, options || {}));
  return {
    instance,
    saves: () => saves
  };
}

test('contact categories create persistent, non-purchasable listings', () => {
  const seller = account('111-111');
  const accounts = { seller };
  const harness = manager(accounts);
  const result = harness.instance.createContactListing(
    seller,
    '111-111',
    'Test Player',
    {
      category: 'services',
      title: 'Помощь на дороге',
      description: 'Звони по статик ID',
      price: 0
    }
  );

  assert.equal(result.error, undefined);
  assert.equal(result.listing.kind, 'contact');
  assert.equal(harness.instance.findListing(result.listing.id).listing.price, 0);
  assert.equal(harness.instance.buyListing(
    account('222-222'),
    '222-222',
    'Buyer',
    result.listing.id,
    'cash'
  ).error, 'contact-only');
  assert.equal(harness.saves(), 1);
});

test('vehicle listing escrows a parked purchased car and cancellation restores it', () => {
  const vehicle = purchasedVehicle('b'.repeat(32));
  const seller = account('111-111', { purchasedVehicles: [vehicle] });
  const harness = manager({ seller });
  const result = harness.instance.createVehicleListing(
    seller,
    '111-111',
    'Test Player',
    { vehicleId: vehicle.vehicleId, price: 400000, description: 'На ходу' }
  );

  assert.equal(result.error, undefined);
  assert.deepEqual(seller.character.purchasedVehicles, []);
  assert.equal(harness.instance.reservedVehicleCountFor(seller), 1);
  assert.equal(harness.instance.cancelListing(seller, '111-111', result.listing.id).error, undefined);
  assert.equal(seller.character.purchasedVehicles.length, 1);
  assert.deepEqual(seller.character.purchasedVehicles[0].keyHolderStaticIds, ['333-333']);
  assert.equal(harness.instance.reservedVehicleCountFor(seller), 0);
});

test('a vehicle cannot be listed while it is spawned in the city', () => {
  const vehicle = purchasedVehicle('e'.repeat(32));
  const seller = account('111-111', { purchasedVehicles: [vehicle] });
  const harness = manager({ seller }, { isVehicleSpawned: () => true });

  assert.equal(harness.instance.createVehicleListing(
    seller,
    '111-111',
    'Test Player',
    { vehicleId: vehicle.vehicleId, price: 400000, description: '' }
  ).error, 'vehicle-not-stored');
  assert.equal(seller.character.purchasedVehicles.length, 1);
});

test('vehicle purchase atomically transfers ownership, funds and vehicle history', () => {
  const vehicle = purchasedVehicle('c'.repeat(32));
  const seller = account('111-111', { purchasedVehicles: [vehicle], bank: 200 });
  seller.vehicleFuelById = { [vehicle.vehicleId]: 63 };
  seller.vehicleStatsById = {
    [vehicle.vehicleId]: { odometerKm: 42, dirtLevel: 3 }
  };
  const buyer = account('222-222', { cash: 500000 });
  const accounts = { seller, buyer };
  const harness = manager(accounts);
  const listing = harness.instance.createVehicleListing(
    seller,
    '111-111',
    'Test Player',
    { vehicleId: vehicle.vehicleId, price: 400000, description: 'На ходу' }
  ).listing;

  const result = harness.instance.buyListing(
    buyer,
    '222-222',
    'Buyer Player',
    listing.id,
    'cash'
  );

  assert.equal(result.error, undefined);
  assert.equal(buyer.character.cash, 100000);
  assert.equal(seller.character.bank, 400200);
  assert.equal(buyer.character.purchasedVehicles[0].vehicleId, vehicle.vehicleId);
  assert.deepEqual(buyer.character.purchasedVehicles[0].keyHolderStaticIds, []);
  assert.equal(buyer.vehicleFuelById[vehicle.vehicleId], 63);
  assert.deepEqual(buyer.vehicleStatsById[vehicle.vehicleId], {
    odometerKm: 42,
    dirtLevel: 3
  });
  assert.equal(Object.prototype.hasOwnProperty.call(seller.vehicleFuelById, vehicle.vehicleId), false);
  assert.equal(harness.instance.findListing(listing.id), null);
  assert.equal(seller.marketplace.history[0].type, 'sale');
  assert.equal(buyer.marketplace.history[0].type, 'purchase');
});

test('a failed purchase save restores both accounts and leaves the listing active', () => {
  const vehicle = purchasedVehicle('f'.repeat(32));
  const seller = account('111-111', { purchasedVehicles: [vehicle] });
  const buyer = account('222-222', { cash: 500000 });
  let saveCalls = 0;
  const harness = manager({ seller, buyer }, {
    saveAccounts() {
      saveCalls += 1;
      if (saveCalls === 2) throw new Error('disk full');
    }
  });
  const listing = harness.instance.createVehicleListing(
    seller,
    '111-111',
    'Test Player',
    { vehicleId: vehicle.vehicleId, price: 400000, description: '' }
  ).listing;

  assert.throws(() => harness.instance.buyListing(
    buyer,
    '222-222',
    'Buyer Player',
    listing.id,
    'cash'
  ), /disk full/);
  assert.equal(buyer.character.cash, 500000);
  assert.equal(seller.character.bank, 1000);
  assert.equal(harness.instance.findListing(listing.id).listing.price, 400000);
  assert.deepEqual(buyer.character.purchasedVehicles, []);
});

test('item listings reserve inventory and refuse purchases without buyer space', () => {
  const sellerInventory = Inventory.addItems(
    Inventory.createEmptyInventory(),
    'medkit',
    2
  ).inventory;
  const seller = account('111-111', { inventory: sellerInventory });
  const fullInventory = Inventory.createEmptyInventory();
  fullInventory.slots = new Array(Inventory.SLOT_COUNT).fill(null).map(() => ({
    itemId: 'pistol',
    quantity: 1,
    ammo: 48
  }));
  const buyer = account('222-222', { inventory: fullInventory, cash: 1000 });
  const accounts = { seller, buyer };
  const harness = manager(accounts);
  const listing = harness.instance.createItemListing(
    seller,
    '111-111',
    'Test Player',
    { itemId: 'medkit', quantity: 1, price: 500, description: '' }
  ).listing;

  assert.equal(Inventory.countItems(seller.character.inventory, 'medkit'), 1);
  assert.equal(harness.instance.buyListing(
    buyer,
    '222-222',
    'Buyer Player',
    listing.id,
    'cash'
  ).error, 'inventory-full');
  assert.equal(buyer.character.cash, 1000);
  assert.ok(harness.instance.findListing(listing.id));
});

test('a failed account save rolls back listing creation and asset escrow', () => {
  const vehicle = purchasedVehicle('d'.repeat(32));
  const seller = account('111-111', { purchasedVehicles: [vehicle] });
  const harness = manager({ seller }, {
    saveAccounts() {
      throw new Error('disk full');
    }
  });

  assert.throws(() => harness.instance.createVehicleListing(
    seller,
    '111-111',
    'Test Player',
    { vehicleId: vehicle.vehicleId, price: 400000, description: '' }
  ), /disk full/);
  assert.equal(seller.character.purchasedVehicles.length, 1);
  assert.equal(seller.marketplace, undefined);
});

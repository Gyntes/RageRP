const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const Inventory = require('../server/resources/ragerp/inventory');
const { BusinessManager } = require('../server/resources/ragerp/businesses');

function createManager(testContext) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-businesses-'));
  testContext.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'businesses.json');
  const character = {
    cash: 500000,
    bank: 100000,
    inventory: Inventory.createEmptyInventory()
  };
  let saves = 0;
  const manager = new BusinessManager({
    filePath,
    saveAccounts() {
      saves += 1;
    },
    now: () => Date.UTC(2025, 0, 1)
  });
  const created = manager.createBusiness(
    'Мини-маркет',
    { x: 10, y: 20, z: 30 },
    100000,
    '100-001'
  );
  assert.ok(created.business);
  return { directory, filePath, manager, character, created: created.business, getSaves: () => saves };
}

test('player can purchase an unowned business from the selected account', (testContext) => {
  const state = createManager(testContext);
  const result = state.manager.purchase(
    state.created.id,
    '100-002',
    'Пётр Покупатель',
    state.character,
    'bank'
  );

  assert.equal(result.price, 100000);
  assert.equal(state.character.bank, 0);
  assert.equal(state.manager.businessById(state.created.id).ownerStaticId, '100-002');
  assert.equal(state.getSaves(), 1);
});

test('business stock orders and player sales update stock, balance, and inventory', (testContext) => {
  const state = createManager(testContext);
  state.manager.purchase(state.created.id, '100-001', 'Иван Владелец', state.character, 'cash');
  state.manager.transferBalance(state.created.id, '100-001', state.character, 'bank', 1000, 'deposit');

  const updatedPrice = state.manager.setProductPrice(state.created.id, '100-001', 'water', 120);
  assert.equal(updatedPrice.price, 120);
  const order = state.manager.orderStock(state.created.id, '100-001', 'water', 10);
  assert.equal(order.cost, 500);
  assert.equal(state.manager.businessById(state.created.id).balance, 500);
  assert.equal(state.manager.businessById(state.created.id).products[0].stock, 10);

  const sale = state.manager.sellProduct(
    state.created.id,
    '100-002',
    state.character,
    'water',
    2,
    'cash'
  );
  assert.equal(sale.total, 240);
  assert.equal(state.manager.businessById(state.created.id).balance, 740);
  assert.equal(state.manager.businessById(state.created.id).products[0].stock, 8);
  assert.equal(state.manager.businessById(state.created.id).salesCount, 1);
  assert.equal(state.manager.businessById(state.created.id).salesRevenue, 240);
  assert.equal(Inventory.countItems(state.character.inventory, 'business_water'), 2);
});

test('ownership, stock, and inventory limits reject invalid transactions without mutation', (testContext) => {
  const state = createManager(testContext);
  const owned = state.manager.purchase(
    state.created.id,
    '100-001',
    'Иван Владелец',
    state.character,
    'cash'
  );
  assert.ok(owned.business);
  assert.equal(
    state.manager.purchase(state.created.id, '100-002', 'Другой', state.character, 'cash').error,
    'already-owned'
  );
  assert.equal(
    state.manager.orderStock(state.created.id, '100-002', 'water', 1).error,
    'not-owner'
  );
  assert.equal(
    state.manager.sellProduct(state.created.id, '100-002', state.character, 'water', 1, 'cash').error,
    'out-of-stock'
  );
  assert.equal(state.manager.businessById(state.created.id).balance, 0);

  const secondBusiness = state.manager.createBusiness(
    'Кофейня',
    { x: 100, y: 120, z: 30 },
    100000,
    '100-001'
  ).business;
  assert.equal(
    state.manager.purchase(
      secondBusiness.id,
      '100-001',
      'Иван Владелец',
      state.character,
      'cash'
    ).error,
    'owner-limit'
  );
});

test('a full inventory prevents a sale without charging the buyer or consuming stock', (testContext) => {
  const state = createManager(testContext);
  state.manager.purchase(
    state.created.id,
    '100-001',
    'Иван Владелец',
    state.character,
    'cash'
  );
  state.manager.transferBalance(
    state.created.id,
    '100-001',
    state.character,
    'bank',
    1000,
    'deposit'
  );
  state.manager.orderStock(state.created.id, '100-001', 'water', 10);

  const buyer = {
    cash: 1000,
    bank: 0,
    inventory: Inventory.createEmptyInventory()
  };
  buyer.inventory.slots = buyer.inventory.slots.map(() => ({
    itemId: 'lockpick',
    quantity: 5
  }));
  const result = state.manager.sellProduct(
    state.created.id,
    '100-002',
    buyer,
    'water',
    1,
    'cash'
  );

  assert.equal(result.error, 'no-space');
  assert.equal(buyer.cash, 1000);
  assert.equal(state.manager.businessById(state.created.id).products[0].stock, 10);
  assert.equal(state.manager.businessById(state.created.id).salesCount, 0);
});

test('account save failure rolls back the business purchase and player balance', (testContext) => {
  const state = createManager(testContext);
  state.manager.saveAccounts = () => {
    throw new Error('account disk failure');
  };

  assert.throws(() => state.manager.purchase(
    state.created.id,
    '100-002',
    'Пётр Покупатель',
    state.character,
    'bank'
  ), /account disk failure/);
  assert.equal(state.character.bank, 100000);
  assert.equal(state.manager.businessById(state.created.id).ownerStaticId, null);

  const reloaded = new BusinessManager({
    filePath: state.filePath,
    saveAccounts() {}
  });
  assert.equal(reloaded.businessById(state.created.id).ownerStaticId, null);
});

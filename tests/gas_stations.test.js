const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const GasStations = require('../server/resources/ragerp/gas_stations');
const VehicleFuel = require('../server/resources/ragerp/vehicle_fuel');

function createManager(testContext, overrides) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-gas-stations-'));
  testContext.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const options = Object.assign({
    filePath: path.join(directory, 'gas-stations.json'),
    locations: VehicleFuel.GAS_STATIONS,
    saveAccounts() {},
    now: () => Date.UTC(2025, 0, 1)
  }, overrides || {});
  const manager = new GasStations.GasStationManager(options);
  return { manager, directory, filePath: options.filePath };
}

function character(cash, bank) {
  return { cash: cash || 0, bank: bank || 0 };
}

test('all configured stations start with 7,000 liters and a 10,000-liter capacity', (testContext) => {
  const { manager } = createManager(testContext);
  const stations = manager.publicLocations();

  assert.equal(stations.length, 24);
  assert.ok(manager.state.stations.every((station) =>
    station.fuelStockLiters === GasStations.INITIAL_STOCK_LITERS &&
    GasStations.CAPACITY_LITERS === 10000
  ));
});

test('owners reserve delivery costs, drivers are paid after delivery, and delivered orders reload', (testContext) => {
  const { manager, filePath } = createManager(testContext);
  const station = manager.state.stations[0];
  const owner = character(20000, GasStations.PURCHASE_PRICE);
  const driver = character();

  assert.equal(manager.purchase(
    station.id,
    '100-001',
    'Иван Владелец',
    owner,
    'bank'
  ).price, GasStations.PURCHASE_PRICE);
  assert.equal(owner.bank, 0);
  manager.transferBalance(station.id, '100-001', owner, 'cash', 15000, 'deposit');

  const order = manager.orderFuel(station.id, '100-001');
  assert.equal(order.reserve, 15000);
  assert.equal(manager.stationById(station.id).balance, 0);
  assert.equal(manager.publicOpenOrders().length, 1);
  assert.equal(manager.assignOrder(order.orderId, '100-002').stationId, station.id);
  assert.equal(driver.cash, 0);

  const delivery = manager.deliverOrder(
    station.id,
    order.orderId,
    '100-002',
    driver
  );
  assert.equal(delivery.reward, 10000);
  assert.equal(driver.cash, 10000);
  assert.equal(delivery.stockLiters, 8000);
  assert.equal(manager.publicOpenOrders().length, 0);

  const reloaded = new GasStations.GasStationManager({
    filePath,
    locations: VehicleFuel.GAS_STATIONS,
    saveAccounts() {}
  });
  assert.equal(reloaded.stationById(station.id).orders[0].driverStaticId, '100-002');
});

test('fuel purchases charge per liter, deduct station stock, and record ten-percent tax', (testContext) => {
  const { manager } = createManager(testContext);
  const station = manager.state.stations[0];
  const buyer = character(10000, 0);
  let fuelLiters = 20;

  const sale = manager.sellFuel(
    station.id,
    '100-002',
    buyer,
    'cash',
    10,
    fuelLiters,
    (value) => {
      fuelLiters = value;
      return value;
    }
  );

  assert.equal(sale.total, 3000);
  assert.equal(sale.tax, 300);
  assert.equal(sale.revenue, 2700);
  assert.equal(buyer.cash, 7000);
  assert.equal(fuelLiters, 30);
  assert.equal(manager.stationById(station.id).fuelStockLiters, 6990);
  assert.equal(manager.stationById(station.id).balance, 2700);
  assert.equal(manager.stationById(station.id).salesCount, 1);
  assert.equal(manager.stationById(station.id).salesRevenue, 3000);
  assert.equal(manager.state.cityBudget, 300);
});

test('failed account persistence rolls back the refuel, station stock, and city tax', (testContext) => {
  const { manager } = createManager(testContext);
  const station = manager.state.stations[0];
  const buyer = character(10000, 0);
  let fuelLiters = 20;
  manager.saveAccounts = () => {
    throw new Error('account disk failure');
  };

  assert.throws(() => manager.sellFuel(
    station.id,
    '100-002',
    buyer,
    'cash',
    10,
    fuelLiters,
    (value) => {
      fuelLiters = value;
      return value;
    }
  ), /account disk failure/);

  assert.equal(buyer.cash, 10000);
  assert.equal(fuelLiters, 20);
  assert.equal(manager.stationById(station.id).fuelStockLiters, 7000);
  assert.equal(manager.stationById(station.id).balance, 0);
  assert.equal(manager.stationById(station.id).salesCount, 0);
  assert.equal(manager.stationById(station.id).salesRevenue, 0);
  assert.equal(manager.state.cityBudget, 0);
});

test('unassigned orders can be cancelled with the full reserve refunded', (testContext) => {
  const { manager } = createManager(testContext);
  const station = manager.state.stations[0];
  const owner = character(GasStations.PURCHASE_PRICE + 15000, 0);
  manager.purchase(station.id, '100-001', 'Иван Владелец', owner, 'cash');
  manager.transferBalance(station.id, '100-001', owner, 'cash', 15000, 'deposit');
  const order = manager.orderFuel(station.id, '100-001');

  const result = manager.cancelOrder(station.id, order.orderId, '100-001');

  assert.equal(result.refund, 15000);
  assert.equal(manager.stationById(station.id).balance, 15000);
  assert.equal(manager.publicOpenOrders().length, 0);
  assert.equal(manager.stationById(station.id).fuelStockLiters, 7000);
});

test('outstanding deliveries reserve station capacity and respect shared business ownership', (testContext) => {
  const { manager } = createManager(testContext, {
    canOwnBusiness(staticId) {
      return staticId !== '100-999';
    }
  });
  const station = manager.state.stations[0];
  const owner = character(45000, GasStations.PURCHASE_PRICE);
  manager.purchase(station.id, '100-001', 'Иван Владелец', owner, 'bank');
  manager.transferBalance(station.id, '100-001', owner, 'cash', 45000, 'deposit');

  assert.equal(manager.stateFor(station.id, '100-999', character()).business.canPurchase, false);
  assert.equal(manager.purchase(
    manager.state.stations[1].id,
    '100-999',
    'Другой владелец',
    character(2000000),
    'cash'
  ).error, 'owner-limit');
  assert.equal(manager.orderFuel(station.id, '100-001').error, undefined);
  assert.equal(manager.orderFuel(station.id, '100-001').error, undefined);
  assert.equal(manager.orderFuel(station.id, '100-001').error, undefined);
  assert.equal(manager.orderFuel(station.id, '100-001').error, 'station-capacity');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const AdminTestVehicles = require('../server/resources/ragerp/admin-test-vehicles');

test('admin test vehicle lookup only accepts supported model IDs', () => {
  const supportedModels = AdminTestVehicles.getSupportedModelIds();
  assert.deepEqual(supportedModels.slice(0, 4), [
    'blista', 'bmwm5g90', 'ragerp_vaz2106', 'ragerp_vaz2114'
  ]);
  assert.equal(supportedModels.length, 344);
  assert.ok(supportedModels.includes('18rs7'));
  assert.equal(AdminTestVehicles.getVehicle('18rs7').name, 'Audi RS7');
  assert.ok(supportedModels.includes('2019m5'));
  assert.equal(AdminTestVehicles.getVehicle('2019m5').name, 'BMW M5');
  assert.equal(AdminTestVehicles.getVehicle(' RAGERP_VAZ2106 ').name, 'ВАЗ-2106');
  assert.equal(AdminTestVehicles.getVehicle('not_a_vehicle'), null);
  assert.equal(AdminTestVehicles.getVehicle('toString'), null);
});

test('admin vehicle catalog distinguishes spawnable from display-only dealership entries', () => {
  const dealershipVehicles = [
    { id: 'existing', name: 'Existing VAZ', model: 'ragerp_vaz2106' },
    { id: 'new-car', name: 'New server car', model: 'new_server_car' },
    { id: 'display-only', name: 'Display only car' },
    { id: 'invalid', name: 'Invalid model', model: 'new-car' }
  ];

  const catalog = AdminTestVehicles.getVehicleCatalog(dealershipVehicles);
  assert.equal(catalog.filter((vehicle) => vehicle.modelId === 'ragerp_vaz2106').length, 1);
  assert.ok(catalog.some((vehicle) =>
    vehicle.modelId === 'new_server_car' && vehicle.name === 'New server car'
  ));
  assert.ok(catalog.some((vehicle) =>
    vehicle.catalogId === 'display-only' && vehicle.spawnable === false
  ));
  assert.ok(catalog.some((vehicle) =>
    vehicle.catalogId === 'invalid' && vehicle.spawnable === false
  ));
  assert.equal(AdminTestVehicles.getVehicle(' NEW_SERVER_CAR ', dealershipVehicles).name,
    'New server car');
  assert.equal(AdminTestVehicles.getVehicle('new-car', dealershipVehicles), null);
});

test('admin test vehicle spawn position is five metres ahead of the player', () => {
  assert.deepEqual(
    AdminTestVehicles.spawnPosition({ x: 10, y: 25, z: 30 }, 0),
    { x: 10, y: 30, z: 30.3 }
  );

  const eastFacing = AdminTestVehicles.spawnPosition({ x: 10, y: 25, z: 30 }, 90);
  assert.ok(Math.abs(eastFacing.x - 5) < 1e-10);
  assert.ok(Math.abs(eastFacing.y - 25) < 1e-10);
  assert.equal(eastFacing.z, 30.3);
  assert.equal(AdminTestVehicles.spawnPosition({ x: 0, y: 0, z: 0 }, Infinity), null);
});

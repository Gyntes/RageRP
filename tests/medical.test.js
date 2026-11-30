const test = require('node:test');
const assert = require('node:assert/strict');
const Inventory = require('../server/resources/ragerp/inventory');
const Medical = require('../server/resources/ragerp/medical');

function inventoryWithMedkits(quantity) {
  return Inventory.addItems(Inventory.createEmptyInventory(), 'medkit', quantity).inventory;
}

function inventoryWithAdrenaline(quantity) {
  return Inventory.addItems(Inventory.createEmptyInventory(), 'adrenaline', quantity).inventory;
}

function validTreatment(overrides) {
  return Medical.prepareTreatment(Object.assign({
    isMedicalStaff: true,
    distanceSquared: 4,
    targetHealth: 50,
    inventory: inventoryWithMedkits(2)
  }, overrides));
}

test('treatment consumes one medkit and restores up to 35 health', () => {
  const result = validTreatment();

  assert.equal(result.error, undefined);
  assert.equal(result.healthAfter, 85);
  assert.equal(result.healthRestored, 35);
  assert.equal(Inventory.countItems(result.inventory, 'medkit'), 1);
});

test('treatment caps health at 100 and only restores the missing amount', () => {
  const result = validTreatment({ targetHealth: 90 });

  assert.equal(result.healthAfter, 100);
  assert.equal(result.healthRestored, 10);
});

test('treatment accepts the three-meter boundary', () => {
  assert.equal(validTreatment({ distanceSquared: 9 }).error, undefined);
});

test('treatment rejects unauthorized, distant, unavailable, full-health, or unequipped cases', () => {
  assert.equal(validTreatment({ isMedicalStaff: false }).error, 'not-medical-staff');
  assert.equal(validTreatment({ distanceSquared: -1 }).error, 'target-too-far');
  assert.equal(validTreatment({ distanceSquared: 9.01 }).error, 'target-too-far');
  assert.equal(validTreatment({ targetHealth: 0 }).error, 'target-unavailable');
  assert.equal(validTreatment({ targetHealth: 100 }).error, 'health-full');
  assert.equal(validTreatment({ inventory: Inventory.createEmptyInventory() }).error, 'no-medkit');
});

test('defibrillator accepts one shock only inside the timing window', () => {
  assert.equal(Medical.shockTimingSucceeded(2000, 2000, 500), true);
  assert.equal(Medical.shockTimingSucceeded(1650, 2000, 500), false);
  assert.equal(Medical.shockTimingSucceeded(2801, 2000, 500), false);
  assert.equal(Medical.shockTimingSucceeded(NaN, 2000, 500), false);
});

test('adrenaline consumes one item on both successful and failed attempts', () => {
  const success = Medical.prepareAdrenalineAttempt({
    isDowned: true,
    roll: 0.49,
    inventory: inventoryWithAdrenaline(2)
  });
  const failure = Medical.prepareAdrenalineAttempt({
    isDowned: true,
    roll: 0.5,
    inventory: inventoryWithAdrenaline(2)
  });

  assert.equal(success.success, true);
  assert.equal(failure.success, false);
  assert.equal(Inventory.countItems(success.inventory, 'adrenaline'), 1);
  assert.equal(Inventory.countItems(failure.inventory, 'adrenaline'), 1);
});

test('adrenaline rejects non-downed use, invalid rolls, and missing items', () => {
  assert.equal(Medical.prepareAdrenalineAttempt({
    isDowned: false,
    roll: 0.25,
    inventory: inventoryWithAdrenaline(1)
  }).error, 'not-downed');
  assert.equal(Medical.prepareAdrenalineAttempt({
    isDowned: true,
    roll: 1,
    inventory: inventoryWithAdrenaline(1)
  }).error, 'invalid-roll');
  assert.equal(Medical.prepareAdrenalineAttempt({
    isDowned: true,
    roll: 0.25,
    inventory: Inventory.createEmptyInventory()
  }).error, 'no-adrenaline');
});

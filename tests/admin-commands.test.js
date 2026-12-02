const test = require('node:test');
const assert = require('node:assert/strict');
const AdminCommands = require('../server/resources/ragerp/admin-commands');

test('admin static IDs and bounded integers reject malformed command input', () => {
  assert.equal(AdminCommands.isStaticId('992-749'), true);
  assert.equal(AdminCommands.isStaticId('992749'), false);
  assert.equal(AdminCommands.isStaticId('992-74x'), false);
  assert.equal(AdminCommands.parseBoundedInteger('1', 1, 60), 1);
  assert.equal(AdminCommands.parseBoundedInteger('60', 1, 60), 60);
  assert.equal(AdminCommands.parseBoundedInteger('0', 1, 60), null);
  assert.equal(AdminCommands.parseBoundedInteger('61', 1, 60), null);
  assert.equal(AdminCommands.parseBoundedInteger('1.5', 1, 60), null);
});

test('position formatting accepts only finite world coordinates', () => {
  assert.equal(
    AdminCommands.formatPosition({ x: 844.8, y: -3202.7, z: 5.9 }),
    'X=844.80, Y=-3202.70, Z=5.90'
  );
  assert.equal(AdminCommands.formatPosition({ x: 1, y: Infinity, z: 3 }), null);
});

test('world commands accept only supported weather types and valid clock values', () => {
  assert.equal(AdminCommands.parseWeather(' clear '), 'CLEAR');
  assert.equal(AdminCommands.parseWeather('NOT_A_WEATHER'), null);
  assert.deepEqual(AdminCommands.parseWorldTime('0', '0'), { hour: 0, minute: 0 });
  assert.deepEqual(AdminCommands.parseWorldTime('23', '59'), { hour: 23, minute: 59 });
  assert.equal(AdminCommands.parseWorldTime('24', '0'), null);
  assert.equal(AdminCommands.parseWorldTime('12', '60'), null);
});

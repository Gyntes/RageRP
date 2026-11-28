const test = require('node:test');
const assert = require('node:assert/strict');
const garage = require('../server/resources/ragerp/garage');

test('garage interaction is allowed at its configured location in dimension zero', () => {
  assert.equal(garage.isNear(garage.GARAGE_POSITION, 0), true);
});

test('garage interaction rejects distant positions and other dimensions', () => {
  assert.equal(garage.isNear({ x: 230, y: -810.12, z: 30.73 }, 0), false);
  assert.equal(garage.isNear(garage.GARAGE_POSITION, 10), false);
});

test('garage interaction rejects invalid positions', () => {
  assert.equal(garage.isNear({ x: NaN, y: -810.12, z: 30.73 }, 0), false);
  assert.equal(garage.isNear(null, 0), false);
});

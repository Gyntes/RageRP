const assert = require('node:assert/strict');
const test = require('node:test');

const Housing = require('../server/resources/ragerp/housing');

test('renting creates a 24-hour lease and renewal extends from its expiry', () => {
  const character = {};
  const firstLease = Housing.renewLease(character, 1000);
  const renewedLease = Housing.renewLease(character, 5000);

  assert.equal(firstLease.expiresAt, 1000 + Housing.LEASE_DURATION_MS);
  assert.equal(renewedLease.expiresAt, firstLease.expiresAt + Housing.LEASE_DURATION_MS);
  assert.equal(Housing.activeLease(character, 5000).expiresAt, renewedLease.expiresAt);
});

test('expired and malformed leases cannot be used and can be cleared', () => {
  const character = {
    housing: {
      propertyId: Housing.PROPERTY_ID,
      expiresAt: 1000
    }
  };

  assert.equal(Housing.activeLease(character, 1000), null);
  assert.equal(Housing.clearExpiredLease(character, 1000), true);
  assert.equal(character.housing, undefined);
  assert.equal(Housing.activeLease({ housing: { propertyId: 'other', expiresAt: 5000 } }, 1000),
    null);
});

test('rental proximity rejects invalid positions and distant players', () => {
  assert.equal(Housing.isNear(
    Housing.RENTAL_POSITION,
    Housing.RENTAL_POSITION,
    Housing.RENTAL_RADIUS
  ), true);
  assert.equal(Housing.isNear(
    { x: 10000, y: 10000, z: 30 },
    Housing.RENTAL_POSITION,
    Housing.RENTAL_RADIUS
  ), false);
  assert.equal(Housing.isNear({ x: NaN, y: 0, z: 0 }, Housing.RENTAL_POSITION, 5), false);
});

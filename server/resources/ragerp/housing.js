const PROPERTY_ID = 'legion-rental-apartment';
const RENT_PRICE = 1000;
const LEASE_DURATION_MS = 24 * 60 * 60 * 1000;
const DIMENSION_OFFSET = 200000;
const RENTAL_RADIUS = 5;

const RENTAL_POSITION = Object.freeze({
  x: 215.76,
  y: -810.12,
  z: 30.73
});

const APARTMENT_POSITION = Object.freeze({
  x: 266.0,
  y: -1007.4,
  z: -101.0
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function currentTime(now) {
  return Number.isFinite(now) ? now : Date.now();
}

function activeLease(character, now) {
  const lease = character && character.housing;
  if (!isRecord(lease) ||
      lease.propertyId !== PROPERTY_ID ||
      !Number.isSafeInteger(lease.expiresAt) ||
      lease.expiresAt <= currentTime(now)) {
    return null;
  }
  return Object.assign({}, lease);
}

function clearExpiredLease(character, now) {
  if (!character || !Object.prototype.hasOwnProperty.call(character, 'housing') ||
      activeLease(character, now)) {
    return false;
  }
  delete character.housing;
  return true;
}

function renewLease(character, now) {
  if (!isRecord(character)) {
    throw new TypeError('A character record is required to renew housing.');
  }
  const time = currentTime(now);
  const lease = activeLease(character, time);
  const startsAt = lease ? lease.expiresAt : time;
  character.housing = {
    propertyId: PROPERTY_ID,
    expiresAt: startsAt + LEASE_DURATION_MS
  };
  return Object.assign({}, character.housing);
}

function isNear(position, target, radius) {
  if (!position || !target ||
      ![position.x, position.y, position.z, target.x, target.y, target.z]
        .every((value) => Number.isFinite(Number(value))) ||
      !Number.isFinite(radius) || radius < 0) {
    return false;
  }
  const dx = Number(position.x) - Number(target.x);
  const dy = Number(position.y) - Number(target.y);
  const dz = Number(position.z) - Number(target.z);
  return dx * dx + dy * dy + dz * dz <= radius * radius;
}

module.exports = {
  APARTMENT_POSITION,
  DIMENSION_OFFSET,
  LEASE_DURATION_MS,
  PROPERTY_ID,
  RENTAL_POSITION,
  RENTAL_RADIUS,
  RENT_PRICE,
  activeLease,
  clearExpiredLease,
  isNear,
  renewLease
};

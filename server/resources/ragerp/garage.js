const GARAGE_POSITION = Object.freeze({
  x: 215.76,
  y: -810.12,
  z: 30.73
});
const INTERACTION_RADIUS = 8;

function isNear(position, dimension) {
  if (dimension !== 0 || !position ||
      !Number.isFinite(Number(position.x)) ||
      !Number.isFinite(Number(position.y)) ||
      !Number.isFinite(Number(position.z))) return false;

  const dx = Number(position.x) - GARAGE_POSITION.x;
  const dy = Number(position.y) - GARAGE_POSITION.y;
  const dz = Number(position.z) - GARAGE_POSITION.z;
  return dx * dx + dy * dy + dz * dz <= INTERACTION_RADIUS * INTERACTION_RADIUS;
}

module.exports = {
  GARAGE_POSITION,
  INTERACTION_RADIUS,
  isNear
};

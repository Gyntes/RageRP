const Inventory = require('./inventory');

const TREATMENT_RADIUS = 3;
const TREATMENT_HEALTH = Inventory.ITEM_DEFINITIONS.medkit.amount;
const REVIVE_HEALTH = 100;
const MAX_HEALTH = REVIVE_HEALTH;
const DOWNED_TIMEOUT_MS = 5 * 60 * 1000;
const DEFIB_WINDOW_TOLERANCE_MS = 200;
const ADRENALINE_SUCCESS_CHANCE = 0.5;
const ADRENALINE_INJECTION_MS = 5000;
const ADRENALINE_REVIVE_HEALTH = Inventory.ITEM_DEFINITIONS.adrenaline.amount;
const HOSPITAL_POSITION = Object.freeze({ x: 298.4, y: -584.8, z: 43.26 });

function prepareTreatment(options) {
  if (!options || options.isMedicalStaff !== true) {
    return { error: 'not-medical-staff' };
  }
  if (!Number.isFinite(options.distanceSquared) || options.distanceSquared < 0 ||
      options.distanceSquared > TREATMENT_RADIUS * TREATMENT_RADIUS) {
    return { error: 'target-too-far' };
  }

  const health = options.targetHealth;
  if (!Number.isFinite(health) || health <= 0) {
    return { error: 'target-unavailable' };
  }
  if (health >= MAX_HEALTH) {
    return { error: 'health-full' };
  }

  const inventory = Inventory.normalizeInventory(options.inventory);
  const removed = Inventory.removeItems(inventory, 'medkit', 1);
  if (removed.error) return { error: 'no-medkit' };

  const healthAfter = Math.min(MAX_HEALTH, health + TREATMENT_HEALTH);
  return {
    inventory: removed.inventory,
    healthAfter,
    healthRestored: healthAfter - health
  };
}

function shockTimingSucceeded(elapsedMs, delayMs, windowMs) {
  return Number.isFinite(elapsedMs) &&
    Number.isFinite(delayMs) &&
    Number.isFinite(windowMs) &&
    windowMs > 0 &&
    elapsedMs >= delayMs - DEFIB_WINDOW_TOLERANCE_MS &&
    elapsedMs <= delayMs + windowMs + DEFIB_WINDOW_TOLERANCE_MS;
}

function prepareAdrenalineAttempt(options) {
  if (!options || options.isDowned !== true) return { error: 'not-downed' };
  if (!Number.isFinite(options.roll) || options.roll < 0 || options.roll >= 1) {
    return { error: 'invalid-roll' };
  }

  const inventory = Inventory.normalizeInventory(options.inventory);
  const removed = Inventory.removeItems(inventory, 'adrenaline', 1);
  if (removed.error) return { error: 'no-adrenaline' };
  return {
    inventory: removed.inventory,
    success: options.roll < ADRENALINE_SUCCESS_CHANCE
  };
}

module.exports = {
  ADRENALINE_INJECTION_MS,
  ADRENALINE_REVIVE_HEALTH,
  ADRENALINE_SUCCESS_CHANCE,
  DOWNED_TIMEOUT_MS,
  DEFIB_WINDOW_TOLERANCE_MS,
  HOSPITAL_POSITION,
  REVIVE_HEALTH,
  TREATMENT_RADIUS,
  TREATMENT_HEALTH,
  prepareAdrenalineAttempt,
  prepareTreatment,
  shockTimingSucceeded
};

const START_REPUTATION = 0;
const MIN_REPUTATION = 0;
const MAX_REPUTATION = 100;
const MCHS_INCIDENT_REWARD = 1;
const CONFIRMED_THEFT_PENALTY = 5;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function scoreFor(character) {
  if (!character || !Number.isSafeInteger(character.reputation)) {
    return START_REPUTATION;
  }
  return Math.max(
    MIN_REPUTATION,
    Math.min(MAX_REPUTATION, character.reputation)
  );
}

function normalizeCharacter(character) {
  if (!isRecord(character)) {
    throw new TypeError('A character record is required to normalize reputation.');
  }
  const previous = character.reputation;
  character.reputation = scoreFor(character);
  return previous !== character.reputation;
}

function adjust(character, delta) {
  if (!isRecord(character) || !Number.isSafeInteger(delta)) {
    throw new TypeError('A character record and integer reputation change are required.');
  }
  const previous = scoreFor(character);
  const current = Math.max(
    MIN_REPUTATION,
    Math.min(MAX_REPUTATION, previous + delta)
  );
  character.reputation = current;
  return { previous, current, applied: current - previous };
}

module.exports = {
  CONFIRMED_THEFT_PENALTY,
  MAX_REPUTATION,
  MCHS_INCIDENT_REWARD,
  MIN_REPUTATION,
  START_REPUTATION,
  adjust,
  normalizeCharacter,
  scoreFor
};

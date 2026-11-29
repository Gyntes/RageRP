const assert = require('node:assert/strict');
const test = require('node:test');

const Reputation = require('../server/resources/ragerp/reputation');

test('legacy characters normalize to the starting reputation', () => {
  const character = {};

  assert.equal(Reputation.normalizeCharacter(character), true);
  assert.equal(character.reputation, Reputation.START_REPUTATION);
  assert.equal(Reputation.normalizeCharacter(character), false);
});

test('reputation changes are integer-valued and bounded', () => {
  const character = { reputation: 0 };

  assert.deepEqual(Reputation.adjust(
    character,
    Reputation.MCHS_INCIDENT_REWARD
  ), { previous: 0, current: 1, applied: 1 });
  assert.equal(Reputation.adjust(
    character,
    -Reputation.CONFIRMED_THEFT_PENALTY
  ).current, 0);
  character.reputation = Reputation.MAX_REPUTATION;
  assert.equal(Reputation.adjust(character, 1).current, Reputation.MAX_REPUTATION);
  assert.equal(Reputation.scoreFor({ reputation: 1000 }), Reputation.MAX_REPUTATION);
});

test('invalid reputation changes are rejected', () => {
  assert.throws(() => Reputation.adjust({}, 0.5), TypeError);
});

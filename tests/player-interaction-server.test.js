const assert = require('node:assert/strict');
const test = require('node:test');

const Inventory = require('../server/resources/ragerp/inventory');
const PlayerInteraction = require('../server/resources/ragerp/player-interaction');

test('law enforcement access is limited to designated state factions', () => {
  assert.equal(PlayerInteraction.isLawEnforcementFaction('police'), true);
  assert.equal(PlayerInteraction.isLawEnforcementFaction('fsb'), true);
  assert.equal(PlayerInteraction.isLawEnforcementFaction('medical'), false);
  assert.equal(PlayerInteraction.isLawEnforcementFaction('army'), false);
});

test('cash transfer quote validates balances and safe integer arithmetic', () => {
  assert.deepEqual(
    PlayerInteraction.cashTransferQuote({ cash: 100 }, { cash: 20 }, 30),
    { senderCashAfter: 70, targetCashAfter: 50 }
  );
  assert.equal(
    PlayerInteraction.cashTransferQuote({ cash: 20 }, { cash: 0 }, 21).error,
    'insufficient-cash'
  );
  assert.equal(
    PlayerInteraction.cashTransferQuote({ cash: 20 }, { cash: 0 }, 0).error,
    'invalid-amount'
  );
  assert.equal(
    PlayerInteraction.cashTransferQuote(
      { cash: 20 },
      { cash: Number.MAX_SAFE_INTEGER },
      1
    ).error,
    'balance-limit'
  );
});

test('inventory search summary includes equipped items without exposing ammo', () => {
  const result = PlayerInteraction.inventorySummary({
    slots: [
      { itemId: 'medkit', quantity: 2 },
      { itemId: 'lockpick', quantity: 1 }
    ],
    equipment: {
      primary: { itemId: 'carbine', ammo: 42 },
      secondary: null
    }
  }, Inventory.ITEM_DEFINITIONS);

  assert.deepEqual(result, [
    { itemId: 'medkit', name: 'Аптечка', quantity: 2 },
    { itemId: 'lockpick', name: 'Отмычка', quantity: 1 },
    { itemId: 'carbine', name: 'Карабин', quantity: 1 }
  ]);
});

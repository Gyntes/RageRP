const LAW_ENFORCEMENT_FACTIONS = new Set([
  'police',
  'gibdd',
  'fsb',
  'rosgvardiya',
  'fso',
  'fsin',
  'prosecutor',
  'investigative_committee'
]);

function isLawEnforcementFaction(factionId) {
  return LAW_ENFORCEMENT_FACTIONS.has(String(factionId || ''));
}

function cashTransferQuote(sender, target, amount) {
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return { error: 'invalid-amount' };
  }

  const senderCash = sender && sender.cash;
  const targetCash = target && target.cash;
  if (!Number.isSafeInteger(senderCash) || senderCash < 0 ||
      !Number.isSafeInteger(targetCash) || targetCash < 0) {
    return { error: 'invalid-balance' };
  }
  if (senderCash < amount) return { error: 'insufficient-cash' };
  if (!Number.isSafeInteger(targetCash + amount)) {
    return { error: 'balance-limit' };
  }

  return {
    senderCashAfter: senderCash - amount,
    targetCashAfter: targetCash + amount
  };
}

function inventorySummary(inventory, itemDefinitions) {
  const quantities = new Map();
  function add(itemId, quantity) {
    const definition = itemDefinitions[itemId];
    if (!definition || !Number.isSafeInteger(quantity) || quantity < 1) return;
    quantities.set(itemId, (quantities.get(itemId) || 0) + quantity);
  }

  if (inventory && Array.isArray(inventory.slots)) {
    inventory.slots.forEach((slot) => {
      if (slot) add(slot.itemId, slot.quantity);
    });
  }
  if (inventory && inventory.equipment) {
    ['primary', 'secondary'].forEach((slot) => {
      const equipped = inventory.equipment[slot];
      if (equipped) add(equipped.itemId, 1);
    });
  }

  return Array.from(quantities.entries()).map(([itemId, quantity]) => ({
    itemId,
    name: itemDefinitions[itemId].name,
    quantity
  }));
}

module.exports = {
  LAW_ENFORCEMENT_FACTIONS,
  cashTransferQuote,
  inventorySummary,
  isLawEnforcementFaction
};

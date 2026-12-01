const PAYDAY_INTERVAL_MS = 60 * 60 * 1000;

const SALARY_SCALES = Object.freeze({
  police: Object.freeze([
    20240, 21500, 21800, 22080, 23000, 23805, 24840, 26594, 27658,
    28721, 29785, 32516, 33638, 34759, 57960, 68310, 78660, 89010
  ]),
  gibdd: Object.freeze([
    18400, 20240, 21160, 22080, 23000, 23805, 24840, 26594, 27658,
    28721, 29785, 32516, 33638, 34759, 57960, 68310, 78660, 89010
  ]),
  fsb: Object.freeze([
    29728, 30544, 31740, 33810, 35938, 36369, 37950, 40250, 42234,
    44246, 46690, 48774, 50888, 53475, 69345, 74520, 82800, 91080
  ]),
  fso: Object.freeze([
    24438, 25659, 27830, 29095, 30360, 31625, 33063, 34500, 36656,
    38123, 39589, 42263, 45023, 46575, 48573, 57960, 64170, 70380, 76590
  ]),
  fsin: Object.freeze([
    18400, 19850, 20240, 21160, 22080, 23000, 23805, 24840, 26594,
    27658, 28721, 29785, 32516, 33638, 34759, 57960, 68310, 78660, 89010
  ]),
  rosgvardiya: Object.freeze([
    18400, 20240, 21160, 22080, 23000, 23805, 24840, 26594, 27658,
    28721, 29785, 32516, 33638, 34759, 57960, 68310, 78660, 89010
  ]),
  army: Object.freeze([
    9200, 10868, 11701, 12564, 14490, 15453, 19838, 20700, 24438,
    25415, 26393, 27370, 28348, 34500, 37433, 57960, 64170, 70380, 76590
  ]),
  medical: Object.freeze([
    11701, 15870, 16560, 17969, 19507, 22770, 23719, 27658, 28721,
    29785, 30849, 34500, 57960
  ]),
  investigative_committee: Object.freeze([
    43988, 48386, 52785, 55424, 56304, 59383, 63782, 74779, 83080,
    89930, 97750
  ]),
  prosecutor: Object.freeze([
    46187, 50586, 54984, 55864, 57184, 61583, 65981, 74779, 83080,
    89930, 97750
  ]),
  government: Object.freeze([
    45540, 47438, 49335, 51233, 53130, 56925, 56925, 56925, 56925,
    56925, 56925, 62100, 62100, 62100, 62100, 62100, 62100, 62100,
    73600, 78200, 103500
  ]),
  mchs: Object.freeze([
    20000, 21000, 22000, 23000, 24000, 25000, 26000, 27500, 29000,
    30500, 32000, 35000, 38000, 42000, 50000, 60000, 72000
  ])
});

function salaryForRank(factionId, rank, rankCount) {
  const scale = SALARY_SCALES[factionId];
  if (!scale || !rank || !Number.isInteger(rankCount) || rankCount < 1 ||
      !Number.isInteger(rank.order) || rank.order < 0) return null;

  const rankIndex = Math.min(rank.order, rankCount - 1);
  const salaryIndex = rankCount === 1
    ? 0
    : Math.round(rankIndex * (scale.length - 1) / (rankCount - 1));
  return scale[salaryIndex];
}

class UniformTimeTracker {
  constructor() {
    this.sessions = new Map();
  }

  start(playerId, factionId, rankId, now) {
    if (playerId === undefined || playerId === null ||
        typeof factionId !== 'string' || typeof rankId !== 'string' ||
        !Number.isSafeInteger(now) || now < 0) {
      throw new TypeError('A valid player, faction, rank, and start time are required.');
    }
    if (this.sessions.has(playerId)) {
      throw new Error('The player already has an active uniform session.');
    }
    this.sessions.set(playerId, {
      factionId,
      rankId,
      checkpointAt: now
    });
  }

  session(playerId) {
    const session = this.sessions.get(playerId);
    return session ? { ...session } : null;
  }

  checkpoint(playerId, character, now) {
    if (!Number.isSafeInteger(now) || now < 0) {
      throw new TypeError('Uniform time tracking requires a valid timestamp.');
    }
    const session = this.sessions.get(playerId);
    if (!session) return { changed: false, elapsedMs: 0 };
    if (!character || typeof character !== 'object') {
      throw new TypeError('Uniform time tracking requires a character.');
    }
    if (now < session.checkpointAt) {
      throw new RangeError('Uniform time cannot move backwards.');
    }

    const hadSavedTime = Object.prototype.hasOwnProperty.call(
      character,
      'factionSalaryUniformTimeMs'
    );
    const previousUniformTimeMs = hadSavedTime
      ? character.factionSalaryUniformTimeMs
      : 0;
    if (!Number.isSafeInteger(previousUniformTimeMs) ||
        previousUniformTimeMs < 0) {
      throw new Error('The saved uniform time is invalid.');
    }

    const elapsedMs = now - session.checkpointAt;
    const uniformTimeMs = previousUniformTimeMs + elapsedMs;
    if (!Number.isSafeInteger(uniformTimeMs)) {
      throw new Error('Uniform time exceeded the supported range.');
    }
    character.factionSalaryUniformTimeMs = uniformTimeMs;
    session.checkpointAt = now;
    return {
      changed: elapsedMs > 0,
      elapsedMs,
      hadSavedTime,
      previousUniformTimeMs,
      uniformTimeMs
    };
  }

  stop(playerId) {
    const session = this.session(playerId);
    this.sessions.delete(playerId);
    return session;
  }
}

function processFactionPayroll(account, currentUniformTimeMs, factionManager) {
  if (!Number.isSafeInteger(currentUniformTimeMs) || currentUniformTimeMs < 0) {
    throw new TypeError('Faction payroll requires a valid uniform time value.');
  }
  if (!factionManager ||
      typeof factionManager.membership !== 'function' ||
      typeof factionManager.rankOptions !== 'function' ||
      typeof factionManager.rankFor !== 'function') {
    throw new TypeError('Faction payroll requires a faction manager.');
  }

  if (!account || !account.character || typeof account.character !== 'object') {
    return { changed: false, payout: null };
  }

  const character = account.character;
  const membership = factionManager.membership(character, 'faction');
  const factionId = membership && Object.prototype.hasOwnProperty.call(
    SALARY_SCALES,
    membership.id
  ) ? membership.id : null;
  const rank = factionId ? factionManager.rankFor(character, 'faction') : null;
  const rankOptions = factionId
    ? factionManager.rankOptions('faction', factionId)
    : [];
  const rankId = rank ? rank.id : null;
  const salary = salaryForRank(factionId, rank, rankOptions.length);
  const lastUniformTime = character.factionSalaryPaidUniformTimeMs;

  if (character.factionSalaryFactionId !== factionId ||
      character.factionSalaryRankId !== rankId ||
      character.factionSalaryRate !== salary ||
      !Number.isSafeInteger(lastUniformTime) ||
      lastUniformTime < 0 ||
      lastUniformTime > currentUniformTimeMs) {
    const rollback = payrollSnapshot(character);
    character.factionSalaryFactionId = factionId;
    character.factionSalaryRankId = rankId;
    character.factionSalaryRate = salary;
    character.factionSalaryPaidUniformTimeMs = currentUniformTimeMs;
    return { changed: true, payout: null, rollback };
  }

  if (!salary) return { changed: false, payout: null };

  const periods = Math.floor(
    (currentUniformTimeMs - lastUniformTime) / PAYDAY_INTERVAL_MS
  );
  if (periods < 1) return { changed: false, payout: null };

  const amount = salary * periods;
  const bank = Number(character.bank);
  if (!Number.isSafeInteger(amount) || amount < 1 ||
      !Number.isSafeInteger(bank) || bank < 0 ||
      !Number.isSafeInteger(bank + amount)) {
    throw new Error('Faction payroll cannot safely update the bank balance.');
  }

  const rollback = payrollSnapshot(character);
  character.bank = bank + amount;
  character.factionSalaryPaidUniformTimeMs += periods * PAYDAY_INTERVAL_MS;

  return {
    changed: true,
    payout: {
      amount,
      periods,
      factionId,
      factionName: membership.name,
      rankName: rank.name
    },
    rollback
  };
}

function payrollSnapshot(character) {
  const keys = [
    'bank',
    'factionSalaryFactionId',
    'factionSalaryRankId',
    'factionSalaryRate',
    'factionSalaryPaidUniformTimeMs'
  ];
  return keys.reduce((snapshot, key) => {
    snapshot[key] = character[key];
    return snapshot;
  }, {});
}

function rollbackFactionPayroll(account, rollback) {
  if (!account || !account.character || !rollback) return;

  Object.keys(rollback).forEach((key) => {
    if (rollback[key] === undefined) delete account.character[key];
    else account.character[key] = rollback[key];
  });
}

module.exports = {
  PAYDAY_INTERVAL_MS,
  UniformTimeTracker,
  processFactionPayroll,
  rollbackFactionPayroll,
  salaryForRank
};

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { FactionManager } = require('../server/resources/ragerp/factions');
const Payroll = require('../server/resources/ragerp/faction-payroll');
const Uniforms = require('../server/resources/ragerp/faction-uniforms');

function createManager(factionId, ranks) {
  return {
    membership() {
      return factionId ? { id: factionId, name: factionId } : null;
    },
    rankOptions() {
      return ranks;
    },
    rankFor(character) {
      return ranks.find((rank) => rank.id === character.factionRank) || ranks[0];
    }
  };
}

function rank(id, order, name) {
  return { id, order, name: name || id };
}

test('salary ladders use source rates and scale to the project rank count', () => {
  assert.equal(Payroll.salaryForRank('police', rank('police_01', 0), 18), 20240);
  assert.equal(Payroll.salaryForRank('fso', rank('fso_05', 4), 9), 38123);
  assert.equal(Payroll.salaryForRank('government', rank('government_07', 6), 7), 103500);
  assert.equal(Payroll.salaryForRank('medical', rank('leader', 2), 3), 57960);
  assert.equal(Payroll.salaryForRank('mchs', rank('mchs_17', 16), 17), 72000);
  assert.equal(Payroll.salaryForRank('mechanic', rank('member', 0), 3), null);
});

test('Ministry of Health uses the existing generic ranks and canonical faction ID', (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-payroll-'));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const manager = new FactionManager({
    filePath: path.join(directory, 'factions.json'),
    accounts: {},
    saveAccounts() {}
  });
  const account = {
    character: {
      faction: 'Medical',
      factionRank: 'senior',
      bank: 1000
    }
  };

  Payroll.processFactionPayroll(account, 0, manager);
  const payout = Payroll.processFactionPayroll(
    account,
    Payroll.PAYDAY_INTERVAL_MS,
    manager
  );
  assert.equal(payout.payout.amount, 23719);
  assert.equal(payout.payout.factionId, 'medical');
  assert.equal(account.character.bank, 24719);
});

test('salary starts on uniform entry and pays once per hour to the bank', () => {
  const account = {
    character: {
      faction: 'УВД',
      factionRank: 'police_01',
      bank: 10000
    }
  };
  const manager = createManager('police', [
    rank('police_01', 0, 'Рядовой полиции')
  ]);
  const start = 25 * Payroll.PAYDAY_INTERVAL_MS;
  const initialized = Payroll.processFactionPayroll(account, start, manager);
  assert.equal(initialized.changed, true);
  assert.equal(initialized.payout, null);
  assert.equal(Payroll.processFactionPayroll(
    account,
    start + Payroll.PAYDAY_INTERVAL_MS - 1,
    manager
  ).payout, null);

  const paid = Payroll.processFactionPayroll(
    account,
    start + Payroll.PAYDAY_INTERVAL_MS,
    manager
  );
  assert.equal(paid.payout.amount, 20240);
  assert.equal(account.character.bank, 30240);
  assert.equal(
    account.character.factionSalaryPaidUniformTimeMs,
    start + Payroll.PAYDAY_INTERVAL_MS
  );
  assert.equal(Payroll.processFactionPayroll(
    account,
    start + Payroll.PAYDAY_INTERVAL_MS,
    manager
  ).payout, null);
});

test('changing faction or rank resets salary progress without retroactive pay', () => {
  const account = {
    character: {
      faction: 'УВД',
      factionRank: 'police_01',
      bank: 0
    }
  };
  const memberRank = rank('police_01', 0, 'Рядовой полиции');
  const seniorRank = rank('police_02', 1, 'Младший сержант полиции');
  let manager = createManager('police', [memberRank, seniorRank]);
  const start = Payroll.PAYDAY_INTERVAL_MS * 10;

  Payroll.processFactionPayroll(account, start, manager);
  account.character.factionRank = seniorRank.id;
  const changedRank = Payroll.processFactionPayroll(
    account,
    start + Payroll.PAYDAY_INTERVAL_MS - 1,
    manager
  );
  assert.equal(changedRank.payout, null);
  assert.equal(account.character.bank, 0);

  manager = createManager(null, []);
  Payroll.processFactionPayroll(
    account,
    start + Payroll.PAYDAY_INTERVAL_MS * 2,
    manager
  );
  manager = createManager('police', [memberRank, seniorRank]);
  const rejoined = Payroll.processFactionPayroll(
    account,
    start + Payroll.PAYDAY_INTERVAL_MS * 3,
    manager
  );
  assert.equal(rejoined.payout, null);
  assert.equal(account.character.bank, 0);
});

test('moving an existing rank to another salary position resets its progress', () => {
  const account = {
    character: {
      faction: 'УВД',
      factionRank: 'police_01',
      bank: 0
    }
  };
  const ranks = [
    rank('police_01', 0, 'Рядовой полиции'),
    rank('police_02', 1, 'Младший сержант полиции')
  ];
  const manager = createManager('police', ranks);
  const start = Payroll.PAYDAY_INTERVAL_MS * 4;

  Payroll.processFactionPayroll(account, start, manager);
  ranks[0].order = 1;
  ranks[1].order = 0;
  ranks.reverse();
  const moved = Payroll.processFactionPayroll(
    account,
    start + Payroll.PAYDAY_INTERVAL_MS,
    manager
  );
  assert.equal(moved.payout, null);
  assert.equal(account.character.bank, 0);
  assert.equal(account.character.factionSalaryRate, 89010);
});

test('uniform time only accrues during active server-issued uniform sessions', () => {
  const tracker = new Payroll.UniformTimeTracker();
  const character = {};
  tracker.start(1, 'police', 'police_01', 1000);
  const first = tracker.checkpoint(1, character, 31000);
  assert.equal(first.elapsedMs, 30000);
  assert.equal(character.factionSalaryUniformTimeMs, 30000);

  tracker.stop(1);
  tracker.start(1, 'police', 'police_01', 100000);
  const second = tracker.checkpoint(1, character, 130000);
  assert.equal(second.elapsedMs, 30000);
  assert.equal(character.factionSalaryUniformTimeMs, 60000);
});

test('temporary uniforms are server presets for every salaried government faction', () => {
  for (const factionId of Uniforms.SUPPORTED_FACTION_IDS) {
    for (const gender of ['male', 'female']) {
      const uniform = Uniforms.uniformFor(factionId, gender);
      assert.ok(uniform);
      assert.equal(Number.isInteger(uniform.top), true);
      assert.equal(Number.isInteger(uniform.legs), true);
    }
  }
  assert.equal(Uniforms.uniformFor('mechanic', 'male'), null);
});

test('army uniform style follows member, senior, and leader rank tiers', () => {
  assert.equal(Uniforms.uniformFor('army', 'male', 'member').style, 'field');
  assert.equal(Uniforms.uniformFor('army', 'male', 'senior').style, 'service');
  assert.equal(Uniforms.uniformFor('army', 'male', 'leader').style, 'command');
  assert.equal(Uniforms.uniformFor('army', 'male', 'member').top, 232);
  assert.equal(Uniforms.uniformFor('army', 'female', 'member').top, 242);
  assert.equal(Uniforms.uniformFor('army', 'male', 'senior').top, 233);
  assert.equal(Uniforms.uniformFor('army', 'female', 'senior').top, 243);
  assert.notEqual(
    Uniforms.uniformFor('army', 'male', 'member').top,
    Uniforms.uniformFor('army', 'male', 'leader').top
  );

  const applied = [];
  const clearedProps = [];
  const setProps = [];
  Uniforms.applyUniform({
    setClothes(component, drawable, texture, palette) {
      applied.push([component, drawable, texture, palette]);
    },
    clearProp(slot) {
      clearedProps.push(slot);
    },
    setProp(slot, drawable, texture) {
      setProps.push([slot, drawable, texture]);
    }
  }, 'army', 'male', 'member');
  assert.deepEqual(applied.map(([component, drawable]) => [component, drawable]), [
    [3, 0],
    [4, 9],
    [6, 24],
    [8, 0],
    [9, 15],
    [11, 232]
  ]);
  assert.deepEqual(clearedProps, [0]);
  assert.deepEqual(setProps, [[0, 6, 0]]);
});

test('failed account persistence can roll back a pending payday', () => {
  const account = {
    character: {
      faction: 'МЧС',
      factionRank: 'mchs_01',
      bank: 500
    }
  };
  const manager = createManager('mchs', [rank('mchs_01', 0, 'Рядовой внутренней службы')]);
  const start = 0;
  Payroll.processFactionPayroll(account, start, manager);

  const paid = Payroll.processFactionPayroll(
    account,
    Payroll.PAYDAY_INTERVAL_MS,
    manager
  );
  assert.equal(paid.payout.amount, 20000);
  Payroll.rollbackFactionPayroll(account, paid.rollback);
  assert.equal(account.character.bank, 500);
  assert.equal(account.character.factionSalaryPaidUniformTimeMs, start);
});

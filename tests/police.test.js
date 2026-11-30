const assert = require('node:assert/strict');
const test = require('node:test');

const {
  CUSTODY_DURATION_MS,
  DISPATCH_TTL_MS,
  PoliceManager,
  WANTED_DURATION_MS
} = require('../server/resources/ragerp/police');

function theftAlert(stage, overrides) {
  return Object.assign({
    stage,
    vehicleId: '0123456789abcdef0123456789abcdef',
    plate: 'А123ВС 97',
    model: 'ragerp_vaz2106',
    position: { x: 425, y: -979, z: 30 },
    dimension: 0,
    suspectStaticId: stage === 'vehicle-started' ? '123-456' : null
  }, overrides || {});
}

test('attempt dispatch is updated by a confirmed theft without creating a duplicate', () => {
  const manager = new PoliceManager();
  const attempt = manager.recordTheftAlert(theftAlert('attempt'), 1000);
  const confirmed = manager.recordTheftAlert(
    theftAlert('vehicle-started', {
      position: { x: 500, y: -900, z: 31 }
    }),
    2000
  );

  assert.ok(attempt);
  assert.equal(confirmed.id, attempt.id);
  assert.equal(confirmed.stage, 'vehicle-started');
  assert.equal(confirmed.suspectStaticId, '123-456');
  assert.deepEqual(confirmed.position, { x: 500, y: -900, z: 31 });
  assert.equal(manager.activeCallsAt(2000).length, 1);
});

test('dispatch validates crime events and expires old calls', () => {
  const manager = new PoliceManager({ dispatchTtlMs: 1000 });
  assert.equal(manager.recordTheftAlert(theftAlert('attempt', {
    dimension: 1
  }), 1000), null);
  const call = manager.recordTheftAlert(theftAlert('attempt'), 1000);

  assert.ok(call);
  assert.equal(manager.getCall(call.id, 1999).id, call.id);
  assert.equal(manager.getCall(call.id, 2000), null);
  assert.deepEqual(manager.activeCallsAt(2000), []);
});

test('wanted timer pauses on logout and resumes with persisted remaining time', () => {
  const manager = new PoliceManager();
  const character = {};
  const call = manager.recordTheftAlert(theftAlert('vehicle-started'), 1000);
  assert.equal(manager.setWanted('123-456', character, call, 1000)
    .wanted.remainingMs, WANTED_DURATION_MS);

  manager.pauseCharacter('123-456', character, 11000);
  assert.equal(character.policeWanted.remainingMs, WANTED_DURATION_MS - 10000);
  manager.resumeCharacter('123-456', character, 100000);
  const result = manager.tick(110000);

  assert.equal(character.policeWanted.remainingMs, WANTED_DURATION_MS - 20000);
  assert.equal(result.expiredWanted.length, 0);
});

test('restarting the same stolen vehicle does not reset an active wanted timer', () => {
  const manager = new PoliceManager();
  const character = {};
  const call = manager.recordTheftAlert(theftAlert('vehicle-started'), 1000);
  manager.setWanted('123-456', character, call, 1000);

  const repeatedStart = manager.setWanted('123-456', character, call, 31000);

  assert.equal(repeatedStart.wanted.remainingMs, WANTED_DURATION_MS - 30000);
  assert.equal(manager.remainingMs('wanted', '123-456', character, 31000),
    WANTED_DURATION_MS - 30000);
});

test('booking replaces wanted with custody and releases after five online minutes', () => {
  const manager = new PoliceManager();
  const character = {};
  const call = manager.recordTheftAlert(theftAlert('vehicle-started'), 1000);
  manager.setWanted('123-456', character, call, 1000);

  const custody = manager.startCustody('123-456', character, call.id, 2000);
  assert.equal(custody.custody.remainingMs, CUSTODY_DURATION_MS);
  assert.equal(character.policeWanted, undefined);
  assert.equal(manager.remainingMs('custody', '123-456', character, 2000),
    CUSTODY_DURATION_MS);

  manager.pauseCharacter('123-456', character, 12000);
  manager.resumeCharacter('123-456', character, 50000);
  const result = manager.tick(50000 + CUSTODY_DURATION_MS - 20000);

  assert.deepEqual(result.releasedFromCustody, []);
  const expired = manager.tick(50000 + CUSTODY_DURATION_MS - 10000);
  assert.deepEqual(expired.releasedFromCustody, ['123-456']);
  assert.equal(character.policeCustody, undefined);
});

test('dispatch assignment prevents another officer taking an accepted call', () => {
  const manager = new PoliceManager();
  const call = manager.recordTheftAlert(theftAlert('attempt'), 1000);

  assert.equal(manager.assignCall(call.id, '123-456', 1000).call
    .assignedOfficerStaticId, '123-456');
  assert.equal(manager.assignCall(call.id, '234-567', 1000).error,
    'call-already-assigned');
  assert.equal(manager.resolveCall(call.id, 1000).id, call.id);
  assert.equal(manager.resolveCall(call.id, 1000), null);
});

test('FSB warrants use the existing wanted and custody timers', () => {
  const manager = new PoliceManager();
  const character = {};
  const warrant = manager.setWarrant('123-456', character, {
    caseId: 'a'.repeat(24),
    vehicleId: 'b'.repeat(32),
    issuedBy: '234-567',
    reason: 'Основание для расследования'
  }, 1000);

  assert.equal(warrant.wanted.reason, 'fsb-warrant');
  assert.equal(warrant.wanted.details, 'Основание для расследования');
  assert.equal(manager.setWarrant('123-456', character, {
    caseId: 'c'.repeat(24),
    vehicleId: 'd'.repeat(32),
    issuedBy: '234-567',
    reason: 'Другой ордер'
  }, 2000).error, 'already-wanted');

  const custody = manager.startCustody('123-456', character, 'a'.repeat(24), 3000);
  assert.equal(custody.custody.remainingMs, CUSTODY_DURATION_MS);
  assert.equal(character.policeWanted, undefined);
});

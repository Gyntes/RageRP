const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  CALL_TTL_MS,
  LawEnforcementManager,
  MIN_RESPONSE_TIME_MS
} = require('../server/resources/ragerp/law-enforcement');

function temporaryManager(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-law-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return new LawEnforcementManager({
    filePath: path.join(directory, 'law-enforcement.json')
  });
}

function request(overrides) {
  return Object.assign({
    factionId: 'gibdd',
    type: 'traffic-incident',
    reporterStaticId: '123-456',
    description: 'Сигнал о ДТП на перекрёстке',
    position: { x: 100, y: 200, z: 30 }
  }, overrides || {});
}

test('agency calls stay in separate queues and persist after restart', (t) => {
  const manager = temporaryManager(t);
  const now = Date.now();
  const result = manager.createCall(request(), now);
  assert.ok(result.call);
  assert.equal(manager.callsFor('gibdd', now).length, 1);
  assert.deepEqual(manager.callsFor('police', now), []);

  const restored = new LawEnforcementManager({ filePath: manager.filePath });
  assert.equal(restored.callsFor('gibdd', now)[0].id, result.call.id);
});

test('calls require authorized categories and bounded server coordinates', (t) => {
  const manager = temporaryManager(t);
  assert.equal(manager.createCall(request({
    factionId: 'fsb',
    type: 'traffic-incident'
  }), 1000).error, 'invalid-request');
  assert.equal(manager.createCall(request({
    position: { x: 10001, y: 200, z: 30 }
  }), 1000).error, 'invalid-request');
});

test('only assigned officers can close a call after reaching the scene', (t) => {
  const manager = temporaryManager(t);
  const call = manager.createCall(request(), 1000).call;
  assert.equal(manager.assignCall(call.id, 'gibdd', '234-567', 1000)
    .call.assignedStaticId, '234-567');
  assert.equal(manager.assignCall(call.id, 'gibdd', '345-678', 1001).error,
    'call-not-open');
  assert.equal(manager.completeCall(call.id, 'gibdd', '234-567', {
    x: 100,
    y: 200,
    z: 30
  }, 1000 + MIN_RESPONSE_TIME_MS).call.status, 'completed');
});

test('assigned officers can complete a call after a linked operation succeeds', (t) => {
  const manager = temporaryManager(t);
  const call = manager.createCall(request(), 1000).call;
  manager.assignCall(call.id, 'gibdd', '234-567', 1000);

  assert.equal(manager.completeAssignedCall(
    call.id,
    'gibdd',
    '345-678',
    2000
  ).error, 'not-assigned');
  assert.equal(manager.completeAssignedCall(
    call.id,
    'gibdd',
    '234-567',
    2000
  ).call.status, 'completed');
  assert.equal(manager.getCall(call.id, 'gibdd', 2001), null);
});

test('call completion requires a minimum response time and scene proximity', (t) => {
  const manager = temporaryManager(t);
  const call = manager.createCall(request(), 1000).call;
  manager.assignCall(call.id, 'gibdd', '234-567', 1000);
  assert.equal(manager.completeCall(call.id, 'gibdd', '234-567', {
    x: 100,
    y: 200,
    z: 30
  }, 1000 + MIN_RESPONSE_TIME_MS - 1).error, 'too-soon');
  assert.equal(manager.completeCall(call.id, 'gibdd', '234-567', {
    x: 200,
    y: 200,
    z: 30
  }, 1000 + MIN_RESPONSE_TIME_MS).error, 'not-at-scene');
});

test('calls expire and assignments reopen after an officer disconnects', (t) => {
  const manager = temporaryManager(t);
  const call = manager.createCall(request(), 1000).call;
  manager.assignCall(call.id, 'gibdd', '234-567', 1000);
  assert.equal(manager.releaseAssignmentsFor('234-567', 2000)[0].status,
    'pending');
  assert.equal(manager.getCall(call.id, 'gibdd', 2000 + CALL_TTL_MS), null);
});

test('traffic notices and roadblocks validate and persist', (t) => {
  const manager = temporaryManager(t);
  assert.equal(manager.recordTrafficNotice({
    officerStaticId: '123-456',
    subjectStaticId: '234-567',
    plate: 'A123BC97',
    reason: 'Не уступил дорогу'
  }, 1000).notice.createdAt, 1000);
  assert.equal(manager.trafficNoticesFor('234-567').length, 1);
  assert.deepEqual(manager.trafficNoticesFor('234-567', 0), []);

  const roadblock = manager.createRoadblock({
    ownerStaticId: '123-456',
    description: 'Проверка после ДТП',
    position: { x: 10, y: 20, z: 30 }
  }, 2000).roadblock;
  assert.equal(manager.activeRoadblocks(2000)[0].id, roadblock.id);
  assert.equal(manager.removeRoadblock(roadblock.id, '234-567', false).error,
    'not-authorized');
  assert.equal(manager.removeRoadblock(roadblock.id, '123-456', false)
    .roadblock.id, roadblock.id);
});

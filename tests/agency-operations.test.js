const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { AgencyOperationsManager } = require('../server/resources/ragerp/agency-operations');

function createManager() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-agency-'));
  const filePath = path.join(directory, 'agency-operations.json');
  const manager = new AgencyOperationsManager({ filePath });
  return { directory, filePath, manager };
}

function setSupplyDepots(manager) {
  manager.setSupplyHub({ x: 0, y: 0, z: 0 });
  manager.setDepot('army', { x: 200, y: 200, z: 30 });
  manager.setDepot('gibdd', { x: 500, y: 500, z: 30 });
  manager.setDepot('government', { x: 1000, y: 1000, z: 30 });
  manager.setDepot('fso', { x: 700, y: 700, z: 30 });
}

test('supply delivery requires the configured logistics hub and faction depots', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager } = fixture;
  assert.equal(manager.requestSupply({
    factionId: 'gibdd',
    requesterStaticId: '100-001',
    itemId: 'medkit',
    quantity: 2
  }, 100).error, 'supply-hub-not-set');

  setSupplyDepots(manager);
  const request = manager.requestSupply({
    factionId: 'gibdd',
    requesterStaticId: '100-001',
    itemId: 'medkit',
    quantity: 2
  }, 100);
  assert.ok(request.order);
  assert.equal(manager.acceptSupplyOrder(
    request.order.id,
    '100-002',
    { x: 0, y: 0, z: 0 },
    false,
    101
  ).error, 'invalid-request');

  const accepted = manager.acceptSupplyOrder(
    request.order.id,
    '100-002',
    { x: 0, y: 0, z: 0 },
    true,
    101
  );
  assert.equal(accepted.order.status, 'assigned');
  assert.equal(manager.completeSupplyOrder(
    request.order.id,
    '100-003',
    { x: 500, y: 500, z: 30 },
    true,
    102
  ).error, 'not-assigned-to-you');

  const delivered = manager.completeSupplyOrder(
    request.order.id,
    '100-002',
    { x: 500, y: 500, z: 30 },
    true,
    54_101
  );
  assert.equal(delivered.order.status, 'delivered');
  assert.equal(delivered.stock.medkit, 2);
  assert.equal(manager.completeSupplyOrder(
    request.order.id,
    '100-002',
    { x: 500, y: 500, z: 30 },
    true,
    54_102
  ).error, 'order-not-assigned');
});

test('supply orders persist and assigned orders return to the queue after restart', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  setSupplyDepots(fixture.manager);
  const request = fixture.manager.requestSupply({
    factionId: 'fso',
    requesterStaticId: '100-001',
    itemId: 'armor_vest',
    quantity: 1
  }, 100);
  fixture.manager.acceptSupplyOrder(
    request.order.id,
    '100-002',
    { x: 0, y: 0, z: 0 },
    true,
    101
  );

  const restarted = new AgencyOperationsManager({ filePath: fixture.filePath });
  const order = restarted.supplyOrder(request.order.id);
  assert.equal(order.status, 'pending');
  assert.equal(order.assignedStaticId, null);
  assert.equal(restarted.activeSupplyOrders(102).length, 1);
});

test('stock withdrawal enforces available balance and survives reload', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager } = fixture;
  setSupplyDepots(manager);
  const request = manager.requestSupply({
    factionId: 'government',
    requesterStaticId: '100-001',
    itemId: 'pistol',
    quantity: 2
  }, 100);
  manager.acceptSupplyOrder(
    request.order.id,
    '100-002',
    { x: 0, y: 0, z: 0 },
    true,
    101
  );
  manager.completeSupplyOrder(
    request.order.id,
    '100-002',
    { x: 1000, y: 1000, z: 30 },
    true,
    107_000
  );

  assert.equal(manager.withdrawStock('government', 'pistol', 3).error, 'not-enough-stock');
  assert.equal(manager.withdrawStock('government', 'pistol', 1).stock.pistol, 1);
  const reloaded = new AgencyOperationsManager({ filePath: fixture.filePath });
  assert.equal(reloaded.stock('government').pistol, 1);
});

test('government requests escort, FSO accepts, and both reach the configured destination', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager } = fixture;
  const start = { x: 0, y: 0, z: 0 };
  const destination = { x: 500, y: 500, z: 30 };
  manager.setDepot('government', destination);

  const created = manager.requestEscort({
    vipStaticId: '100-002',
    vipPosition: start
  }, 100);
  assert.ok(created.escort);
  assert.equal(created.escort.officerStaticId, null);
  assert.equal(manager.pendingEscorts(100).length, 1);
  assert.equal(manager.acceptEscort(
    created.escort.id,
    '100-002',
    start,
    101
  ).error, 'invalid-request');
  const accepted = manager.acceptEscort(
    created.escort.id,
    '100-001',
    { x: 100, y: 100, z: 0 },
    101
  );
  assert.equal(accepted.escort.status, 'active');
  assert.equal(accepted.escort.officerStaticId, '100-001');
  assert.deepEqual(accepted.escort.startPosition, { x: 100, y: 100, z: 0 });
  assert.equal(manager.completeEscort(
    created.escort.id,
    '100-001',
    '100-002',
    start,
    destination,
    102
  ).error, 'not-at-destination');
  assert.equal(manager.completeEscort(
    created.escort.id,
    '100-001',
    '100-002',
    destination,
    destination,
    54_101
  ).escort.status, 'completed');
});

test('escort requests reject an unconfigured or nearby destination and duplicate requests', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager } = fixture;
  const position = { x: 0, y: 0, z: 0 };
  assert.equal(manager.requestEscort({
    vipStaticId: '100-002',
    vipPosition: position
  }, 100).error, 'government-depot-not-set');

  manager.setDepot('government', position);
  assert.equal(manager.requestEscort({
    vipStaticId: '100-002',
    vipPosition: position
  }, 100).error, 'vip-already-at-destination');

  manager.setDepot('government', { x: 500, y: 500, z: 30 });
  const request = manager.requestEscort({
    vipStaticId: '100-002',
    vipPosition: position
  }, 100);
  assert.ok(request.escort);
  assert.equal(manager.requestEscort({
    vipStaticId: '100-002',
    vipPosition: position
  }, 101).error, 'escort-already-active');
});

test('disconnecting an assigned officer releases the supply order and reopens escort request', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager } = fixture;
  setSupplyDepots(manager);
  const order = manager.requestSupply({
    factionId: 'gibdd',
    requesterStaticId: '100-001',
    itemId: 'medkit',
    quantity: 1
  }, 100).order;
  manager.acceptSupplyOrder(order.id, '100-002', { x: 0, y: 0, z: 0 }, true, 101);
  const escort = manager.requestEscort({
    vipStaticId: '100-003',
    vipPosition: { x: 0, y: 0, z: 0 }
  }, 102).escort;
  manager.acceptEscort(escort.id, '100-002', { x: 0, y: 0, z: 0 }, 103);

  manager.releaseAssignmentsFor('100-002', 104);
  assert.equal(manager.supplyOrder(order.id).status, 'pending');
  const reopened = manager.escortsFor('100-003', 105)[0];
  assert.equal(reopened.status, 'pending');
  assert.equal(reopened.officerStaticId, null);
  assert.equal(manager.pendingEscorts(105).length, 1);
});

test('active escort returns to the FSO request queue after server restart', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager, filePath } = fixture;
  manager.setDepot('government', { x: 500, y: 500, z: 30 });
  const request = manager.requestEscort({
    vipStaticId: '100-002',
    vipPosition: { x: 0, y: 0, z: 0 }
  }, 100).escort;
  manager.acceptEscort(request.id, '100-001', { x: 0, y: 0, z: 0 }, 101);

  const restarted = new AgencyOperationsManager({ filePath });
  const recovered = restarted.escortsFor('100-002')[0];
  assert.equal(recovered.status, 'pending');
  assert.equal(recovered.officerStaticId, null);
  assert.equal(restarted.pendingEscorts().length, 1);
});

test('legacy FSO-originated open escort requests are closed during storage migration', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager, filePath } = fixture;
  manager.setDepot('government', { x: 500, y: 500, z: 30 });
  const request = manager.requestEscort({
    vipStaticId: '100-002',
    vipPosition: { x: 0, y: 0, z: 0 }
  }, 100).escort;
  manager.acceptEscort(request.id, '100-001', { x: 0, y: 0, z: 0 }, 101);
  const legacyState = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  legacyState.version = 1;
  fs.writeFileSync(filePath, JSON.stringify(legacyState));

  const migrated = new AgencyOperationsManager({ filePath });
  assert.equal(migrated.escortsFor('100-002').length, 0);
  assert.equal(migrated.state.escorts[0].status, 'cancelled');
  assert.equal(migrated.depot('government').x, 500);
  assert.equal(migrated.state.version, 4);
});

test('agency posts persist, update by name, and reject unsupported faction types', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager, filePath } = fixture;
  const first = manager.setPost(
    'rosgvardiya',
    'checkpoint',
    'КПП Север',
    { x: 10, y: 20, z: 30 },
    90
  );
  assert.ok(first.post);

  const updated = manager.setPost(
    'rosgvardiya',
    'checkpoint',
    'КПП Север',
    { x: 15, y: 25, z: 30 },
    180
  );
  assert.equal(updated.post.id, first.post.id);
  assert.deepEqual(manager.postsFor('rosgvardiya')[0].position, {
    x: 15,
    y: 25,
    z: 30
  });
  assert.equal(manager.setPost(
    'army',
    'headquarters',
    'Не поддерживается',
    { x: 0, y: 0, z: 0 },
    0
  ).error, 'invalid-post');

  const restored = new AgencyOperationsManager({ filePath });
  assert.equal(restored.post(first.post.id).heading, 180);
  assert.equal(restored.removePost(first.post.id).post.id, first.post.id);
  assert.equal(restored.post(first.post.id), null);
});

test('faction uniform rooms persist and reject non-government groups', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager, filePath } = fixture;
  const barracks = { x: 200, y: 200, z: 30 };

  assert.deepEqual(manager.setUniformRoom('army', barracks).position, barracks);
  assert.deepEqual(manager.setUniformRoom('rosgvardiya', { x: 10, y: 20, z: 30 }).position, {
    x: 10,
    y: 20,
    z: 30
  });
  assert.equal(manager.setUniformRoom('mechanic', barracks).error, 'invalid-uniform-room');
  assert.equal(manager.setUniformRoom('army', { x: Infinity, y: 0, z: 0 }).error,
    'invalid-uniform-room');

  const restored = new AgencyOperationsManager({ filePath });
  assert.deepEqual(restored.uniformRoom('army'), barracks);
  assert.equal(restored.uniformRooms().rosgvardiya.x, 10);
});

test('version two agency storage upgrades without losing supply configuration', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager, filePath } = fixture;
  manager.setDepot('army', { x: 200, y: 200, z: 30 });
  const legacyState = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  legacyState.version = 2;
  delete legacyState.posts;
  fs.writeFileSync(filePath, JSON.stringify(legacyState));

  const migrated = new AgencyOperationsManager({ filePath });
  assert.equal(migrated.state.version, 4);
  assert.deepEqual(migrated.depot('army'), { x: 200, y: 200, z: 30 });
  assert.deepEqual(migrated.postsFor(), []);
  assert.deepEqual(migrated.uniformRooms(), {});
});

test('version three agency storage preserves posts while adding uniform rooms', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const { manager, filePath } = fixture;
  const post = manager.setPost(
    'army',
    'base',
    'Казарма',
    { x: 200, y: 200, z: 30 },
    90
  );
  const legacyState = { ...manager.state, version: 3 };
  delete legacyState.uniformRooms;
  fs.writeFileSync(filePath, JSON.stringify(legacyState));

  const migrated = new AgencyOperationsManager({ filePath });
  assert.equal(migrated.state.version, 4);
  assert.equal(migrated.post(post.post.id).name, 'Казарма');
  assert.deepEqual(migrated.uniformRooms(), {});
});

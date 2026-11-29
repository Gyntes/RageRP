const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  INCIDENT_TTL_MS,
  INSPECTION_SITES,
  MAX_FINE_AMOUNT,
  MIN_FINE_AMOUNT,
  MchsManager
} = require('../server/resources/ragerp/mchs');

test('fire incidents are bounded, expire, and can be completed once', () => {
  const manager = new MchsManager({ maxActiveIncidents: 1, incidentTtlMs: 1000 });
  const position = { x: 100, y: 200, z: 30 };
  const incident = manager.createIncident({
    source: 'citizen_call',
    callerStaticId: '123-456',
    position
  }, 1000);

  assert.ok(incident);
  assert.equal(incident.expiresAt, 2000);
  assert.equal(manager.createIncident({
    source: 'automatic',
    position: { x: 500, y: 500, z: 30 }
  }, 1100), null);
  assert.equal(manager.completeIncident(incident.id, 1500).id, incident.id);
  assert.equal(manager.completeIncident(incident.id, 1500), null);
  assert.equal(manager.activeIncidentsAt(2000).length, 0);
});

test('a completed incident can be restored when reward persistence fails', () => {
  const manager = new MchsManager();
  const incident = manager.createIncident({
    source: 'automatic',
    position: { x: 100, y: 200, z: 30 }
  }, 1000);

  const completed = manager.completeIncident(incident.id, 1100);
  assert.ok(completed);
  assert.equal(manager.restoreIncident(completed, 1200), true);
  assert.equal(manager.getIncident(incident.id, 1200).id, incident.id);
  assert.equal(manager.restoreIncident(completed, incident.expiresAt), false);
});

test('nearby duplicate calls and invalid incident data are rejected', () => {
  const manager = new MchsManager();
  const position = { x: 10, y: 20, z: 30 };
  assert.equal(manager.createIncident({
    source: 'citizen_call',
    position
  }, 1000).source, 'citizen_call');
  assert.equal(manager.createIncident({
    source: 'automatic',
    position: { x: 20, y: 20, z: 30 },
    siteId: 'not-a-site'
  }, 1001), null);
  assert.equal(manager.createIncident({
    source: 'automatic',
    position: { x: 20, y: 20, z: 30 }
  }, 1001), null);
});

test('inspection reports are location-bound, validated, and persisted', (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-mchs-'));
  const reportFilePath = path.join(directory, 'mchs-reports.json');
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const manager = new MchsManager({ reportFilePath });
  const site = INSPECTION_SITES[0];
  assert.equal(manager.nearestInspectionSite(site.position).id, site.id);
  assert.equal(manager.nearestInspectionSite({ x: 0, y: 0, z: 0 }), null);
  assert.equal(manager.recordInspection({
    inspectorStaticId: '123-456',
    inspectorName: 'Иван Инспектор',
    siteId: site.id,
    result: 'violation',
    note: 'Требуется повторная проверка.'
  }, 1700000000000).result, 'violation');
  assert.equal(manager.recordInspection({
    inspectorStaticId: '123-456',
    inspectorName: 'Иван Инспектор',
    siteId: site.id,
    result: 'fine',
    note: ''
  }, 1700000000000), null);

  const reloaded = new MchsManager({ reportFilePath });
  assert.equal(reloaded.latestReports(1)[0].siteName, site.name);
  assert.equal(reloaded.latestReports(1)[0].result, 'violation');
  assert.equal(reloaded.latestReports(1)[0].createdAt, new Date(1700000000000).toISOString());
  assert.deepEqual(reloaded.latestReports(0), []);
});

test('legacy inspection reports remain readable after business fines are added', (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-mchs-legacy-'));
  const reportFilePath = path.join(directory, 'mchs-reports.json');
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const report = {
    id: '0123456789abcdef01234567',
    inspectorStaticId: '123-456',
    inspectorName: 'Иван Инспектор',
    siteId: INSPECTION_SITES[0].id,
    siteName: INSPECTION_SITES[0].name,
    result: 'violation',
    note: 'Старый рапорт.',
    createdAt: new Date(1700000000000).toISOString()
  };
  fs.writeFileSync(reportFilePath, JSON.stringify([report]), 'utf8');

  const manager = new MchsManager({ reportFilePath });
  assert.deepEqual(manager.latestReports(1), [report]);
  assert.deepEqual(manager.finesFor('123-456'), []);
});

test('business inspection fines are linked to the owner and can be paid from the bank', (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-mchs-fines-'));
  const reportFilePath = path.join(directory, 'mchs-reports.json');
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const manager = new MchsManager({ reportFilePath });
  const report = manager.recordInspection({
    inspectorStaticId: '123-456',
    inspectorName: 'Иван Инспектор',
    siteId: null,
    businessId: 'biz-0123456789abcdef',
    businessName: 'Кафе у парка',
    businessOwnerStaticId: '234-567',
    businessOwnerName: 'Пётр Владелец',
    result: 'violation',
    fineAmount: MAX_FINE_AMOUNT,
    note: 'Неисправна пожарная сигнализация.'
  }, 1700000000000);

  assert.equal(report.fineStatus, 'unpaid');
  assert.equal(manager.finesFor('234-567')[0].amount, MAX_FINE_AMOUNT);
  assert.deepEqual(manager.finesFor('123-456'), []);
  assert.equal(manager.payFine(
    report.id,
    '123-456',
    { bank: MAX_FINE_AMOUNT },
    () => {}
  ).error, 'fine-not-found');
  assert.equal(manager.payFine(
    report.id,
    '234-567',
    { bank: MIN_FINE_AMOUNT },
    () => {}
  ).error, 'insufficient-funds');
  assert.equal(manager.recordInspection({
    inspectorStaticId: '123-456',
    inspectorName: 'Иван Инспектор',
    siteId: null,
    businessId: 'biz-0123456789abcdef',
    businessName: 'Кафе у парка',
    businessOwnerStaticId: '234-567',
    businessOwnerName: 'Пётр Владелец',
    result: 'violation',
    fineAmount: MIN_FINE_AMOUNT - 1,
    note: ''
  }, 1700000000001), null);

  for (let index = 0; index < 201; index += 1) {
    manager.recordInspection({
      inspectorStaticId: '123-456',
      inspectorName: 'Иван Инспектор',
      siteId: INSPECTION_SITES[0].id,
      result: 'safe',
      note: ''
    }, 1700000000100 + index);
  }
  assert.equal(manager.finesFor('234-567')[0].status, 'unpaid');

  const character = { bank: 60000 };
  let accountSaves = 0;
  const payment = manager.payFine(
    report.id,
    '234-567',
    character,
    () => { accountSaves += 1; },
    1700000001000
  );
  assert.equal(payment.bank, 10000);
  assert.equal(character.bank, 10000);
  assert.equal(accountSaves, 1);
  assert.equal(manager.finesFor('234-567')[0].status, 'paid');
  assert.equal(manager.payFine(
    report.id,
    '234-567',
    character,
    () => { accountSaves += 1; }
  ).error, 'fine-already-paid');

  const reloaded = new MchsManager({ reportFilePath });
  assert.equal(reloaded.finesFor('234-567')[0].paidAt, new Date(1700000001000).toISOString());
});

test('a failed fine payment restores both the bank balance and unpaid fine', (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-mchs-fine-rollback-'));
  const reportFilePath = path.join(directory, 'mchs-reports.json');
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const manager = new MchsManager({ reportFilePath });
  const report = manager.recordInspection({
    inspectorStaticId: '123-456',
    inspectorName: 'Иван Инспектор',
    siteId: null,
    businessId: 'biz-0123456789abcdef',
    businessName: 'Кафе у парка',
    businessOwnerStaticId: '234-567',
    businessOwnerName: 'Пётр Владелец',
    result: 'violation',
    fineAmount: 5000,
    note: ''
  }, 1700000000000);
  const character = { bank: 8000 };

  assert.throws(() => manager.payFine(
    report.id,
    '234-567',
    character,
    () => { throw new Error('account storage unavailable'); },
    1700000001000
  ), /account storage unavailable/);
  assert.equal(character.bank, 8000);
  assert.equal(manager.finesFor('234-567')[0].status, 'unpaid');
  assert.equal(new MchsManager({ reportFilePath }).finesFor('234-567')[0].status, 'unpaid');
});

test('automatic incidents use the same bounded expiry window', () => {
  const manager = new MchsManager();
  const incident = manager.createIncident({
    source: 'automatic',
    siteId: INSPECTION_SITES[0].id,
    position: INSPECTION_SITES[0].position
  }, 5000);

  assert.equal(incident.expiresAt, 5000 + INCIDENT_TTL_MS);
  assert.equal(manager.getIncident(incident.id, incident.expiresAt), null);
});

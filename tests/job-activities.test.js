const test = require('node:test');
const assert = require('node:assert/strict');
const Activities = require('../server/resources/ragerp/job-activities');
const Jobs = require('../server/resources/ragerp/jobs');

const START_TIME = 1000000;

test('route jobs require the assigned checkpoint, vehicle state, and server-side wait time', () => {
  const route = Activities.createRoute(
    'waste-collector',
    Activities.employerFor('waste-collector'),
    START_TIME,
    0,
    () => 0
  );
  const stop = Activities.currentStop(route);
  const options = {
    position: stop.position,
    dimension: 0,
    inVehicle: true,
    cash: 5000
  };

  assert.equal(Activities.routeQuote(route, options, START_TIME + 1, 0).error, 'too-soon');
  assert.equal(
    Activities.routeQuote(route, Object.assign({}, options, { inVehicle: false }),
      START_TIME + 45000, 0).error,
    'enter-vehicle'
  );
  assert.equal(
    Activities.routeQuote(route, Object.assign({}, options, {
      position: { x: 0, y: 0, z: 0 }
    }), START_TIME + 45000, 0).error,
    'too-far'
  );

  const quote = Activities.routeQuote(route, options, START_TIME + 45000, 0);
  assert.equal(quote.reward, 150);
  assert.equal(quote.completed, false);
  assert.equal(Activities.advanceRoute(route, START_TIME + 45000), false);
  assert.notEqual(Activities.currentStop(route).id, stop.id);
  assert.equal(route.stopIds[route.stopIds.length - 1], 'waste-8');
});

test('mushroom gathering needs a valid zone and sells only collected server-owned items', () => {
  const character = { cash: 1000 };
  const zone = Activities.WORKS['mushroom-picker'].zones[0];
  const result = Activities.collect(
    'mushroom-picker',
    character,
    { position: zone, dimension: 0, inVehicle: false },
    START_TIME,
    () => 0
  );
  assert.equal(result.error, undefined);
  Activities.storeJobData(character, 'mushroom-picker', result.data);
  assert.equal(result.quantity, 1);
  assert.equal(
    Activities.collect(
      'mushroom-picker',
      character,
      { position: zone, dimension: 0, inVehicle: false },
      START_TIME + 1000,
      () => 0
    ).error,
    'too-soon'
  );

  const sale = Activities.sellAll(
    'mushroom-picker',
    character,
    Activities.WORKS['mushroom-picker'].sellPoint,
    0
  );
  assert.equal(sale.quantity, 1);
  assert.ok(sale.total > 0);
  assert.equal(Activities.sellAll(
    'mushroom-picker',
    Object.assign(character, { jobData: { 'mushroom-picker': sale.data } }),
    Activities.WORKS['mushroom-picker'].sellPoint,
    0
  ).error, 'nothing-to-sell');
});

test('fishing equipment and bait are required and bait is consumed per catch', () => {
  const character = { cash: 1000 };
  const seller = Activities.employerFor('fishing');
  let purchase = Activities.purchaseGear('fishing', character, 'rod_1', seller, 0, 0);
  assert.equal(purchase.error, undefined);
  Activities.storeJobData(character, 'fishing', purchase.data);
  character.cash = purchase.cashAfter;
  purchase = Activities.purchaseGear('fishing', character, 'bait', seller, 0, 0);
  assert.equal(purchase.error, undefined);
  Activities.storeJobData(character, 'fishing', purchase.data);
  character.cash = purchase.cashAfter;

  const zone = Activities.WORKS.fishing.zones[0];
  const catchResult = Activities.collect(
    'fishing',
    character,
    { position: zone, dimension: 0, inVehicle: false },
    START_TIME,
    () => 0
  );
  assert.equal(catchResult.error, undefined);
  assert.equal(catchResult.data.bait, 9);
  assert.equal(catchResult.data.inventory[catchResult.itemId], 1);
});

test('diving caches require a purchased suit and underwater position', () => {
  const character = { cash: 5000 };
  const zone = Activities.WORKS.diver.zones[0];
  const options = { position: zone, dimension: 0, inVehicle: false };
  assert.equal(
    Activities.collect('diver', character, options, START_TIME, () => 0).error,
    'need-diving-suit'
  );
  const purchase = Activities.purchaseGear(
    'diver',
    character,
    'diving_suit',
    Activities.employerFor('diver'),
    0,
    0
  );
  Activities.storeJobData(character, 'diver', purchase.data);
  assert.equal(
    Activities.collect(
      'diver',
      character,
      Object.assign({}, options, { position: Object.assign({}, zone, { z: 0 }) }),
      START_TIME,
      () => 0
    ).error,
    'not-underwater'
  );
  assert.equal(
    Activities.collect('diver', character, options, START_TIME, () => 0).error,
    undefined
  );
});

test('shawarma stock has an explicit cost, sale rate limit, and server-owned quantities', () => {
  const character = { cash: 1000 };
  const seller = Activities.employerFor('shawarma');
  const purchase = Activities.buyIngredients('shawarma', character, seller, 0);
  assert.equal(purchase.cashAfter, 500);
  Activities.storeJobData(character, 'shawarma', purchase.data);
  character.cash = purchase.cashAfter;

  const firstSale = Activities.sellServing('shawarma', character, seller, 0, START_TIME);
  assert.equal(firstSale.reward, 300);
  assert.equal(firstSale.data.servings, 4);
  Activities.storeJobData(character, 'shawarma', firstSale.data);
  assert.equal(
    Activities.sellServing('shawarma', character, seller, 0, START_TIME + 1000).error,
    'too-soon'
  );
});

test('route and equipment APIs reject unknown job IDs and out-of-range coordinates', () => {
  assert.equal(Activities.employerFor('missing'), null);
  assert.throws(() => Activities.createRoute(
    'missing',
    { x: 0, y: 0, z: 0 },
    START_TIME,
    0,
    () => 0
  ), /valid route job/);
  assert.equal(Activities.isAtEmployer('driver', { x: 100000, y: 0, z: 0 }, 0), false);
});

test('route vehicle models are configured and driver upgrades follow job level', () => {
  Object.entries(Activities.WORKS).forEach(([jobId, work]) => {
    if (work.requiresVehicle) {
      assert.ok(Activities.vehicleModelFor(jobId, 0), `${jobId} needs a vehicle model`);
    }
  });
  assert.equal(Activities.vehicleModelFor('waste-collector', 0), 'trash');
  assert.equal(Activities.vehicleModelFor('cash-collector', 0), 'stockade');
  assert.equal(Activities.vehicleModelFor('sweeper', 0), 'utillitruck2');
  assert.equal(Activities.vehicleModelFor('mechanic', 0), 'towtruck');
  assert.equal(Activities.vehicleModelFor('driver', 0), 'utillitruck');
  assert.equal(Activities.vehicleModelFor('driver', 4), 'utillitruck');
  assert.equal(Activities.vehicleModelFor('driver', 5), 'bus');
  assert.equal(Activities.vehicleModelFor('driver', 10), 'mule');
  assert.equal(Activities.vehicleModelFor('clown', 0), null);
  assert.equal(Activities.vehicleModelFor('missing', 0), null);
});

test('every approved new profession has a configurable workplace and activity', () => {
  const existingJobs = new Set(['courier', 'fuel-trucker']);
  const implementedJobs = Jobs.JOB_CATALOG
    .filter((job) => !existingJobs.has(job.id))
    .map((job) => job.id)
    .sort();
  assert.deepEqual(Object.keys(Activities.WORKS).sort(), implementedJobs);
  implementedJobs.forEach((jobId) => {
    const workplace = Activities.employerFor(jobId);
    assert.ok(Number.isFinite(workplace.x));
    assert.ok(Number.isFinite(workplace.y));
    assert.ok(Number.isFinite(workplace.z));
  });
});

test('route payouts reject unsafe balances and wrong dimensions', () => {
  const route = Activities.createRoute(
    'cash-collector',
    Activities.employerFor('cash-collector'),
    START_TIME,
    0,
    () => 0
  );
  const stop = Activities.currentStop(route);
  const options = {
    position: stop.position,
    dimension: 0,
    inVehicle: true,
    cash: Number.MAX_SAFE_INTEGER
  };
  assert.equal(
    Activities.routeQuote(route, options, START_TIME + 60000, 0).error,
    'invalid-balance'
  );
  assert.equal(
    Activities.routeQuote(route, Object.assign({}, options, {
      cash: 0,
      dimension: 1
    }), START_TIME + 60000, 0).error,
    'invalid-dimension'
  );
});

test('mechanic routes distinguish repair calls from tow deliveries and return to approved rates', () => {
  const route = Activities.createRoute(
    'mechanic',
    Activities.employerFor('mechanic'),
    START_TIME,
    0,
    () => 0
  );
  assert.equal(route.stopIds.length, 6);
  let total = 0;
  for (let index = 0; index < route.stopIds.length; index += 1) {
    const stop = Activities.currentStop(route);
    const quote = Activities.routeQuote(route, {
      position: stop.position,
      dimension: 0,
      inVehicle: true,
      cash: total
    }, START_TIME + (index + 1) * 180000, 0);
    assert.equal(quote.error, undefined);
    total += quote.reward;
    Activities.advanceRoute(route, START_TIME + (index + 1) * 180000);
  }
  assert.equal(total, 5700);
});

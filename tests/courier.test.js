const test = require('node:test');
const assert = require('node:assert/strict');
const Courier = require('../server/resources/ragerp/courier');

const START_TIME = 1000000;

function routeForTest() {
  return Courier.createRoute(
    { x: 195.17, y: -933.77, z: 30.69 },
    START_TIME,
    () => 0
  );
}

function deliveryOptions(stop, overrides) {
  return Object.assign({
    position: stop.position,
    dimension: 0,
    inVehicle: false,
    cash: 5000
  }, overrides);
}

test('courier route assigns three distinct nearby delivery stops', () => {
  const route = routeForTest();
  const state = Courier.publicRouteState(route);

  assert.equal(route.stopIds.length, Courier.DELIVERIES_PER_ROUTE);
  assert.equal(new Set(route.stopIds).size, route.stopIds.length);
  assert.equal(state.active, true);
  assert.equal(state.deliveryNumber, 1);
  assert.equal(state.rewardPerDelivery, 600);
});

test('courier hiring uses a fixed office and offers gender-compatible uniform presets', () => {
  assert.ok(Number.isFinite(Courier.OFFICE.position.x));
  assert.ok(Number.isFinite(Courier.OFFICE.position.y));
  assert.ok(Courier.OFFICE_INTERACTION_RADIUS > 0);
  assert.equal(Courier.publicUniforms().length, 3);
  assert.ok(Courier.uniformFor('set-1', 'male'));
  assert.ok(Courier.uniformFor('set-1', 'female'));
  assert.equal(Courier.uniformFor('unknown', 'male'), null);
  assert.equal(Courier.uniformFor('set-1', 'unknown'), null);
});

test('courier delivery requires the assigned stop, correct dimension, and exiting the vehicle', () => {
  const route = routeForTest();
  const stop = Courier.currentStop(route);

  assert.equal(
    Courier.deliveryQuote(route, deliveryOptions(stop), START_TIME + 120000).error,
    undefined
  );
  assert.equal(
    Courier.deliveryQuote(
      route,
      deliveryOptions(stop, { position: { x: 0, y: 0, z: 0 } }),
      START_TIME + 120000
    ).error,
    'too-far'
  );
  assert.equal(
    Courier.deliveryQuote(
      route,
      deliveryOptions(stop, { dimension: 1 }),
      START_TIME + 120000
    ).error,
    'invalid-dimension'
  );
  assert.equal(
    Courier.deliveryQuote(
      route,
      deliveryOptions(stop, { inVehicle: true }),
      START_TIME + 120000
    ).error,
    'exit-vehicle'
  );
});

test('courier route pays only after the minimum delivery interval and advances one stop', () => {
  const route = routeForTest();
  const firstStop = Courier.currentStop(route);
  const tooEarly = Courier.deliveryQuote(
    route,
    deliveryOptions(firstStop),
    START_TIME + Courier.MIN_DELIVERY_INTERVAL_MS - 1
  );
  assert.equal(tooEarly.error, 'too-soon');
  assert.equal(tooEarly.retryAfterMs, 1);

  const deliveryTime = START_TIME + Courier.MIN_DELIVERY_INTERVAL_MS;
  const quote = Courier.deliveryQuote(
    route,
    deliveryOptions(firstStop),
    deliveryTime
  );
  assert.equal(quote.reward, Courier.PAY_PER_DELIVERY);
  assert.equal(quote.cashAfter, 5600);
  assert.equal(quote.completed, false);

  Courier.advanceRoute(route, deliveryTime);
  assert.notEqual(Courier.currentStop(route).id, firstStop.id);

  let cash = quote.cashAfter;
  let nextDeliveryAt = deliveryTime + Courier.MIN_DELIVERY_INTERVAL_MS;
  for (let index = 1; index < Courier.DELIVERIES_PER_ROUTE; index += 1) {
    const stop = Courier.currentStop(route);
    const nextQuote = Courier.deliveryQuote(
      route,
      deliveryOptions(stop, { cash }),
      nextDeliveryAt
    );
    assert.equal(nextQuote.error, undefined);
    assert.equal(
      nextQuote.completed,
      index === Courier.DELIVERIES_PER_ROUTE - 1
    );
    cash = nextQuote.cashAfter;
    assert.equal(
      Courier.advanceRoute(route, nextDeliveryAt),
      index === Courier.DELIVERIES_PER_ROUTE - 1
    );
    nextDeliveryAt += Courier.MIN_DELIVERY_INTERVAL_MS;
  }
  assert.equal(Courier.currentStop(route), null);
  assert.equal(cash, 6800);
});

test('courier route expires and rejects an unsafe cash balance', () => {
  const route = routeForTest();
  const stop = Courier.currentStop(route);

  assert.equal(
    Courier.deliveryQuote(
      route,
      deliveryOptions(stop),
      START_TIME + Courier.ROUTE_TIMEOUT_MS + 1
    ).error,
    'route-expired'
  );
  assert.equal(
    Courier.deliveryQuote(
      route,
      deliveryOptions(stop, { cash: Number.MAX_SAFE_INTEGER }),
      START_TIME + Courier.MIN_DELIVERY_INTERVAL_MS
    ).error,
    'invalid-balance'
  );
});

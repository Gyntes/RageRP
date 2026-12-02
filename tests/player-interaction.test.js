const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const appPath = path.join(
  __dirname,
  '..',
  'server',
  'client_packages',
  'ragerp',
  'player-interaction',
  'app.js'
);

class MockElement {
  constructor() {
    this.children = [];
    this.listeners = Object.create(null);
    this.attributes = Object.create(null);
    this.style = Object.create(null);
    this.classList = { toggle() {} };
    this.textContent = '';
    this.hidden = false;
    this.value = '';
  }

  get firstChild() {
    return this.children[0] || null;
  }

  get firstElementChild() {
    return this.firstChild;
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    this.children.splice(this.children.indexOf(child), 1);
    return child;
  }

  addEventListener(name, callback) {
    this.listeners[name] = callback;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  querySelectorAll(selector) {
    return selector === '.interaction-action' ? this.children : [];
  }

  focus() {
    if (this.listeners.focus) this.listeners.focus();
  }

  click() {
    if (this.listeners.click) this.listeners.click();
  }
}

function createMenu() {
  const elements = {
    'interaction-overlay': new MockElement(),
    'wheel-options': new MockElement(),
    'interaction-type': new MockElement(),
    'target-name': new MockElement(),
    'selection-name': new MockElement(),
    'close-menu': new MockElement(),
    'action-dialog-overlay': new MockElement(),
    'action-dialog': new MockElement(),
    'action-dialog-title': new MockElement(),
    'cash-field': new MockElement(),
    'cash-amount': new MockElement(),
    'invite-field': new MockElement(),
    'invite-scope': new MockElement(),
    'dialog-error': new MockElement(),
    'dialog-cancel': new MockElement()
  };
  const documentListeners = Object.create(null);
  const events = [];
  elements['action-dialog-overlay'].hidden = true;
  const document = {
    getElementById(id) {
      return elements[id];
    },
    createElement() {
      return new MockElement();
    },
    addEventListener(name, callback) {
      documentListeners[name] = callback;
    }
  };
  const window = {};
  const mp = {
    trigger() {
      events.push(Array.from(arguments));
    }
  };

  vm.runInNewContext(fs.readFileSync(appPath, 'utf8'), {
    document,
    window,
    mp,
    console,
    Math,
    String
  });

  return { elements, documentListeners, events, menu: window.ragerpPlayerInteraction };
}

test('general radial wheel exposes gestures and quick slots', () => {
  const { elements, events, menu } = createMenu();

  menu.setGeneralMode(true);

  assert.equal(elements['wheel-options'].children.length, 8);
  elements['wheel-options'].children[0].click();
  elements['wheel-options'].children[4].click();
  assert.deepEqual(events, [
    ['ragerp:player-interaction:action', 'emote:wave'],
    ['ragerp:player-interaction:action', 'quick-slot:0']
  ]);
});

test('vehicle general wheel keeps quick slots and omits unavailable gestures', () => {
  const { elements, events, menu } = createMenu();

  menu.setGeneralMode(false);

  assert.equal(elements['wheel-options'].children.length, 4);
  elements['wheel-options'].children[0].click();
  assert.deepEqual(events, [
    ['ragerp:player-interaction:action', 'quick-slot:0']
  ]);
});

test('context wheel actions are selected by mouse or number key', () => {
  const { elements, documentListeners, events, menu } = createMenu();

  menu.setVehicleMode('A123AA');
  assert.equal(elements['wheel-options'].children.length, 4);
  documentListeners.keydown({
    key: '2',
    preventDefault() {},
    stopPropagation() {}
  });
  assert.deepEqual(events, [
    ['ragerp:player-interaction:action', 'hood']
  ]);
});

test('player wheel opens a cash amount form and submits the value', () => {
  const { elements, events, menu } = createMenu();

  menu.setPlayerMode('Test Player');
  assert.equal(elements['wheel-options'].children.length, 8);
  elements['wheel-options'].children[3].click();
  assert.equal(elements['action-dialog-overlay'].hidden, false);
  assert.equal(elements['cash-field'].hidden, false);

  elements['cash-amount'].value = '250';
  elements['action-dialog'].listeners.submit({ preventDefault() {} });
  assert.deepEqual(events, [
    ['ragerp:player-interaction:action', 'cash-transfer', '250']
  ]);
});

test('player wheel submits a selected faction invitation scope', () => {
  const { elements, events, menu } = createMenu();

  menu.setPlayerMode('Test Player');
  elements['wheel-options'].children[4].click();
  assert.equal(elements['invite-field'].hidden, false);
  elements['invite-scope'].value = 'organization';
  elements['action-dialog'].listeners.submit({ preventDefault() {} });

  assert.deepEqual(events, [
    ['ragerp:player-interaction:action', 'faction-invite', 'organization']
  ]);
});

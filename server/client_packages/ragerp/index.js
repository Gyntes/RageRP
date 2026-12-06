const DashboardLogic = globalThis.ragerpDashboardLogic;
if (!DashboardLogic || !Array.isArray(DashboardLogic.supportedVehicleModels)) {
  throw new Error('Dashboard logic was not initialized by client_packages/index.js.');
}

let registrationBrowser = null;
let registrationCamera = null;
let registrationOpen = false;
let registrationStaticId = '';
let settingsBrowser = null;
let settingsOpen = false;
let settingsBrowserReady = false;
let settingsCloseInputLockUntil = 0;
let adminBrowser = null;
let adminOpen = false;
let adminBootstrap = null;
let adminFlyEnabled = false;
let adminFlyPedHandle = null;
let adminFlyLastUpdateAt = 0;
let chatInputOpen = false;
let phoneBrowser = null;
let phoneOpen = false;
let phoneBootstrap = null;
let phoneBrowserReady = false;
let queuedPassportShareRequest;
let queuedPlayerInteractionRequest;
let queuedIdentityCard;
let queuedJobOffer;
let phoneScenarioStarted = false;
let callBrowser = null;
let callBrowserReady = false;
let currentPhoneCall = null;
let callCloseTimer = null;
let phoneCallVoiceTargetId = null;
let previousPhoneCallVoice3d = null;
let phoneCallVoice3dCaptured = false;
let inventoryBrowser = null;
let inventoryOpen = false;
let inventoryBootstrap = null;
let medicalBrowser = null;
let medicalBrowserReady = false;
let medicalOpen = false;
let medicalMode = '';
let medicalPayload = null;
let dealershipBrowser = null;
let dealershipOpen = false;
let dealershipBootstrap = null;
let businessBrowser = null;
let businessOpen = false;
let businessBrowserReady = false;
let businessBootstrap = null;
let businessLocations = [];
let businessMarkers = [];
let refuelBrowser = null;
let refuelOpen = false;
let refuelBrowserReady = false;
let refuelBootstrap = null;
let dealershipPosition = null;
let dealershipInteractionRadius = 5;
let garagePosition = null;
let garageInteractionRadius = 8;
const playerInteractionRadius = 3;
let dealershipMarker = null;
let dealershipBlip = null;
let garageMarker = null;
let garageBlip = null;
const mchsIncidents = new Map();
const medicalIncidents = new Map();
let courierRoute = null;
let courierMarker = null;
let courierBlip = null;
let courierOffice = null;
let courierOfficeMarker = null;
let courierOfficeBlip = null;
let courierOfficeInRange = false;
let truckerDepot = null;
let truckerDepotMarker = null;
let truckerDepotBlip = null;
let truckerDepotInRange = false;
let fishingSpot = null;
let fishingSpotMarker = null;
let fishingSpotBlip = null;
let truckerRoute = null;
let truckerRouteMarker = null;
let truckerRouteBlip = null;
const truckerDeliveryTruckRadius = 12;
const truckerDeliveryTrailerRadius = 20;
const truckerDeliveryCombinationRadius = 35;
let housingState = null;
let housingMarker = null;
let housingBlip = null;
let policeRestrained = false;
let garageBrowser = null;
let garageOpen = false;
let garageBrowserReady = false;
let garageBootstrap = null;
let marketplaceBrowser = null;
let marketplaceOpen = false;
let marketplaceBrowserReady = false;
let marketplaceBootstrap = null;
let playerInteractionBrowser = null;
let playerInteractionOpen = false;
let playerInteractionBrowserReady = false;
let playerInteractionTargetId = null;
let playerInteractionTargetName = '';
let playerInteractionTargetType = 'player';
let factionsBrowser = null;
let factionsBrowserReady = false;
let factionsOpen = false;
let factionsBootstrap = null;
let radioBrowser = null;
let radioBrowserReady = false;
let radioOpen = false;
let radioInVehicle = null;
let radioVehicleHandle = null;
let currentRadioStationId = null;
let activeLocalEmote = null;
let localEmoteRequestId = 0;
let vehicleLockAnimationRequestId = 0;
let hudBrowser = null;
let hudBootstrap = null;
let hudBrowserReady = false;
let hudVisible = false;
let hudNotificationOpen = false;
let hudNotificationId = '';
let hudNotificationPayload = null;
let dashboardBrowser = null;
let dashboardBrowserReady = false;
let dashboardVisible = false;
let dashboardVehicleId = null;
let dashboardLastRenderAt = 0;
let dashboardSignalLastPressedAt = 0;
const adminMenuDefaultKey = 0x7B;
const chatInputOpenKey = 0x54;
const chatInputSubmitKey = 0x0D;
const chatInputCancelKey = 0x1B;
const dashboardFuelStates = new Map();
const dashboardSignalStates = new Map();
const dashboardNativeErrors = new Set();
const businessInteractionRadius = 8;
const courierInteractionRadius = 4;
function joaatHash(value) {
  const text = String(value).toLowerCase();
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash += text.charCodeAt(index);
    hash += hash << 10;
    hash ^= hash >>> 6;
  }
  hash += hash << 3;
  hash ^= hash >>> 11;
  hash += hash << 15;
  return hash >>> 0;
}
const dashboardSupportedModels = new Set(
  DashboardLogic.supportedVehicleModels.map((model) => joaatHash(model))
);
const clientSettings = {
  general: {
    showHud: true,
    showRadar: true,
    hudOpacity: 100,
    nametagDistance: 100,
    phoneScale: 100,
    phoneRight: 0,
    phoneBottom: 0
  },
  bindings: {
    phoneUp: 0x26,
    inventory: 0x49,
    settings: 0x79,
    adminMenu: adminMenuDefaultKey,
    interaction: 0x45,
    radio: 0x51,
    voiceTransmit: 0x5A,
    voiceToggle: 0x75,
    vehicleLock: 0x4C,
    engine: 0x32,
    hudToggle: 0x7A,
    holster: 0x58,
    crouch: 0x11,
    animationMenu: 0x55,
    stopAnimation: 0x20,
    showFinger: 0x42,
    quickSlot1: 0x31,
    quickSlot2: 0x32,
    quickSlot3: 0x33,
    quickSlot4: 0x34,
    hudAccept: 0x59,
    hudDecline: 0x4E
  },
  alternateBindings: {
    phoneUp: 0x09,
    inventory: null,
    settings: null,
    adminMenu: null,
    interaction: null,
    radio: null,
    voiceTransmit: null,
    voiceToggle: null,
    vehicleLock: null,
    engine: null,
    hudToggle: null,
    holster: null,
    crouch: null,
    animationMenu: null,
    stopAnimation: null,
    showFinger: null,
    quickSlot1: null,
    quickSlot2: null,
    quickSlot3: null,
    quickSlot4: null,
    hudAccept: null,
    hudDecline: null
  },
  graphics: { lodScale: 100 },
  combat: {
    showCrosshair: true,
    crosshairScale: 100,
    crosshairColor: '#f0f6f2',
    showAmmo: true
  },
  media: {
    voiceMuteUnderHours: 0,
    radioVolume: 100,
    showCallNotifications: true,
    callNotificationSound: true,
    showChat: true
  }
};
let activeKeyBindings = [];
let keyBindingsInstalled = false;
let settingsStorageFlushTimer = null;
let mediaSettingsSyncTimer = null;
const quickSlotActions = ['quickSlot1', 'quickSlot2', 'quickSlot3', 'quickSlot4'];
const radioStationNames = {
  russianGold: 'Russian Gold',
  europaPlus: 'Европа Плюс',
  dfm: 'DFM',
  retroFm: 'Retro FM',
  russkoeRadio: 'Русское Радио',
  radioRecord: 'Радио Рекорд',
  chanson: 'Радио Шансон',
  nasheRadio: 'Наше Радио'
};
const localEmotes = {
  wave: {
    name: 'Помахать',
    dictionary: 'friends@frj@ig_1',
    animation: 'wave_a'
  },
  salute: {
    name: 'Отдать честь',
    dictionary: 'anim@mp_player_intcelebrationmale@salute',
    animation: 'salute'
  },
  point: {
    name: 'Указать',
    dictionary: 'gestures@m@standing@casual',
    animation: 'gesture_point'
  },
  finger: {
    name: 'Показать жест',
    dictionary: 'anim@mp_player_intcelebrationmale@finger',
    animation: 'finger'
  }
};
let voiceChatEnabled = true;
let voiceKeyPressed = false;
let voiceTransmitKeysDown = new Set();
let stealthMovementEnabled = false;

function executeHud(method, payload) {
  if (!hudBrowser || !hudBrowserReady) return;
  hudBrowser.execute(
    `window.ragerpHud && window.ragerpHud.${method}(${JSON.stringify(payload)})`
  );
}

function executeDashboard(method, payload) {
  if (!dashboardBrowser || !dashboardBrowserReady) return;
  dashboardBrowser.execute(
    `window.ragerpDashboard && window.ragerpDashboard.${method}(${JSON.stringify(payload)})`
  );
}

function dashboardModelSupported(vehicle) {
  return Boolean(vehicle && dashboardSupportedModels.has(Number(vehicle.model) >>> 0));
}

function dashboardVehicleRemoteId(vehicle) {
  const remoteId = Number(vehicle && vehicle.remoteId);
  if (Number.isInteger(remoteId)) return remoteId;
  const id = Number(vehicle && vehicle.id);
  return Number.isInteger(id) ? id : null;
}

function dashboardVehicleIsTracked(vehicle) {
  const vehicleId = dashboardVehicleRemoteId(vehicle);
  return dashboardModelSupported(vehicle) &&
    vehicleId !== null && dashboardFuelStates.has(vehicleId);
}

function setDashboardVisible(visible) {
  dashboardVisible = visible === true;
  if (dashboardVisible && !dashboardBrowser) {
    dashboardBrowserReady = false;
    dashboardBrowser = mp.browsers.new('package://ragerp/dashboard/index.html');
  }
  executeDashboard('setVisible', dashboardVisible);
}

function getDashboardNativeValue(
  hash, handle, fallback, namespace, method, allowInvokeFallback = true
) {
  try {
    const getter = namespace && namespace[method];
    if (typeof getter !== 'function' && !allowInvokeFallback) {
      if (!dashboardNativeErrors.has(hash)) {
        dashboardNativeErrors.add(hash);
        console.warn(
          '[RageRP dashboard] Native getter is unavailable in this RAGE:MP client; using fallback:',
          method,
          hash
        );
      }
      return fallback;
    }
    const value = Number(typeof getter === 'function'
      ? getter.call(namespace, handle)
      : mp.game.invoke(hash, handle));
    return Number.isFinite(value) ? value : fallback;
  } catch (error) {
    if (!dashboardNativeErrors.has(hash)) {
      dashboardNativeErrors.add(hash);
      console.error('[RageRP dashboard] Could not read vehicle telemetry:', error);
    }
    return fallback;
  }
}

function syncVehicleDashboard() {
  const player = mp.players.local;
  const vehicle = player && player.vehicle;
  if (!dashboardModelSupported(vehicle)) {
    if (dashboardVisible) setDashboardVisible(false);
    if (dashboardVehicleId !== null) {
      dashboardFuelStates.delete(dashboardVehicleId);
      dashboardSignalStates.delete(dashboardVehicleId);
    }
    dashboardVehicleId = null;
    return;
  }

  const vehicleId = dashboardVehicleRemoteId(vehicle);
  if (vehicleId === null) return;
  if (!dashboardFuelStates.has(vehicleId)) {
    if (dashboardVisible) setDashboardVisible(false);
    if (dashboardVehicleId !== null && dashboardVehicleId !== vehicleId) {
      dashboardFuelStates.delete(dashboardVehicleId);
      dashboardSignalStates.delete(dashboardVehicleId);
    }
    dashboardVehicleId = null;
    return;
  }
  if (!dashboardVisible || dashboardVehicleId !== vehicleId) {
    if (dashboardVehicleId !== null && dashboardVehicleId !== vehicleId) {
      dashboardFuelStates.delete(dashboardVehicleId);
      dashboardSignalStates.delete(dashboardVehicleId);
    }
    dashboardVehicleId = vehicleId;
    setDashboardVisible(true);
    dashboardLastRenderAt = 0;
  }
  if (!dashboardBrowserReady || Date.now() - dashboardLastRenderAt < 100) return;
  dashboardLastRenderAt = Date.now();

  const metersPerSecond = getDashboardNativeValue(
    '0xD4C4642CB7F50B5D',
    vehicle.handle,
    0,
    mp.game.entity,
    'getEntitySpeed'
  );
  const rpm = getDashboardNativeValue(
    '0xE7B12B54',
    vehicle.handle,
    0,
    mp.game.vehicle,
    'getVehicleCurrentRpm',
    false
  );
  const currentGear = Math.round(getDashboardNativeValue(
    '0xB4F4E566',
    vehicle.handle,
    0,
    mp.game.vehicle,
    'getVehicleCurrentGear',
    false
  ));
  const engineHealth = getDashboardNativeValue(
    '0xC45D23BAF168AAB8',
    vehicle.handle,
    1000,
    mp.game.vehicle,
    'getVehicleEngineHealth'
  );
  const engineOn = getDashboardNativeValue(
    '0xAE31E7DF9B5B132E',
    vehicle.handle,
    0,
    mp.game.vehicle,
    'getIsVehicleEngineRunning'
  ) === 1;
  const fuelState = dashboardFuelStates.get(vehicleId) || {};
  const indicators = dashboardSignalStates.get(vehicleId) || {};
  executeDashboard('update', {
    speed: Math.max(0, metersPerSecond * 3.6),
    rpm: Math.max(0, Math.min(1, rpm)),
    gear: currentGear > 0 ? String(currentGear) : engineOn ? 'N' : 'P',
    engineHealth,
    engineOn,
    fuel: fuelState.fuel,
    model: fuelState.model,
    odometerKm: fuelState.odometerKm,
    dirtLevel: fuelState.dirtLevel,
    indicators
  });
}

function requestDashboardSignal(signal) {
  if (!dashboardVisible || !mp.players.local || !mp.players.local.vehicle ||
      !dashboardVehicleIsTracked(mp.players.local.vehicle) ||
      mp.players.local.seat !== -1 ||
      radioOpen || phoneOpen || inventoryOpen || dealershipOpen || factionsOpen || businessOpen ||
      registrationOpen || settingsOpen || hudNotificationOpen) return;
  const now = Date.now();
  if (now - dashboardSignalLastPressedAt < 250) return;
  dashboardSignalLastPressedAt = now;
  mp.events.callRemote('ragerp:vehicle:signals:set', signal);
}

function applyVehicleSignalState(vehicle, state) {
  if (!vehicle || !state || typeof state !== 'object') return;
  const left = state.left === true || state.hazards === true;
  const right = state.right === true || state.hazards === true;
  try {
    mp.game.invoke('0xB5D45264751B7DF0', vehicle.handle, 0, left);
    mp.game.invoke('0xB5D45264751B7DF0', vehicle.handle, 1, right);
  } catch (error) {
    console.error('[RageRP dashboard] Could not apply vehicle indicators:', error);
  }
}

function applyVehicleDirtLevel(vehicle, value) {
  const dirtLevel = Number(value);
  if (!dashboardModelSupported(vehicle) || !Number.isFinite(dirtLevel) ||
      dirtLevel < 0 || dirtLevel > 15) return;
  try {
    mp.game.invoke('0x79D3B596FE44EE8B', vehicle.handle, dirtLevel);
  } catch (error) {
    const nativeHash = '0x79D3B596FE44EE8B';
    if (!dashboardNativeErrors.has(nativeHash)) {
      dashboardNativeErrors.add(nativeHash);
      console.error('[RageRP vehicle] Could not apply vehicle dirt level:', error);
    }
  }
}

function attachFuelTruckerTrailer(truckRemoteId, trailerRemoteId, attempt) {
  if (!mp.vehicles || typeof mp.vehicles.atRemoteId !== 'function') {
    console.error('[RageRP trucker] Vehicle remote lookup is unavailable.');
    return;
  }
  if (!Number.isSafeInteger(truckRemoteId) ||
      !Number.isSafeInteger(trailerRemoteId)) return;
  const truck = mp.vehicles.atRemoteId(truckRemoteId);
  const trailer = mp.vehicles.atRemoteId(trailerRemoteId);
  if (!truck || !trailer) {
    if (attempt < 10) {
      setTimeout(() => {
        attachFuelTruckerTrailer(truckRemoteId, trailerRemoteId, attempt + 1);
      }, 250);
    } else {
      console.error('[RageRP trucker] Truck or tanker trailer did not stream in.');
    }
    return;
  }
  try {
    // ATTACH_VEHICLE_TO_TRAILER(truck, trailer, radius)
    mp.game.invoke(
      '0x3C7D42D58F770B54',
      truck.handle,
      trailer.handle,
      15
    );
  } catch (error) {
    console.error('[RageRP trucker] Could not attach the tanker trailer:', error);
  }
}

function updateHudCombatOptions() {
  executeHud('setCombatOptions', Object.assign({}, clientSettings.combat, {
    showCrosshair: clientSettings.combat.showCrosshair &&
      Date.now() >= settingsCloseInputLockUntil
  }));
}

function updateHudVoiceTransmit(active) {
  executeHud('setVoiceTransmit', active === true);
}

function mergeHudState(update) {
  let state = {};
  try {
    state = JSON.parse(hudBootstrap || '{}');
  } catch (error) {
    console.error('[RageRP HUD] Could not parse the HUD state:', error);
    state = {};
  }
  if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
  hudBootstrap = JSON.stringify(Object.assign(state, update));
}

function setHudVisible(visible) {
  hudVisible = Boolean(visible) && clientSettings.general.showHud;
  executeHud('setVisible', hudVisible);
  if (phoneOpen || inventoryOpen || dealershipOpen || factionsOpen || businessOpen ||
      registrationOpen || settingsOpen || medicalOpen) return;

  if (hudVisible) {
    mp.game.ui.displayHud(false);
    mp.game.ui.displayRadar(clientSettings.general.showRadar);
  } else if (hudBrowser) {
    mp.game.ui.displayHud(true);
    mp.game.ui.displayRadar(clientSettings.general.showRadar);
  }
}

function openHud(payload) {
  hudBootstrap = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  if (hudBrowser) {
    executeHud('setBootstrap', hudBootstrap);
    setHudVisible(true);
    return;
  }

  hudBrowserReady = false;
  hudBrowser = mp.browsers.new('package://ragerp/hud/index.html');
  hudVisible = true;
  setHudVisible(true);
}

function answerHudNotification(answer) {
  if (!hudNotificationOpen || radioOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      businessOpen ||
      factionsOpen ||
      registrationOpen) return;
  const notificationId = hudNotificationId;
  hudNotificationOpen = false;
  hudNotificationId = '';
  hudNotificationPayload = null;
  updateVoiceChatMute();
  mp.gui.cursor.show(false, false);
  executeHud('closeNotification');
  mp.events.callRemote('ragerp:hud:answer', notificationId, answer === 'accept');
}

function setRegistrationControls(enabled) {
  mp.gui.cursor.show(enabled, enabled);
  mp.gui.chat.show(!enabled && clientSettings.media.showChat);
  mp.game.ui.displayHud(!enabled);
  mp.game.ui.displayRadar(!enabled);
  updateVoiceChatMute();

  if (mp.players.local) {
    mp.players.local.freezePosition(enabled);
  }
}

function setRegistrationCamera(enabled) {
  if (enabled && mp.players.local) {
    const position = mp.players.local.position;
    registrationCamera = mp.cameras.new(
      'ragerp:registration',
      new mp.Vector3(position.x, position.y - 2.8, position.z + 0.9),
      new mp.Vector3(0, 0, 0),
      40
    );
    registrationCamera.pointAtCoord(position.x, position.y, position.z + 0.85);
    registrationCamera.setActive(true);
    mp.game.cam.renderScriptCams(true, false, 0, true, false);
    return;
  }

  if (registrationCamera) {
    mp.game.cam.renderScriptCams(false, false, 0, true, false);
    registrationCamera.destroy();
    registrationCamera = null;
  }
}

function getDrawableLimits() {
  const player = mp.players.local;
  const count = function (component) {
    return Math.max(1, mp.game.ped.getNumberOfDrawableVariations(player.handle, component));
  };

  return {
    hair: count(2),
    torso: count(3),
    legs: count(4),
    shoes: count(6),
    undershirt: count(8),
    top: count(11)
  };
}

function syncRegistrationBrowser() {
  if (!registrationBrowser || !registrationOpen) return;

  registrationBrowser.execute(
    `window.ragerpRegistration && window.ragerpRegistration.setStaticId(${JSON.stringify(registrationStaticId)})`
  );
  registrationBrowser.execute(
    `window.ragerpRegistration && window.ragerpRegistration.setDrawableLimits(${JSON.stringify(getDrawableLimits())})`
  );
  registrationBrowser.execute(
    'window.ragerpRegistration && window.ragerpRegistration.requestPreview()'
  );
}

function closeRegistration() {
  if (registrationBrowser) {
    registrationBrowser.destroy();
    registrationBrowser = null;
  }

  setRegistrationCamera(false);
  registrationOpen = false;
  setRegistrationControls(false);
  if (hudBrowser) setHudVisible(true);
}

function openPhone(payload) {
  if (playerInteractionOpen) closePlayerInteraction();
  if (garageOpen) closeGarage(true);
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      marketplaceOpen ||
      factionsOpen || businessOpen ||
      hudNotificationOpen) return;

  phoneBootstrap = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  phoneBrowserReady = false;
  queuedPassportShareRequest = undefined;
  queuedPlayerInteractionRequest = undefined;
  queuedJobOffer = undefined;
  phoneBrowser = mp.browsers.new('package://ragerp/phone/index.html');
  phoneOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  mp.game.ui.displayRadar(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);

  if (mp.players.local) {
    phoneScenarioStarted = !mp.players.local.vehicle;
    if (phoneScenarioStarted) {
      mp.players.local.freezePosition(true);
      mp.game.ai.taskStartScenarioInPlace(
        mp.players.local.handle,
        'WORLD_HUMAN_STAND_MOBILE',
        0,
        true
      );
    }
  }
}

function closePhone(notifyServer) {
  if (phoneBrowser) {
    phoneBrowser.destroy();
    phoneBrowser = null;
  }

  if (mp.players.local) {
    const pedHandle = mp.players.local.handle;
    if (phoneScenarioStarted) {
      if (typeof mp.game.ai.clearPedTasksImmediately === 'function') {
        mp.game.ai.clearPedTasksImmediately(pedHandle);
      } else if (typeof mp.game.invoke === 'function') {
        mp.game.invoke('0xAAA34F8A7CB32098', pedHandle);
      }
      mp.players.local.freezePosition(false);
    }
  }

  phoneScenarioStarted = false;
  phoneOpen = false;
  phoneBootstrap = null;
  phoneBrowserReady = false;
  queuedPassportShareRequest = undefined;
  queuedPlayerInteractionRequest = undefined;
  queuedIdentityCard = undefined;
  queuedJobOffer = undefined;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(true);
  if (hudBrowser) setHudVisible(true);
  if (notifyServer !== false) mp.events.callRemote('ragerp:phone:close');
}

function openPlayerInteraction(target) {
  if (playerInteractionOpen || factionsOpen || !target ||
      typeof target.remoteId !== 'number' || !Number.isSafeInteger(target.remoteId)) return;

  playerInteractionTargetId = target.remoteId;
  playerInteractionTargetType = 'player';
  const nametag = typeof target.getVariable === 'function'
    ? target.getVariable('ragerp:nametag')
    : '';
  playerInteractionTargetName = String(nametag || '')
    .split('\n').slice(1).join(' ') || 'Игрок';
  playerInteractionBrowserReady = false;
  playerInteractionBrowser = mp.browsers.new(
    'package://ragerp/player-interaction/index.html?v=20261130-02'
  );
  playerInteractionOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
}

function openVehicleInteraction(target) {
  if (playerInteractionOpen || factionsOpen || !target ||
      typeof target.remoteId !== 'number' || !Number.isSafeInteger(target.remoteId)) return;

  playerInteractionTargetId = target.remoteId;
  playerInteractionTargetType = 'vehicle';
  playerInteractionTargetName = String(target.numberPlate || 'Автомобиль').slice(0, 48);
  playerInteractionBrowserReady = false;
  playerInteractionBrowser = mp.browsers.new(
    'package://ragerp/player-interaction/index.html?v=20261130-02'
  );
  playerInteractionOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
}

function openGeneralInteractionWheel() {
  if (factionsOpen || !canUseLocalAction() || !mp.players.local) return;

  playerInteractionTargetId = null;
  playerInteractionTargetType = 'general';
  playerInteractionTargetName = '';
  playerInteractionBrowserReady = false;
  playerInteractionBrowser = mp.browsers.new(
    'package://ragerp/player-interaction/index.html?v=20261130-02'
  );
  playerInteractionOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
}

function closePlayerInteraction() {
  if (!playerInteractionOpen) return;

  if (playerInteractionBrowser) {
    playerInteractionBrowser.destroy();
    playerInteractionBrowser = null;
  }
  playerInteractionOpen = false;
  playerInteractionBrowserReady = false;
  playerInteractionTargetId = null;
  playerInteractionTargetName = '';
  playerInteractionTargetType = 'player';
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
}

function openGarage(payload) {
  if (garageOpen) {
    garageBootstrap = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
    if (garageBrowserReady) executeGarage('setState', garageBootstrap);
    return;
  }
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      marketplaceOpen ||
      factionsOpen || businessOpen ||
      settingsOpen || adminOpen || hudNotificationOpen || playerInteractionOpen ||
      currentPhoneCall) return;

  garageBootstrap = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  garageBrowserReady = false;
  garageBrowser = mp.browsers.new('package://ragerp/garage/index.html');
  garageOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
}

function closeGarage(notifyServer) {
  if (!garageOpen) return;
  if (garageBrowser) {
    garageBrowser.destroy();
    garageBrowser = null;
  }
  garageOpen = false;
  garageBrowserReady = false;
  garageBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
  if (notifyServer !== false) mp.events.callRemote('ragerp:garage:close-request');
}

function executeGarage(method, payload) {
  if (!garageBrowser || !garageOpen || !garageBrowserReady) return;
  garageBrowser.execute(
    `window.ragerpGarage && window.ragerpGarage.${method}(${JSON.stringify(payload)})`
  );
}

function validMarketplaceState(state) {
  return state && typeof state === 'object' && !Array.isArray(state) &&
    typeof state.staticId === 'string' &&
    Number.isSafeInteger(Number(state.cash)) &&
    Number.isSafeInteger(Number(state.bank)) &&
    Array.isArray(state.categories) &&
    Array.isArray(state.listings) &&
    Array.isArray(state.favorites) &&
    Array.isArray(state.ownListings) &&
    Array.isArray(state.history) &&
    Array.isArray(state.vehicles) &&
    Array.isArray(state.items);
}

function openMarketplace(payload) {
  let state = payload;
  if (typeof payload === 'string') {
    if (payload.length > 2000000) {
      console.error('[RageRP marketplace] Marketplace state is too large.');
      return;
    }
    try {
      state = JSON.parse(payload);
    } catch (error) {
      console.error('[RageRP marketplace] Could not parse marketplace state:', error);
      return;
    }
  }
  if (!validMarketplaceState(state)) {
    console.error('[RageRP marketplace] Received invalid marketplace state.');
    mp.events.callRemote('ragerp:marketplace:close');
    return;
  }
  if (marketplaceOpen) {
    marketplaceBootstrap = state;
    executeMarketplace('setState', state);
    return;
  }
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      factionsOpen || businessOpen || garageOpen || settingsOpen || adminOpen ||
      hudNotificationOpen || playerInteractionOpen || currentPhoneCall) {
    mp.events.callRemote('ragerp:marketplace:close');
    return;
  }

  marketplaceBootstrap = state;
  marketplaceBrowserReady = false;
  marketplaceBrowser = mp.browsers.new('package://ragerp/marketplace/index.html');
  marketplaceOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
  if (mp.players.local) mp.players.local.freezePosition(true);
}

function closeMarketplace(notifyServer) {
  if (marketplaceBrowser) {
    marketplaceBrowser.destroy();
    marketplaceBrowser = null;
  }
  if (mp.players.local) mp.players.local.freezePosition(false);
  marketplaceOpen = false;
  marketplaceBrowserReady = false;
  marketplaceBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
  if (notifyServer !== false) mp.events.callRemote('ragerp:marketplace:close');
}

function executeMarketplace(method, payload) {
  if (!marketplaceBrowser || !marketplaceOpen || !marketplaceBrowserReady) return;
  marketplaceBrowser.execute(
    `window.ragerpMarketplace && window.ragerpMarketplace.${method}(${JSON.stringify(payload)})`
  );
}

function openFactions(payload) {
  factionsBootstrap = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  if (factionsOpen) {
    executeFactions('setState', factionsBootstrap);
    return;
  }
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      marketplaceOpen ||
      garageOpen || businessOpen || settingsOpen || adminOpen || hudNotificationOpen ||
      playerInteractionOpen || currentPhoneCall) {
    mp.events.callRemote('ragerp:factions:close-request');
    return;
  }

  factionsBrowserReady = false;
  factionsBrowser = mp.browsers.new('package://ragerp/factions/index.html');
  factionsOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
}

function closeFactions(notifyServer) {
  if (!factionsOpen) return;
  if (factionsBrowser) {
    factionsBrowser.destroy();
    factionsBrowser = null;
  }
  factionsOpen = false;
  factionsBrowserReady = false;
  factionsBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
  if (notifyServer !== false) mp.events.callRemote('ragerp:factions:close-request');
}

function executeFactions(method, payload) {
  if (!factionsBrowser || !factionsOpen || !factionsBrowserReady) return;
  factionsBrowser.execute(
    `window.ragerpFactions && window.ragerpFactions.${method}(${JSON.stringify(payload)})`
  );
}

function executePlayerInteraction(method, payload) {
  if (!playerInteractionBrowser || !playerInteractionOpen ||
      !playerInteractionBrowserReady) return;
  playerInteractionBrowser.execute(
    `window.ragerpPlayerInteraction && window.ragerpPlayerInteraction.${method}(${JSON.stringify(payload)})`
  );
}

function executePhone(method, payload) {
  if (!phoneBrowser || !phoneOpen) return;
  phoneBrowser.execute(
    `window.ragerpPhone && window.ragerpPhone.${method}(${JSON.stringify(payload)})`
  );
}

function executePhoneCall(payload) {
  if (!callBrowser || !callBrowserReady) return;
  callBrowser.execute(
    `window.ragerpCall && window.ragerpCall.setState(${JSON.stringify(payload)})`
  );
}

function closePhoneCallUi() {
  if (callCloseTimer !== null) {
    clearTimeout(callCloseTimer);
    callCloseTimer = null;
  }
  if (callBrowser) {
    callBrowser.destroy();
    callBrowser = null;
  }
  callBrowserReady = false;
  currentPhoneCall = null;
  updatePhoneCallVoiceTarget();
  updateVoiceChatMute();

  const anotherUiOpen = radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
    factionsOpen || businessOpen || settingsOpen || hudNotificationOpen || playerInteractionOpen;
  mp.gui.cursor.show(anotherUiOpen, anotherUiOpen);
}

function showPhoneCallUi(payload) {
  if (!payload || typeof payload !== 'object' ||
      typeof payload.callId !== 'string' || typeof payload.state !== 'string') {
    console.error('[RageRP phone] Received invalid call state.');
    return;
  }

  if (radioOpen) closeRadioWheel();
  if (playerInteractionOpen) closePlayerInteraction();
  if (factionsOpen) closeFactions(true);
  if (businessOpen) closeBusiness(true);
  currentPhoneCall = payload;
  updatePhoneCallVoiceTarget();
  updateVoiceChatMute();
  if (callCloseTimer !== null) {
    clearTimeout(callCloseTimer);
    callCloseTimer = null;
  }
  if (!callBrowser) {
    callBrowserReady = false;
    callBrowser = mp.browsers.new('package://ragerp/phone/call.html');
  }
  if (payload.state === 'incoming' && clientSettings.media.callNotificationSound) {
    mp.game.audio.playSoundFrontend(-1, 'NAV_UP_DOWN', 'HUD_FRONTEND_DEFAULT_SOUNDSET', true);
  }
  mp.gui.cursor.show(true, true);
  executePhoneCall(payload);

  if (payload.state === 'ended') {
    callCloseTimer = setTimeout(closePhoneCallUi, 2500);
  }
}

function updatePhoneCallVoiceTarget() {
  const targetId = currentPhoneCall && currentPhoneCall.state === 'active' &&
    Number.isInteger(currentPhoneCall.partnerId)
    ? currentPhoneCall.partnerId
    : null;

  if (phoneCallVoiceTargetId !== targetId) {
    if (phoneCallVoice3dCaptured && phoneCallVoiceTargetId !== null) {
      const previousTarget = mp.players.atRemoteId(phoneCallVoiceTargetId);
      if (previousTarget && mp.players.exists(previousTarget)) {
        previousTarget.voice3d = previousPhoneCallVoice3d;
      }
    }
    phoneCallVoiceTargetId = targetId;
    previousPhoneCallVoice3d = null;
    phoneCallVoice3dCaptured = false;
  }

  if (targetId === null) return;
  const target = mp.players.atRemoteId(targetId);
  if (!target || !mp.players.exists(target)) return;
  if (!phoneCallVoice3dCaptured) {
    previousPhoneCallVoice3d = target.voice3d;
    phoneCallVoice3dCaptured = true;
  }
  target.voice3d = false;
}

function openInventory(payload) {
  if (playerInteractionOpen) closePlayerInteraction();
  if (garageOpen) closeGarage(true);
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      marketplaceOpen ||
      factionsOpen || businessOpen ||
      hudNotificationOpen || playerInteractionOpen) return;

  inventoryBootstrap = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  inventoryBrowser = mp.browsers.new('package://ragerp/inventory/index.html');
  inventoryOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
  if (mp.players.local) mp.players.local.freezePosition(true);
}

function closeInventory(notifyServer) {
  if (inventoryBrowser) {
    inventoryBrowser.destroy();
    inventoryBrowser = null;
  }

  if (mp.players.local) mp.players.local.freezePosition(false);
  inventoryOpen = false;
  inventoryBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(true);
  if (hudBrowser) setHudVisible(true);
  if (hudNotificationOpen && hudNotificationPayload) {
    mp.gui.cursor.show(true, true);
    executeHud('showNotification', hudNotificationPayload);
  }
  if (notifyServer !== false) mp.events.callRemote('ragerp:inventory:close');
}

function executeInventory(method, payload) {
  if (!inventoryBrowser || !inventoryOpen) return;
  inventoryBrowser.execute(
    `window.ragerpInventory && window.ragerpInventory.${method}(${JSON.stringify(payload)})`
  );
}

function executeMedical(method, payload) {
  if (!medicalBrowser || !medicalOpen || !medicalBrowserReady) return;
  medicalBrowser.execute(
    `window.ragerpMedical && window.ragerpMedical.${method}(${JSON.stringify(payload)})`
  );
}

function parseMedicalPayload(payload, label) {
  if (typeof payload !== 'string' || payload.length > 4000) {
    console.error(`[RageRP medical] Invalid ${label} payload.`);
    return null;
  }
  try {
    return JSON.parse(payload);
  } catch (error) {
    console.error(`[RageRP medical] Could not parse ${label} payload:`, error);
    return null;
  }
}

function openMedicalUi(mode, payload) {
  medicalMode = mode;
  medicalPayload = payload;
  if (medicalOpen) {
    if (medicalBrowserReady) {
      executeMedical(mode === 'downed' ? 'showDowned' : 'showDefib', payload);
    }
    return;
  }

  if (playerInteractionOpen) closePlayerInteraction();
  if (phoneOpen) closePhone(true);
  if (inventoryOpen) closeInventory(true);
  if (garageOpen) closeGarage(true);
  if (dealershipOpen) closeDealership(true);
  if (businessOpen) closeBusiness(true);
  if (factionsOpen) closeFactions(true);
  if (radioOpen) closeRadioWheel();
  if (adminOpen) closeAdmin(true);
  if (settingsOpen) closeSettings();

  medicalBrowserReady = false;
  medicalBrowser = mp.browsers.new('package://ragerp/medical/index.html?v=20261130-04');
  medicalOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
}

function closeMedicalUi() {
  if (medicalBrowser) {
    medicalBrowser.destroy();
    medicalBrowser = null;
  }
  medicalBrowserReady = false;
  medicalOpen = false;
  medicalMode = '';
  medicalPayload = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
}

function openDealership(payload) {
  if (playerInteractionOpen) closePlayerInteraction();
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      marketplaceOpen ||
      factionsOpen || businessOpen ||
      hudNotificationOpen || playerInteractionOpen || garageOpen) return;

  let catalog = payload;
  if (typeof payload === 'string') {
    if (payload.length > 20000) {
      console.error('[RageRP dealership] Catalog payload is too large.');
      return;
    }
    try {
      catalog = JSON.parse(payload);
    } catch (error) {
      console.error('[RageRP dealership] Could not parse vehicle catalog:', error);
      return;
    }
  }
  if (!Array.isArray(catalog) || catalog.length !== 21) {
    console.error('[RageRP dealership] Invalid vehicle catalog payload.');
    return;
  }
  dealershipBootstrap = catalog;
  dealershipBrowser = mp.browsers.new('package://ragerp/dealership/index.html');
  dealershipOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
  if (mp.players.local) mp.players.local.freezePosition(true);
}

function closeDealership(notifyServer) {
  if (dealershipBrowser) {
    dealershipBrowser.destroy();
    dealershipBrowser = null;
  }

  if (mp.players.local) mp.players.local.freezePosition(false);
  dealershipOpen = false;
  dealershipBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
  if (hudNotificationOpen && hudNotificationPayload) {
    mp.gui.cursor.show(true, true);
    executeHud('showNotification', hudNotificationPayload);
  }
  if (notifyServer !== false) mp.events.callRemote('ragerp:dealership:close');
}

function executeDealership(method, payload) {
  if (!dealershipBrowser || !dealershipOpen) return;
  dealershipBrowser.execute(
    `window.ragerpDealership && window.ragerpDealership.${method}(${JSON.stringify(payload)})`
  );
}

function validBusinessState(state) {
  const isFuelStation = state && state.business &&
    state.business.type === 'gas-station';
  return state && typeof state === 'object' && !Array.isArray(state) &&
    state.business && typeof state.business === 'object' &&
    /^biz-[a-f0-9]{16}$/.test(String(state.business.id || '')) &&
    typeof state.business.name === 'string' &&
    Number.isSafeInteger(state.business.purchasePrice) &&
    Array.isArray(state.business.products) &&
    state.business.products.length === (isFuelStation ? 0 : 3) &&
    (!isFuelStation || (state.business.fuel &&
      Number.isSafeInteger(state.business.fuel.stockLiters) &&
      Number.isSafeInteger(state.business.fuel.capacityLiters) &&
      Array.isArray(state.business.fuel.pendingOrders))) &&
    state.player && typeof state.player === 'object';
}

function openBusiness(payload) {
  let state = payload;
  if (typeof payload === 'string') {
    if (payload.length > 20000) {
      console.error('[RageRP businesses] Business state is too large.');
      return;
    }
    try {
      state = JSON.parse(payload);
    } catch (error) {
      console.error('[RageRP businesses] Could not parse business state:', error);
      return;
    }
  }
  if (!validBusinessState(state)) {
    console.error('[RageRP businesses] Received invalid business state.');
    return;
  }
  if (businessOpen) {
    businessBootstrap = state;
    executeBusiness('setState', state);
    return;
  }
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || refuelOpen ||
      marketplaceOpen ||
      dealershipOpen || factionsOpen || garageOpen || settingsOpen ||
      hudNotificationOpen || playerInteractionOpen || currentPhoneCall) {
    mp.events.callRemote('ragerp:business:close');
    return;
  }

  businessBootstrap = state;
  businessBrowserReady = false;
  businessBrowser = mp.browsers.new('package://ragerp/business/index.html');
  businessOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
  if (mp.players.local) mp.players.local.freezePosition(true);
}

function closeBusiness(notifyServer) {
  if (businessBrowser) {
    businessBrowser.destroy();
    businessBrowser = null;
  }
  if (mp.players.local) mp.players.local.freezePosition(false);
  businessOpen = false;
  businessBrowserReady = false;
  businessBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
  if (hudNotificationOpen && hudNotificationPayload) {
    mp.gui.cursor.show(true, true);
    executeHud('showNotification', hudNotificationPayload);
  }
  if (notifyServer !== false) mp.events.callRemote('ragerp:business:close');
}

function executeBusiness(method, payload) {
  if (!businessBrowser || !businessOpen || !businessBrowserReady) return;
  businessBrowser.execute(
    `window.ragerpBusiness && window.ragerpBusiness.${method}(${JSON.stringify(payload)})`
  );
}

function validRefuelState(state) {
  return state && typeof state === 'object' && !Array.isArray(state) &&
    /^biz-[a-f0-9]{16}$/.test(String(state.stationId || '')) &&
    typeof state.stationName === 'string' &&
    typeof state.vehicleName === 'string' &&
    Number.isFinite(Number(state.currentFuelLiters)) &&
    Number.isFinite(Number(state.tankCapacityLiters)) &&
    Number.isSafeInteger(state.maxLiters) && state.maxLiters >= 0 &&
    Number.isSafeInteger(state.stationStockLiters) && state.stationStockLiters >= 0 &&
    Number.isSafeInteger(state.pricePerLiter) && state.pricePerLiter > 0 &&
    state.player && typeof state.player === 'object';
}

function openRefuel(payload) {
  let state = payload;
  if (typeof payload === 'string') {
    if (payload.length > 20000) {
      console.error('[RageRP refuel] Refuel state is too large.');
      return;
    }
    try {
      state = JSON.parse(payload);
    } catch (error) {
      console.error('[RageRP refuel] Could not parse refuel state:', error);
      return;
    }
  }
  if (!validRefuelState(state)) {
    console.error('[RageRP refuel] Received invalid refuel state.');
    return;
  }
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen ||
      marketplaceOpen ||
      dealershipOpen || factionsOpen || garageOpen || settingsOpen ||
      hudNotificationOpen || playerInteractionOpen || currentPhoneCall ||
      businessOpen) {
    mp.events.callRemote('ragerp:refuel:close');
    return;
  }

  refuelBootstrap = state;
  refuelBrowserReady = false;
  refuelBrowser = mp.browsers.new('package://ragerp/refuel/index.html');
  refuelOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
  if (mp.players.local) mp.players.local.freezePosition(true);
}

function closeRefuel(notifyServer) {
  if (refuelBrowser) {
    refuelBrowser.destroy();
    refuelBrowser = null;
  }
  if (mp.players.local) mp.players.local.freezePosition(false);
  refuelOpen = false;
  refuelBrowserReady = false;
  refuelBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (hudBrowser) setHudVisible(true);
  if (hudNotificationOpen && hudNotificationPayload) {
    mp.gui.cursor.show(true, true);
    executeHud('showNotification', hudNotificationPayload);
  }
  if (notifyServer !== false) mp.events.callRemote('ragerp:refuel:close');
}

function executeRefuel(method, payload) {
  if (!refuelBrowser || !refuelOpen || !refuelBrowserReady) return;
  refuelBrowser.execute(
    `window.ragerpRefuel && window.ragerpRefuel.${method}(${JSON.stringify(payload)})`
  );
}

function ensureRadioBrowser() {
  if (radioBrowser) return;
  radioBrowserReady = false;
  radioBrowser = mp.browsers.new('package://ragerp/radio/index.html');
}

function executeRadio(method, payload) {
  if (!radioBrowser || !radioBrowserReady) return;
  radioBrowser.execute(
    `window.ragerpRadio && window.ragerpRadio.${method}(${JSON.stringify(payload)})`
  );
}

function playLocalEmote(emoteId) {
  const emote = localEmotes[emoteId];
  if (!emote) {
    console.error('[RageRP emotes] Received an unknown emote.');
    return;
  }
  if (!canUseLocalAction() || !mp.players.local || mp.players.local.vehicle) {
    mp.game.graphics.notify('Жесты доступны только вне автомобиля.');
    return;
  }

  localEmoteRequestId += 1;
  const requestId = localEmoteRequestId;
  const timeoutAt = Date.now() + 5000;
  mp.game.streaming.requestAnimDict(emote.dictionary);
  const playWhenReady = () => {
    if (requestId !== localEmoteRequestId) return;
    if (!mp.players.local || mp.players.local.vehicle) {
      mp.game.graphics.notify('Не удалось выполнить жест вне автомобиля.');
      return;
    }
    if (mp.game.streaming.hasAnimDictLoaded(emote.dictionary)) {
      mp.game.invoke(
        '0xEA47FE3719165B94',
        mp.players.local.handle,
        emote.dictionary,
        emote.animation,
        8.0,
        -8.0,
        -1,
        49,
        0.0,
        false,
        false,
        false
      );
      activeLocalEmote = emoteId;
      return;
    }
    if (Date.now() >= timeoutAt) {
      console.error(`[RageRP emotes] Could not load animation ${emote.dictionary}.`);
      mp.game.graphics.notify(`Не удалось загрузить анимацию «${emote.name}».`);
      return;
    }
    setTimeout(playWhenReady, 50);
  };
  playWhenReady();
}

function stopLocalAnimation() {
  localEmoteRequestId += 1;
  if (!activeLocalEmote || !mp.players.local) return;
  mp.game.invoke('0x176CECF6F920D707', mp.players.local.handle);
  activeLocalEmote = null;
}

function playVehicleLockAnimation(locked) {
  if (typeof locked !== 'boolean') {
    console.error('[RageRP vehicle] Received an invalid lock animation state.');
    return;
  }
  if (!canUseLocalAction() || !mp.players.local || mp.players.local.vehicle) return;

  const dictionary = 'anim@mp_player_intmenu@key_fob@';
  const animation = 'fob_click';
  const requestId = ++vehicleLockAnimationRequestId;
  const timeoutAt = Date.now() + 5000;
  mp.game.streaming.requestAnimDict(dictionary);

  const playWhenReady = () => {
    if (requestId !== vehicleLockAnimationRequestId) return;
    if (!canUseLocalAction() || !mp.players.local || mp.players.local.vehicle) return;
    if (mp.game.streaming.hasAnimDictLoaded(dictionary)) {
      mp.game.invoke(
        '0xEA47FE3719165B94',
        mp.players.local.handle,
        dictionary,
        animation,
        4.0,
        -4.0,
        1000,
        48,
        0.0,
        false,
        false,
        false
      );
      return;
    }
    if (Date.now() >= timeoutAt) {
      console.error('[RageRP vehicle] Could not load the key fob animation.');
      return;
    }
    setTimeout(playWhenReady, 50);
  };
  playWhenReady();
}

function handleEmoteSelection(emoteId) {
  if (playerInteractionOpen) closePlayerInteraction();
  if (typeof emoteId !== 'string' ||
      !Object.prototype.hasOwnProperty.call(localEmotes, emoteId)) {
    console.error('[RageRP emotes] Received an invalid emote selection.');
    return;
  }
  playLocalEmote(emoteId);
}

function canOpenRadioWheel() {
  return Boolean(mp.players.local && mp.players.local.vehicle) &&
    !radioOpen && !registrationOpen && !phoneOpen && !inventoryOpen &&
    !marketplaceOpen &&
    !dealershipOpen && !factionsOpen && !businessOpen && !settingsOpen && !hudNotificationOpen &&
    !refuelOpen && !playerInteractionOpen && !currentPhoneCall;
}

function openRadioWheel() {
  if (!canOpenRadioWheel()) return;

  ensureRadioBrowser();
  radioOpen = true;
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  executeRadio('setVisible', true);
}

function closeRadioWheel() {
  if (!radioOpen) return;

  radioOpen = false;
  executeRadio('setVisible', false);
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
}

function syncRadioVehicleState() {
  const vehicle = mp.players.local && mp.players.local.vehicle;
  const inVehicle = Boolean(vehicle);
  if (radioInVehicle !== inVehicle) {
    radioInVehicle = inVehicle;
    if (!inVehicle && radioOpen) closeRadioWheel();
    mp.game.audio.setUserRadioControlEnabled(false);
    mp.game.audio.setRadioToStationName('OFF');
    executeRadio('setInVehicle', inVehicle);
  }

  if (!vehicle) {
    radioVehicleHandle = null;
    return;
  }
  if (radioVehicleHandle === vehicle.handle) return;

  radioVehicleHandle = vehicle.handle;
  mp.game.audio.setVehicleRadioEnabled(vehicle.handle, false);
  mp.game.audio.setVehRadioStation(vehicle.handle, 'OFF');
  mp.game.audio.setRadioToStationName('OFF');
}

function handleRadioSelection(stationId) {
  if (stationId !== 'off' &&
      !Object.prototype.hasOwnProperty.call(radioStationNames, stationId)) {
    console.error('[RageRP radio] An unknown station was selected.');
    return;
  }
  if (!mp.players.local || !mp.players.local.vehicle) {
    closeRadioWheel();
    return;
  }

  currentRadioStationId = stationId === 'off' ? null : stationId;
  executeRadio('setActiveStation', currentRadioStationId);
  mp.game.graphics.notify(stationId === 'off'
    ? 'Автомобильное радио выключено.'
    : `Радио: ${radioStationNames[stationId]}`);
  closeRadioWheel();
}

function handleRadioError(stationId, message) {
  const stationName = radioStationNames[stationId];
  if (!stationName || typeof message !== 'string' || !message || message.length > 200) {
    console.error('[RageRP radio] Received an invalid playback error.');
    return;
  }
  console.error(`[RageRP radio] ${stationName}: ${message}`);
  mp.game.graphics.notify(`Не удалось включить ${stationName}. Проверь подключение.`);
}

function setDealershipLocation(payload) {
  if (typeof payload !== 'string' || payload.length > 512) {
    console.error('[RageRP dealership] Invalid dealership location payload.');
    return;
  }

  let location;
  try {
    location = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP dealership] Could not parse dealership location:', error);
    return;
  }

  const position = location && location.position;
  const x = Number(position && position.x);
  const y = Number(position && position.y);
  const z = Number(position && position.z);
  const radius = Number(location && location.radius);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) ||
      !Number.isFinite(radius) || radius <= 0 || radius > 20) {
    console.error('[RageRP dealership] Invalid dealership location or interaction radius.');
    return;
  }

  if (dealershipMarker) dealershipMarker.destroy();
  if (dealershipBlip) dealershipBlip.destroy();
  dealershipPosition = { x, y, z };
  dealershipInteractionRadius = radius;
  const worldPosition = new mp.Vector3(x, y, z);
  dealershipMarker = mp.markers.new(1, worldPosition, 1.15, {
    bobUpAndDown: true,
    color: [201, 243, 107, 190],
    dimension: 0,
    visible: true
  });
  dealershipBlip = mp.blips.new(326, worldPosition, {
    color: 2,
    dimension: 0,
    name: 'Автосалон',
    scale: 0.8,
    shortRange: true
  });
}

function setBusinessLocations(payload) {
  if (typeof payload !== 'string' || payload.length > 50000) {
    console.error('[RageRP businesses] Invalid business locations payload.');
    return;
  }

  let locations;
  try {
    locations = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP businesses] Could not parse business locations:', error);
    return;
  }

  if (!Array.isArray(locations) || locations.length > 150 ||
      !locations.every((location) => location &&
        /^biz-[a-f0-9]{16}$/.test(String(location.id || '')) &&
        typeof location.name === 'string' && location.name.length <= 48 &&
        location.position &&
        Number.isFinite(Number(location.position.x)) &&
        Number.isFinite(Number(location.position.y)) &&
        Number.isFinite(Number(location.position.z)) &&
        Math.abs(Number(location.position.x)) <= 10000 &&
        Math.abs(Number(location.position.y)) <= 10000 &&
        Math.abs(Number(location.position.z)) <= 1000 &&
        Number.isSafeInteger(location.purchasePrice) &&
        (location.ownerName === null ||
          (typeof location.ownerName === 'string' && location.ownerName.length <= 80)))) {
    console.error('[RageRP businesses] Received invalid business locations.');
    return;
  }

  businessMarkers.forEach((entry) => {
    if (entry.marker) entry.marker.destroy();
    if (entry.blip) entry.blip.destroy();
  });
  businessMarkers = [];
  businessLocations = locations.map((location) => ({
    id: location.id,
    name: location.name,
    position: {
      x: Number(location.position.x),
      y: Number(location.position.y),
      z: Number(location.position.z)
    },
    purchasePrice: location.purchasePrice,
    ownerName: location.ownerName
  }));
  businessLocations.forEach((location) => {
    const position = new mp.Vector3(
      location.position.x,
      location.position.y,
      location.position.z
    );
    const owned = Boolean(location.ownerName);
    businessMarkers.push({
      marker: mp.markers.new(1, position, 1.05, {
        bobUpAndDown: true,
        color: owned ? [93, 189, 255, 190] : [201, 243, 107, 190],
        dimension: 0,
        visible: true
      }),
      blip: mp.blips.new(52, position, {
        color: owned ? 3 : 2,
        dimension: 0,
        name: `${location.name} · ${owned ? location.ownerName : 'продажа'}`.slice(0, 64),
        scale: 0.75,
        shortRange: true
      })
    });
  });
}

function setGarageLocation(payload) {
  if (typeof payload !== 'string' || payload.length > 512) {
    console.error('[RageRP garage] Invalid garage location payload.');
    return;
  }

  let location;
  try {
    location = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP garage] Could not parse garage location:', error);
    return;
  }

  const position = location && location.position;
  const x = Number(position && position.x);
  const y = Number(position && position.y);
  const z = Number(position && position.z);
  const radius = Number(location && location.radius);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) ||
      !Number.isFinite(radius) || radius <= 0 || radius > 20) {
    console.error('[RageRP garage] Invalid garage location or interaction radius.');
    return;
  }

  if (garageMarker) garageMarker.destroy();
  if (garageBlip) garageBlip.destroy();
  garagePosition = { x, y, z };
  garageInteractionRadius = radius;
  const worldPosition = new mp.Vector3(x, y, z);
  garageMarker = mp.markers.new(1, worldPosition, 1.15, {
    bobUpAndDown: true,
    color: [93, 189, 255, 190],
    dimension: 0,
    visible: true
  });
  garageBlip = mp.blips.new(357, worldPosition, {
    color: 3,
    dimension: 0,
    name: 'Гараж',
    scale: 0.8,
    shortRange: true
  });
}

function dealershipIsNearby(maxDistance) {
  if (!dealershipPosition || !mp.players.local || mp.players.local.dimension !== 0) return false;

  const position = mp.players.local.position;
  const dx = position.x - dealershipPosition.x;
  const dy = position.y - dealershipPosition.y;
  const dz = position.z - dealershipPosition.z;
  return dx * dx + dy * dy + dz * dz <= maxDistance * maxDistance;
}

function garageIsNearby(maxDistance) {
  if (!garagePosition || !mp.players.local || mp.players.local.dimension !== 0) return false;

  const position = mp.players.local.position;
  const dx = position.x - garagePosition.x;
  const dy = position.y - garagePosition.y;
  const dz = position.z - garagePosition.z;
  return dx * dx + dy * dy + dz * dz <= maxDistance * maxDistance;
}

function nearestBusinessLocation(maxDistance) {
  if (!mp.players.local || mp.players.local.dimension !== 0) return null;
  const position = mp.players.local.position;
  const maxDistanceSquared = maxDistance * maxDistance;
  let nearest = null;
  let nearestDistance = Infinity;
  businessLocations.forEach((business) => {
    const distance = distanceSquaredBetween(position, business.position);
    if (distance <= maxDistanceSquared && distance < nearestDistance) {
      nearest = business;
      nearestDistance = distance;
    }
  });
  return nearest;
}

function businessIsNearby(maxDistance) {
  return Boolean(nearestBusinessLocation(maxDistance));
}

function clearCourierOffice() {
  if (courierOfficeMarker) courierOfficeMarker.destroy();
  if (courierOfficeBlip) courierOfficeBlip.destroy();
  courierOffice = null;
  courierOfficeMarker = null;
  courierOfficeBlip = null;
  courierOfficeInRange = false;
}

function setCourierOffice(payload) {
  if (typeof payload !== 'string' || payload.length > 500) {
    console.error('[RageRP courier] Invalid office location payload.');
    return;
  }

  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP courier] Could not parse office location:', error);
    return;
  }
  const position = state && state.position;
  const radius = Number(state && state.radius);
  if (!position ||
      ![position.x, position.y, position.z].every((value) =>
        Number.isFinite(Number(value))
      ) ||
      Math.abs(Number(position.x)) > 10000 ||
      Math.abs(Number(position.y)) > 10000 ||
      Math.abs(Number(position.z)) > 1000 ||
      !Number.isFinite(radius) || radius < 2 || radius > 30) {
    console.error('[RageRP courier] Received invalid office location.');
    return;
  }

  clearCourierOffice();
  courierOffice = {
    position: {
      x: Number(position.x),
      y: Number(position.y),
      z: Number(position.z)
    },
    radius
  };
  const worldPosition = new mp.Vector3(
    courierOffice.position.x,
    courierOffice.position.y,
    courierOffice.position.z
  );
  courierOfficeMarker = mp.markers.new(1, worldPosition, 1.25, {
    bobUpAndDown: false,
    color: [88, 160, 255, 170],
    dimension: 0,
    visible: true
  });
  courierOfficeBlip = mp.blips.new(1, worldPosition, {
    color: 3,
    dimension: 0,
    name: 'Курьерская служба',
    scale: 0.75,
    shortRange: true
  });
}

function checkCourierOfficeEntry() {
  if (!courierOffice || !mp.players.local) return;
  const player = mp.players.local;
  const isNearby = player.dimension === 0 &&
    distanceSquaredBetween(player.position, courierOffice.position) <=
      courierOffice.radius * courierOffice.radius;
  if (isNearby && !courierOfficeInRange) {
    courierOfficeInRange = true;
    mp.events.callRemote('ragerp:jobs:office:request');
  } else if (!isNearby && courierOfficeInRange) {
    courierOfficeInRange = false;
    mp.events.callRemote('ragerp:jobs:office:leave');
  }
}

function clearTruckerDepot() {
  if (truckerDepotMarker) truckerDepotMarker.destroy();
  if (truckerDepotBlip) truckerDepotBlip.destroy();
  truckerDepot = null;
  truckerDepotMarker = null;
  truckerDepotBlip = null;
  truckerDepotInRange = false;
}

function setTruckerDepot(payload) {
  if (typeof payload !== 'string' || payload.length > 500) {
    console.error('[RageRP trucker] Invalid depot location payload.');
    return;
  }
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP trucker] Could not parse depot location:', error);
    return;
  }
  const position = state && state.position;
  const radius = Number(state && state.radius);
  if (!position ||
      ![position.x, position.y, position.z].every((value) =>
        Number.isFinite(Number(value))
      ) ||
      !Number.isFinite(radius) || radius < 2 || radius > 30) {
    console.error('[RageRP trucker] Received invalid depot location.');
    return;
  }
  clearTruckerDepot();
  truckerDepot = {
    position: {
      x: Number(position.x),
      y: Number(position.y),
      z: Number(position.z)
    },
    radius
  };
  const worldPosition = new mp.Vector3(
    truckerDepot.position.x,
    truckerDepot.position.y,
    truckerDepot.position.z
  );
  truckerDepotMarker = mp.markers.new(1, worldPosition, 1.5, {
    bobUpAndDown: false,
    color: [201, 243, 107, 220],
    dimension: 0,
    visible: true
  });
  truckerDepotBlip = mp.blips.new(477, worldPosition, {
    color: 2,
    dimension: 0,
    name: 'База дальнобойщиков',
    scale: 0.75,
    shortRange: true
  });
}

function clearFishingSpot() {
  if (fishingSpotMarker) fishingSpotMarker.destroy();
  if (fishingSpotBlip) fishingSpotBlip.destroy();
  fishingSpot = null;
  fishingSpotMarker = null;
  fishingSpotBlip = null;
}

function setFishingSpot(payload) {
  if (typeof payload !== 'string' || payload.length > 500) {
    console.error('[RageRP fishing] Invalid spot location payload.');
    return;
  }
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP fishing] Could not parse spot location:', error);
    return;
  }
  const position = state && state.position;
  const radius = Number(state && state.radius);
  if (!position ||
      ![position.x, position.y, position.z].every((value) =>
        Number.isFinite(Number(value))
      ) ||
      !Number.isFinite(radius) || radius < 2 || radius > 100) {
    console.error('[RageRP fishing] Received invalid spot location.');
    return;
  }
  clearFishingSpot();
  fishingSpot = {
    position: {
      x: Number(position.x),
      y: Number(position.y),
      z: Number(position.z)
    },
    radius
  };
  const worldPosition = new mp.Vector3(
    fishingSpot.position.x,
    fishingSpot.position.y,
    fishingSpot.position.z
  );
  fishingSpotMarker = mp.markers.new(1, worldPosition, 1.5, {
    bobUpAndDown: false,
    color: [88, 160, 255, 190],
    dimension: 0,
    visible: true
  });
  fishingSpotBlip = mp.blips.new(1, worldPosition, {
    color: 3,
    dimension: 0,
    name: 'Место рыбалки',
    scale: 0.75,
    shortRange: true
  });
}

function checkTruckerDepotEntry() {
  if (!truckerDepot || !mp.players.local) return;
  const player = mp.players.local;
  const isNearby = player.dimension === 0 && !player.vehicle &&
    distanceSquaredBetween(player.position, truckerDepot.position) <=
      truckerDepot.radius * truckerDepot.radius;
  if (isNearby && !truckerDepotInRange) {
    truckerDepotInRange = true;
    mp.events.callRemote('ragerp:jobs:trucker:depot:request');
  } else if (!isNearby && truckerDepotInRange) {
    truckerDepotInRange = false;
    mp.events.callRemote('ragerp:jobs:trucker:depot:leave');
  }
}

function clearTruckerRoute() {
  if (truckerRouteMarker) truckerRouteMarker.destroy();
  if (truckerRouteBlip) truckerRouteBlip.destroy();
  truckerRoute = null;
  truckerRouteMarker = null;
  truckerRouteBlip = null;
}

function setTruckerRoute(payload) {
  let state = payload;
  if (typeof payload === 'string') {
    if (payload.length > 1000) {
      console.error('[RageRP trucker] Delivery route payload is too large.');
      return;
    }
    try {
      state = JSON.parse(payload);
    } catch (error) {
      console.error('[RageRP trucker] Could not parse delivery route:', error);
      return;
    }
  }
  clearTruckerRoute();
  if (state === null || state === undefined) return;
  if (!state || typeof state !== 'object' ||
      typeof state.orderId !== 'string' ||
      !state.position ||
      ![state.position.x, state.position.y, state.position.z].every((value) =>
        Number.isFinite(Number(value))
      ) ||
      !Number.isSafeInteger(Number(state.vehicleId)) ||
      !Number.isSafeInteger(Number(state.trailerId)) ||
      typeof state.stationName !== 'string') {
    console.error('[RageRP trucker] Received invalid delivery route.');
    return;
  }
  truckerRoute = {
    orderId: state.orderId,
    stationName: state.stationName,
    vehicleId: Number(state.vehicleId),
    trailerId: Number(state.trailerId),
    deliveryRequestAt: 0,
    position: {
      x: Number(state.position.x),
      y: Number(state.position.y),
      z: Number(state.position.z)
    }
  };
  const worldPosition = new mp.Vector3(
    truckerRoute.position.x,
    truckerRoute.position.y,
    truckerRoute.position.z
  );
  truckerRouteMarker = mp.markers.new(25, worldPosition, 4, {
    bobUpAndDown: false,
    color: [201, 243, 107, 220],
    dimension: 0,
    visible: true
  });
  truckerRouteBlip = mp.blips.new(361, worldPosition, {
    color: 2,
    dimension: 0,
    name: `Доставка топлива · ${truckerRoute.stationName}`.slice(0, 64),
    scale: 0.85,
    shortRange: false
  });
  mp.game.ui.setNewWaypoint(truckerRoute.position.x, truckerRoute.position.y);
}

function checkTruckerAutomaticDelivery() {
  const player = mp.players.local;
  if (!truckerRoute || !player || player.dimension !== 0 ||
      !player.vehicle || player.vehicle.remoteId !== truckerRoute.vehicleId ||
      Date.now() - truckerRoute.deliveryRequestAt < 2000) return;
  const trailer = mp.vehicles.atRemoteId(truckerRoute.trailerId);
  if (!trailer || trailer.dimension !== 0 ||
      distanceSquaredBetween(player.vehicle.position, truckerRoute.position) >
        truckerDeliveryTruckRadius * truckerDeliveryTruckRadius ||
      distanceSquaredBetween(trailer.position, truckerRoute.position) >
        truckerDeliveryTrailerRadius * truckerDeliveryTrailerRadius ||
      distanceSquaredBetween(trailer.position, player.vehicle.position) >
        truckerDeliveryCombinationRadius * truckerDeliveryCombinationRadius) return;
  truckerRoute.deliveryRequestAt = Date.now();
  mp.events.callRemote('ragerp:trucker:deliver');
}

function clearCourierRoute() {
  if (courierMarker) courierMarker.destroy();
  if (courierBlip) courierBlip.destroy();
  courierRoute = null;
  courierMarker = null;
  courierBlip = null;
}

function setCourierRoute(payload) {
  if (typeof payload !== 'string' || payload.length > 2000) {
    console.error('[RageRP courier] Invalid route state payload.');
    return;
  }

  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP courier] Could not parse route state:', error);
    return;
  }
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    console.error('[RageRP courier] Received malformed route state.');
    return;
  }
  if (state.active === false) {
    clearCourierRoute();
    return;
  }

  const stop = state.stop;
  const position = stop && stop.position;
  if (state.active !== true ||
      !Number.isSafeInteger(state.deliveryNumber) ||
      !Number.isSafeInteger(state.totalDeliveries) ||
      state.deliveryNumber < 1 ||
      state.deliveryNumber > state.totalDeliveries ||
      state.totalDeliveries !== 3 ||
      !Number.isSafeInteger(state.rewardPerDelivery) ||
      state.rewardPerDelivery < 1 ||
      !stop || typeof stop.id !== 'string' || stop.id.length > 40 ||
      typeof stop.name !== 'string' || stop.name.length > 80 ||
      !position ||
      ![position.x, position.y, position.z].every((value) =>
        Number.isFinite(Number(value))
      ) ||
      Math.abs(Number(position.x)) > 10000 ||
      Math.abs(Number(position.y)) > 10000 ||
      Math.abs(Number(position.z)) > 1000) {
    console.error('[RageRP courier] Received invalid delivery stop.');
    return;
  }

  clearCourierRoute();
  courierRoute = {
    deliveryNumber: state.deliveryNumber,
    totalDeliveries: state.totalDeliveries,
    rewardPerDelivery: state.rewardPerDelivery,
    stop: {
      id: stop.id,
      name: stop.name,
      position: {
        x: Number(position.x),
        y: Number(position.y),
        z: Number(position.z)
      }
    }
  };
  const worldPosition = new mp.Vector3(
    courierRoute.stop.position.x,
    courierRoute.stop.position.y,
    courierRoute.stop.position.z
  );
  courierMarker = mp.markers.new(1, worldPosition, 1.15, {
    bobUpAndDown: true,
    color: [255, 202, 71, 190],
    dimension: 0,
    visible: true
  });
  courierBlip = mp.blips.new(1, worldPosition, {
    color: 5,
    dimension: 0,
    name: `Доставка ${state.deliveryNumber}/${state.totalDeliveries}: ${stop.name}`.slice(0, 64),
    scale: 0.8,
    shortRange: false
  });
}

function courierStopIsNearby(maxDistance) {
  return Boolean(
    courierRoute &&
    mp.players.local &&
    mp.players.local.dimension === 0 &&
    distanceSquaredBetween(
      mp.players.local.position,
      courierRoute.stop.position
    ) <= maxDistance * maxDistance
  );
}

function clearMchsIncidents() {
  mchsIncidents.forEach((incident) => {
    if (incident.marker) incident.marker.destroy();
    if (incident.blip) incident.blip.destroy();
  });
  mchsIncidents.clear();
}

function setMchsIncidentState(payload) {
  if (typeof payload !== 'string' || payload.length > 20000) {
    console.error('[RageRP MCHS] Invalid incident state payload.');
    return;
  }

  let incidents;
  try {
    incidents = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP MCHS] Could not parse incident state:', error);
    return;
  }
  if (!Array.isArray(incidents) || incidents.length > 5) {
    console.error('[RageRP MCHS] Incident state has an invalid shape.');
    return;
  }

  const normalized = [];
  const ids = new Set();
  for (const incident of incidents) {
    const position = incident && incident.position;
    const valid = incident && typeof incident.id === 'string' &&
      /^[a-f0-9]{24}$/i.test(incident.id) &&
      !ids.has(incident.id) &&
      position &&
      [position.x, position.y, position.z].every((value) =>
        Number.isFinite(Number(value))
      ) &&
      Math.abs(Number(position.x)) <= 10000 &&
      Math.abs(Number(position.y)) <= 10000 &&
      Math.abs(Number(position.z)) <= 1000;
    if (!valid) {
      console.error('[RageRP MCHS] Ignored malformed incident state.');
      return;
    }

    ids.add(incident.id);
    normalized.push({
      id: incident.id,
      siteName: typeof incident.siteName === 'string'
        ? incident.siteName.slice(0, 80)
        : '',
      position: {
        x: Number(position.x),
        y: Number(position.y),
        z: Number(position.z)
      }
    });
  }

  clearMchsIncidents();
  normalized.forEach((incident) => {
    const worldPosition = new mp.Vector3(
      incident.position.x,
      incident.position.y,
      incident.position.z
    );
    incident.marker = mp.markers.new(1, worldPosition, 1.4, {
      bobUpAndDown: true,
      color: [255, 64, 64, 190],
      dimension: 0,
      visible: true
    });
    incident.blip = mp.blips.new(436, worldPosition, {
      color: 1,
      dimension: 0,
      name: incident.siteName || 'Вызов МЧС',
      scale: 0.9,
      shortRange: true
    });
    mchsIncidents.set(incident.id, incident);
  });
}

function clearMedicalIncidents() {
  medicalIncidents.forEach((incident) => {
    if (incident.marker) incident.marker.destroy();
    if (incident.blip) incident.blip.destroy();
  });
  medicalIncidents.clear();
}

function setMedicalIncidentState(payload) {
  if (typeof payload !== 'string' || payload.length > 50000) {
    console.error('[RageRP medical] Invalid incident state payload.');
    return;
  }

  let incidents;
  try {
    incidents = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP medical] Could not parse incident state:', error);
    return;
  }
  if (!Array.isArray(incidents) || incidents.length > 64) {
    console.error('[RageRP medical] Incident state has an invalid shape.');
    return;
  }

  const normalized = [];
  const ids = new Set();
  for (const incident of incidents) {
    const position = incident && incident.position;
    const valid = incident && typeof incident.id === 'string' &&
      /^[a-f0-9]{24}$/i.test(incident.id) &&
      !ids.has(incident.id) &&
      typeof incident.patientName === 'string' &&
      incident.patientName.length > 0 &&
      position &&
      [position.x, position.y, position.z].every((value) =>
        Number.isFinite(Number(value))
      ) &&
      Math.abs(Number(position.x)) <= 10000 &&
      Math.abs(Number(position.y)) <= 10000 &&
      Math.abs(Number(position.z)) <= 1000;
    if (!valid) {
      console.error('[RageRP medical] Ignored malformed incident state.');
      return;
    }

    ids.add(incident.id);
    normalized.push({
      id: incident.id,
      patientName: incident.patientName.slice(0, 80),
      position: {
        x: Number(position.x),
        y: Number(position.y),
        z: Number(position.z)
      }
    });
  }

  clearMedicalIncidents();
  normalized.forEach((incident) => {
    const worldPosition = new mp.Vector3(
      incident.position.x,
      incident.position.y,
      incident.position.z
    );
    incident.marker = mp.markers.new(1, worldPosition, 1.4, {
      bobUpAndDown: true,
      color: [72, 196, 255, 190],
      dimension: 0,
      visible: true
    });
    incident.blip = mp.blips.new(153, worldPosition, {
      color: 3,
      dimension: 0,
      name: `ЦГБ №7 · ${incident.patientName}`,
      scale: 0.9,
      shortRange: true
    });
    medicalIncidents.set(incident.id, incident);
  });
}

function setHousingState(payload) {
  if (typeof payload !== 'string' || payload.length > 2000) {
    console.error('[RageRP housing] Invalid housing state payload.');
    return;
  }
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP housing] Could not parse housing state:', error);
    return;
  }
  const position = state && state.rentalPosition;
  if (!position ||
      ![position.x, position.y, position.z].every((value) =>
        Number.isFinite(Number(value))
      ) ||
      Math.abs(Number(position.x)) > 10000 ||
      Math.abs(Number(position.y)) > 10000 ||
      Math.abs(Number(position.z)) > 1000 ||
      typeof state.inside !== 'boolean' ||
      typeof state.hasLease !== 'boolean' ||
      (state.expiresAt !== null && !Number.isSafeInteger(state.expiresAt))) {
    console.error('[RageRP housing] Received invalid housing state.');
    return;
  }

  const rentalPosition = {
    x: Number(position.x),
    y: Number(position.y),
    z: Number(position.z)
  };
  housingState = {
    rentalPosition,
    inside: state.inside,
    hasLease: state.hasLease,
    expiresAt: state.expiresAt
  };
  if (!housingMarker) {
    const worldPosition = new mp.Vector3(
      rentalPosition.x,
      rentalPosition.y,
      rentalPosition.z
    );
    housingMarker = mp.markers.new(1, worldPosition, 1.2, {
      bobUpAndDown: true,
      color: [92, 178, 255, 190],
      dimension: 0,
      visible: true
    });
    housingBlip = mp.blips.new(40, worldPosition, {
      color: 3,
      dimension: 0,
      name: 'Аренда жилья',
      scale: 0.8,
      shortRange: true
    });
  }
}

function isNearHousingRental(maxDistance) {
  return Boolean(
    housingState &&
    mp.players.local &&
    mp.players.local.dimension === 0 &&
    distanceSquaredBetween(
      mp.players.local.position,
      housingState.rentalPosition
    ) <= maxDistance * maxDistance
  );
}

function nearestMchsIncident(maxDistance) {
  if (!mp.players.local || mp.players.local.dimension !== 0) return null;
  const localPosition = mp.players.local.position;
  const maxDistanceSquared = maxDistance * maxDistance;
  let nearest = null;
  let nearestDistance = Infinity;
  mchsIncidents.forEach((incident) => {
    const distance = distanceSquaredBetween(localPosition, incident.position);
    if (distance <= maxDistanceSquared && distance < nearestDistance) {
      nearest = incident;
      nearestDistance = distance;
    }
  });
  return nearest;
}

function nearestMedicalIncident(maxDistance) {
  if (!mp.players.local || mp.players.local.dimension !== 0) return null;
  const localPosition = mp.players.local.position;
  const maxDistanceSquared = maxDistance * maxDistance;
  let nearest = null;
  let nearestDistance = Infinity;
  medicalIncidents.forEach((incident) => {
    const distance = distanceSquaredBetween(localPosition, incident.position);
    if (distance <= maxDistanceSquared && distance < nearestDistance) {
      nearest = incident;
      nearestDistance = distance;
    }
  });
  return nearest;
}

function requestDealershipOpen() {
  if (dealershipOpen || phoneOpen || inventoryOpen || factionsOpen || registrationOpen ||
      settingsOpen || hudNotificationOpen || playerInteractionOpen ||
      garageOpen || businessOpen || refuelOpen || currentPhoneCall || radioOpen) return;
  if (mp.players.local && mp.players.local.vehicle) {
    if (dashboardVehicleIsTracked(mp.players.local.vehicle)) {
      mp.events.callRemote('ragerp:vehicle:service');
    }
    return;
  }
  if (!dealershipIsNearby(dealershipInteractionRadius)) return;
  mp.events.callRemote('ragerp:dealership:request-open');
}

function distanceSquaredBetween(first, second) {
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function entityHandleUnderCameraCrosshair() {
  if (!mp.players.local) return null;

  const cameraPosition = mp.game.invokeVector3('0x14D6F5678D8F1B37');
  const cameraRotation = mp.game.cam.getGameplayCamRot(2);
  const pitch = cameraRotation.x * Math.PI / 180;
  const yaw = cameraRotation.z * Math.PI / 180;
  const distance = 30;
  const direction = new mp.Vector3(
    -Math.sin(yaw) * Math.abs(Math.cos(pitch)),
    Math.cos(yaw) * Math.abs(Math.cos(pitch)),
    Math.sin(pitch)
  );
  const rayEnd = new mp.Vector3(
    cameraPosition.x + direction.x * distance,
    cameraPosition.y + direction.y * distance,
    cameraPosition.z + direction.z * distance
  );
  const ignoredEntities = [mp.players.local];
  if (mp.players.local.vehicle) ignoredEntities.push(mp.players.local.vehicle);
  const raycast = mp.raycasting.testPointToPoint(
    cameraPosition,
    rayEnd,
    ignoredEntities,
    -1
  );
  if (!raycast || !raycast.entity) return null;

  const entityHandle = typeof raycast.entity === 'number'
    ? raycast.entity
    : raycast.entity.handle;
  return Number.isSafeInteger(entityHandle) ? entityHandle : null;
}

function getPlayerUnderCameraCrosshair(entityHandle) {
  const handle = entityHandle === undefined
    ? entityHandleUnderCameraCrosshair()
    : entityHandle;
  if (handle === null) return null;
  const target = mp.players.atHandle(handle);
  if (!target || target === mp.players.local ||
      target.dimension !== mp.players.local.dimension) return null;

  const localPosition = mp.players.local.position;
  const targetPosition = target.position;
  const dx = localPosition.x - targetPosition.x;
  const dy = localPosition.y - targetPosition.y;
  const dz = localPosition.z - targetPosition.z;
  return dx * dx + dy * dy + dz * dz <= playerInteractionRadius * playerInteractionRadius
    ? target
    : null;
}

function getVehicleUnderCameraCrosshair(entityHandle) {
  const handle = entityHandle === undefined
    ? entityHandleUnderCameraCrosshair()
    : entityHandle;
  if (handle === null) return null;
  const target = mp.vehicles.atHandle(handle);
  if (!target || target.dimension !== mp.players.local.dimension) return null;

  return distanceSquaredBetween(mp.players.local.position, target.position) <= 4.5 * 4.5
    ? target
    : null;
}

function requestPlayerInteraction() {
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      factionsOpen ||
      settingsOpen || hudNotificationOpen || playerInteractionOpen || garageOpen ||
      businessOpen || refuelOpen || currentPhoneCall) return;

  if (courierStopIsNearby(courierInteractionRadius)) {
    if (mp.players.local.vehicle) {
      mp.game.graphics.notify('Выйди из машины, чтобы передать посылку.');
    } else {
      mp.events.callRemote('ragerp:courier:deliver');
    }
    return;
  }

  if (garageIsNearby(garageInteractionRadius)) {
    mp.events.callRemote(mp.players.local.vehicle
      ? 'ragerp:garage:store'
      : 'ragerp:garage:request-open');
    return;
  }

  if (mp.players.local && mp.players.local.vehicle) {
    requestDealershipOpen();
    return;
  }

  const entityHandle = entityHandleUnderCameraCrosshair();
  const target = getPlayerUnderCameraCrosshair(entityHandle);
  if (target && typeof target.remoteId === 'number' &&
      Number.isSafeInteger(target.remoteId)) {
    openPlayerInteraction(target);
    return;
  }
  const vehicle = getVehicleUnderCameraCrosshair(entityHandle);
  if (vehicle && typeof vehicle.remoteId === 'number' &&
      Number.isSafeInteger(vehicle.remoteId)) {
    openVehicleInteraction(vehicle);
    return;
  }
  if (businessIsNearby(businessInteractionRadius)) {
    mp.events.callRemote('ragerp:business:request-open');
    return;
  }
  requestDealershipOpen();
}

function settingsBindingValues(bindings, alternateBindings) {
  const actions = Object.keys(clientSettings.bindings);
  const primary = {};
  const alternate = {};
  const usedCodes = [];
  for (let index = 0; index < actions.length; index += 1) {
    const action = actions[index];
    const storedCode = bindings && bindings[action];
    const primaryCode = storedCode === undefined
      ? clientSettings.bindings[action]
      : Number(storedCode);
    const hasAlternate = alternateBindings &&
      Object.prototype.hasOwnProperty.call(alternateBindings, action);
    const legacyPhoneAlternate = action === 'phoneUp' && bindings &&
      Object.prototype.hasOwnProperty.call(bindings, 'phoneTab');
    const storedAlternate = hasAlternate
      ? alternateBindings[action]
      : legacyPhoneAlternate
        ? bindings.phoneTab
        : clientSettings.alternateBindings[action];
    const alternateCode = storedAlternate === null || storedAlternate === undefined ||
      storedAlternate === ''
      ? null
      : Number(storedAlternate);
    if (!Number.isInteger(primaryCode) || primaryCode < 1 || primaryCode > 255 ||
        primaryCode === 0x1B ||
        (alternateCode !== null &&
          (!Number.isInteger(alternateCode) || alternateCode < 1 || alternateCode > 255 ||
            alternateCode === 0x1B))) {
      return null;
    }
    primary[action] = primaryCode;
    alternate[action] = alternateCode;
    [primaryCode, alternateCode].forEach((code) => {
      if (code === null) return;
      const conflict = usedCodes.some((used) => used.code === code &&
        !((action === 'engine' && used.action === 'quickSlot2') ||
          (action === 'quickSlot2' && used.action === 'engine')));
      if (conflict) usedCodes.push({ action, code, conflict: true });
      else usedCodes.push({ action, code, conflict: false });
    });
  }
  if (usedCodes.some((used) => used.conflict)) return null;
  return { primary, alternate };
}

function isClientKeyBound(action, keyCode) {
  return clientSettings.bindings[action] === keyCode ||
    clientSettings.alternateBindings[action] === keyCode;
}

function canUseLocalAction() {
  return !radioOpen && !registrationOpen && !settingsOpen && !adminOpen &&
    !phoneOpen && !inventoryOpen && !dealershipOpen && !businessOpen && !playerInteractionOpen &&
    !hudNotificationOpen && !medicalOpen;
}

function toggleHudVisibility() {
  if (!canUseLocalAction()) return;
  clientSettings.general.showHud = !clientSettings.general.showHud;
  setHudVisible(clientSettings.general.showHud);
  persistClientSettings();
  mp.game.graphics.notify(clientSettings.general.showHud ? 'HUD включён.' : 'HUD скрыт.');
}

function holsterWeapon() {
  if (!canUseLocalAction() || !mp.players.local) return;
  mp.game.invoke('0xADF692B254977C0C', mp.players.local.handle, 0xA2719263, true);
}

function toggleStealthMovement() {
  if (!canUseLocalAction() || !mp.players.local) return;
  if (mp.players.local.vehicle) {
    mp.game.graphics.notify('Присесть можно только вне автомобиля.');
    return;
  }
  stealthMovementEnabled = !stealthMovementEnabled;
  mp.game.invoke(
    '0x88CBB5CEB96B7BD2',
    mp.players.local.handle,
    stealthMovementEnabled,
    'DEFAULT_ACTION'
  );
}

function isChatInputAvailable() {
  return clientSettings.media.showChat &&
    !radioOpen && !registrationOpen && !settingsOpen && !dealershipOpen && !businessOpen &&
    !adminOpen && !phoneOpen && !inventoryOpen && !playerInteractionOpen &&
    !garageOpen && !factionsOpen && !hudNotificationOpen && !medicalOpen;
}

function setAdminFlyEnabled(enabled) {
  if (typeof enabled !== 'boolean') return;
  if (enabled === adminFlyEnabled) return;

  adminFlyEnabled = enabled;
  adminFlyLastUpdateAt = Date.now();
  const player = mp.players.local;
  if (enabled) {
    if (!player) return;
    adminFlyPedHandle = player.handle;
    mp.game.entity.setCollision(player.handle, false, false);
    mp.game.entity.setHasGravity(player.handle, false);
    return;
  }

  if (player) {
    mp.game.entity.setCollision(player.handle, true, true);
    mp.game.entity.setHasGravity(player.handle, true);
  }
  adminFlyPedHandle = null;
}

function updateAdminFly() {
  if (!adminFlyEnabled || !mp.players.local) return;

  const player = mp.players.local;
  if (player.handle !== adminFlyPedHandle) {
    adminFlyPedHandle = player.handle;
    mp.game.entity.setCollision(player.handle, false, false);
    mp.game.entity.setHasGravity(player.handle, false);
  }

  mp.game.controls.disableAllControlActions(0);
  if (player.vehicle || chatInputOpen || phoneOpen || inventoryOpen || factionsOpen ||
      registrationOpen || settingsOpen || adminOpen || dealershipOpen || businessOpen ||
      playerInteractionOpen || garageOpen || hudNotificationOpen || radioOpen) return;

  mp.game.controls.enableControlAction(0, 1, true);
  mp.game.controls.enableControlAction(0, 2, true);

  const now = Date.now();
  const elapsedSeconds = Math.min(Math.max((now - adminFlyLastUpdateAt) / 1000, 0), 0.05);
  adminFlyLastUpdateAt = now;
  const pressed = (control) => mp.game.controls.isDisabledControlPressed(0, control);
  const cameraRotation = mp.game.cam.getGameplayCamRot(2);
  const pitch = cameraRotation.x * Math.PI / 180;
  const yaw = cameraRotation.z * Math.PI / 180;
  const forwardX = -Math.sin(yaw) * Math.abs(Math.cos(pitch));
  const forwardY = Math.cos(yaw) * Math.abs(Math.cos(pitch));
  const forwardZ = Math.sin(pitch);
  const rightX = Math.cos(yaw);
  const rightY = Math.sin(yaw);

  let moveX = 0;
  let moveY = 0;
  let moveZ = 0;
  if (pressed(32)) {
    moveX += forwardX;
    moveY += forwardY;
    moveZ += forwardZ;
  }
  if (pressed(33)) {
    moveX -= forwardX;
    moveY -= forwardY;
    moveZ -= forwardZ;
  }
  if (pressed(34)) {
    moveX -= rightX;
    moveY -= rightY;
  }
  if (pressed(35)) {
    moveX += rightX;
    moveY += rightY;
  }
  if (pressed(22)) moveZ += 1;
  if (pressed(36)) moveZ -= 1;

  const magnitude = Math.sqrt(moveX * moveX + moveY * moveY + moveZ * moveZ);
  if (magnitude === 0) return;

  const speed = pressed(21) ? 24 : 8;
  const distance = speed * elapsedSeconds / magnitude;
  const position = player.position;
  mp.game.entity.setCoordsNoOffset(
    player.handle,
    position.x + moveX * distance,
    position.y + moveY * distance,
    position.z + moveZ * distance,
    false,
    false,
    false
  );
}

function dispatchClientKey(keyCode) {
  if (keyCode === chatInputOpenKey) {
    chatInputOpen = isChatInputAvailable();
    return;
  }
  if (chatInputOpen) {
    if (keyCode === chatInputSubmitKey || keyCode === chatInputCancelKey) {
      chatInputOpen = false;
    }
    return;
  }
  if (medicalOpen) return;
  if (factionsOpen) {
    if (keyCode === chatInputCancelKey) closeFactions(true);
    return;
  }
  if (businessOpen) {
    if (keyCode === chatInputCancelKey) closeBusiness(true);
    return;
  }

  if (keyCode === adminMenuDefaultKey || isClientKeyBound('adminMenu', keyCode)) {
    if (adminOpen) {
      closeAdmin(true);
    } else if (!radioOpen && !registrationOpen && !settingsOpen && !dealershipOpen &&
        !businessOpen &&
        !garageOpen &&
        !phoneOpen && !inventoryOpen && !playerInteractionOpen &&
        !hudNotificationOpen && !currentPhoneCall && !medicalOpen) {
      mp.events.callRemote('ragerp:admin:request-open');
    }
    return;
  }
  if (radioOpen || registrationOpen || settingsOpen || dealershipOpen || businessOpen || garageOpen ||
      factionsOpen || playerInteractionOpen || adminOpen || medicalOpen) return;

  if (isClientKeyBound('settings', keyCode)) {
    toggleSettings();
    return;
  }
  if (isClientKeyBound('interaction', keyCode)) {
    if (housingState &&
        (housingState.inside || isNearHousingRental(8))) {
      mp.events.callRemote('ragerp:home:interact');
      return;
    }
    const medicalIncident = nearestMedicalIncident(3);
    if (medicalIncident) {
      mp.events.callRemote('ragerp:medical:interact', medicalIncident.id);
      return;
    }
    const incident = nearestMchsIncident(8);
    if (incident) {
      mp.events.callRemote('ragerp:mchs:interact', incident.id);
      return;
    }
    requestPlayerInteraction();
    return;
  }
  if (isClientKeyBound('radio', keyCode)) {
    openRadioWheel();
    return;
  }
  if (isClientKeyBound('voiceTransmit', keyCode)) {
    startVoiceTransmit(keyCode);
    return;
  }
  if (isClientKeyBound('voiceToggle', keyCode)) {
    toggleVoiceChat();
    return;
  }
  if (isClientKeyBound('hudAccept', keyCode)) {
    answerHudNotification('accept');
    return;
  }
  if (isClientKeyBound('hudDecline', keyCode)) {
    answerHudNotification('decline');
    return;
  }
  if (isClientKeyBound('hudToggle', keyCode)) {
    toggleHudVisibility();
    return;
  }
  if (isClientKeyBound('holster', keyCode)) {
    holsterWeapon();
    return;
  }
  if (isClientKeyBound('crouch', keyCode)) {
    toggleStealthMovement();
    return;
  }
  if (isClientKeyBound('animationMenu', keyCode)) {
    openGeneralInteractionWheel();
    return;
  }
  if (isClientKeyBound('stopAnimation', keyCode)) {
    if (canUseLocalAction()) stopLocalAnimation();
    return;
  }
  if (isClientKeyBound('showFinger', keyCode)) {
    playLocalEmote('finger');
    return;
  }

  if (isClientKeyBound('phoneUp', keyCode)) {
    togglePhone();
    return;
  }
  if (isClientKeyBound('inventory', keyCode)) {
    toggleInventory();
    return;
  }
  if (phoneOpen || inventoryOpen || factionsOpen || playerInteractionOpen) return;
  if (isClientKeyBound('vehicleLock', keyCode)) {
    mp.events.callRemote('ragerp:vehicle:toggle-lock');
    return;
  }
  if (isClientKeyBound('engine', keyCode) &&
      mp.players.local && mp.players.local.vehicle) {
    mp.events.callRemote('ragerp:vehicle:toggle-engine');
    return;
  }

  const quickSlot = quickSlotActions.findIndex((action) =>
    isClientKeyBound(action, keyCode));
  if (quickSlot !== -1) {
    mp.events.callRemote('ragerp:inventory:quick-use', quickSlot);
  }
}

function releaseClientKey(keyCode) {
  if (isClientKeyBound('radio', keyCode)) closeRadioWheel();
  if (voiceTransmitKeysDown.delete(keyCode) && voiceTransmitKeysDown.size === 0) {
    stopVoiceTransmit();
  }
}

function updateVoiceChatMute() {
  const phoneCallActive = currentPhoneCall && currentPhoneCall.state === 'active';
  const uiOpen = radioOpen || registrationOpen || settingsOpen || adminOpen ||
    inventoryOpen || dealershipOpen || businessOpen || factionsOpen ||
    hudNotificationOpen || playerInteractionOpen ||
    (phoneOpen && !phoneCallActive);
  if (uiOpen) {
    voiceKeyPressed = false;
    voiceTransmitKeysDown.clear();
    updateHudVoiceTransmit(false);
  }
  if (!mp.voiceChat || typeof mp.voiceChat.muted !== 'boolean') return;
  mp.voiceChat.muted = !voiceChatEnabled || !voiceKeyPressed || uiOpen;
}

function toggleVoiceChat() {
  const phoneCallActive = currentPhoneCall && currentPhoneCall.state === 'active';
  if (radioOpen || registrationOpen || settingsOpen || adminOpen || inventoryOpen ||
      dealershipOpen || businessOpen || factionsOpen || hudNotificationOpen || playerInteractionOpen ||
      (phoneOpen && !phoneCallActive)) return;
  if (!mp.voiceChat || mp.voiceChat.isAllowed === false) {
    mp.game.graphics.notify('Голосовой чат недоступен. Проверь микрофон и настройки сервера.');
    return;
  }
  voiceChatEnabled = !voiceChatEnabled;
  stopVoiceTransmit();
  updateVoiceChatMute();
  mp.game.graphics.notify(voiceChatEnabled
    ? 'Голосовой чат включён. Удерживай назначенную клавишу, чтобы говорить.'
    : 'Голосовой чат выключен.');
}

function startVoiceTransmit(keyCode) {
  const phoneCallActive = currentPhoneCall && currentPhoneCall.state === 'active';
  if (!voiceChatEnabled || radioOpen || registrationOpen || settingsOpen || adminOpen ||
      inventoryOpen || dealershipOpen || businessOpen || factionsOpen ||
      hudNotificationOpen || playerInteractionOpen ||
      (phoneOpen && !phoneCallActive)) return;
  if (!mp.voiceChat || mp.voiceChat.isAllowed === false) {
    mp.game.graphics.notify('Голосовой чат недоступен. Проверь микрофон и настройки сервера.');
    return;
  }
  voiceKeyPressed = true;
  voiceTransmitKeysDown.add(keyCode);
  updateVoiceChatMute();
  updateHudVoiceTransmit(true);
}

function stopVoiceTransmit() {
  voiceKeyPressed = false;
  voiceTransmitKeysDown.clear();
  updateVoiceChatMute();
  updateHudVoiceTransmit(false);
}

function applyKeyBindings(bindings, alternateBindings) {
  const normalized = settingsBindingValues(bindings, alternateBindings);
  if (!normalized) {
    console.error('[RageRP settings] Invalid key bindings were rejected.');
    return false;
  }
  if (keyBindingsInstalled && Object.keys(normalized.primary).every((action) =>
    normalized.primary[action] === clientSettings.bindings[action] &&
    normalized.alternate[action] === clientSettings.alternateBindings[action])) {
    return true;
  }
  if (keyBindingsInstalled && typeof mp.keys.unbind !== 'function') {
    console.error('[RageRP settings] This client cannot safely rebind keys.');
    return false;
  }

  if (voiceKeyPressed &&
      (normalized.primary.voiceTransmit !== clientSettings.bindings.voiceTransmit ||
        normalized.alternate.voiceTransmit !== clientSettings.alternateBindings.voiceTransmit)) {
    stopVoiceTransmit();
  }
  if (keyBindingsInstalled) {
    activeKeyBindings.forEach((keyCode) => {
      mp.keys.unbind(keyCode, false);
      mp.keys.unbind(keyCode, true);
    });
  }
  clientSettings.bindings = normalized.primary;
  clientSettings.alternateBindings = normalized.alternate;
  activeKeyBindings = Array.from(new Set(Object.keys(normalized.primary).reduce((keys, action) => {
    keys.push(normalized.primary[action]);
    if (normalized.alternate[action] !== null) keys.push(normalized.alternate[action]);
    return keys;
  }, [adminMenuDefaultKey, chatInputOpenKey, chatInputSubmitKey, chatInputCancelKey])));
  activeKeyBindings.forEach((keyCode) => {
    mp.keys.bind(keyCode, false, () => dispatchClientKey(keyCode));
    mp.keys.bind(keyCode, true, () => releaseClientKey(keyCode));
  });
  keyBindingsInstalled = true;
  return true;
}

function applyPhonePreferences() {
  if (!phoneBrowser || !phoneOpen) return;
  const preferences = {
    scale: clientSettings.general.phoneScale,
    right: clientSettings.general.phoneRight,
    bottom: clientSettings.general.phoneBottom
  };
  phoneBrowser.execute(
    `window.ragerpPhone && window.ragerpPhone.setPreferences(${JSON.stringify(preferences)})`
  );
}

function syncMediaSettings() {
  if (mediaSettingsSyncTimer !== null) clearTimeout(mediaSettingsSyncTimer);
  mediaSettingsSyncTimer = setTimeout(() => {
    mediaSettingsSyncTimer = null;
    mp.events.callRemote('ragerp:media:settings', JSON.stringify({
      voiceMuteUnderHours: clientSettings.media.voiceMuteUnderHours,
      showCallNotifications: clientSettings.media.showCallNotifications
    }));
  }, 400);
}

function applyClientSettings(payload, fromStorage) {
  if (!settingsOpen && fromStorage !== true) return;
  if (typeof payload !== 'string' || payload.length > 4096) return;
  let settings;
  try {
    settings = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP settings] Could not parse settings:', error);
    return;
  }
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    console.error('[RageRP settings] Received invalid settings.');
    return;
  }

  const general = settings.general;
  const graphics = settings.graphics;
  const combat = settings.combat;
  if (!general || !graphics || !combat || !settings.bindings) {
    console.error('[RageRP settings] Settings are missing required sections.');
    return;
  }
  if (typeof general.showHud === 'boolean' &&
      (!settingsOpen || settingsBrowserReady)) {
    clientSettings.general.showHud = general.showHud;
  }
  if (typeof general.showRadar === 'boolean') clientSettings.general.showRadar = general.showRadar;
  if (typeof general.hudOpacity === 'number' && Number.isFinite(general.hudOpacity)) {
    clientSettings.general.hudOpacity = Math.max(20, Math.min(100, general.hudOpacity));
  }
  if (typeof general.nametagDistance === 'number' && Number.isFinite(general.nametagDistance)) {
    clientSettings.general.nametagDistance = Math.max(50, Math.min(170, general.nametagDistance));
  }
  ['phoneScale', 'phoneRight', 'phoneBottom'].forEach((key) => {
    if (typeof general[key] === 'number' && Number.isFinite(general[key])) {
      const bounds = key === 'phoneScale' ? [75, 130] : [0, 15];
      clientSettings.general[key] = Math.max(bounds[0], Math.min(bounds[1], general[key]));
    }
  });
  if (typeof graphics.lodScale === 'number' && Number.isFinite(graphics.lodScale)) {
    clientSettings.graphics.lodScale = Math.max(50, Math.min(150, graphics.lodScale));
  }
  if (typeof combat.showCrosshair === 'boolean') {
    clientSettings.combat.showCrosshair = combat.showCrosshair;
  }
  if (typeof combat.showAmmo === 'boolean') clientSettings.combat.showAmmo = combat.showAmmo;
  if (typeof combat.crosshairScale === 'number' && Number.isFinite(combat.crosshairScale)) {
    clientSettings.combat.crosshairScale = Math.max(60, Math.min(150, combat.crosshairScale));
  }
  if (typeof combat.crosshairColor === 'string' &&
      /^#[0-9a-f]{6}$/i.test(combat.crosshairColor)) {
    clientSettings.combat.crosshairColor = combat.crosshairColor;
  }
  if (settings.media) {
    if (typeof settings.media.voiceMuteUnderHours === 'number' &&
        Number.isFinite(settings.media.voiceMuteUnderHours)) {
      clientSettings.media.voiceMuteUnderHours = Math.round(Math.max(
        0,
        Math.min(200, settings.media.voiceMuteUnderHours)
      ));
    }
    if (typeof settings.media.radioVolume === 'number' &&
        Number.isFinite(settings.media.radioVolume)) {
      clientSettings.media.radioVolume = Math.max(0, Math.min(100, settings.media.radioVolume));
    }
    ['showCallNotifications', 'callNotificationSound', 'showChat'].forEach((key) => {
      if (typeof settings.media[key] === 'boolean') {
        clientSettings.media[key] = settings.media[key];
      }
    });
  }
  executeRadio('setVolume', clientSettings.media.radioVolume / 100);
  applyKeyBindings(settings.bindings, settings.alternateBindings);
  syncMediaSettings();

  if (hudBrowser) {
    executeHud('setOpacity', clientSettings.general.hudOpacity / 100);
    updateHudCombatOptions();
    executeHud('setNotificationKeys', {
      accept: clientSettings.bindings.hudAccept,
      acceptAlternate: clientSettings.alternateBindings.hudAccept,
      decline: clientSettings.bindings.hudDecline,
      declineAlternate: clientSettings.alternateBindings.hudDecline
    });
    updateHudVoiceTransmit(voiceKeyPressed);
  }
  applyPhonePreferences();
  setHudVisible(hudVisible);
  if (!phoneOpen && !inventoryOpen && !businessOpen && !registrationOpen && !settingsOpen) {
    mp.game.ui.displayRadar(clientSettings.general.showRadar);
    mp.gui.chat.show(clientSettings.media.showChat);
  }
  if (fromStorage !== true) persistClientSettings();
}

function persistClientSettings(immediate) {
  if (!mp.storage || !mp.storage.data || typeof mp.storage.flush !== 'function') {
    console.error('[RageRP settings] Local client storage is unavailable.');
    return;
  }
  try {
    mp.storage.data.ragerpSettings = JSON.stringify(clientSettings);
    if (settingsStorageFlushTimer !== null) {
      clearTimeout(settingsStorageFlushTimer);
      settingsStorageFlushTimer = null;
    }

    const flush = () => {
      settingsStorageFlushTimer = null;
      try {
        mp.storage.flush();
      } catch (error) {
        console.error('[RageRP settings] Could not flush local client storage:', error);
      }
    };
    if (immediate === true) flush();
    else settingsStorageFlushTimer = setTimeout(flush, 500);
  } catch (error) {
    console.error('[RageRP settings] Could not store local client settings:', error);
  }
}

function restoreClientSettings() {
  if (!mp.storage || !mp.storage.data) return;
  try {
    const stored = mp.storage.data.ragerpSettings;
    if (stored === undefined || stored === null) return;
    const payload = typeof stored === 'string' ? stored : JSON.stringify(stored);
    applyClientSettings(payload, true);
  } catch (error) {
    console.error('[RageRP settings] Could not restore local client settings:', error);
  }
}

function openAdmin(payload) {
  if (playerInteractionOpen) closePlayerInteraction();
  if (garageOpen) closeGarage(true);
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || dealershipOpen ||
      marketplaceOpen ||
      factionsOpen || businessOpen ||
      settingsOpen || adminOpen || hudNotificationOpen || currentPhoneCall) return;
  let bootstrap = payload;
  if (typeof payload === 'string') {
    if (payload.length > 256 * 1024) {
      console.error('[RageRP admin] Admin menu state is too large.');
      return;
    }
    try {
      bootstrap = JSON.parse(payload);
    } catch (error) {
      console.error('[RageRP admin] Could not parse admin menu state:', error);
      return;
    }
  }
  adminBootstrap = bootstrap;
  adminBrowser = mp.browsers.new('package://ragerp/admin/index.html');
  adminOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
  if (mp.players.local) mp.players.local.freezePosition(true);
}

function closeAdmin(notifyServer) {
  if (adminBrowser) {
    adminBrowser.destroy();
    adminBrowser = null;
  }
  adminOpen = false;
  adminBootstrap = null;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  if (mp.players.local) mp.players.local.freezePosition(false);
  if (hudBrowser) setHudVisible(true);
  if (notifyServer !== false) mp.events.callRemote('ragerp:admin:close');
}

function executeAdmin(method, payload) {
  if (!adminBrowser || !adminOpen) return;
  adminBrowser.execute(
    `window.ragerpAdmin && window.ragerpAdmin.${method}(${JSON.stringify(payload)})`
  );
}

function openSettings() {
  if (radioOpen || registrationOpen || phoneOpen || inventoryOpen || factionsOpen ||
      marketplaceOpen ||
      hudNotificationOpen || settingsOpen || playerInteractionOpen || garageOpen) return;

  settingsBrowserReady = false;
  settingsBrowser = mp.browsers.new(
    'package://ragerp/settings/index.html?v=20261129-1'
  );
  settingsOpen = true;
  setHudVisible(false);
  mp.gui.cursor.show(true, true);
  mp.gui.chat.show(false);
  updateVoiceChatMute();
  mp.game.ui.displayHud(false);
  mp.game.ui.displayRadar(false);
  if (mp.players.local) mp.players.local.freezePosition(true);
}

function closeSettings() {
  if (settingsBrowser) {
    settingsBrowser.destroy();
    settingsBrowser = null;
  }
  settingsBrowserReady = false;

  if (mp.players.local) mp.players.local.freezePosition(false);
  settingsOpen = false;
  settingsCloseInputLockUntil = Date.now() + 250;
  mp.gui.cursor.show(false, false);
  mp.gui.chat.show(clientSettings.media.showChat);
  updateVoiceChatMute();
  mp.game.ui.displayHud(true);
  mp.game.ui.displayRadar(clientSettings.general.showRadar);
  persistClientSettings(true);
  if (hudBrowser) setHudVisible(true);
  updateHudCombatOptions();
  setTimeout(() => {
    if (!settingsOpen) updateHudCombatOptions();
  }, 250);
  setTimeout(() => {
    if (!radioOpen && !registrationOpen && !phoneOpen && !inventoryOpen && !businessOpen &&
        !dealershipOpen && !settingsOpen && !adminOpen && !hudNotificationOpen &&
        !playerInteractionOpen && !currentPhoneCall) {
      mp.gui.cursor.show(false, false);
    }
  }, 0);
}

mp.nametags.enabled = false;

function togglePhone() {
  if (chatInputOpen) return;
  if (radioOpen || registrationOpen || inventoryOpen || dealershipOpen || businessOpen || factionsOpen || playerInteractionOpen ||
      settingsOpen || hudNotificationOpen) return;
  if (phoneOpen) {
    closePhone(true);
    return;
  }
  mp.events.callRemote('ragerp:phone:request-open');
}

function toggleInventory() {
  if (chatInputOpen) return;
  if (radioOpen || registrationOpen || phoneOpen || dealershipOpen || businessOpen || factionsOpen || playerInteractionOpen ||
      settingsOpen || hudNotificationOpen) return;
  if (inventoryOpen) {
    closeInventory(true);
    return;
  }
  mp.events.callRemote('ragerp:inventory:request-open');
}

function toggleSettings() {
  if (radioOpen || dealershipOpen || businessOpen || factionsOpen || playerInteractionOpen) return;
  if (settingsOpen) {
    closeSettings();
    return;
  }
  openSettings();
}

restoreClientSettings();
applyKeyBindings(clientSettings.bindings, clientSettings.alternateBindings);
updateVoiceChatMute();
mp.keys.bind(0x1B, false, () => {
  if (playerInteractionOpen) closePlayerInteraction();
  if (garageOpen) closeGarage(true);
  if (businessOpen) closeBusiness(true);
  if (refuelOpen) closeRefuel(true);
});
mp.keys.bind(0xDB, false, () => requestDashboardSignal('left'));
mp.keys.bind(0xDD, false, () => requestDashboardSignal('right'));
mp.keys.bind(0xDC, false, () => requestDashboardSignal('hazards'));
mp.keys.bind(0x51, false, openRadioWheel);
mp.keys.bind(0x51, true, closeRadioWheel);

mp.keys.bind(0x59, false, () => answerHudNotification('accept'));
mp.keys.bind(0x4E, false, () => answerHudNotification('decline'));

mp.events.add('ragerp:registration:show', (staticId) => {
  if (registrationOpen) return;
  if (radioOpen) closeRadioWheel();
  if (playerInteractionOpen) closePlayerInteraction();

  registrationStaticId = String(staticId || '');
  registrationBrowser = mp.browsers.new('package://ragerp/registration/index.html');
  registrationOpen = true;
  setHudVisible(false);
  setRegistrationControls(true);
  setRegistrationCamera(true);
});

mp.events.add('browserDomReady', (browser) => {
  if (browser === factionsBrowser) {
    factionsBrowserReady = true;
    executeFactions('setState', factionsBootstrap);
  } else if (browser === playerInteractionBrowser) {
    playerInteractionBrowserReady = true;
    if (playerInteractionTargetType === 'general') {
      executePlayerInteraction(
        'setGeneralMode',
        Boolean(mp.players.local && !mp.players.local.vehicle)
      );
    } else if (playerInteractionTargetType === 'vehicle') {
      executePlayerInteraction('setVehicleMode', playerInteractionTargetName);
    } else {
      executePlayerInteraction('setPlayerMode', playerInteractionTargetName);
    }
  } else if (browser === garageBrowser) {
    garageBrowserReady = true;
    executeGarage('setState', garageBootstrap);
  } else if (browser === radioBrowser) {
    radioBrowserReady = true;
    executeRadio('setVisible', radioOpen);
    executeRadio('setInVehicle', Boolean(mp.players.local && mp.players.local.vehicle));
    executeRadio('setActiveStation', currentRadioStationId);
    executeRadio('setVolume', clientSettings.media.radioVolume / 100);
  } else if (browser === adminBrowser) {
    adminBrowser.active = true;
    mp.gui.cursor.show(true, true);
    mp.gui.chat.show(false);
    executeAdmin('setState', adminBootstrap);
  } else if (browser === registrationBrowser) {
    syncRegistrationBrowser();
  } else if (browser === phoneBrowser) {
    phoneBrowserReady = true;
    executePhone('setBootstrap', phoneBootstrap);
    if (queuedPassportShareRequest !== undefined) {
      executePhone('setPassportShareRequest', queuedPassportShareRequest);
      queuedPassportShareRequest = undefined;
    }
    if (queuedPlayerInteractionRequest !== undefined) {
      executePhone('setPlayerInteractionRequest', queuedPlayerInteractionRequest);
      queuedPlayerInteractionRequest = undefined;
    }
    if (queuedIdentityCard !== undefined) {
      executePhone('showIdentityCard', queuedIdentityCard);
      queuedIdentityCard = undefined;
    }
    if (queuedJobOffer !== undefined) {
      executePhone('showJobOffer', queuedJobOffer);
      queuedJobOffer = undefined;
    }
    applyPhonePreferences();
  } else if (browser === inventoryBrowser) {
    executeInventory('setBootstrap', inventoryBootstrap);
  } else if (browser === businessBrowser) {
    businessBrowserReady = true;
    executeBusiness('setState', businessBootstrap);
  } else if (browser === refuelBrowser) {
    refuelBrowserReady = true;
    executeRefuel('setState', refuelBootstrap);
  } else if (browser === dealershipBrowser) {
    executeDealership('setCatalog', dealershipBootstrap);
  } else if (browser === settingsBrowser) {
    settingsBrowserReady = true;
    settingsBrowser.execute(
      `window.ragerpSettings && window.ragerpSettings.syncHudPreference(${JSON.stringify(clientSettings.general.showHud)})`
    );
    settingsBrowser.execute('window.ragerpSettings && window.ragerpSettings.focus()');
  } else if (browser === callBrowser) {
    callBrowserReady = true;
    if (currentPhoneCall) executePhoneCall(currentPhoneCall);
  } else if (browser === hudBrowser) {
    hudBrowserReady = true;
    executeHud('setBootstrap', hudBootstrap);
    setHudVisible(hudVisible);
    executeHud('setOpacity', clientSettings.general.hudOpacity / 100);
    updateHudCombatOptions();
    executeHud('setNotificationKeys', {
      accept: clientSettings.bindings.hudAccept,
      acceptAlternate: clientSettings.alternateBindings.hudAccept,
      decline: clientSettings.bindings.hudDecline,
      declineAlternate: clientSettings.alternateBindings.hudDecline
    });
    updateHudVoiceTransmit(voiceKeyPressed);
    if (hudNotificationPayload) {
      executeHud('showNotification', hudNotificationPayload);
    }
  } else if (browser === dashboardBrowser) {
    dashboardBrowserReady = true;
    executeDashboard('setVisible', dashboardVisible);
    syncVehicleDashboard();
  }
});

mp.events.add('ragerp:settings:apply', applyClientSettings);

mp.events.add('ragerp:settings:close-request', () => {
  if (settingsOpen) closeSettings();
});

mp.events.add('ragerp:admin:open', (payload) => {
  openAdmin(payload);
});

mp.events.add('ragerp:admin:fly', setAdminFlyEnabled);

mp.events.add('ragerp:admin:close', () => {
  if (adminOpen) closeAdmin(true);
});

mp.events.add('ragerp:admin:logs', (payload) => {
  mp.events.callRemote('ragerp:admin:logs', typeof payload === 'string'
    ? payload
    : JSON.stringify(payload));
});

mp.events.add('ragerp:admin:logs-response', (payload) => {
  executeAdmin('setLogs', payload);
});

mp.events.add('ragerp:admin:vehicles-state', (payload) => {
  executeAdmin('setVehicles', payload);
});

mp.events.add('ragerp:admin:action', (payload) => {
  mp.events.callRemote('ragerp:admin:action', typeof payload === 'string'
    ? payload
    : JSON.stringify(payload));
});

mp.events.add('ragerp:admin:player-info', (payload) => {
  executeAdmin('setPlayerInfo', payload);
});

mp.events.add('ragerp:hud:show', (payload) => {
  openHud(payload);
});

mp.events.add('ragerp:hud:update', (payload) => {
  if (typeof payload !== 'string' || payload.length > 2048) return;
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP HUD] Could not parse the HUD update:', error);
    return;
  }
  if (!state || typeof state !== 'object' || Array.isArray(state)) return;
  mergeHudState(state);
  executeHud('update', state);
});

mp.events.add('ragerp:hud:notification', (payload) => {
  if (typeof payload !== 'string' || payload.length > 2048) return;
  let notification;
  try {
    notification = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP HUD] Could not parse the HUD notification:', error);
    return;
  }
  if (!notification || typeof notification !== 'object' ||
      typeof notification.id !== 'string' ||
      typeof notification.message !== 'string') return;

  if (radioOpen) closeRadioWheel();
  if (playerInteractionOpen) closePlayerInteraction();
  if (businessOpen) closeBusiness(true);
  if (!hudBrowser) openHud({});
  hudNotificationPayload = notification;
  hudNotificationId = notification.id;
  hudNotificationOpen = true;
  updateVoiceChatMute();
  if (inventoryOpen || dealershipOpen || businessOpen) return;
  mp.gui.cursor.show(true, true);
  executeHud('showNotification', notification);
});

mp.events.add('ragerp:hud:answer', (answer) => {
  if (answer === 'accept' || answer === 'decline') answerHudNotification(answer);
});

mp.events.add('ragerp:vehicle:fuel:update', (vehicleIdValue, payload) => {
  const vehicleId = Number(vehicleIdValue);
  if (!Number.isInteger(vehicleId) || typeof payload !== 'string' || payload.length > 256) return;
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP dashboard] Could not parse fuel state:', error);
    return;
  }
  if (!state || typeof state !== 'object' ||
      typeof state.fuel !== 'number' || !Number.isFinite(state.fuel) ||
      state.fuel < 0 || state.fuel > 100 ||
      typeof state.odometerKm !== 'number' || !Number.isFinite(state.odometerKm) ||
      state.odometerKm < 0 ||
      typeof state.dirtLevel !== 'number' || !Number.isFinite(state.dirtLevel) ||
      state.dirtLevel < 0 || state.dirtLevel > 15 ||
      typeof state.engineOn !== 'boolean' ||
      !DashboardLogic.isSupportedVehicleModel(state.model)) return;
  dashboardFuelStates.set(vehicleId, state);
  const vehicle = mp.players.local && mp.players.local.vehicle;
  if (dashboardVehicleRemoteId(vehicle) === vehicleId) {
    applyVehicleDirtLevel(vehicle, state.dirtLevel);
  }
});

mp.events.add('ragerp:vehicle:dirt:update', (vehicleIdValue, dirtLevelValue) => {
  const vehicleId = Number(vehicleIdValue);
  const dirtLevel = Number(dirtLevelValue);
  if (!Number.isInteger(vehicleId) || !Number.isFinite(dirtLevel) ||
      dirtLevel < 0 || dirtLevel > 15 ||
      !mp.vehicles || typeof mp.vehicles.atRemoteId !== 'function') return;
  const vehicle = mp.vehicles.atRemoteId(vehicleId);
  if (vehicle) applyVehicleDirtLevel(vehicle, dirtLevel);
  const fuelState = dashboardFuelStates.get(vehicleId);
  if (fuelState) fuelState.dirtLevel = dirtLevel;
});

mp.events.add('ragerp:vehicle:signals:update', (vehicleIdValue, payload) => {
  const vehicleId = Number(vehicleIdValue);
  if (!Number.isInteger(vehicleId) || typeof payload !== 'string' || payload.length > 128) return;
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP dashboard] Could not parse indicator state:', error);
    return;
  }
  if (!state || typeof state !== 'object' ||
      typeof state.left !== 'boolean' || typeof state.right !== 'boolean' ||
      typeof state.hazards !== 'boolean') return;

  dashboardSignalStates.set(vehicleId, state);
  if (dashboardSignalStates.size > 128) {
    const oldestVehicleId = dashboardSignalStates.keys().next().value;
    dashboardSignalStates.delete(oldestVehicleId);
  }
  if (!mp.vehicles || typeof mp.vehicles.atRemoteId !== 'function') return;
  const vehicle = mp.vehicles.atRemoteId(vehicleId);
  if (vehicle) applyVehicleSignalState(vehicle, state);
});

mp.events.add('ragerp:dashboard:signal', (signal) => {
  if (['left', 'right', 'hazards'].includes(signal)) requestDashboardSignal(signal);
});

mp.events.add('ragerp:registration:request-drawables', () => {
  if (!registrationBrowser || !registrationOpen) return;
  setTimeout(syncRegistrationBrowser, 250);
});

mp.events.add('ragerp:registration:refresh-drawables', () => {
  if (!registrationBrowser || !registrationOpen) return;
  setTimeout(syncRegistrationBrowser, 250);
});

mp.events.add('ragerp:registration:submit', (payload) => {
  if (!registrationOpen || typeof payload !== 'string') return;

  mp.events.callRemote('ragerp:registration:submit', payload);
});

mp.events.add('ragerp:registration:preview', (payload) => {
  if (!registrationOpen || typeof payload !== 'string') return;

  mp.events.callRemote('ragerp:registration:preview', payload);
});

mp.events.add('ragerp:registration:rotate', (direction) => {
  if (!registrationOpen) return;
  mp.events.callRemote('ragerp:registration:rotate', Number(direction));
});

mp.events.add('ragerp:registration:feedback', (text) => {
  if (!registrationBrowser) return;

  registrationBrowser.execute(
    `window.ragerpRegistration && window.ragerpRegistration.setFeedback(${JSON.stringify(String(text))})`
  );
});

mp.events.add('ragerp:registration:success', () => {
  closeRegistration();
});

mp.events.add('ragerp:phone:open', (payload) => {
  openPhone(payload);
});

mp.events.add('ragerp:phone:job-offer', (payload) => {
  if (!phoneOpen) {
    openPhone(payload);
  } else if (phoneBrowserReady) {
    executePhone('showJobOffer', payload);
  } else {
    queuedJobOffer = payload;
  }
});

mp.events.add('ragerp:phone:passport:request', (payload) => {
  let request = null;
  try {
    request = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch (error) {
    console.error('[RageRP phone] Could not parse PTS share request:', error);
    return;
  }
  if (!request || typeof request !== 'object') {
    if (phoneOpen) {
      if (phoneBrowserReady) executePhone('setPassportShareRequest', null);
      else queuedPassportShareRequest = null;
    }
    return;
  }
  if (!phoneOpen) {
    if (playerInteractionOpen) closePlayerInteraction();
    mp.events.callRemote('ragerp:phone:request-open');
  } else if (phoneBrowserReady) {
    executePhone('setPassportShareRequest', request);
  } else {
    queuedPassportShareRequest = request;
  }
});

mp.events.add('ragerp:phone:player-interaction:request', (payload) => {
  let request = null;
  try {
    request = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch (error) {
    console.error('[RageRP phone] Could not parse player interaction request:', error);
    return;
  }
  if (!request || typeof request !== 'object') {
    if (phoneOpen && phoneBrowserReady) {
      executePhone('setPlayerInteractionRequest', null);
    } else {
      queuedPlayerInteractionRequest = null;
    }
    return;
  }
  if (!phoneOpen) {
    if (playerInteractionOpen) closePlayerInteraction();
    mp.events.callRemote('ragerp:phone:request-open');
  } else if (phoneBrowserReady) {
    executePhone('setPlayerInteractionRequest', request);
  } else {
    queuedPlayerInteractionRequest = request;
  }
});

mp.events.add('ragerp:phone:identity-card', (payload) => {
  let identity = null;
  try {
    identity = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch (error) {
    console.error('[RageRP phone] Could not parse shared identity card:', error);
    return;
  }
  if (!identity || typeof identity !== 'object') return;
  if (!phoneOpen) {
    queuedIdentityCard = identity;
    mp.events.callRemote('ragerp:phone:request-open');
  } else if (phoneBrowserReady) {
    executePhone('showIdentityCard', identity);
  } else {
    queuedIdentityCard = identity;
  }
});

mp.events.add('ragerp:phone:update', (payload) => {
  executePhone('update', payload);
});

mp.events.add('ragerp:phone:notice', (text) => {
  executePhone('setNotice', String(text || ''));
});

mp.events.add('ragerp:phone:call:state', (payload) => {
  let state;
  try {
    state = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch (error) {
    console.error('[RageRP phone] Could not parse call state:', error);
    return;
  }
  showPhoneCallUi(state);
});

mp.events.add('entityStreamIn', (entity) => {
  updatePhoneCallVoiceTarget();
  const vehicleId = dashboardVehicleRemoteId(entity);
  if (vehicleId === null || !mp.vehicles ||
      typeof mp.vehicles.atRemoteId !== 'function') return;
  const vehicle = mp.vehicles.atRemoteId(vehicleId);
  if (!vehicle || vehicle !== entity) return;
  if (dashboardModelSupported(vehicle)) {
    mp.events.callRemote('ragerp:vehicle:stats:request', vehicleId);
    const fuelState = dashboardFuelStates.get(vehicleId);
    if (fuelState) applyVehicleDirtLevel(vehicle, fuelState.dirtLevel);
  }
  const signalState = dashboardSignalStates.get(vehicleId);
  if (signalState) applyVehicleSignalState(vehicle, signalState);
});

mp.events.add('ragerp:phone:call:answer-request', (callId, accepted) => {
  if (typeof callId !== 'string' || typeof accepted !== 'boolean') return;
  mp.events.callRemote('ragerp:phone:call:answer', callId, accepted);
});

mp.events.add('ragerp:phone:call:end-request', () => {
  mp.events.callRemote('ragerp:phone:call:end');
});

mp.events.add('ragerp:phone:close', () => {
  if (phoneOpen) closePhone(false);
});

mp.events.add('ragerp:phone:close-request', () => {
  if (phoneOpen) closePhone(true);
});

mp.events.add('ragerp:factions:open', (payload) => {
  openFactions(payload);
});

mp.events.add('ragerp:factions:update', (payload) => {
  if (!factionsOpen) return;
  factionsBootstrap = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  executeFactions('setState', factionsBootstrap);
});

mp.events.add('ragerp:factions:notice', (text) => {
  if (factionsOpen) executeFactions('showNotice', String(text || ''));
  else mp.game.graphics.notify(String(text || ''));
});

mp.events.add('ragerp:factions:close', () => {
  closeFactions(false);
});

mp.events.add('ragerp:factions:close-request', () => {
  closeFactions(true);
});

mp.events.add('ragerp:factions:action', (action, payload) => {
  if (!factionsOpen || typeof action !== 'string') return;
  if (action === 'close') {
    closeFactions(true);
    return;
  }
  if (typeof payload !== 'string') {
    console.error('[RageRP factions] Received invalid panel action payload.');
    return;
  }
  mp.events.callRemote('ragerp:factions:action', action, payload);
});

mp.events.add('ragerp:player-interaction:close-request', () => {
  closePlayerInteraction();
});

mp.events.add('ragerp:player-interaction:action', (action, payload) => {
  if (!playerInteractionOpen || typeof action !== 'string') return;
  const targetId = playerInteractionTargetId;
  const targetType = playerInteractionTargetType;
  if (targetType === 'general') {
    const emoteMatch = /^emote:(wave|salute|point|finger)$/.exec(action);
    const quickSlotMatch = /^quick-slot:([0-3])$/.exec(action);
    if (!emoteMatch && !quickSlotMatch) {
      console.error('[RageRP radial menu] Received an invalid general action.');
      return;
    }

    closePlayerInteraction();
    if (emoteMatch) {
      handleEmoteSelection(emoteMatch[1]);
    } else {
      mp.events.callRemote(
        'ragerp:inventory:quick-use',
        Number(quickSlotMatch[1])
      );
    }
    return;
  }

  if (!Number.isSafeInteger(targetId)) {
    closePlayerInteraction();
    return;
  }
  if (targetType === 'player' && action === 'cash-transfer') {
    const amount = Number(payload);
    closePlayerInteraction();
    if (!Number.isSafeInteger(amount) || amount < 1) {
      mp.game.graphics.notify('Укажи корректную сумму наличных.');
      return;
    }
    mp.events.callRemote('ragerp:player-interaction:cash-request', targetId, amount);
    return;
  }
  if (targetType === 'player' && action === 'faction-invite') {
    closePlayerInteraction();
    if (payload !== 'faction' && payload !== 'organization') {
      console.error('[RageRP radial menu] Received an invalid invitation scope.');
      return;
    }
    mp.events.callRemote(
      'ragerp:player-interaction:faction-invite',
      targetId,
      payload
    );
    return;
  }

  closePlayerInteraction();
  if (targetType === 'player' && action === 'vehicle-passport') {
    mp.events.callRemote('ragerp:vehicle-passport:share-to', targetId);
    return;
  }
  if (targetType === 'player' && action === 'medical-treat') {
    mp.events.callRemote('ragerp:medical:treat', targetId);
    return;
  }
  if (targetType === 'player' && action === 'identity-card') {
    mp.events.callRemote('ragerp:player-interaction:identity-request', targetId);
    return;
  }
  if (targetType === 'player' &&
      ['police-detain', 'police-cuffs', 'police-search'].includes(action)) {
    const policeAction = action === 'police-detain'
      ? 'detain'
      : action === 'police-cuffs'
        ? 'cuffs'
        : 'search';
    mp.events.callRemote('ragerp:police:interact', policeAction, targetId);
    return;
  }
  if (targetType === 'vehicle' &&
      ['trunk', 'hood', 'lock', 'lockpick'].includes(action)) {
    mp.events.callRemote('ragerp:vehicle:interaction', action, targetId);
  }
});

mp.events.add('ragerp:vehicle:lock-animation', playVehicleLockAnimation);

mp.events.add('ragerp:vehicle:door', (remoteId, doorIndex, open) => {
  if (!Number.isSafeInteger(remoteId) || !Number.isInteger(doorIndex) ||
      ![4, 5].includes(doorIndex) || typeof open !== 'boolean') return;
  const vehicle = mp.vehicles.at(remoteId);
  if (!vehicle) return;
  if (open) {
    mp.game.vehicle.setVehicleDoorOpen(vehicle.handle, doorIndex, false, false);
  } else {
    mp.game.vehicle.setVehicleDoorShut(vehicle.handle, doorIndex, false);
  }
});

mp.events.add('ragerp:phone:action', (action, payload) => {
  if (!phoneOpen || typeof action !== 'string' || typeof payload !== 'string') return;
  if (payload.length > 4096) return;
  mp.events.callRemote('ragerp:phone:action', action, payload);
});

mp.events.add('ragerp:inventory:open', (payload) => {
  openInventory(payload);
});

mp.events.add('ragerp:inventory:update', (payload) => {
  executeInventory('update', payload);
});

mp.events.add('ragerp:inventory:notice', (text) => {
  executeInventory('setNotice', String(text || ''));
});

mp.events.add('ragerp:inventory:close-request', () => {
  if (inventoryOpen) closeInventory(true);
});

mp.events.add('ragerp:inventory:close', () => {
  if (inventoryOpen) closeInventory(false);
});

mp.events.add('ragerp:inventory:action', (action, payload) => {
  if (!inventoryOpen || typeof action !== 'string' || typeof payload !== 'string' ||
      payload.length > 512) return;
  mp.events.callRemote('ragerp:inventory:action', action, payload);
});

mp.events.add('ragerp:medical:incidents', setMedicalIncidentState);
mp.events.add('playerDeath', () => {
  mp.events.callRemote('ragerp:medical:death');
});
mp.events.add('ragerp:medical:downed', (payload) => {
  const state = parseMedicalPayload(payload, 'downed');
  if (!state || typeof state.name !== 'string' ||
      !Number.isFinite(Number(state.remainingMs))) return;
  openMedicalUi('downed', state);
});
mp.events.add('ragerp:medical:downed-state', (payload) => {
  const state = parseMedicalPayload(payload, 'downed state');
  if (!state || !Number.isFinite(Number(state.remainingMs))) return;
  medicalPayload = Object.assign({}, medicalPayload || {}, state);
  executeMedical('updateDownedState', state);
});
mp.events.add('ragerp:medical:defib:start', (payload) => {
  const state = parseMedicalPayload(payload, 'defibrillator');
  if (!state || typeof state.incidentId !== 'string' ||
      !/^[a-f0-9]{24}$/i.test(state.incidentId) ||
      !Number.isFinite(Number(state.delayMs)) ||
      !Number.isFinite(Number(state.windowMs))) return;
  openMedicalUi('defib', state);
});
mp.events.add('ragerp:medical:defib:result', (payload) => {
  const state = parseMedicalPayload(payload, 'defibrillator result');
  if (!state) return;
  if (state.success !== true) {
    mp.game.graphics.notify(String(state.message || 'Реанимация не удалась.'));
    if (medicalOpen) closeMedicalUi();
    return;
  }
  executeMedical('showResult', state);
});
mp.events.add('ragerp:medical:close', () => {
  if (medicalOpen) closeMedicalUi();
});
mp.events.add('ragerp:medical:ui-ready', () => {
  if (!medicalOpen || !medicalBrowser) return;
  medicalBrowserReady = true;
  executeMedical(medicalMode === 'downed' ? 'showDowned' : 'showDefib', medicalPayload);
});
mp.events.add('ragerp:medical:action', (action) => {
  if (!medicalOpen || medicalMode !== 'downed' ||
      !['call-ambulance', 'hospital', 'use-adrenaline'].includes(action)) return;
  mp.events.callRemote('ragerp:medical:downed-action', action);
});
mp.events.add('ragerp:medical:defib:shock', (incidentId) => {
  if (!medicalOpen || medicalMode !== 'defib' ||
      !medicalPayload || medicalPayload.incidentId !== incidentId) return;
  mp.events.callRemote('ragerp:medical:defib:shock', incidentId);
});
mp.events.add('ragerp:medical:defib:cancel', (incidentId) => {
  if (!medicalOpen || medicalMode !== 'defib' ||
      !medicalPayload || medicalPayload.incidentId !== incidentId) return;
  mp.events.callRemote('ragerp:medical:defib:cancel', incidentId);
});
mp.events.add('ragerp:medical:close-request', () => {
  if (!medicalOpen) return;
  if (medicalMode === 'defib' && medicalPayload &&
      typeof medicalPayload.incidentId === 'string') {
    mp.events.callRemote('ragerp:medical:defib:cancel', medicalPayload.incidentId);
  }
  closeMedicalUi();
});

mp.events.add('ragerp:dealership:location', setDealershipLocation);
mp.events.add('ragerp:garage:location', setGarageLocation);
mp.events.add('ragerp:mchs:incidents', setMchsIncidentState);
mp.events.add('ragerp:courier:state', setCourierRoute);
mp.events.add('ragerp:jobs:office:location', setCourierOffice);
mp.events.add('ragerp:jobs:trucker:depot:location', setTruckerDepot);
mp.events.add('ragerp:fishing:location', setFishingSpot);
mp.events.add('ragerp:trucker:route', setTruckerRoute);
mp.events.add('ragerp:trucker:attach-trailer', (truckRemoteId, trailerRemoteId) => {
  setTimeout(() => {
    attachFuelTruckerTrailer(truckRemoteId, trailerRemoteId, 0);
  }, 500);
});
mp.events.add('ragerp:home:state', setHousingState);
mp.events.add('ragerp:business:locations', setBusinessLocations);

mp.events.add('ragerp:business:open', (payload) => {
  openBusiness(payload);
});

mp.events.add('ragerp:business:state', (payload) => {
  if (!businessOpen || typeof payload !== 'string' || payload.length > 20000) return;
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP businesses] Could not parse business state update:', error);
    return;
  }
  if (!validBusinessState(state)) {
    console.error('[RageRP businesses] Received invalid business state update.');
    return;
  }
  businessBootstrap = state;
  executeBusiness('setState', state);
});

mp.events.add('ragerp:business:notice', (text) => {
  if (typeof text === 'string' && text.length <= 200) executeBusiness('setNotice', text);
});

mp.events.add('ragerp:business:close', () => {
  if (businessOpen) closeBusiness(false);
});

mp.events.add('ragerp:business:close-request', () => {
  if (businessOpen) closeBusiness(true);
});

mp.events.add('ragerp:business:action', (action, payload) => {
  if (!businessOpen || typeof action !== 'string' ||
      !['purchase', 'set-price', 'order-stock', 'deposit', 'withdraw', 'buy-product',
        'order-fuel', 'cancel-fuel-order'].includes(action) ||
      typeof payload !== 'string' || payload.length > 512) return;
  mp.events.callRemote('ragerp:business:action', action, payload);
});

mp.events.add('ragerp:refuel:open', (payload) => {
  openRefuel(payload);
});

mp.events.add('ragerp:refuel:state', (payload) => {
  if (!refuelOpen || typeof payload !== 'string' || payload.length > 20000) return;
  let state;
  try {
    state = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP refuel] Could not parse refuel state update:', error);
    return;
  }
  if (!validRefuelState(state)) {
    console.error('[RageRP refuel] Received invalid refuel state update.');
    return;
  }
  refuelBootstrap = state;
  executeRefuel('setState', state);
});

mp.events.add('ragerp:refuel:notice', (text) => {
  if (typeof text === 'string' && text.length <= 200) executeRefuel('setNotice', text);
});

mp.events.add('ragerp:refuel:close', () => {
  if (refuelOpen) closeRefuel(false);
});

mp.events.add('ragerp:refuel:close-request', () => {
  if (refuelOpen) closeRefuel(true);
});

mp.events.add('ragerp:refuel:purchase', (payload) => {
  if (!refuelOpen || typeof payload !== 'string' || payload.length > 256) return;
  mp.events.callRemote('ragerp:refuel:purchase', payload);
});

mp.events.add('ragerp:garage:open', (payload) => {
  openGarage(payload);
});

mp.events.add('ragerp:garage:state', (payload) => {
  executeGarage('setState', payload);
});

mp.events.add('ragerp:garage:notice', (text) => {
  if (typeof text === 'string' && text) mp.game.graphics.notify(text);
});

mp.events.add('ragerp:garage:close', () => {
  if (garageOpen) closeGarage(false);
});

mp.events.add('ragerp:garage:close-request', () => {
  if (garageOpen) closeGarage(true);
});

mp.events.add('ragerp:garage:retrieve', (vehicleId) => {
  if (!garageOpen || typeof vehicleId !== 'string' || !vehicleId || vehicleId.length > 128) return;
  mp.events.callRemote('ragerp:garage:retrieve', vehicleId);
});

mp.events.add('ragerp:marketplace:open', (payload) => {
  openMarketplace(payload);
});

mp.events.add('ragerp:marketplace:request-open', () => {
  if (!phoneOpen || !phoneBrowser) return;
  mp.events.callRemote('ragerp:marketplace:request-open');
});

mp.events.add('ragerp:marketplace:update', (payload) => {
  let state = payload;
  if (typeof payload === 'string') {
    if (payload.length > 2000000) return;
    try {
      state = JSON.parse(payload);
    } catch (error) {
      console.error('[RageRP marketplace] Could not parse state update:', error);
      return;
    }
  }
  if (!validMarketplaceState(state)) {
    console.error('[RageRP marketplace] Received invalid state update.');
    return;
  }
  marketplaceBootstrap = state;
  executeMarketplace('setState', state);
});

mp.events.add('ragerp:marketplace:notice', (text) => {
  if (typeof text === 'string' && text.length <= 200) {
    executeMarketplace('showNotice', text);
  }
});

mp.events.add('ragerp:marketplace:close', () => {
  if (marketplaceOpen) closeMarketplace(false);
});

mp.events.add('ragerp:marketplace:ui-ready', () => {
  if (!marketplaceOpen || !marketplaceBrowser) return;
  marketplaceBrowserReady = true;
  executeMarketplace('setState', marketplaceBootstrap);
});

mp.events.add('ragerp:marketplace:close-request', () => {
  if (marketplaceOpen) closeMarketplace(true);
});

mp.events.add('ragerp:marketplace:action', (action, payload) => {
  if (!marketplaceOpen || typeof action !== 'string' ||
      !['create', 'cancel', 'favorite', 'purchase'].includes(action) ||
      typeof payload !== 'string' || payload.length > 4096) return;
  mp.events.callRemote('ragerp:marketplace:action', action, payload);
});

mp.events.add('ragerp:dealership:open', (payload) => {
  openDealership(payload);
});

mp.events.add('ragerp:dealership:close-request', () => {
  if (dealershipOpen) closeDealership(true);
});

mp.events.add('ragerp:dealership:purchase', (vehicleId, paymentMethod) => {
  if (!dealershipOpen || typeof vehicleId !== 'string' ||
      typeof paymentMethod !== 'string' ||
      !['cash', 'bank'].includes(paymentMethod)) return;
  const vehicle = Array.isArray(dealershipBootstrap)
    ? dealershipBootstrap.find((entry) => entry && entry.id === vehicleId)
    : null;
  if (!vehicle || vehicle.purchasable !== true || vehicle.canPurchase !== true) return;
  mp.events.callRemote('ragerp:dealership:purchase', vehicleId, paymentMethod);
});

mp.events.add('ragerp:dealership:purchase-result', (payload) => {
  if (!dealershipOpen || typeof payload !== 'string' || payload.length > 20000) return;
  let result;
  try {
    result = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP dealership] Could not parse vehicle purchase result:', error);
    return;
  }
  if (!result || typeof result !== 'object' || typeof result.notice !== 'string') return;
  if (Array.isArray(result.vehicles) && result.vehicles.length === 21) {
    dealershipBootstrap = result.vehicles;
  }
  executeDealership('showPurchaseResult', result);
});

function setPhoneWaypoint(payload) {
  if (typeof payload !== 'string' || payload.length > 256) return;
  let destination;
  try {
    destination = JSON.parse(payload);
  } catch (error) {
    return;
  }

  const x = Number(destination && destination.x);
  const y = Number(destination && destination.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;

  mp.game.ui.setNewWaypoint(x, y);
  executePhone('setNotice', 'Маршрут отмечен на GPS.');
}

mp.events.add('ragerp:phone:set-waypoint', setPhoneWaypoint);
mp.events.add('ragerp:phone:waypoint', setPhoneWaypoint);
mp.events.add('ragerp:jobs:clear-waypoint', () => {
  if (typeof mp.game.ui.setWaypointOff !== 'function') {
    console.error('[RageRP courier] RAGE:MP waypoint clear API is unavailable.');
    return;
  }
  mp.game.ui.setWaypointOff();
});

if (mp.game.streaming && typeof mp.game.streaming.requestIpl === 'function') {
  mp.game.streaming.requestIpl('v_16_low');
} else {
  console.error('[RageRP housing] RAGE:MP IPL request API is unavailable.');
}

setTimeout(() => {
  ensureRadioBrowser();
  mp.events.callRemote('ragerp:client:ui-ready');
}, 1500);

mp.events.add('ragerp:radio:select', handleRadioSelection);
mp.events.add('ragerp:radio:error', handleRadioError);
mp.events.add('ragerp:emotes:select', handleEmoteSelection);
mp.events.add('ragerp:police:restrained', (restrained) => {
  policeRestrained = Boolean(restrained);
});

mp.events.add('render', () => {
  checkCourierOfficeEntry();
  checkTruckerDepotEntry();
  checkTruckerAutomaticDelivery();
  updateAdminFly();
  syncRadioVehicleState();
  syncVehicleDashboard();
  mp.game.ui.hideHudComponentThisFrame(16);
  mp.game.controls.disableControlAction(0, 36, true);
  if (stealthMovementEnabled) {
    if (mp.players.local && mp.players.local.vehicle) {
      stealthMovementEnabled = false;
      mp.game.invoke('0x88CBB5CEB96B7BD2', mp.players.local.handle, false, 'DEFAULT_ACTION');
    }
  }

  if (phoneOpen || inventoryOpen || dealershipOpen || businessOpen || refuelOpen || garageOpen || settingsOpen ||
      adminOpen || factionsOpen || hudNotificationOpen || playerInteractionOpen || medicalOpen) {
    mp.game.controls.disableAllControlActions(0);
  }
  if (radioInVehicle) {
    [81, 82, 83, 84, 85].forEach((control) => {
      mp.game.controls.disableControlAction(0, control, true);
    });
  }
  if (Date.now() < settingsCloseInputLockUntil) {
    [24, 25, 37].forEach((control) => {
      mp.game.controls.disableControlAction(0, control, true);
    });
  }
  if (radioOpen) {
    mp.game.controls.disableControlAction(0, 24, true);
    mp.game.controls.disableControlAction(0, 25, true);
    mp.game.controls.disableControlAction(0, 37, true);
  }
  if (policeRestrained) {
    [21, 22, 23, 24, 25, 30, 31, 32, 33, 34, 35, 37, 38, 44, 45, 46, 71, 72,
      75, 140, 141, 142, 143, 257, 263].forEach((control) => {
      mp.game.controls.disableControlAction(0, control, true);
    });
  }

  if (!phoneOpen && !inventoryOpen && !dealershipOpen && !businessOpen &&
      !playerInteractionOpen && !garageOpen && !settingsOpen && !factionsOpen &&
      !adminOpen && !radioOpen && !registrationOpen && housingState &&
      (housingState.inside || isNearHousingRental(10))) {
    const prompt = housingState.inside
      ? 'КВАРТИРА  ·  НАЖМИ E, ЧТОБЫ ВЫЙТИ'
      : housingState.hasLease
        ? 'ЖИЛЬЁ  ·  E — ВОЙТИ  ·  /home rent — ПРОДЛИТЬ'
        : 'АРЕНДА ЖИЛЬЯ  ·  /home rent — 1 000 ₽';
    mp.game.graphics.drawText(prompt, [0.5, 0.82], {
      font: 4,
      color: [92, 178, 255, 255],
      scale: [0.36, 0.36],
      outline: true,
      centre: true
    });
  }

  if (!phoneOpen && !inventoryOpen && !dealershipOpen && !businessOpen &&
      !registrationOpen && !adminOpen && !settingsOpen && !playerInteractionOpen && !garageOpen &&
      !medicalOpen) {
    mp.game.ui.displayRadar(clientSettings.general.showRadar);
  }
  if (!garageOpen && !businessOpen && !phoneOpen && !inventoryOpen && !dealershipOpen &&
      !playerInteractionOpen && garageIsNearby(garageInteractionRadius + 1)) {
    const inVehicle = Boolean(mp.players.local && mp.players.local.vehicle);
    mp.game.graphics.drawText(
      inVehicle
        ? 'ГАРАЖ  ·  ЗАГЛУШИ ДВИГАТЕЛЬ И НАЖМИ E'
        : 'ГАРАЖ  ·  НАЖМИ E',
      [0.5, 0.88],
      {
        font: 4,
        color: [93, 189, 255, 255],
        scale: [0.36, 0.36],
        outline: true,
        centre: true
      }
    );
  }
  if (!businessOpen && !phoneOpen && !inventoryOpen && !dealershipOpen &&
      !playerInteractionOpen && !garageOpen && !factionsOpen && !settingsOpen &&
      !adminOpen && !registrationOpen && !radioOpen &&
      !(mp.players.local && mp.players.local.vehicle) &&
      !garageIsNearby(garageInteractionRadius + 1) &&
      businessIsNearby(businessInteractionRadius + 1)) {
    mp.game.graphics.drawText('БИЗНЕС  ·  НАЖМИ E', [0.5, 0.88], {
      font: 4,
      color: [201, 243, 107, 255],
      scale: [0.36, 0.36],
      outline: true,
      centre: true
    });
  }
  if (!dealershipOpen && !businessOpen && !phoneOpen && !inventoryOpen && !playerInteractionOpen &&
      !(mp.players.local && mp.players.local.vehicle) &&
      !garageIsNearby(garageInteractionRadius + 1) &&
      dealershipIsNearby(dealershipInteractionRadius + 1)) {
    mp.game.graphics.drawText('АВТОСАЛОН  ·  НАЖМИ E', [0.5, 0.88], {
      font: 4,
      color: [201, 243, 107, 255],
      scale: [0.36, 0.36],
      outline: true,
      centre: true
    });
  }
  const nearbyMchsIncident = nearestMchsIncident(8);
  if (nearbyMchsIncident && !phoneOpen && !inventoryOpen && !dealershipOpen && !businessOpen &&
      !garageOpen && !playerInteractionOpen && !settingsOpen && !factionsOpen &&
      !adminOpen && !registrationOpen) {
    mp.game.graphics.drawText('ПОЖАРНЫЙ ВЫЗОВ  ·  НАЖМИ E', [0.5, 0.84], {
      font: 4,
      color: [255, 96, 96, 255],
      scale: [0.36, 0.36],
      outline: true,
      centre: true
    });
  }
  const nearbyMedicalIncident = nearestMedicalIncident(3);
  if (nearbyMedicalIncident && !phoneOpen && !inventoryOpen && !dealershipOpen && !businessOpen &&
      !garageOpen && !playerInteractionOpen && !settingsOpen && !factionsOpen &&
      !adminOpen && !registrationOpen && !medicalOpen) {
    mp.game.graphics.drawText('ЦГБ №7 · НАЖМИ E ДЛЯ РЕАНИМАЦИИ', [0.5, 0.84], {
      font: 4,
      color: [72, 196, 255, 255],
      scale: [0.36, 0.36],
      outline: true,
      centre: true
    });
  }
  if (clientSettings.graphics.lodScale !== 100 && typeof mp.game.invoke === 'function') {
    mp.game.invoke('0xA76359FC80B2438E', clientSettings.graphics.lodScale / 100);
  }
  if (clientSettings.combat.showAmmo &&
      !phoneOpen && !inventoryOpen && !dealershipOpen && !businessOpen &&
      !settingsOpen && !registrationOpen &&
      typeof mp.game.ui.displayAmmoThisFrame === 'function') {
    mp.game.ui.displayAmmoThisFrame(true);
  }
  const hideNativeCrosshair = Date.now() < settingsCloseInputLockUntil ||
    !clientSettings.combat.showCrosshair ||
    (clientSettings.general.showHud && hudVisible && !adminOpen &&
      !phoneOpen && !inventoryOpen && !dealershipOpen && !businessOpen && !settingsOpen &&
      !registrationOpen && !playerInteractionOpen && !garageOpen);
  if (hideNativeCrosshair && typeof mp.game.ui.hideHudComponentThisFrame === 'function') {
    mp.game.ui.hideHudComponentThisFrame(14);
  }

  mp.players.forEach((player) => {
    if (player === mp.players.local) return;

    const tag = player.getVariable('ragerp:nametag');
    if (typeof tag !== 'string' || !tag) return;

    const position = player.position;
    const localPosition = mp.players.local.position;
    const dx = position.x - localPosition.x;
    const dy = position.y - localPosition.y;
    const dz = position.z - localPosition.z;
    const nametagDistance = 35 * clientSettings.general.nametagDistance / 100;
    if (dx * dx + dy * dy + dz * dz > nametagDistance * nametagDistance) return;

    const screen = mp.game.graphics.world3dToScreen2d(position.x, position.y, position.z + 1.15);
    if (!screen) return;

    const parts = tag.split('\n');
    mp.game.graphics.drawText(parts[0], [screen.x, screen.y - 0.018], {
      font: 4,
      color: [201, 243, 107, 255],
      scale: [0.3, 0.3],
      outline: true,
      centre: true
    });
    mp.game.graphics.drawText(parts.slice(1).join(' '), [screen.x, screen.y], {
      font: 4,
      color: [255, 255, 255, 240],
      scale: [0.32, 0.32],
      outline: true,
      centre: true
    });
  });
});

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Inventory = require('./inventory');
const Courier = require('./courier');
const Parking = require('./parking');
const Garage = require('./garage');
const Dealership = require('./dealership');
const Voice = require('./voice');
const Admin = require('./admin');
const AdminCommands = require('./admin-commands');
const VehiclePassport = require('./vehicle-passport');
const VehicleFuel = require('./vehicle_fuel');
const VehicleStats = require('./vehicle_stats');
const VehicleAccess = require('./vehicle-access');
const VehicleTheftConfig = require('./vehicle-theft.config');
const PersonalVehicles = require('./personal-vehicles');
const AdminTestVehicles = require('./admin-test-vehicles');
const Factions = require('./factions');
const FactionPayroll = require('./faction-payroll');
const FactionUniforms = require('./faction-uniforms');
const AgencyOperations = require('./agency-operations');
const Mchs = require('./mchs');
const Police = require('./police');
const LawEnforcement = require('./law-enforcement');
const Businesses = require('./businesses');
const GasStations = require('./gas_stations');
const Housing = require('./housing');
const Reputation = require('./reputation');
const JobSystem = require('./jobs');
const JobActivities = require('./job-activities');
const Medical = require('./medical');
const Marketplace = require('./marketplace');
const PlayerInteraction = require('./player-interaction');

const dataDirectory = path.join(__dirname, 'data');
const accountsFile = path.join(dataDirectory, 'accounts.json');
const jobXpMultiplier = JobSystem.parseExperienceMultiplier(
  process.env.RAGERP_JOB_XP_MULTIPLIER
);
const TRUCKER_DELIVERY_TRUCK_RADIUS = 12;
const TRUCKER_DELIVERY_TRAILER_RADIUS = 20;
const TRUCKER_DELIVERY_COMBINATION_RADIUS = 35;
const sessions = new Map();
const FACTION_UNIFORM_ROOM_RADIUS_METERS = 3;
const courierRoutes = new Map();
const courierActionCooldowns = new Map();
const courierApplications = new Map();
const courierOfficeVisits = new Set();
const truckerApplications = new Map();
const workApplications = new Map();
const workRoutes = new Map();
const workVehicles = new Map();
const workActionCooldowns = new Map();
const truckerDepotVisits = new Set();
const fuelTruckerRoutes = new Map();
const fuelTruckerCooldowns = new Map();
const previewUpdates = new Map();
const previewGenders = new Map();
const rotationUpdates = new Map();
const openPhones = new Set();
const openFactionPanels = new Set();
const openInventories = new Set();
const openDealerships = new Set();
const openGarages = new Set();
const openBusinesses = new Set();
const openMarketplaces = new Set();
const openBusinessIds = new Map();
const openBusinessTypes = new Map();
const housingSessions = new Map();
const businessActionCooldowns = new Map();
const inventoryActionCooldowns = new Map();
const phoneMessageCooldowns = new Map();
const factionActionCooldowns = new Map();
const agencyActionCooldowns = new Map();
const agencyDutySessions = new Map();
const factionUniformTimeTracker = new FactionPayroll.UniformTimeTracker();
const agencyPracticeRangeTargets = new Map();
const agencyPracticeRangeObjects = new Map();
const agencyPracticeRangeTargetPositions = new Map();
const jointDetentionRequests = new Map();
const phoneAdCooldowns = new Map();
const marketplaceActionCooldowns = new Map();
const taxiRequestCooldowns = new Map();
const vehicleCallCooldowns = new Map();
const mchsCallCooldowns = new Map();
const lawCallCooldowns = new Map();
const mchsInspectionCooldowns = new Map();
const mchsOperations = new Map();
const medicalTreatmentCooldowns = new Map();
const medicalDownedPlayers = new Map();
const medicalIncidents = new Map();
const medicalOperations = new Map();
const medicalAdrenalineAttempts = new Map();
const vehiclePassportShareRequests = new Map();
const vehiclePassportShareCooldowns = new Map();
const playerInteractionRequests = new Map();
const playerInteractionRequestCooldowns = new Map();
const phoneCallCooldowns = new Map();
const vehicleLockCooldowns = new Map();
const spawnedStarterVehicles = new Map();
const spawnedPurchasedVehicles = new Map();
const adminTestVehicles = new Map();
const adminTestVehicleDetails = new Map();
const vehicleFuelRecords = new WeakMap();
const trackedFuelVehicles = new Map();
const vehicleFuelDisplayStates = new Map();
const vehicleRefuelCooldowns = new Map();
const refuelPurchaseCooldowns = new Map();
const openRefuelMenus = new Map();
const fuelTruckerVehicles = new Map();
const vehicleStatsRequestCooldowns = new Map();
const vehicleSignalCooldowns = new Map();
const openVehicleTrunks = new Map();
const vehicleTrunkUsers = new Map();
const vehicleDoorStates = new Map();
const theftAttemptRegistry = new VehicleAccess.TheftAttemptRegistry();
const hotwiredVehicles = new Map();
const hudNotifications = new Map();
const playtimeCheckpointAt = new Map();
const voiceRouteStates = new Map();
const phoneCalls = new Map();
const phoneCallByPlayer = new Map();
const policeEscorts = new Map();
const policeHandcuffs = new Map();
const policeInteractionCooldowns = new Map();
const adminFrozenPlayers = new Map();
const adminFlyingPlayers = new Set();
const phoneAds = [];
const taxiCalls = [];
let taxiCallSequence = 0;
let phoneCallSequence = 0;
let hudNotificationSequence = 0;
const voiceProximityRange = 15;
const phoneCallTimeoutMs = 30000;
const vehiclePassportRequestTimeoutMs = 30000;
const playerInteractionRequestTimeoutMs = 30000;
const playerInteractionActionRadius = 3;
let vehiclePassportRequestSequence = 0;
const vehicleAccountsSaveIntervalMs = 30000;
const starterVehicleModel = 'blista';
const starterVehicleName = 'Blista';
const starterVehicleRegion = '97';
const russianPlateLetters = 'ABEKMHOPCTYX';
const spawnPoint = { x: 215.76, y: -810.12, z: 30.73 };
const mapTestPoint = { x: -75.2865, y: 2594.0586, z: 110.73 };
const registrationPoint = { x: 402.8664, y: -996.4108, z: -99.0 };
const registrationDimensionOffset = 100000;
const mchsCallCooldownMs = 2 * 60 * 1000;
const mchsInspectionCooldownMs = 60 * 1000;
const mchsOperationDurationMs = 30 * 1000;
const mchsOperationRadius = 8;
const mchsReward = 1500;
const allowedGenders = new Set(['male', 'female']);
const validRussianName = /^[А-ЯЁа-яё]{2,20}$/;
const justiceAdminStaticIds = new Set(
  String(process.env.RAGERP_JUSTICE_ADMIN_IDS || '')
    .split(',')
    .map((staticId) => staticId.trim())
    .filter((staticId) => /^\d{3}-\d{3}$/.test(staticId))
);
const inventoryAdminStaticIds = new Set(
  String(process.env.RAGERP_INVENTORY_ADMIN_IDS || '')
    .split(',')
    .map((staticId) => staticId.trim())
    .filter((staticId) => /^\d{3}-\d{3}$/.test(staticId))
);
const adminStaticIds = new Set([
  '163-269',
  '992-749',
  ...String(process.env.RAGERP_ADMIN_IDS || '')
    .split(',')
    .map((staticId) => staticId.trim())
    .filter((staticId) => /^\d{3}-\d{3}$/.test(staticId))
]);

fs.mkdirSync(dataDirectory, { recursive: true });

function loadAccounts() {
  try {
    const accounts = JSON.parse(fs.readFileSync(accountsFile, 'utf8'));
    if (accounts === null || Array.isArray(accounts) || typeof accounts !== 'object') {
      throw new Error('Account data must be a JSON object.');
    }

    return accounts;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return Object.create(null);
    }

    throw error;
  }
}

const accounts = loadAccounts();
let lastFuelAccountsSaveAt = Date.now();
let vehicleAccountsDirty = false;
let vehicleMigrationBackupCreated = false;

function saveAccounts() {
  const temporaryFile = `${accountsFile}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(accounts, null, 2), 'utf8');
  fs.renameSync(temporaryFile, accountsFile);
}

const factionManager = new Factions.FactionManager({
  filePath: path.join(dataDirectory, 'factions.json'),
  accounts,
  saveAccounts
});
const agencyOperationsManager = new AgencyOperations.AgencyOperationsManager({
  filePath: path.join(dataDirectory, 'agency-operations.json')
});
const mchsManager = new Mchs.MchsManager({
  reportFilePath: path.join(dataDirectory, 'mchs-reports.json')
});
const policeManager = new Police.PoliceManager();
const lawEnforcementManager = new LawEnforcement.LawEnforcementManager({
  filePath: path.join(dataDirectory, 'law-enforcement.json')
});
const businessManager = new Businesses.BusinessManager({
  filePath: path.join(dataDirectory, 'businesses.json'),
  saveAccounts
});
const marketplaceManager = new Marketplace.MarketplaceManager({
  accounts,
  saveAccounts,
  isVehicleSpawned(vehicleId) {
    const spawned = spawnedPurchasedVehicles.get(vehicleId);
    if (!spawned) return false;
    if (!spawned.entity || !mp.vehicles.exists(spawned.entity)) {
      spawnedPurchasedVehicles.delete(vehicleId);
      return false;
    }
    return true;
  }
});
const gasStationManager = new GasStations.GasStationManager({
  filePath: path.join(dataDirectory, 'gas-stations.json'),
  locations: VehicleFuel.GAS_STATIONS,
  saveAccounts,
  canOwnBusiness(staticId) {
    return !businessManager.ownsBusiness(staticId);
  }
});
gasStationManager.releaseAllAssignedOrders();

function backupAccountsBeforeVehicleMigration() {
  if (vehicleMigrationBackupCreated || !fs.existsSync(accountsFile)) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(dataDirectory, `accounts-vehicle-migration-${stamp}.json`);
  fs.copyFileSync(accountsFile, backupFile);
  vehicleMigrationBackupCreated = true;
}

function registerVehicleFuel(vehicle, accountKey, model, personalVehicleId) {
  if (!vehicle || !accountKey || !VehicleFuel.isSupportedModel(model)) return null;
  const account = accounts[accountKey];
  if (!account) return null;
  const now = Date.now();
  const record = {
    accountKey,
    model,
    vehicleId: personalVehicleId || null,
    fuel: VehicleFuel.fuelForAccount(account, model, personalVehicleId),
    stats: VehicleStats.statsForAccount(account, model, personalVehicleId),
    lastEngineTickAt: now,
    lastPosition: isValidPosition(vehicle.position)
      ? {
          x: Number(vehicle.position.x),
          y: Number(vehicle.position.y),
          z: Number(vehicle.position.z),
          dimension: vehicle.dimension
        }
      : null,
    lastPositionAt: now,
    signals: { left: false, right: false, hazards: false }
  };
  vehicleFuelRecords.set(vehicle, record);
  trackedFuelVehicles.set(vehicle, record);
  broadcastVehicleDirt(vehicle, record);
  if (record.fuel <= 0) vehicle.engine = false;
  return record;
}

function unregisterVehicleFuel(vehicle) {
  if (!vehicle) return;
  vehicleFuelRecords.delete(vehicle);
  trackedFuelVehicles.delete(vehicle);
}

function vehicleFuelPayload(vehicle, record) {
  return {
    fuel: record.fuel,
    engineOn: vehicle.engine === true,
    model: record.model,
    odometerKm: record.stats.odometerKm,
    dirtLevel: record.stats.dirtLevel
  };
}

function sendVehicleFuel(player, vehicle, record) {
  if (!player || !vehicle || !record) return;
  player.call('ragerp:vehicle:fuel:update', [
    vehicle.id,
    JSON.stringify(vehicleFuelPayload(vehicle, record))
  ]);
}

function broadcastVehicleDirt(vehicle, record) {
  mp.players.forEach((observer) => {
    if (observer.dimension !== vehicle.dimension) return;
    observer.call('ragerp:vehicle:dirt:update', [vehicle.id, record.stats.dirtLevel]);
  });
}

function broadcastVehicleSignals(vehicle, record) {
  const payload = JSON.stringify(record.signals);
  mp.players.forEach((observer) => {
    observer.call('ragerp:vehicle:signals:update', [vehicle.id, payload]);
  });
}

function updateVehicleFuel() {
  const now = Date.now();
  trackedFuelVehicles.forEach((record, vehicle) => {
    if (!mp.vehicles.exists(vehicle)) {
      unregisterVehicleFuel(vehicle);
      return;
    }

    const currentPosition = isValidPosition(vehicle.position)
      ? {
          x: Number(vehicle.position.x),
          y: Number(vehicle.position.y),
          z: Number(vehicle.position.z),
          dimension: vehicle.dimension
        }
      : null;
    const positionElapsedMs = Math.max(0, now - record.lastPositionAt);
    const previousPosition = record.lastPosition;
    record.lastPosition = currentPosition;
    record.lastPositionAt = now;
    if (vehicle.engine === true && currentPosition && previousPosition &&
        currentPosition.dimension === previousPosition.dimension && positionElapsedMs > 0) {
      const distance = VehicleStats.distanceMeters(previousPosition, currentPosition);
      const maxDistance = VehicleStats.MAX_TRACKED_SPEED_METERS_PER_SECOND *
        positionElapsedMs / 1000;
      if (distance !== null && distance > 0 && distance <= maxDistance) {
        const previousDirtDecile = Math.floor(record.stats.dirtLevel * 10);
        VehicleStats.addDistance(record.stats, distance);
        vehicleAccountsDirty = true;
        const dirtDecile = Math.floor(record.stats.dirtLevel * 10);
        if (dirtDecile !== previousDirtDecile) {
          broadcastVehicleDirt(vehicle, record);
        }
      }
    }

    const elapsed = Math.max(0, now - record.lastEngineTickAt);
    record.lastEngineTickAt = now;
    if (vehicle.engine !== true || elapsed === 0) return;

    const previousFuel = record.fuel;
    record.fuel = VehicleFuel.consumeFuel(record.fuel, elapsed, true);
    if (record.fuel === previousFuel) return;
    const account = accounts[record.accountKey];
    if (!account) return;
    VehicleFuel.setFuelForAccount(account, record.model, record.fuel, record.vehicleId);
    vehicleAccountsDirty = true;
    if (record.fuel <= 0) {
      vehicle.engine = false;
      mp.players.forEach((driver) => {
        if (driver.vehicle === vehicle && driver.seat === -1) {
          message(driver, 'Топливо закончилось. Заправь автомобиль на АЗС.');
          vehicleFuelDisplayStates.delete(driver.id);
        }
      });
    }
  });

  mp.players.forEach((player) => {
    const vehicle = player.vehicle;
    if (!vehicle || !mp.vehicles.exists(vehicle)) {
      vehicleFuelDisplayStates.delete(player.id);
      return;
    }

    const record = vehicleFuelRecords.get(vehicle);
    if (!record || player.dimension !== vehicle.dimension) {
      vehicleFuelDisplayStates.delete(player.id);
      return;
    }

    const previousDisplay = vehicleFuelDisplayStates.get(player.id);
    const fuelRounded = Math.round(record.fuel);
    const engineOn = vehicle.engine === true;
    const odometerTenths = Math.round(record.stats.odometerKm * 10);
    const dirtDecile = Math.floor(record.stats.dirtLevel * 10);
    if (!previousDisplay || previousDisplay.vehicle !== vehicle ||
        previousDisplay.fuel !== fuelRounded || previousDisplay.engineOn !== engineOn ||
        previousDisplay.odometerTenths !== odometerTenths ||
        previousDisplay.dirtDecile !== dirtDecile) {
      sendVehicleFuel(player, vehicle, record);
      if (!previousDisplay || previousDisplay.vehicle !== vehicle) {
        player.call('ragerp:vehicle:signals:update', [
          vehicle.id,
          JSON.stringify(record.signals)
        ]);
      }
      vehicleFuelDisplayStates.set(player.id, {
        vehicle,
        fuel: fuelRounded,
        engineOn,
        odometerTenths,
        dirtDecile
      });
    }

  });

  if (vehicleAccountsDirty && now - lastFuelAccountsSaveAt >= vehicleAccountsSaveIntervalMs) {
    try {
      saveAccounts();
      lastFuelAccountsSaveAt = now;
      vehicleAccountsDirty = false;
    } catch (error) {
      console.error('[RageRP vehicle] Could not persist vehicle state:', error);
    }
  }
}

const adminInitialization = Admin.initialize({
  dataDirectory,
  accountsFile,
  retentionDays: 7
}).then((result) => {
  if (!result.ok) {
    console.error('[RageRP admin] Could not initialize SQLite:', result.error);
  } else {
    console.log('[RageRP admin] SQLite logging initialized.');
  }
  return result;
});

function addCalendarMonths(timestamp, months) {
  const date = new Date(timestamp);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.getTime();
}

function criminalRecordsFor(character) {
  if (!character || !Array.isArray(character.criminalRecords)) return [];

  return character.criminalRecords.filter((record) =>
    record && Number.isSafeInteger(Number(record.issuedAt)) &&
    Number.isSafeInteger(Number(record.expiresAt)) &&
    Number.isSafeInteger(Number(record.termMonths)) &&
    Number(record.termMonths) >= 1 && Number(record.termMonths) <= 120
  ).slice(-100).map((record, index) => ({
    id: String(record.id || `${record.issuedAt}-${index + 1}`).slice(0, 64),
    issuedAt: Number(record.issuedAt),
    termMonths: Number(record.termMonths),
    expiresAt: Number(record.expiresAt),
    reason: String(record.reason || '—').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 120),
    issuerName: String(record.issuerName || '—').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 60),
    issuerStaticId: /^\d{3}-\d{3}$/.test(String(record.issuerStaticId || ''))
      ? String(record.issuerStaticId)
      : ''
  }));
}

function getAccountKey(player) {
  const rgscId = String(player.rgscId || '').trim();
  if (rgscId) {
    return `rgsc:${rgscId}`;
  }

  const socialClub = String(player.socialClub || '').trim().toLowerCase();
  if (socialClub) {
    return `socialclub:${socialClub}`;
  }

  const playerName = String(player.name || '').trim().toLowerCase();
  if (!playerName) {
    throw new Error('Could not identify the connected player.');
  }

  return `name:${playerName}`;
}

function getAccount(player) {
  const key = sessions.get(player.id) || getAccountKey(player);
  sessions.set(player.id, key);

  if (!accounts[key]) {
    accounts[key] = { character: null };
  }

  return accounts[key];
}

function mediaSettingsFor(account) {
  if (!account.mediaSettings || typeof account.mediaSettings !== 'object' ||
      Array.isArray(account.mediaSettings)) {
    account.mediaSettings = {
      voiceMuteUnderHours: 0,
      showCallNotifications: true
    };
  }

  const settings = account.mediaSettings;
  const threshold = Number(settings.voiceMuteUnderHours);
  settings.voiceMuteUnderHours = Number.isFinite(threshold)
    ? Math.max(0, Math.min(200, threshold))
    : 0;
  if (typeof settings.showCallNotifications !== 'boolean') {
    settings.showCallNotifications = true;
  }
  return settings;
}

function playtimeMsFor(account, playerId) {
  const stored = Number(account.playtimeMs);
  const savedPlaytime = Number.isSafeInteger(stored) && stored >= 0 ? stored : 0;
  const checkpoint = playtimeCheckpointAt.get(playerId);
  return savedPlaytime + (checkpoint ? Math.max(0, Date.now() - checkpoint) : 0);
}

function checkpointPlayerPlaytime(player, now) {
  const account = getAccount(player);
  const checkpoint = playtimeCheckpointAt.get(player.id);
  if (!checkpoint) {
    playtimeCheckpointAt.set(player.id, now);
    return false;
  }

  const elapsed = Math.max(0, now - checkpoint);
  if (elapsed === 0) return false;
  const stored = Number(account.playtimeMs);
  account.playtimeMs = (Number.isSafeInteger(stored) && stored >= 0 ? stored : 0) + elapsed;
  playtimeCheckpointAt.set(player.id, now);
  return true;
}

function characterFor(player) {
  return getAccount(player).character;
function factionUniformSessionMatches(account, session) {
  const character = account && account.character;
  if (!character || character.job !== 'unemployed') return false;
  const membership = factionManager.membership(character, 'faction');
  if (!membership || membership.id !== session.factionId) return false;
  const rank = factionManager.rankFor(character, 'faction');
  return Boolean(rank && rank.id === session.rankId);
}

function stopInvalidFactionUniformSession(player, character) {
  factionUniformTimeTracker.stop(player.id);
  try {
    if (character && character.appearance) {
      applyAppearance(player, character.appearance);
    }
    message(player, 'Форма снята: изменилось ведомство, звание или статус работы.');
  } catch (error) {
    console.error('[RageRP payroll] Could not restore appearance after uniform eligibility changed:', error);
    message(player, 'Начисление времени в форме остановлено, но не удалось восстановить внешний вид.');
  }
}

function checkpointFactionUniformOnDisconnect(player, now) {
  const session = factionUniformTimeTracker.session(player.id);
  if (!session) return null;

  const account = getAccount(player);
  const character = account && account.character;
  if (!factionUniformSessionMatches(account, session)) {
    factionUniformTimeTracker.stop(player.id);
    return null;
  }

  let checkpoint;
  let payrollResult;
  try {
    checkpoint = factionUniformTimeTracker.checkpoint(player.id, character, now);
    payrollResult = FactionPayroll.processFactionPayroll(
      account,
      checkpoint.uniformTimeMs,
      factionManager
    );
  } catch (error) {
    factionUniformTimeTracker.stop(player.id);
    console.error('[RageRP payroll] Could not checkpoint uniform time on disconnect:', error);
    return null;
  }

  factionUniformTimeTracker.stop(player.id);
  return {
    account,
    changed: checkpoint.changed || payrollResult.changed,
    payrollRollback: payrollResult.rollback || null
  };
}

}

function ensureCharacterInventory(character) {
  const previous = JSON.stringify(character.inventory);
  const inventory = Inventory.normalizeInventory(character.inventory);
  character.inventory = inventory;
  if (previous !== JSON.stringify(inventory)) saveAccounts();
  return inventory;
}

function vehicleTrunkStateFor(player) {
  const session = openVehicleTrunks.get(player.id);
  if (!session) return null;
  const vehicleInfo = starterVehicleForEntity(session.vehicle);
  if (!vehicleInfo || vehicleInfo.vehicle.vehicleId !== session.vehicleId ||
      !hasVehicleAccess(player, vehicleInfo)) {
    return null;
  }

  const inventory = Inventory.normalizeInventory(vehicleInfo.vehicle.trunkInventory);
  return {
    vehicleId: vehicleInfo.vehicle.vehicleId,
    plate: `${vehicleInfo.vehicle.plate} ${vehicleInfo.vehicle.region}`,
    inventory: Inventory.inventoryForClient(inventory),
    weight: Inventory.inventoryWeight(inventory),
    capacity: VehicleAccess.TRUNK_CAPACITY_WEIGHT
  };
}

function inventoryStateFor(player) {
  const account = getAccount(player);
  const character = account.character;
  if (!character) return null;

  const inventory = ensureCharacterInventory(character);
  const previousEquipment = JSON.stringify(inventory.equipment);
  updateEquippedWeaponAmmo(player, inventory);
  if (previousEquipment !== JSON.stringify(inventory.equipment)) saveAccounts();
  return {
    staticId: ensureStaticId(account),
    name: `${character.firstName} ${character.lastName}`,
    health: Math.max(0, Math.min(100, Number(player.health) || 0)),
    armour: Math.max(0, Math.min(100, Number(player.armour) || 0)),
    weight: Inventory.inventoryWeight(inventory),
    capacity: Inventory.MAX_WEIGHT,
    inventory: Inventory.inventoryForClient(inventory),
    vehicleTrunk: vehicleTrunkStateFor(player),
    catalog: Object.keys(Inventory.ITEM_DEFINITIONS).map((itemId) => {
      const item = Inventory.ITEM_DEFINITIONS[itemId];
      return {
        id: item.id,
        name: item.name,
        description: item.description,
        type: item.type,
        equipSlot: item.equipSlot || '',
        weight: item.weight,
        maxStack: item.maxStack,
        icon: item.icon
      };
    })
  };
}

function updateInventoryClient(player) {
  if (!openInventories.has(player.id)) return;
  const state = inventoryStateFor(player);
  if (state) player.call('ragerp:inventory:update', [JSON.stringify(state)]);
}

function inventoryNotice(player, text) {
  if (openInventories.has(player.id)) {
    player.call('ragerp:inventory:notice', [text]);
  } else {
    message(player, text);
  }
}

function equippedItemId(equipment) {
  return typeof equipment === 'string'
    ? equipment
    : equipment && typeof equipment.itemId === 'string' ? equipment.itemId : null;
}

function equippedAmmo(equipment, definition) {
  const ammo = Number(equipment && equipment.ammo);
  return Number.isInteger(ammo) && ammo >= 0 && ammo <= 999 ? ammo : definition.ammo;
}

function applyWeaponChange(player, previousEquipment, nextEquipment) {
  const previousItemId = equippedItemId(previousEquipment);
  const nextItemId = equippedItemId(nextEquipment);
  if (previousItemId === nextItemId) return;
  if ((previousItemId && typeof player.removeWeapon !== 'function') ||
      (nextItemId && (typeof player.giveWeapon !== 'function' ||
        typeof player.setWeaponAmmo !== 'function'))) {
    throw new Error('RAGE MP weapon APIs are unavailable.');
  }

  const previous = previousItemId && Inventory.ITEM_DEFINITIONS[previousItemId];
  const next = nextItemId && Inventory.ITEM_DEFINITIONS[nextItemId];
  if (previous && previous.weaponName) player.removeWeapon(mp.joaat(previous.weaponName));
  if (next && next.weaponName) {
    const weaponHash = mp.joaat(next.weaponName);
    player.giveWeapon(weaponHash, 0);
    player.setWeaponAmmo(weaponHash, equippedAmmo(nextEquipment, next));
  }
}

function updateEquippedWeaponAmmo(player, inventory) {
  Inventory.EQUIPMENT_SLOTS.forEach((slot) => {
    const equipment = inventory.equipment[slot];
    const itemId = equippedItemId(equipment);
    if (!itemId) return;

    const item = Inventory.ITEM_DEFINITIONS[itemId];
    if (typeof player.getWeaponAmmo !== 'function') {
      throw new Error('RAGE MP weapon ammo API is unavailable.');
    }
    const ammo = Number(player.getWeaponAmmo(mp.joaat(item.weaponName)));
    if (Number.isFinite(ammo)) {
      inventory.equipment[slot].ammo = Math.max(0, Math.min(999, Math.trunc(ammo)));
    }
  });
}

function restoreInventoryWeapons(player, inventory) {
  Inventory.EQUIPMENT_SLOTS.forEach((slot) => {
    const equipment = inventory.equipment[slot];
    if (equipment) applyWeaponChange(player, null, equipment);
  });
}

function inventoryActionError(error) {
  const messages = {
    'invalid-job': 'Для этого задания нужна другая профессия.',
    'already-equipped': 'Это оружие уже экипировано.',
    'armour-full': 'Броня уже полностью восстановлена.',
    'cannot-use': 'Этот предмет сейчас нельзя использовать.',
    'empty-slot': 'В этом слоте нет предмета.',
    'health-full': 'Здоровье уже полностью восстановлено.',
    'invalid-action': 'Неизвестное действие инвентаря.',
    'invalid-item': 'Неизвестный предмет.',
    'invalid-slot': 'Указан неверный слот.',
    'no-character': 'Для этого действия нужен персонаж.',
    'no-vehicle-access': 'У тебя больше нет доступа к багажнику.',
    'no-space': 'В инвентаре нет свободного места.',
    'no-vehicle-trunk': 'Багажник не открыт.',
    'not-consumable': 'Этот предмет нельзя использовать.',
    'vehicle-too-far': 'Подойди ближе к автомобилю.',
    'slot-occupied': 'Сначала освободи выбранный слот.',
    'stack-full': 'В целевом слоте недостаточно места.',
    'too-heavy': 'Превышена грузоподъёмность инвентаря.',
    'wrong-equipment-slot': 'Этот предмет нельзя поместить в выбранный слот.'
  };
  return messages[error] || 'Не удалось выполнить действие с предметом.';
}

function useInventorySlot(player, inventory, slotIndex) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= Inventory.SLOT_COUNT) {
    return { error: 'invalid-slot' };
  }
  const stack = inventory.slots[slotIndex];
  if (!stack) return { error: 'empty-slot' };
  const item = Inventory.ITEM_DEFINITIONS[stack.itemId];
  if (!item) return { error: 'invalid-item' };
  if (item.effect === 'adrenaline') return { error: 'cannot-use' };

  if (item.type === 'weapon') {
    const result = Inventory.equipItem(inventory, slotIndex, item.equipSlot);
    if (result.error) return result;
    return {
      inventory: result.inventory,
      weaponChange: {
        previous: inventory.equipment[item.equipSlot],
        next: result.inventory.equipment[item.equipSlot]
      },
      notice: `${item.name} экипирован.`
    };
  }

  const currentValue = item.effect === 'health'
    ? Number(player.health) || 0
    : Number(player.armour) || 0;
  if (currentValue >= 100) return { error: item.effect === 'health' ? 'health-full' : 'armour-full' };
  if (item.effect === 'health' && currentValue <= 0) return { error: 'cannot-use' };

  const result = Inventory.consumeItem(inventory, slotIndex);
  if (result.error) return result;
  return {
    inventory: result.inventory,
    effect: result.effect,
    notice: `${item.name} использован.`
  };
}

function performInventoryAction(player, action, data) {
  const character = characterFor(player);
  if (!character) return { error: 'no-character' };
  const inventory = ensureCharacterInventory(character);
  if (['equip', 'unequip', 'use', 'use-quick'].includes(action)) {
    updateEquippedWeaponAmmo(player, inventory);
  }
  let result;

  if (action === 'move') {
    result = Inventory.moveSlot(inventory, data.from, data.to);
  } else if (action === 'assign-quick') {
    result = Inventory.assignQuickSlot(inventory, data.quickSlot, data.slot);
  } else if (action === 'equip') {
    result = Inventory.equipItem(inventory, data.slot, data.equipmentSlot);
    if (!result.error) {
      result.weaponChange = {
        previous: inventory.equipment[data.equipmentSlot],
        next: result.inventory.equipment[data.equipmentSlot]
      };
      result.notice = 'Оружие экипировано.';
    }
  } else if (action === 'unequip') {
    const previous = inventory.equipment[data.equipmentSlot];
    result = Inventory.unequipItem(inventory, data.equipmentSlot, data.to);
    if (!result.error) {
      result.weaponChange = { previous, next: null };
      result.notice = 'Оружие убрано в инвентарь.';
    }
  } else if (action === 'use') {
    result = useInventorySlot(player, inventory, data.slot);
  } else if (action === 'use-quick') {
    if (!Number.isInteger(data.quickSlot) ||
        data.quickSlot < 0 || data.quickSlot >= Inventory.QUICK_SLOT_COUNT) {
      return { error: 'invalid-slot' };
    }
    const slotIndex = inventory.quickSlots[data.quickSlot];
    result = slotIndex === null
      ? { error: 'empty-slot' }
      : useInventorySlot(player, inventory, slotIndex);
  } else {
    return { error: 'invalid-action' };
  }

  if (!result || result.error) return { error: result && result.error || 'invalid-action' };
  if (result.weaponChange) {
    applyWeaponChange(player, result.weaponChange.previous, result.weaponChange.next);
  }

  character.inventory = result.inventory;
  saveAccounts();
  if (result.effect && result.effect.type === 'health') {
    player.health = Math.min(100, (Number(player.health) || 0) + result.effect.amount);
  } else if (result.effect && result.effect.type === 'armour') {
    player.armour = Math.min(100, (Number(player.armour) || 0) + result.effect.amount);
  }

  if (openInventories.has(player.id)) {
    updateInventoryClient(player);
    if (result.notice) player.call('ragerp:inventory:notice', [result.notice]);
  } else if (result.notice) {
    message(player, result.notice);
  }
  return { success: true };
}

function performVehicleInventoryTransfer(player, data) {
  const session = openVehicleTrunks.get(player.id);
  if (!session) return { error: 'no-vehicle-trunk' };
  if (!session.vehicle || !mp.vehicles.exists(session.vehicle) ||
      !playerNearVehicle(player, session.vehicle, 3.5)) {
    return { error: 'vehicle-too-far' };
  }

  const vehicleInfo = starterVehicleForEntity(session.vehicle);
  if (!vehicleInfo || vehicleInfo.vehicle.vehicleId !== session.vehicleId ||
      vehicleTrunkUsers.get(session.vehicleId) !== player.id ||
      !hasVehicleAccess(player, vehicleInfo)) {
    return { error: 'no-vehicle-access' };
  }

  const character = characterFor(player);
  if (!character) return { error: 'no-character' };
  const playerInventory = ensureCharacterInventory(character);
  const trunkInventory = Inventory.normalizeInventory(vehicleInfo.vehicle.trunkInventory);
  const direction = data.direction;
  const transfer = direction === 'to-trunk'
    ? Inventory.transferItems(
      playerInventory,
      trunkInventory,
      data.slot,
      data.quantity,
      VehicleAccess.TRUNK_CAPACITY_WEIGHT
    )
    : direction === 'to-player'
      ? Inventory.transferItems(
        trunkInventory,
        playerInventory,
        data.slot,
        data.quantity,
        Inventory.MAX_WEIGHT
      )
      : { error: 'invalid-direction' };
  if (transfer.error) return transfer;

  const previousPlayerInventory = character.inventory;
  const updatedVehicle = Object.assign({}, vehicleInfo.vehicle, {
    trunkInventory: direction === 'to-trunk'
      ? transfer.targetInventory
      : transfer.sourceInventory
  });
  character.inventory = direction === 'to-trunk'
    ? transfer.sourceInventory
    : transfer.targetInventory;
  try {
    persistVehicleRecord(vehicleInfo.account, updatedVehicle);
  } catch (error) {
    character.inventory = previousPlayerInventory;
    throw error;
  }

  updateInventoryClient(player);
  return { success: true };
}

function performVehicleInventoryMove(player, data) {
  const session = openVehicleTrunks.get(player.id);
  if (!session) return { error: 'no-vehicle-trunk' };
  if (!session.vehicle || !mp.vehicles.exists(session.vehicle) ||
      !playerNearVehicle(player, session.vehicle, 3.5)) {
    return { error: 'vehicle-too-far' };
  }
  const vehicleInfo = starterVehicleForEntity(session.vehicle);
  if (!vehicleInfo || vehicleInfo.vehicle.vehicleId !== session.vehicleId ||
      vehicleTrunkUsers.get(session.vehicleId) !== player.id ||
      !hasVehicleAccess(player, vehicleInfo)) {
    return { error: 'no-vehicle-access' };
  }

  const moved = Inventory.moveSlot(
    Inventory.normalizeInventory(vehicleInfo.vehicle.trunkInventory),
    data.from,
    data.to
  );
  if (moved.error) return moved;
  const updatedVehicle = Object.assign({}, vehicleInfo.vehicle, {
    trunkInventory: moved.inventory
  });
  try {
    persistVehicleRecord(vehicleInfo.account, updatedVehicle);
  } catch (error) {
    throw error;
  }
  updateInventoryClient(player);
  return { success: true };
}

function russianPlateForStaticId(staticId) {
  const digits = String(staticId).replace(/\D/g, '').padStart(6, '0');
  if (!/^\d{6}$/.test(digits)) {
    throw new Error('Cannot generate a vehicle plate without a valid static ID.');
  }

  const letterCode = Number(digits.slice(3));
  const letters = [
    russianPlateLetters[Math.floor(letterCode / 144)],
    russianPlateLetters[Math.floor(letterCode / 12) % 12],
    russianPlateLetters[letterCode % 12]
  ];
  return `${letters[0]}${digits.slice(0, 3)}${letters[1]}${letters[2]}`;
}

function newVehicleId() {
  return crypto.randomBytes(16).toString('hex');
}

function purchasedVehiclesFor(account) {
  if (!account || !account.character) return [];
  const vehicles = account.character.purchasedVehicles;
  if (vehicles === undefined) return [];
  if (!Array.isArray(vehicles)) {
    throw new Error('Purchased vehicle data must be an array.');
  }
  return vehicles;
}

function purchasedVehicleById(account, vehicleId) {
  return purchasedVehiclesFor(account).find((vehicle) =>
    vehicle && vehicle.vehicleId === vehicleId &&
    PersonalVehicles.isSupportedModel(vehicle.model)
  ) || null;
}

function newVehiclePlate() {
  const usedPlates = new Set();
  Object.keys(accounts).forEach((accountKey) => {
    const character = accounts[accountKey] && accounts[accountKey].character;
    if (!character) return;
    const vehicles = [character.starterVehicle].concat(
      Array.isArray(character.purchasedVehicles) ? character.purchasedVehicles : []
    );
    vehicles.forEach((vehicle) => {
      if (vehicle && typeof vehicle.plate === 'string') usedPlates.add(vehicle.plate);
    });
  });
  marketplaceManager.listings().forEach(({ listing }) => {
    if (listing.kind === 'vehicle' && typeof listing.asset.plate === 'string') {
      usedPlates.add(listing.asset.plate);
    }
  });

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const digits = String(crypto.randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, '0');
    const plate = russianPlateForStaticId(digits);
    if (!usedPlates.has(plate)) return plate;
  }
  throw new Error('Could not generate a unique vehicle plate.');
}

function persistVehicleRecord(account, vehicleRecord) {
  if (!account || !account.character || !vehicleRecord) {
    throw new Error('Cannot persist an invalid personal vehicle record.');
  }

  const character = account.character;
  const starterVehicle = character.starterVehicle;
  const purchasedVehicles = purchasedVehiclesFor(account);
  const purchasedIndex = purchasedVehicles.findIndex((vehicle) =>
    vehicle && vehicle.vehicleId === vehicleRecord.vehicleId
  );
  let previous;
  if (starterVehicle && starterVehicle.vehicleId === vehicleRecord.vehicleId) {
    previous = starterVehicle;
    character.starterVehicle = vehicleRecord;
  } else if (purchasedIndex >= 0) {
    previous = character.purchasedVehicles;
    const updatedVehicles = purchasedVehicles.slice();
    updatedVehicles[purchasedIndex] = vehicleRecord;
    character.purchasedVehicles = updatedVehicles;
  } else {
    throw new Error('Personal vehicle record was not found on its owner account.');
  }

  try {
    saveAccounts();
  } catch (error) {
    if (starterVehicle && starterVehicle.vehicleId === vehicleRecord.vehicleId) {
      character.starterVehicle = previous;
    } else {
      character.purchasedVehicles = previous;
    }
    throw error;
  }
}

function ensureStarterVehicle(account) {
  if (!account.character) return null;

  const starterVehicle = account.character.starterVehicle;
  if (starterVehicle &&
      starterVehicle.model === starterVehicleModel &&
      /^[ABEKMHOPCTYX]\d{3}[ABEKMHOPCTYX]{2}$/.test(String(starterVehicle.plate || '')) &&
      /^\d{2,3}$/.test(String(starterVehicle.region || ''))) {
    const normalized = VehicleAccess.normalizeVehicleRecord(
      starterVehicle,
      ensureStaticId(account),
      newVehicleId
    );
    if (normalized.error) throw new Error('Could not normalize the personal vehicle record.');
    if (normalized.changed) {
      backupAccountsBeforeVehicleMigration();
      persistVehicleRecord(account, normalized.vehicle);
      return normalized.vehicle;
    }
    return starterVehicle;
  }

  if (starterVehicle) backupAccountsBeforeVehicleMigration();
  const staticId = ensureStaticId(account);
  const vehicle = {
    model: starterVehicleModel,
    plate: russianPlateForStaticId(staticId),
    region: starterVehicleRegion,
    vehicleId: newVehicleId(),
    keyHolderStaticIds: [],
    locked: false,
    trunkInventory: Inventory.createEmptyInventory()
  };
  persistVehicleRecord(account, vehicle);
  return account.character.starterVehicle;
}

function starterVehicleForEntity(entity) {
  for (const [accountKey, spawnedVehicle] of spawnedStarterVehicles) {
    if (!spawnedVehicle || !mp.vehicles.exists(spawnedVehicle)) {
      spawnedStarterVehicles.delete(accountKey);
      continue;
    }
    if (spawnedVehicle !== entity) continue;

    const account = accounts[accountKey];
    if (!account || !account.character) return null;
    const vehicle = ensureStarterVehicle(account);
    if (!vehicle) return null;
    return {
      accountKey,
      account,
      vehicle,
      entity: spawnedVehicle,
      ownerStaticId: ensureStaticId(account),
      vehicleType: 'starter'
    };
  }

  for (const [vehicleId, spawned] of spawnedPurchasedVehicles) {
    const spawnedVehicle = spawned && spawned.entity;
    if (!spawnedVehicle || !mp.vehicles.exists(spawnedVehicle)) {
      spawnedPurchasedVehicles.delete(vehicleId);
      continue;
    }
    if (spawnedVehicle !== entity) continue;

    const account = accounts[spawned.accountKey];
    if (!account || !account.character) return null;
    const vehicle = purchasedVehicleById(account, vehicleId);
    if (!vehicle) return null;
    return {
      accountKey: spawned.accountKey,
      account,
      vehicle,
      entity: spawnedVehicle,
      ownerStaticId: ensureStaticId(account),
      vehicleType: 'purchased'
    };
  }
  return null;
}

function hasVehicleAccess(player, vehicleInfo) {
  if (!player || !vehicleInfo) return false;
  return VehicleAccess.hasKey(
    vehicleInfo.vehicle,
    vehicleInfo.ownerStaticId,
    ensureStaticId(getAccount(player))
  ) || hotwiredVehicles.get(vehicleInfo.vehicle.vehicleId) === vehicleInfo.entity;
}

function vehicleIsLocked(vehicleInfo) {
  return Boolean(vehicleInfo && vehicleInfo.vehicle.locked) &&
    hotwiredVehicles.get(vehicleInfo.vehicle.vehicleId) !== vehicleInfo.entity;
}

function clearVehicleRuntimeState(entity) {
  const vehicleInfo = starterVehicleForEntity(entity);
  if (!vehicleInfo) return;

  const vehicleId = vehicleInfo.vehicle.vehicleId;
  const attempt = theftAttemptRegistry.getByVehicle(vehicleId);
  if (attempt) cancelTheftAttempt(attempt, 'Взлом отменён: автомобиль покинул город.');
  hotwiredVehicles.delete(vehicleId);
  vehicleDoorStates.delete(vehicleId);
  const userId = vehicleTrunkUsers.get(vehicleId);
  if (userId !== undefined) {
    const user = openVehicleTrunks.get(userId);
    if (user) {
      closeVehicleTrunk(user.player);
      openInventories.delete(userId);
      if (mp.players.exists(user.player)) {
        user.player.call('ragerp:inventory:close');
        message(user.player, 'Багажник закрылся: автомобиль покинул город.');
      }
    }
  }
  if (vehicleInfo.vehicleType === 'purchased') {
    const spawned = spawnedPurchasedVehicles.get(vehicleId);
    if (spawned && spawned.entity === entity) spawnedPurchasedVehicles.delete(vehicleId);
  }
}

function vehicleKeysFor(player, selectedVehicle) {
  const account = getAccount(player);
  const vehicle = selectedVehicle || ensureStarterVehicle(account);
  if (!vehicle) return [];
  return vehicle.keyHolderStaticIds.map((staticId) => {
    const target = accountByStaticId(staticId);
    return {
      staticId,
      name: target && target.account.character
        ? `${target.account.character.firstName} ${target.account.character.lastName}`
        : 'Персонаж не найден'
    };
  });
}

function starterVehicleState(player) {
  const account = getAccount(player);
  const starterVehicle = ensureStarterVehicle(account);
  if (!starterVehicle) return null;

  const key = sessions.get(player.id);
  let vehicle = spawnedStarterVehicles.get(key);
  if (vehicle && !mp.vehicles.exists(vehicle)) {
    spawnedStarterVehicles.delete(key);
    vehicle = null;
  }

  const state = {
    vehicleId: starterVehicle.vehicleId,
    model: starterVehicle.model,
    name: starterVehicleName,
    plate: starterVehicle.plate,
    region: starterVehicle.region,
    locked: vehicle
      ? vehicleIsLocked(starterVehicleForEntity(vehicle))
      : starterVehicle.locked,
    isOut: Boolean(vehicle),
    impounded: Boolean(starterVehicle.impound)
  };
  if (vehicle) {
    state.x = Number(vehicle.position.x);
    state.y = Number(vehicle.position.y);
    state.z = Number(vehicle.position.z);
  }
  return state;
}

function purchasedVehicleStatesFor(player) {
  const account = getAccount(player);
  return purchasedVehiclesFor(account).map((vehicle) => {
    const spawned = spawnedPurchasedVehicles.get(vehicle.vehicleId);
    const entity = spawned && mp.vehicles.exists(spawned.entity)
      ? spawned.entity
      : null;
    if (!entity && spawned) spawnedPurchasedVehicles.delete(vehicle.vehicleId);
    const vehicleInfo = entity ? starterVehicleForEntity(entity) : null;
    const state = {
      vehicleId: vehicle.vehicleId,
      model: PersonalVehicles.canonicalModel(vehicle.model),
      name: vehicle.name || PersonalVehicles.nameForModel(vehicle.model) || 'Личный автомобиль',
      plate: vehicle.plate,
      region: vehicle.region,
      locked: entity ? vehicleIsLocked(vehicleInfo) : Boolean(vehicle.locked),
      isOut: Boolean(entity),
      impounded: Boolean(vehicle.impound),
      keyHolders: vehicleKeysFor(player, vehicle)
    };
    if (entity) {
      state.x = Number(entity.position.x);
      state.y = Number(entity.position.y);
      state.z = Number(entity.position.z);
    }
    return state;
  });
}

function garageStateFor(player) {
  const starterVehicle = starterVehicleState(player);
  const purchasedVehicles = purchasedVehicleStatesFor(player);
  const vehicles = [];
  if (starterVehicle) {
    vehicles.push({
      vehicleId: starterVehicle.vehicleId,
      name: starterVehicleName,
      plate: `${starterVehicle.plate} ${starterVehicle.region}`,
      isOut: starterVehicle.isOut,
      impounded: Boolean(starterVehicle.impounded)
    });
  }
  purchasedVehicles.forEach((vehicle) => {
    vehicles.push({
      vehicleId: vehicle.vehicleId,
      name: vehicle.name,
      plate: `${vehicle.plate} ${vehicle.region}`,
      isOut: vehicle.isOut,
      impounded: Boolean(vehicle.impounded)
    });
  });
  return { vehicles };
}

function retrieveGarageVehicle(player, vehicleId) {
  const account = getAccount(player);
  const accountKey = sessions.get(player.id);
  const starterVehicle = ensureStarterVehicle(account);
  const isStarter = starterVehicle && starterVehicle.vehicleId === vehicleId;
  const vehicle = isStarter
    ? starterVehicle
    : purchasedVehicleById(account, vehicleId);
  if (!vehicle) {
    message(player, 'Этот автомобиль не найден среди твоих личных машин.');
    return;
  }
  if (vehicle.impound) {
    message(player, `Автомобиль помещён на спецстоянку ГИБДД: ${vehicle.impound.reason}. Обратись в ГИБДД для снятия ограничения.`);
    return;
  }

  const spawned = isStarter
    ? spawnedStarterVehicles.get(accountKey)
    : spawnedPurchasedVehicles.get(vehicle.vehicleId);
  const existing = isStarter ? spawned : spawned && spawned.entity;
  if (existing && mp.vehicles.exists(existing)) {
    message(player, 'Этот автомобиль уже находится в городе. Верни его в гараж перед повторным вызовом.');
    return;
  }
  if (isStarter) {
    spawnedStarterVehicles.delete(accountKey);
  } else if (spawned) {
    spawnedPurchasedVehicles.delete(vehicle.vehicleId);
  }

  const occupants = [];
  mp.vehicles.forEach((otherVehicle) => {
    if (otherVehicle.dimension !== 0 || !isValidPosition(otherVehicle.position)) return;
    occupants.push({
      x: Number(otherVehicle.position.x),
      y: Number(otherVehicle.position.y),
      z: Number(otherVehicle.position.z),
      dimension: otherVehicle.dimension
    });
  });
  mp.players.forEach((otherPlayer) => {
    if (otherPlayer.dimension !== 0 || !isValidPosition(otherPlayer.position)) return;
    occupants.push({
      x: Number(otherPlayer.position.x),
      y: Number(otherPlayer.position.y),
      z: Number(otherPlayer.position.z),
      dimension: otherPlayer.dimension
    });
  });

  const parkingSpot = Parking.nearestFreeParkingSpot(
    Garage.GARAGE_POSITION,
    occupants,
    0
  );
  if (!parkingSpot) {
    message(player, 'Рядом с гаражом нет свободного места для автомобиля.');
    return;
  }

  const model = isStarter
    ? starterVehicle.model
    : PersonalVehicles.canonicalModel(vehicle.model);
  const entity = mp.vehicles.new(
    mp.joaat(model),
    new mp.Vector3(parkingSpot.x, parkingSpot.y, parkingSpot.z),
    {
      heading: parkingSpot.heading,
      dimension: 0,
      numberPlate: `${vehicle.plate}${vehicle.region}`,
      locked: false,
      engine: false
    }
  );
  if (!entity) {
    message(player, 'Не удалось выдать автомобиль. Попробуй ещё раз.');
    return;
  }

  if (isStarter) {
    spawnedStarterVehicles.set(accountKey, entity);
    registerVehicleFuel(entity, accountKey, model);
  } else {
    spawnedPurchasedVehicles.set(vehicle.vehicleId, { accountKey, entity });
    registerVehicleFuel(entity, accountKey, model, vehicle.vehicleId);
  }
  player.call('ragerp:garage:state', [JSON.stringify(garageStateFor(player))]);
  player.call('ragerp:garage:notice', ['Автомобиль выдан на парковку рядом с гаражом.']);
}

function phoneNumbersFor(starterVehicle, purchasedVehicles) {
  return [starterVehicle].concat(purchasedVehicles || [])
    .filter((vehicle) => vehicle && vehicle.plate)
    .map((vehicle) => ({
      plate: vehicle.plate,
      region: vehicle.region,
      vehicleName: vehicle.name
    }));
}

function summonStarterVehicle(player) {
  const account = getAccount(player);
  const key = sessions.get(player.id);
  const starterVehicle = ensureStarterVehicle(account);
  if (starterVehicle && starterVehicle.impound) {
    phoneNotice(player, `Автомобиль помещён на спецстоянку ГИБДД: ${starterVehicle.impound.reason}.`);
    return;
  }
  const existing = spawnedStarterVehicles.get(key);
  if (existing && mp.vehicles.exists(existing)) {
    if (player.vehicle) {
      phoneNotice(player, 'Выйди из машины перед повторным вызовом стартового автомобиля.');
      return;
    }

    const lastCall = vehicleCallCooldowns.get(player.id) || 0;
    if (Date.now() - lastCall < 3000) {
      phoneNotice(player, 'Подожди немного перед следующим вызовом машины.');
      return;
    }
    vehicleCallCooldowns.set(player.id, Date.now());

    const occupants = [];
    mp.vehicles.forEach((vehicle) => {
      if (vehicle === existing ||
          vehicle.dimension !== player.dimension ||
          !isValidPosition(vehicle.position)) return;
      occupants.push({
        x: Number(vehicle.position.x),
        y: Number(vehicle.position.y),
        z: Number(vehicle.position.z),
        dimension: vehicle.dimension
      });
    });
    mp.players.forEach((otherPlayer) => {
      if (otherPlayer.dimension !== player.dimension ||
          !isValidPosition(otherPlayer.position)) return;
      occupants.push({
        x: Number(otherPlayer.position.x),
        y: Number(otherPlayer.position.y),
        z: Number(otherPlayer.position.z),
        dimension: otherPlayer.dimension
      });
    });

    let parkingSpot = Parking.nearestFreeParkingSpot(
      player.position,
      occupants,
      player.dimension
    );
    if (!parkingSpot) {
      parkingSpot = Parking.nearestParkingSpot(player.position);
    }
    if (!parkingSpot) {
      phoneNotice(player, 'Не удалось найти парковочное место для машины.');
      return;
    }

    clearVehicleRuntimeState(existing);
    existing.destroy();
    unregisterVehicleFuel(existing);
    const respawned = mp.vehicles.new(
      mp.joaat(starterVehicle.model),
      new mp.Vector3(parkingSpot.x, parkingSpot.y, parkingSpot.z),
      {
        heading: parkingSpot.heading,
        dimension: player.dimension,
        numberPlate: `${starterVehicle.plate}${starterVehicle.region}`,
        locked: false,
        engine: false
      }
    );
    if (!respawned) {
      spawnedStarterVehicles.delete(key);
      phoneNotice(player, 'Не удалось переспавнить автомобиль. Попробуй ещё раз.');
      return;
    }

    spawnedStarterVehicles.set(key, respawned);
    registerVehicleFuel(respawned, key, starterVehicle.model);
    player.call('ragerp:phone:waypoint', [JSON.stringify({
      x: parkingSpot.x,
      y: parkingSpot.y
    })]);
    const vehicleState = starterVehicleState(player);
    const ownedVehicles = purchasedVehicleStatesFor(player);
    updatePhone(player, {
      starterVehicle: vehicleState,
      ownedVehicles,
      vehiclePassport: vehiclePassportFor(player),
      numbers: phoneNumbersFor(vehicleState, ownedVehicles),
      notice: `Твоя ${starterVehicleName} переспавнена на ближайшей парковке. Метка GPS обновлена.`
    });
    return;
  }

  const lastCall = vehicleCallCooldowns.get(player.id) || 0;
  if (Date.now() - lastCall < 3000) {
    phoneNotice(player, 'Подожди немного перед следующим вызовом машины.');
    return;
  }
  if (player.vehicle) {
    phoneNotice(player, 'Выйди из машины перед вызовом стартового автомобиля.');
    return;
  }

  vehicleCallCooldowns.set(player.id, Date.now());
  const occupants = [];
  mp.vehicles.forEach((vehicle) => {
    if (vehicle.dimension !== player.dimension || !isValidPosition(vehicle.position)) return;
    occupants.push({
      x: Number(vehicle.position.x),
      y: Number(vehicle.position.y),
      z: Number(vehicle.position.z),
      dimension: vehicle.dimension
    });
  });
  mp.players.forEach((otherPlayer) => {
    if (otherPlayer.dimension !== player.dimension || !isValidPosition(otherPlayer.position)) return;
    occupants.push({
      x: Number(otherPlayer.position.x),
      y: Number(otherPlayer.position.y),
      z: Number(otherPlayer.position.z),
      dimension: otherPlayer.dimension
    });
  });
  const parkingSpot = Parking.nearestFreeParkingSpot(player.position, occupants, player.dimension);
  if (!parkingSpot) {
    phoneNotice(player, 'Свободных мест на парковках нет. Попробуй вызвать машину позже.');
    return;
  }

  const vehicle = mp.vehicles.new(
    mp.joaat(starterVehicle.model),
    new mp.Vector3(parkingSpot.x, parkingSpot.y, parkingSpot.z),
    {
      heading: parkingSpot.heading,
      dimension: player.dimension,
      numberPlate: `${starterVehicle.plate}${starterVehicle.region}`,
      locked: false,
      engine: false
    }
  );
  if (!vehicle) {
    phoneNotice(player, 'Не удалось создать автомобиль. Попробуй ещё раз.');
    return;
  }

  spawnedStarterVehicles.set(key, vehicle);
  registerVehicleFuel(vehicle, key, starterVehicle.model);
  player.call('ragerp:phone:waypoint', [JSON.stringify({
    x: parkingSpot.x,
    y: parkingSpot.y
  })]);
  const plateLabel = `${starterVehicle.plate} ${starterVehicle.region}`;
  const vehicleState = starterVehicleState(player);
  const ownedVehicles = purchasedVehicleStatesFor(player);
  updatePhone(player, {
    starterVehicle: vehicleState,
    ownedVehicles,
    vehiclePassport: vehiclePassportFor(player),
    numbers: phoneNumbersFor(vehicleState, ownedVehicles),
    notice: `Твоя ${starterVehicleName} припаркована. Метка GPS добавлена. Номер: ${plateLabel}.`
  });
}

function summonPurchasedVehicle(player, vehicleId) {
  const account = getAccount(player);
  const vehicle = purchasedVehicleById(account, vehicleId);
  if (!vehicle) {
    phoneNotice(player, 'Этот автомобиль не найден в твоём гараже.');
    return;
  }
  if (vehicle.impound) {
    phoneNotice(player, `Автомобиль помещён на спецстоянку ГИБДД: ${vehicle.impound.reason}.`);
    return;
  }
  if (player.vehicle) {
    phoneNotice(player, 'Выйди из машины перед вызовом личного автомобиля.');
    return;
  }

  const lastCall = vehicleCallCooldowns.get(player.id) || 0;
  if (Date.now() - lastCall < 3000) {
    phoneNotice(player, 'Подожди немного перед следующим вызовом машины.');
    return;
  }

  const key = sessions.get(player.id);
  const spawned = spawnedPurchasedVehicles.get(vehicle.vehicleId);
  let existing = spawned && spawned.entity;
  if (existing && !mp.vehicles.exists(existing)) {
    spawnedPurchasedVehicles.delete(vehicle.vehicleId);
    existing = null;
  }
  if (existing) {
    let occupied = false;
    mp.players.forEach((otherPlayer) => {
      if (otherPlayer.vehicle === existing) occupied = true;
    });
    if (occupied) {
      phoneNotice(player, 'Сначала дождись, пока другие игроки выйдут из автомобиля.');
      return;
    }
  }

  const occupants = [];
  mp.vehicles.forEach((otherVehicle) => {
    if (otherVehicle === existing ||
        otherVehicle.dimension !== player.dimension ||
        !isValidPosition(otherVehicle.position)) return;
    occupants.push({
      x: Number(otherVehicle.position.x),
      y: Number(otherVehicle.position.y),
      z: Number(otherVehicle.position.z),
      dimension: otherVehicle.dimension
    });
  });
  mp.players.forEach((otherPlayer) => {
    if (otherPlayer.dimension !== player.dimension ||
        !isValidPosition(otherPlayer.position)) return;
    occupants.push({
      x: Number(otherPlayer.position.x),
      y: Number(otherPlayer.position.y),
      z: Number(otherPlayer.position.z),
      dimension: otherPlayer.dimension
    });
  });

  const parkingSpot = Parking.nearestFreeParkingSpot(
    player.position,
    occupants,
    player.dimension
  );
  if (!parkingSpot) {
    phoneNotice(player, 'Свободных мест на парковках нет. Попробуй вызвать машину позже.');
    return;
  }

  vehicleCallCooldowns.set(player.id, Date.now());
  if (existing) {
    clearVehicleRuntimeState(existing);
    existing.destroy();
    unregisterVehicleFuel(existing);
  }

  const model = PersonalVehicles.canonicalModel(vehicle.model);
  const entity = mp.vehicles.new(
    mp.joaat(model),
    new mp.Vector3(parkingSpot.x, parkingSpot.y, parkingSpot.z),
    {
      heading: parkingSpot.heading,
      dimension: player.dimension,
      numberPlate: `${vehicle.plate}${vehicle.region}`,
      locked: false,
      engine: false
    }
  );
  if (!entity) {
    phoneNotice(player, 'Не удалось создать автомобиль. Попробуй ещё раз.');
    return;
  }

  spawnedPurchasedVehicles.set(vehicle.vehicleId, { accountKey: key, entity });
  registerVehicleFuel(entity, key, model, vehicle.vehicleId);
  player.call('ragerp:phone:waypoint', [JSON.stringify({
    x: parkingSpot.x,
    y: parkingSpot.y
  })]);
  const ownedVehicles = purchasedVehicleStatesFor(player);
  updatePhone(player, {
    ownedVehicles,
    numbers: phoneNumbersFor(starterVehicleState(player), ownedVehicles),
    notice: `Твоя ${vehicle.name || PersonalVehicles.nameForModel(vehicle.model) ||
      'личная машина'} припаркована. Метка GPS добавлена.`
  });
}

function distanceSquared(first, second) {
  if (!isValidPosition(first) || !isValidPosition(second)) return Infinity;
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function playerNearVehicle(player, vehicle, radius) {
  return player.dimension === vehicle.dimension &&
    distanceSquared(player.position, vehicle.position) <= radius * radius;
}

function setVehicleDoorForNearbyPlayers(vehicle, doorIndex, open) {
  mp.players.forEach((player) => {
    if (player.dimension !== vehicle.dimension ||
        distanceSquared(player.position, vehicle.position) > 80 * 80) return;
    player.call('ragerp:vehicle:door', [vehicle.id, doorIndex, open]);
  });
}

function setVehicleCompartmentState(vehicleInfo, compartment, open) {
  const state = vehicleDoorStates.get(vehicleInfo.vehicle.vehicleId) || {
    hoodOpen: false,
    trunkOpen: false
  };
  const doorIndex = compartment === 'hood' ? 4 : 5;
  state[compartment === 'hood' ? 'hoodOpen' : 'trunkOpen'] = open;
  vehicleDoorStates.set(vehicleInfo.vehicle.vehicleId, state);
  setVehicleDoorForNearbyPlayers(vehicleInfo.entity, doorIndex, open);
}

function closeVehicleTrunk(player) {
  const session = openVehicleTrunks.get(player.id);
  if (!session) return;
  openVehicleTrunks.delete(player.id);
  if (vehicleTrunkUsers.get(session.vehicleId) === player.id) {
    vehicleTrunkUsers.delete(session.vehicleId);
  }
  if (session.vehicle && mp.vehicles.exists(session.vehicle)) {
    setVehicleCompartmentState(
      { vehicle: { vehicleId: session.vehicleId }, entity: session.vehicle },
      'trunk',
      false
    );
  }
}

function openVehicleTrunk(player, vehicle) {
  if (!characterFor(player) || player.dimension !== 0 || player.vehicle ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openMarketplaces.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) ||
      hudNotifications.has(player.id)) {
    message(player, 'Багажник сейчас недоступен.');
    return;
  }
  const vehicleInfo = starterVehicleForEntity(vehicle);
  if (!vehicleInfo || !playerNearVehicle(player, vehicle, 3.5)) {
    message(player, 'Подойди ближе к личному автомобилю.');
    return;
  }
  if (!hasVehicleAccess(player, vehicleInfo)) {
    message(player, 'У тебя нет ключа от этого автомобиля.');
    return;
  }
  if (vehicleTrunkUsers.has(vehicleInfo.vehicle.vehicleId)) {
    message(player, 'Багажник уже используется другим игроком.');
    return;
  }

  const session = {
    vehicleId: vehicleInfo.vehicle.vehicleId,
    vehicle,
    player
  };
  openVehicleTrunks.set(player.id, session);
  vehicleTrunkUsers.set(session.vehicleId, player.id);
  openInventories.add(player.id);
  setVehicleCompartmentState(vehicleInfo, 'trunk', true);
  try {
    const state = inventoryStateFor(player);
    if (!state || !state.vehicleTrunk) throw new Error('Vehicle trunk state is unavailable.');
    player.call('ragerp:inventory:open', [JSON.stringify(state)]);
  } catch (error) {
    closeVehicleTrunk(player);
    openInventories.delete(player.id);
    console.error('[RageRP vehicle] Could not open trunk:', error);
    message(player, 'Не удалось открыть багажник.');
  }
}

function toggleVehicleLock(player, vehicleInfo) {
  if (!vehicleInfo || !mp.vehicles.exists(vehicleInfo.entity)) return false;
  if (!VehicleAccess.hasKey(
    vehicleInfo.vehicle,
    vehicleInfo.ownerStaticId,
    ensureStaticId(getAccount(player))
  )) {
    message(player, 'У тебя нет ключа от этого автомобиля.');
    return false;
  }

  const locked = !vehicleIsLocked(vehicleInfo);
  const updated = Object.assign({}, vehicleInfo.vehicle, { locked });
  persistVehicleRecord(vehicleInfo.account, updated);
  vehicleInfo.vehicle = updated;
  vehicleInfo.entity.locked = false;
  player.call('ragerp:vehicle:lock-animation', [locked]);
  message(player, locked ? 'Автомобиль закрыт.' : 'Автомобиль открыт.');
  return true;
}

function cancelTheftAttempt(attempt, notice) {
  if (attempt.timeout) clearTimeout(attempt.timeout);
  theftAttemptRegistry.release(attempt);
  if (notice && mp.players.exists(attempt.player)) message(attempt.player, notice);
}

function maybeSendPoliceTheftAlert(stage, player, vehicleInfo) {
  const settings = VehicleTheftConfig.policeAlert;
  const confirmedTheft = stage === 'vehicle-started';
  if (!confirmedTheft &&
      !VehicleAccess.shouldAlertPolice(stage, Math.random(), settings)) return;
  const alert = {
    type: 'vehicle-theft',
    stage,
    vehicleId: vehicleInfo.vehicle.vehicleId,
    plate: `${vehicleInfo.vehicle.plate} ${vehicleInfo.vehicle.region}`,
    model: vehicleInfo.vehicle.model,
    position: {
      x: Number(vehicleInfo.entity.position.x),
      y: Number(vehicleInfo.entity.position.y),
      z: Number(vehicleInfo.entity.position.z)
    },
    dimension: vehicleInfo.entity.dimension
  };
  if (confirmedTheft) {
    alert.suspectStaticId = ensureStaticId(getAccount(player));
  } else {
    alert.suspectStaticId = null;
  }
  const call = processPoliceTheftAlert(alert, player);
  if (!call) return;
  alert.callId = call.id;
  mp.events.call('ragerp:police:vehicle-theft', JSON.stringify(alert));
}

function completeTheftAttempt(attempt) {
  if (theftAttemptRegistry.getByVehicle(attempt.vehicleId) !== attempt) return;
  cancelTheftAttempt(attempt, null);

  if (!mp.players.exists(attempt.player) ||
      !attempt.vehicle || !mp.vehicles.exists(attempt.vehicle) ||
      !playerNearVehicle(attempt.player, attempt.vehicle, 3.5) ||
      attempt.player.vehicle) {
    if (mp.players.exists(attempt.player)) {
      message(attempt.player, 'Взлом отменён: ты отошёл от автомобиля.');
    }
    return;
  }

  const vehicleInfo = starterVehicleForEntity(attempt.vehicle);
  if (!vehicleInfo || vehicleInfo.vehicle.vehicleId !== attempt.vehicleId ||
      vehicleInfo.accountKey !== attempt.ownerAccountKey ||
      !vehicleIsLocked(vehicleInfo) ||
      VehicleAccess.hasKey(
        vehicleInfo.vehicle,
        vehicleInfo.ownerStaticId,
        ensureStaticId(getAccount(attempt.player))
      )) {
    message(attempt.player, 'Взлом отменён: состояние автомобиля изменилось.');
    return;
  }

  const character = characterFor(attempt.player);
  const inventory = ensureCharacterInventory(character);
  if (Inventory.countItems(inventory, 'lockpick') < 1) {
    message(attempt.player, 'Взлом отменён: у тебя больше нет отмычки.');
    return;
  }

  const outcome = VehicleAccess.resolveTheftOutcome(
    Math.random(),
    Math.random(),
    VehicleTheftConfig
  );
  if (outcome.error) throw new Error('Vehicle theft settings are invalid.');
  if (!outcome.success) {
    attempt.vehicle.locked = false;
    if (outcome.lockpickBroken) {
      const removed = Inventory.removeItems(inventory, 'lockpick', 1);
      if (!removed.error) {
        character.inventory = removed.inventory;
        try {
          saveAccounts();
        } catch (error) {
          character.inventory = inventory;
          console.error('[RageRP vehicle] Could not save a broken lockpick:', error);
          message(attempt.player, 'Не удалось сохранить результат взлома.');
          return;
        }
      }
    }
    message(attempt.player, outcome.lockpickBroken
      ? 'Не удалось взломать автомобиль. Отмычка сломалась.'
      : 'Не удалось взломать автомобиль.');
    maybeSendPoliceTheftAlert('failure', attempt.player, vehicleInfo);
    return;
  }

  hotwiredVehicles.set(attempt.vehicleId, attempt.vehicle);
  message(attempt.player, 'Замок вскрыт. Двигатель можно запустить без штатного ключа.');
  maybeSendPoliceTheftAlert('success', attempt.player, vehicleInfo);
}

function startTheftAttempt(player, vehicle) {
  if (!characterFor(player) || player.dimension !== 0 || player.vehicle ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) ||
      hudNotifications.has(player.id)) return;

  const vehicleInfo = starterVehicleForEntity(vehicle);
  if (!vehicleInfo || !playerNearVehicle(player, vehicle, 3.5)) {
    message(player, 'Подойди ближе к личному автомобилю.');
    return;
  }
  if (!vehicleIsLocked(vehicleInfo)) {
    message(player, 'Автомобиль не закрыт.');
    return;
  }
  if (hasVehicleAccess(player, vehicleInfo)) {
    message(player, 'У тебя уже есть доступ к этому автомобилю.');
    return;
  }
  if (theftAttemptRegistry.getByPlayer(player.id) ||
      theftAttemptRegistry.getByVehicle(vehicleInfo.vehicle.vehicleId)) {
    message(player, 'Кто-то уже пытается взломать автомобиль.');
    return;
  }
  const inventory = ensureCharacterInventory(characterFor(player));
  if (Inventory.countItems(inventory, 'lockpick') < 1) {
    message(player, 'Для взлома нужна отмычка.');
    return;
  }

  const attempt = {
    vehicleId: vehicleInfo.vehicle.vehicleId,
    playerId: player.id,
    ownerAccountKey: vehicleInfo.accountKey,
    vehicle,
    player,
    timeout: null
  };
  if (!theftAttemptRegistry.reserve(attempt)) {
    message(player, 'Кто-то уже пытается взломать автомобиль.');
    return;
  }
  attempt.timeout = setTimeout(
    () => completeTheftAttempt(attempt),
    VehicleTheftConfig.attemptDurationMs
  );
  message(player, 'Начался взлом замка. Не отходи от автомобиля.');
  maybeSendPoliceTheftAlert('attempt', player, vehicleInfo);
}

function toggleVehicleHood(player, vehicle) {
  const vehicleInfo = starterVehicleForEntity(vehicle);
  if (!vehicleInfo || !playerNearVehicle(player, vehicle, 3.5)) {
    message(player, 'Подойди ближе к личному автомобилю.');
    return;
  }
  if (!hasVehicleAccess(player, vehicleInfo)) {
    message(player, 'У тебя нет доступа к капоту этого автомобиля.');
    return;
  }

  const state = vehicleDoorStates.get(vehicleInfo.vehicle.vehicleId) || {
    hoodOpen: false,
    trunkOpen: false
  };
  setVehicleCompartmentState(vehicleInfo, 'hood', !state.hoodOpen);
}

function onlinePhonePlayers() {
  const online = [];
  mp.players.forEach((player) => {
    if (player.dimension !== 0) return;
    const account = getAccount(player);
    if (!account.character) return;

    online.push({
      player,
      staticId: ensureStaticId(account),
      name: `${account.character.firstName} ${account.character.lastName}`,
      criminalRecords: criminalRecordsFor(account.character),
      x: Number(player.position.x),
      y: Number(player.position.y),
      z: Number(player.position.z)
    });
  });
  return online;
}

function adminIsAuthorized(player) {
  const account = getAccount(player);
  if (!account || !account.character) return false;
  return adminStaticIds.has(ensureStaticId(account));
}

function findOnlinePlayerByStaticId(staticId) {
  const safeStaticId = String(staticId || '').trim();
  return onlineAdminPlayers().find((entry) => entry.staticId === safeStaticId) || null;
}

function onlineAdminPlayers() {
  const online = [];
  mp.players.forEach((player) => {
    const account = getAccount(player);
    if (!account) return;
    const character = account.character;
    online.push({
      player,
      staticId: ensureStaticId(account),
      name: character
        ? `${character.firstName} ${character.lastName}`
        : String(player.name || 'Без имени'),
      faction: character && character.faction
        ? String(character.faction)
        : 'Без фракции',
      x: Number(player.position.x),
      y: Number(player.position.y),
      z: Number(player.position.z)
    });
  });
  return online;
}

function adminPlayerSnapshot() {
  return onlineAdminPlayers().map((entry) => ({
    staticId: entry.staticId,
    name: entry.name,
    faction: entry.faction,
    isAdmin: adminStaticIds.has(entry.staticId),
    isFrozen: adminFrozenPlayers.get(entry.player.id) === true,
    x: entry.x,
    y: entry.y,
    z: entry.z
  }));
}

function adminTestVehicleSnapshot() {
  const vehicles = [];
  adminTestVehicles.forEach((entity, ownerPlayerId) => {
    if (!entity || !mp.vehicles.exists(entity)) {
      adminTestVehicles.delete(ownerPlayerId);
      adminTestVehicleDetails.delete(ownerPlayerId);
      return;
    }

    const details = adminTestVehicleDetails.get(ownerPlayerId);
    if (!details) return;
    vehicles.push({
      ownerStaticId: details.ownerStaticId,
      ownerName: details.ownerName,
      modelId: details.modelId,
      name: details.name,
      plate: details.plate
    });
  });
  return vehicles;
}

function adminVehicleState() {
  return {
    vehicleCatalog: AdminTestVehicles.getVehicleCatalog(Dealership.VEHICLES),
    adminVehicles: adminTestVehicleSnapshot()
  };
}

function broadcastAdminVehicleState() {
  const payload = JSON.stringify(adminVehicleState());
  mp.players.forEach((player) => {
    if (adminIsAuthorized(player)) {
      player.call('ragerp:admin:vehicles-state', [payload]);
    }
  });
}

function isAtCourierOffice(player) {
  if (!player || player.dimension !== 0 || !player.position) return false;
  const position = Courier.OFFICE.position;
  const dx = Number(player.position.x) - position.x;
  const dy = Number(player.position.y) - position.y;
  const dz = Number(player.position.z) - position.z;
  return dx * dx + dy * dy + dz * dz <=
    Courier.OFFICE_INTERACTION_RADIUS * Courier.OFFICE_INTERACTION_RADIUS;
}

function isAtFuelTruckerDepot(player) {
  if (!player || player.dimension !== 0 || !player.position) return false;
  return distanceSquared(player.position, GasStations.DEPOT.employmentPosition) <=
    GasStations.DEPOT.radius * GasStations.DEPOT.radius;
}

function courierJobPhoneState(player, options) {
  const account = getAccount(player);
  const character = account && account.character;
  if (!character) return null;

  const courierApplication = courierApplications.get(player.id);
  const truckerApplication = truckerApplications.get(player.id);
  const genericApplication = workApplications.get(player.id);
  const application = courierApplication || truckerApplication || genericApplication;
  const activeJobId = String(character.job || 'unemployed');
  const route = activeJobId === 'courier' ? courierRoutes.get(player.id) : null;
  const stop = route ? Courier.currentStop(route) : null;
  const truckerRoute = activeJobId === 'fuel-trucker'
    ? fuelTruckerRoutes.get(player.id)
    : null;
  const truckerStation = truckerRoute
    ? gasStationManager.stationById(truckerRoute.stationId)
    : null;
  const showOffer = Boolean(options && options.showOffer && application);
  const applicationJobId = application && application.jobId;
  const activity = JobActivities.publicState(
    activeJobId,
    character,
    workRoutes.get(player.id)
  );
  if (activity) {
    activity.atWorkplace = JobActivities.isAtEmployer(
      activeJobId,
      player.position,
      player.dimension
    );
    const work = JobActivities.WORKS[activeJobId];
    activity.atMarket = Boolean(work && work.sellPoint &&
      player.dimension === 0 &&
      JobActivities.isNear(player.position, work.sellPoint, JobActivities.EMPLOYER_RADIUS));
    activity.market = work && work.sellPoint || null;
  }
  const applicationState = application
    ? { jobId: application.jobId }
    : null;
  if (applicationState && JobActivities.employerFor(application.jobId)) {
    applicationState.atEmployer = JobActivities.isAtEmployer(
      application.jobId,
      player.position,
      player.dimension
    );
    applicationState.employer = JobActivities.employerFor(application.jobId);
  }
  return {
    jobId: activeJobId,
    catalog: JobSystem.publicCatalog(character, jobXpMultiplier),
    xpMultiplier: jobXpMultiplier,
    rewardPerDelivery: Courier.PAY_PER_DELIVERY,
    atOffice: isAtCourierOffice(player),
    atDepot: isAtFuelTruckerDepot(player),
    vacancies: activeJobId === 'unemployed' && !application
      ? [
        {
          jobId: 'courier',
          title: 'Курьер',
          description: 'Доставляй заказы по городу пешком у точки передачи. Используй личный транспорт.',
          rewardPerDelivery: Courier.PAY_PER_DELIVERY,
          minimumIntervalMinutes: Courier.MIN_DELIVERY_INTERVAL_MS / 60000
        },
        {
          jobId: 'fuel-trucker',
          title: 'Дальнобойщик · топливная сеть',
          description: 'Возьми бензовоз на базе и доставляй заказы от владельцев АЗС.',
          rewardPerDelivery: GasStations.TRUCKER_REWARD
        }
      ]
      : [],
    application: applicationState,
    offer: showOffer && applicationJobId === 'courier'
      ? { jobId: 'courier', uniforms: Courier.publicUniforms() }
      : showOffer && applicationJobId === 'fuel-trucker'
        ? { jobId: 'fuel-trucker' }
        : null,
    route: route && stop
      ? {
        active: true,
        deliveryNumber: route.nextStopIndex + 1,
        totalDeliveries: route.stopIds.length,
        stopName: stop.name
      }
      : null,
    fuelTrucker: activeJobId === 'fuel-trucker'
      ? {
        atDepot: isAtFuelTruckerDepot(player),
        rewardPerDelivery: GasStations.TRUCKER_REWARD,
        orderLiters: GasStations.FUEL_ORDER_LITERS,
        activeOrder: truckerRoute && truckerStation
          ? {
            orderId: truckerRoute.orderId,
            stationName: truckerStation.name,
            liters: GasStations.FUEL_ORDER_LITERS
          }
          : null,
        orders: gasStationManager.publicOpenOrders()
      }
      : null,
    activity
  };
}

function phoneStateFor(player) {
  const account = getAccount(player);
  ensureStarterVehicle(account);
  if (!Array.isArray(account.messages)) account.messages = [];
  const staticId = ensureStaticId(account);
  const starterVehicle = starterVehicleState(player);
  const ownedVehicles = purchasedVehicleStatesFor(player);
  const passportRequest = vehiclePassportShareRequests.get(player.id);
  return {
    staticId,
    name: `${account.character.firstName} ${account.character.lastName}`,
    cash: Number(account.character.cash) || 0,
    bank: Number(account.character.bank) || 0,
    fines: mchsManager.finesFor(staticId),
    online: onlinePhonePlayers().map((person) => ({
      staticId: person.staticId,
      name: person.name,
      criminalRecords: person.criminalRecords,
      x: person.x,
      y: person.y,
      z: person.z
    })),
    messages: account.messages.slice(-100),
    ads: phoneAds.slice(-30),
    taxiCalls: taxiCalls.slice(-20),
    starterVehicle,
    vehicleKeys: vehicleKeysFor(player),
    ownedVehicles,
    vehiclePassport: vehiclePassportFor(player),
    passportShareRequest: passportRequest
      ? { requestId: passportRequest.requestId, fromName: passportRequest.fromName }
      : null,
    playerInteractionRequest: playerInteractionRequestFor(player),
    numbers: phoneNumbersFor(starterVehicle, ownedVehicles),
    firstName: account.character.firstName,
    lastName: account.character.lastName,
    criminalRecords: criminalRecordsFor(account.character),
    militaryTicket: account.character.militaryTicket || null,
    jobs: courierJobPhoneState(player)
  };
}

function playerInteractionRequestFor(player) {
  const request = playerInteractionRequests.get(player.id);
  if (!request) return null;
  return {
    requestId: request.requestId,
    type: request.type,
    fromName: request.fromName,
    ...(request.type === 'cash' ? { amount: request.amount } : {})
  };
}

function vehiclePassportFor(player) {
  const account = getAccount(player);
  const character = account.character;
  const vehicle = starterVehicleState(player);
  if (!character || !vehicle) return null;

  return {
    model: vehicle.name,
    plate: vehicle.plate,
    region: vehicle.region,
    ownerName: `${character.firstName} ${character.lastName}`,
    ownerFirstName: character.firstName,
    ownerLastName: character.lastName,
    ownerStaticId: ensureStaticId(account),
    status: vehicle.isOut ? 'Вызван' : 'На парковке'
  };
}

function nearbyVehiclePassportTargets(player) {
  const account = getAccount(player);
  const origin = {
    staticId: ensureStaticId(account),
    dimension: player.dimension,
    x: Number(player.position.x),
    y: Number(player.position.y),
    z: Number(player.position.z)
  };
  const candidates = onlinePhonePlayers().map((entry) => ({
    staticId: entry.staticId,
    name: entry.name,
    dimension: entry.player.dimension,
    x: entry.x,
    y: entry.y,
    z: entry.z
  }));
  return VehiclePassport.targetsWithinShareRange(origin, candidates);
}

function findNearbyPassportTarget(player, staticId) {
  const target = onlinePhonePlayers().find((entry) => entry.staticId === staticId);
  if (!target) return null;
  const targets = nearbyVehiclePassportTargets(player);
  return targets.some((entry) => entry.staticId === staticId) ? target.player : null;
}

function findNearbyPassportTargetById(player, targetId) {
  const target = onlinePhonePlayers().find((entry) => entry.player.id === targetId);
  if (!target || target.player.id === player.id) return null;
  return findNearbyPassportTarget(player, target.staticId);
}

function findNearbyInteractionTargetById(player, targetId, maxDistance) {
  if (!Number.isSafeInteger(targetId) || targetId < 0 ||
      !Number.isFinite(maxDistance) || maxDistance <= 0 ||
      !characterFor(player) || player.dimension !== 0) {
    return null;
  }
  const target = onlinePhonePlayers().find((entry) =>
    entry.player.id === targetId
  );
  if (!target || target.player === player ||
      target.player.dimension !== player.dimension ||
      distanceSquared(player.position, target.player.position) >
        maxDistance * maxDistance) {
    return null;
  }
  return target.player;
}

function vehiclePassportShareNotice(player, text) {
  if (openPhones.has(player.id)) phoneNotice(player, text);
  else message(player, text);
}

function clearPlayerInteractionRequest(targetId, targetNotice, senderNotice) {
  const request = playerInteractionRequests.get(targetId);
  if (!request) return null;
  clearTimeout(request.timeout);
  playerInteractionRequests.delete(targetId);
  if (mp.players.exists(request.target)) {
    request.target.call('ragerp:phone:player-interaction:request', [
      JSON.stringify(null)
    ]);
    if (targetNotice) message(request.target, targetNotice);
  }
  if (senderNotice && mp.players.exists(request.sender)) {
    message(request.sender, senderNotice);
  }
  return request;
}

function requestPlayerInteraction(sender, target, type, amount) {
  if (!target || target === sender ||
      (type !== 'identity' && type !== 'cash')) {
    message(sender, 'Не удалось создать запрос игроку.');
    return false;
  }
  if (vehiclePassportShareRequests.has(target.id) ||
      playerInteractionRequests.has(target.id)) {
    message(sender, 'У этого игрока уже есть ожидающий запрос.');
    return false;
  }

  const now = Date.now();
  const lastRequest = playerInteractionRequestCooldowns.get(sender.id) || 0;
  if (now - lastRequest < 2000) {
    message(sender, 'Подожди немного перед следующим запросом.');
    return false;
  }

  const senderAccount = getAccount(sender);
  const senderCharacter = senderAccount && senderAccount.character;
  const targetCharacter = characterFor(target);
  if (!senderCharacter || !targetCharacter) {
    message(sender, 'Для взаимодействия нужны созданные персонажи.');
    return false;
  }
  if (type === 'cash') {
    const quote = PlayerInteraction.cashTransferQuote(
      senderCharacter,
      targetCharacter,
      amount
    );
    if (quote.error) {
      const notices = {
        'invalid-amount': 'Укажи корректную сумму наличных.',
        'invalid-balance': 'Не удалось проверить наличные персонажей.',
        'insufficient-cash': 'Недостаточно наличных для передачи.',
        'balance-limit': 'У получателя слишком много наличных для этой передачи.'
      };
      message(sender, notices[quote.error] || 'Не удалось проверить перевод.');
      return false;
    }
  }

  const targetAccount = getAccount(target);
  const request = {
    requestId: crypto.randomBytes(12).toString('hex'),
    type,
    amount: type === 'cash' ? amount : null,
    sender,
    target,
    senderStaticId: ensureStaticId(senderAccount),
    targetStaticId: ensureStaticId(targetAccount),
    fromName: `${senderCharacter.firstName} ${senderCharacter.lastName}`,
    targetName: `${targetCharacter.firstName} ${targetCharacter.lastName}`,
    timeout: null
  };
  request.timeout = setTimeout(() => {
    if (playerInteractionRequests.get(target.id) !== request) return;
    clearPlayerInteractionRequest(
      target.id,
      'Время запроса на взаимодействие истекло.',
      'Игрок не ответил на запрос взаимодействия.'
    );
  }, playerInteractionRequestTimeoutMs);
  playerInteractionRequestCooldowns.set(sender.id, now);
  playerInteractionRequests.set(target.id, request);
  target.call('ragerp:phone:player-interaction:request', [
    JSON.stringify(playerInteractionRequestFor(target))
  ]);
  message(sender, type === 'cash'
    ? `Предложение передать ${formatMoney(amount)} отправлено игроку ${request.targetName}.`
    : `Запрос удостоверения отправлен игроку ${request.targetName}.`);
  return true;
}

function answerPlayerInteractionRequest(target, requestId, accepted) {
  const request = playerInteractionRequests.get(target.id);
  if (!request || request.requestId !== requestId) {
    phoneNotice(target, 'Запрос на взаимодействие уже недействителен.');
    return;
  }
  if (typeof accepted !== 'boolean') {
    phoneNotice(target, 'Не удалось обработать ответ на запрос.');
    return;
  }
  if (!accepted) {
    clearPlayerInteractionRequest(
      target.id,
      null,
      `${request.targetName} отклонил запрос взаимодействия.`
    );
    phoneNotice(target, 'Запрос отклонён.');
    return;
  }

  const senderRecord = findOnlinePlayerByStaticId(request.senderStaticId);
  const targetRecord = findOnlinePlayerByStaticId(request.targetStaticId);
  if (!senderRecord || !targetRecord || targetRecord.player !== target ||
      findNearbyInteractionTargetById(
        target,
        senderRecord.player.id,
        playerInteractionActionRadius
      ) !== senderRecord.player) {
    clearPlayerInteractionRequest(
      target.id,
      'Игрок уже не рядом; запрос отменён.',
      'Запрос отменён: игрок отошёл или вышел.'
    );
    return;
  }

  const senderAccount = getAccount(senderRecord.player);
  const targetAccount = getAccount(target);
  const senderCharacter = senderAccount && senderAccount.character;
  const targetCharacter = targetAccount && targetAccount.character;
  if (!senderCharacter || !targetCharacter) {
    clearPlayerInteractionRequest(
      target.id,
      'У одного из персонажей больше нет активной сессии.',
      'Запрос отменён: персонаж недоступен.'
    );
    return;
  }

  if (request.type === 'identity') {
    clearPlayerInteractionRequest(
      target.id,
      null,
      `${request.targetName} принял запрос удостоверения.`
    );
    target.call('ragerp:phone:identity-card', [JSON.stringify({
      name: `${senderCharacter.firstName} ${senderCharacter.lastName}`,
      staticId: ensureStaticId(senderAccount)
    })]);
    message(target, 'Игрок предъявил удостоверение.');
    return;
  }

  const quote = PlayerInteraction.cashTransferQuote(
    senderCharacter,
    targetCharacter,
    request.amount
  );
  if (quote.error) {
    const notices = {
      'invalid-amount': 'Запрос отменён: сумма указана некорректно.',
      'invalid-balance': 'Запрос отменён: не удалось проверить наличные.',
      'insufficient-cash': 'Запрос отменён: у отправителя недостаточно наличных.',
      'balance-limit': 'Запрос отменён: превышен допустимый баланс получателя.'
    };
    clearPlayerInteractionRequest(
      target.id,
      notices[quote.error] || 'Перевод наличных отменён.',
      'Перевод не выполнен: проверь баланс и попробуй снова.'
    );
    return;
  }

  const previousSenderCash = senderCharacter.cash;
  const previousTargetCash = targetCharacter.cash;
  senderCharacter.cash = quote.senderCashAfter;
  targetCharacter.cash = quote.targetCashAfter;
  try {
    saveAccounts();
  } catch (error) {
    senderCharacter.cash = previousSenderCash;
    targetCharacter.cash = previousTargetCash;
    console.error('[RageRP interaction] Could not save a cash transfer:', error);
    clearPlayerInteractionRequest(
      target.id,
      'Не удалось сохранить перевод; наличные возвращены.',
      'Перевод не выполнен: не удалось сохранить данные.'
    );
    return;
  }

  clearPlayerInteractionRequest(target.id, null, null);
  const amountNotice = formatMoney(request.amount);
  updateHud(senderRecord.player);
  updateHud(target);
  if (openPhones.has(senderRecord.player.id)) {
    updatePhone(senderRecord.player, {
      cash: senderCharacter.cash,
      notice: `Передано наличными: ${amountNotice}.`
    });
  }
  if (openPhones.has(target.id)) {
    updatePhone(target, {
      cash: targetCharacter.cash,
      notice: `Получено наличными: ${amountNotice}.`
    });
  }
  message(senderRecord.player, `Ты передал игроку ${request.targetName} ${amountNotice}.`);
  message(target, `Ты получил от ${request.fromName} ${amountNotice}.`);
  Admin.recordLog(
    'item_transfer',
    'cash_transfer',
    request.senderStaticId,
    request.targetStaticId,
    `Передано наличными: ${amountNotice}.`
  );
}

function requestVehiclePassportShare(player, target) {
  if (!target || target.id === player.id) {
    vehiclePassportShareNotice(player, 'Выбери другого игрока рядом.');
    return;
  }

  const now = Date.now();
  const lastShare = vehiclePassportShareCooldowns.get(player.id) || 0;
  if (now - lastShare < 2000) {
    vehiclePassportShareNotice(player, 'Подожди немного перед следующим показом ПТС.');
    return;
  }
  if (vehiclePassportShareRequests.has(target.id) ||
      playerInteractionRequests.has(target.id)) {
    vehiclePassportShareNotice(player, 'У этого игрока уже есть ожидающий запрос.');
    return;
  }

  const passport = vehiclePassportFor(player);
  if (!passport) {
    vehiclePassportShareNotice(player, 'Не удалось получить данные ПТС.');
    return;
  }

  const account = getAccount(player);
  const character = account.character;
  vehiclePassportShareCooldowns.set(player.id, now);
  const requestId = `${now.toString(36)}-${(++vehiclePassportRequestSequence).toString(36)}`;
  const targetCharacter = characterFor(target);
  const targetName = targetCharacter
    ? `${targetCharacter.firstName} ${targetCharacter.lastName}`
    : String(target.name || 'Игрок');
  const request = {
    requestId,
    sender: player,
    target,
    passport,
    targetName,
    fromName: `${character.firstName} ${character.lastName}`,
    timeout: null
  };
  request.timeout = setTimeout(() => {
    if (vehiclePassportShareRequests.get(target.id) !== request) return;
    clearVehiclePassportShare(
      target.id,
      'Время запроса на просмотр ПТС истекло.',
      'Игрок не ответил на запрос показа ПТС.'
    );
  }, vehiclePassportRequestTimeoutMs);
  vehiclePassportShareRequests.set(target.id, request);

  target.call('ragerp:phone:passport:request', [JSON.stringify({
    requestId,
    fromName: request.fromName
  })]);
  const notice = `Запрос показа ПТС отправлен игроку ${targetName}.`;
  if (openPhones.has(player.id)) {
    updatePhone(player, {
      vehiclePassportTargets: null,
      vehiclePassportTargetsLoading: false,
      notice
    });
  } else {
    message(player, notice);
  }
}

function clearVehiclePassportShare(targetId, targetNotice, senderNotice) {
  const request = vehiclePassportShareRequests.get(targetId);
  if (!request) return null;

  clearTimeout(request.timeout);
  vehiclePassportShareRequests.delete(targetId);
  if (mp.players.exists(request.target)) {
    request.target.call('ragerp:phone:passport:request', [JSON.stringify(null)]);
    if (targetNotice) vehiclePassportShareNotice(request.target, targetNotice);
  }
  if (senderNotice && mp.players.exists(request.sender)) {
    vehiclePassportShareNotice(request.sender, senderNotice);
  }
  return request;
}

function onlinePhoneState() {
  return onlinePhonePlayers().map((person) => ({
    staticId: person.staticId,
    name: person.name,
    criminalRecords: person.criminalRecords,
    x: person.x,
    y: person.y,
    z: person.z
  }));
}

function updatePhone(player, update) {
  if (openPhones.has(player.id)) {
    player.call('ragerp:phone:update', [JSON.stringify(update)]);
  }
}

function updateOpenPhones(update) {
  mp.players.forEach((player) => {
    if (openPhones.has(player.id)) updatePhone(player, update);
  });
}

function phoneNotice(player, text) {
  if (openPhones.has(player.id)) player.call('ragerp:phone:notice', [text]);
}

function phoneCallState(player, call, state, partnerName, text) {
  if (!player || !mp.players.exists(player)) return;
  const partner = player.id === call.caller.id ? call.receiver : call.caller;
  player.call('ragerp:phone:call:state', [JSON.stringify({
    callId: call.id,
    state,
    partnerId: partner.id,
    partnerName,
    message: text || ''
  })]);
}

function finishPhoneCall(call, text) {
  if (!call || phoneCalls.get(call.id) !== call) return;
  if (call.timeout) {
    clearTimeout(call.timeout);
    call.timeout = null;
  }
  phoneCalls.delete(call.id);
  if (phoneCallByPlayer.get(call.caller.id) === call) phoneCallByPlayer.delete(call.caller.id);
  if (phoneCallByPlayer.get(call.receiver.id) === call) phoneCallByPlayer.delete(call.receiver.id);

  phoneCallState(call.caller, call, 'ended', call.receiverName, text);
  if (call.receiverNotified || call.status === 'active') {
    phoneCallState(call.receiver, call, 'ended', call.callerName, text);
  }
}

function startPhoneCall(player, targetStaticId) {
  const account = getAccount(player);
  const character = account.character;
  if (!character || player.dimension !== 0 || !openPhones.has(player.id)) return;
  if (phoneCallByPlayer.has(player.id)) {
    phoneNotice(player, 'У тебя уже есть активный вызов.');
    return;
  }

  const now = Date.now();
  if (now - (phoneCallCooldowns.get(player.id) || 0) < 1500) {
    phoneNotice(player, 'Подожди немного перед следующим вызовом.');
    return;
  }
  phoneCallCooldowns.set(player.id, now);

  const validTargetId = String(targetStaticId || '');
  if (!/^\d{3}-\d{3}$/.test(validTargetId) || validTargetId === account.staticId) {
    phoneNotice(player, 'Укажи корректный ID игрока.');
    return;
  }

  const target = onlinePhonePlayers().find((person) => person.staticId === validTargetId);
  if (!target || target.player === player) {
    phoneNotice(player, 'Абонент не в сети.');
    return;
  }
  if (phoneCallByPlayer.has(target.player.id)) {
    phoneNotice(player, 'Абонент уже разговаривает.');
    return;
  }

  const call = {
    id: `${Date.now()}-${++phoneCallSequence}`,
    caller: player,
    receiver: target.player,
    callerName: `${character.firstName} ${character.lastName}`,
    receiverName: target.name,
    status: 'ringing',
    receiverNotified: false,
    timeout: null
  };
  phoneCalls.set(call.id, call);
  phoneCallByPlayer.set(call.caller.id, call);
  phoneCallByPlayer.set(call.receiver.id, call);
  phoneCallState(call.caller, call, 'ringing', call.receiverName);

  if (mediaSettingsFor(getAccount(call.receiver)).showCallNotifications) {
    call.receiverNotified = true;
    phoneCallState(call.receiver, call, 'incoming', call.callerName);
  }

  call.timeout = setTimeout(() => {
    finishPhoneCall(call, 'Нет ответа.');
  }, phoneCallTimeoutMs);
}

function answerPhoneCall(player, callId, accepted) {
  const call = phoneCalls.get(callId);
  if (!call || call.receiver.id !== player.id || call.status !== 'ringing') return;
  if (accepted !== true) {
    finishPhoneCall(call, 'Звонок отклонён.');
    return;
  }
  if (!mp.players.exists(call.caller) || !mp.players.exists(call.receiver) ||
      !characterFor(call.caller) || !characterFor(call.receiver)) {
    finishPhoneCall(call, 'Абонент недоступен.');
    return;
  }

  if (call.timeout) {
    clearTimeout(call.timeout);
    call.timeout = null;
  }
  call.status = 'active';
  phoneCallState(call.caller, call, 'active', call.receiverName);
  phoneCallState(call.receiver, call, 'active', call.callerName);
}

function endPhoneCall(player) {
  const call = phoneCallByPlayer.get(player.id);
  if (!call || (call.caller.id !== player.id && call.receiver.id !== player.id)) return;
  finishPhoneCall(call, 'Звонок завершён.');
}

function updateVoiceRoute(listener, speaker, allowed) {
  let speakerStates = voiceRouteStates.get(listener.id);
  if (!speakerStates) {
    speakerStates = new Map();
    voiceRouteStates.set(listener.id, speakerStates);
  }
  if (speakerStates.get(speaker.id) === allowed) return;

  const method = allowed ? listener.enableVoiceTo : listener.disableVoiceTo;
  if (typeof method !== 'function') {
    console.error('[RageRP voice] The server runtime does not support voice routing.');
    return;
  }
  method.call(listener, speaker);
  speakerStates.set(speaker.id, allowed);
}

function updateVoiceRoutes() {
  const players = [];
  mp.players.forEach((player) => players.push(player));
  const playerIds = new Set(players.map((player) => player.id));

  players.forEach((listener) => {
    const listenerAccount = getAccount(listener);
    const listenerCharacter = listenerAccount.character;
    const listenerSettings = mediaSettingsFor(listenerAccount);

    players.forEach((speaker) => {
      if (speaker === listener) return;
      const speakerAccount = getAccount(speaker);
      const dx = Number(listener.position.x) - Number(speaker.position.x);
      const dy = Number(listener.position.y) - Number(speaker.position.y);
      const dz = Number(listener.position.z) - Number(speaker.position.z);
      const distanceSquared = dx * dx + dy * dy + dz * dz;
      const listenerCall = phoneCallByPlayer.get(listener.id);
      const speakerCall = phoneCallByPlayer.get(speaker.id);
      const phoneCall = Boolean(listenerCall && listenerCall === speakerCall &&
        listenerCall.status === 'active');
      const allowed = Boolean(listenerCharacter && speakerAccount.character) &&
        Voice.canReceiveVoice({
          listenerDimension: listener.dimension,
          speakerDimension: speaker.dimension,
          distanceSquared,
          range: voiceProximityRange,
          speakerPlaytimeMs: playtimeMsFor(speakerAccount, speaker.id),
          muteUnderHours: listenerSettings.voiceMuteUnderHours,
          phoneCall
        });
      updateVoiceRoute(listener, speaker, allowed);
    });
  });

  voiceRouteStates.forEach((speakerStates, listenerId) => {
    if (!playerIds.has(listenerId)) {
      voiceRouteStates.delete(listenerId);
      return;
    }
    speakerStates.forEach((_, speakerId) => {
      if (!playerIds.has(speakerId)) speakerStates.delete(speakerId);
    });
  });
}

function accountByStaticId(staticId) {
  const key = Object.keys(accounts).find((accountKey) =>
    accounts[accountKey] && accounts[accountKey].staticId === staticId
  );
  return key ? { key, account: accounts[key] } : null;
}

function playerByAccountKey(accountKey) {
  let result = null;
  mp.players.forEach((player) => {
    if (sessions.get(player.id) === accountKey) result = player;
  });
  return result;
}

function broadcastTaxiCalls(notice) {
  const update = { taxiCalls: taxiCalls.slice(-20) };
  updateOpenPhones(update);
  if (notice) {
    mp.players.forEach((player) => phoneNotice(player, notice));
  }
}

function formatStaticId(value) {
  const digits = String(value).padStart(6, '0');
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

function ensureStaticId(account) {
  const used = new Set();
  Object.keys(accounts).forEach((key) => {
    const otherAccount = accounts[key];
    if (otherAccount && otherAccount !== account &&
        /^\d{3}-\d{3}$/.test(String(otherAccount.staticId || ''))) {
      used.add(otherAccount.staticId);
    }
  });

  if (/^\d{3}-\d{3}$/.test(String(account.staticId || '')) && !used.has(account.staticId)) {
    return account.staticId;
  }

  const start = Math.floor(Math.random() * 1000000);
  for (let offset = 0; offset < 1000000; offset++) {
    const id = formatStaticId((start + offset) % 1000000);
    if (used.has(id)) continue;

    account.staticId = id;
    saveAccounts();
    return id;
  }

  throw new Error('No static IDs are available.');
}

function defaultAppearance(gender) {
  const selectedGender = allowedGenders.has(gender) ? gender : 'male';
  return {
    gender: selectedGender,
    mother: 21,
    father: 0,
    shapeMix: 0.5,
    skinMix: 0.5,
    eyeColor: 0,
    hairColor: 0,
    highlightColor: 0,
    hairStyle: 0,
    eyebrows: 0,
    beard: 255,
    faceFeatures: new Array(20).fill(0),
    clothing: {
      torso: 0,
      legs: 0,
      shoes: 0,
      undershirt: 0,
      top: 0
    }
  };
}

function normalizeAppearance(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      !allowedGenders.has(value.gender) ||
      !Array.isArray(value.faceFeatures) || value.faceFeatures.length !== 20 ||
      !value.clothing || typeof value.clothing !== 'object' || Array.isArray(value.clothing)) {
    return null;
  }

  const integerInRange = (candidate, min, max) =>
    Number.isInteger(candidate) && candidate >= min && candidate <= max;
  const numberInRange = (candidate, min, max) =>
    Number.isFinite(candidate) && candidate >= min && candidate <= max;
  const features = value.faceFeatures.map((feature) =>
    numberInRange(feature, -1, 1) ? feature : null
  );
  const clothing = {};

  for (const component of ['torso', 'legs', 'shoes', 'undershirt', 'top']) {
    if (!integerInRange(value.clothing[component], 0, 255)) return null;
    clothing[component] = value.clothing[component];
  }

  if (!integerInRange(value.mother, 0, 45) ||
      !integerInRange(value.father, 0, 45) ||
      !numberInRange(value.shapeMix, 0, 1) ||
      !numberInRange(value.skinMix, 0, 1) ||
      !integerInRange(value.eyeColor, 0, 31) ||
      !integerInRange(value.hairColor, 0, 63) ||
      !integerInRange(value.highlightColor, 0, 63) ||
      !integerInRange(value.hairStyle, 0, 255) ||
      !integerInRange(value.eyebrows, 0, 33) ||
      (value.beard !== 255 && !integerInRange(value.beard, 0, 28)) ||
      features.includes(null)) {
    return null;
  }

  return {
    gender: value.gender,
    mother: value.mother,
    father: value.father,
    shapeMix: value.shapeMix,
    skinMix: value.skinMix,
    eyeColor: value.eyeColor,
    hairColor: value.hairColor,
    highlightColor: value.highlightColor,
    hairStyle: value.hairStyle,
    eyebrows: value.eyebrows,
    beard: value.gender === 'male' ? value.beard : 255,
    faceFeatures: features,
    clothing
  };
}

function applyAppearance(player, appearance) {
  const model = mp.joaat(appearance.gender === 'female' ? 'mp_f_freemode_01' : 'mp_m_freemode_01');
  if (player.model !== model) {
    player.model = model;
  }

  player.setCustomization(
    appearance.gender === 'male',
    appearance.mother,
    appearance.father,
    0,
    appearance.mother,
    appearance.father,
    0,
    appearance.shapeMix,
    appearance.skinMix,
    0,
    appearance.eyeColor,
    appearance.hairColor,
    appearance.highlightColor,
    appearance.faceFeatures
  );
  player.setHeadOverlay(2, [appearance.eyebrows, 1, appearance.hairColor, appearance.hairColor]);
  player.setHeadOverlay(1, [
    appearance.beard,
    appearance.beard === 255 ? 0 : 1,
    appearance.hairColor,
    appearance.hairColor
  ]);
  player.setClothes(2, appearance.hairStyle, 0, 0);
  player.setClothes(3, appearance.clothing.torso, 0, 0);
  player.setClothes(4, appearance.clothing.legs, 0, 0);
  player.setClothes(6, appearance.clothing.shoes, 0, 0);
  player.setClothes(8, appearance.clothing.undershirt, 0, 0);
  player.setClothes(11, appearance.clothing.top, 0, 0);
}

function publishNameTag(player) {
  const account = getAccount(player);
  const character = account.character;
  if (!character) return;

  player.setVariable('ragerp:nametag', `${account.staticId}\n${character.firstName} ${character.lastName}`);
}

function message(player, text) {
  player.outputChatBox(`[RageRP] ${text}`);
}

function isValidPosition(position) {
  return position &&
    Number.isFinite(position.x) &&
    Number.isFinite(position.y) &&
    Number.isFinite(position.z);
}

function spawnPlayer(player, character, positionOverride) {
  const position = isValidPosition(positionOverride)
    ? positionOverride
    : character && isValidPosition(character.position)
      ? character.position
      : spawnPoint;

  if (character) {
    let appearance = normalizeAppearance(character.appearance);
    if (!appearance) {
      appearance = defaultAppearance(character.gender);
      character.appearance = appearance;
      character.gender = appearance.gender;
      saveAccounts();
    }

    player.dimension = 0;
    applyAppearance(player, appearance);
    if (character.job === 'courier') {
      const uniformId = Courier.uniformFor(character.courierUniformId, character.gender)
        ? character.courierUniformId
        : 'set-1';
      try {
        applyCourierUniform(player, character, uniformId);
      } catch (error) {
        console.error('[RageRP courier] Could not restore the employed character uniform:', error);
      }
    }
  }
  player.setClothes(9, 0, 0, 0);

  player.clearProp(0);
  player.spawn(new mp.Vector3(position.x, position.y, position.z));
  player.health = Medical.REVIVE_HEALTH;
  if (character) restoreInventoryWeapons(player, ensureCharacterInventory(character));
  if (character) publishNameTag(player);
}

function showHelp(player) {
  message(player, '/register <Имя> <Фамилия> <возраст> [male|female] — резервное создание персонажа');
  message(player, '/stats, /rep, /bank, /deposit <сумма>, /withdraw <сумма>');
  message(player, 'Инвентарь: I; быстрые слоты: 1–4. Предметы выдаются разрешённым администраторам через /inventorygive.');
  message(player, 'Работа курьера доступна через приложение «Работа» в телефоне.');
  message(player, 'Жильё: /home — статус, /home rent — аренда/продление за 1 000 ₽ на 24 часа, E у точки — вход/выход.');
  message(player, 'Вызовы: /call 101 — МЧС; /call 102 — УВД; /call 103 — ГИБДД; /call 104 — ФСБ; /call 105 — Росгвардия (ФСВНГ) (после номера укажи описание).');
  message(player, 'МЧС: /fires — активные вызовы; /mchs inspect safe [описание] или violation <штраф> [описание]; /mchs reports.');
  if (isPoliceMember(player)) {
    message(player, 'УВД: /police calls, /police respond <ID>, /police complete <ID>, /police wanted, /police escort <статик ID>, /police arrest <статик ID>; /support <ведомство> <ID вызова>.');
  }
  if (isFactionMember(player, 'gibdd')) {
    message(player, 'ГИБДД: /gibdd calls|respond <ID>|complete <ID>, check, warn <водитель> <причина>, notices <статик ID>, impound <ID автомобиля> <stolen|unsafe> [описание], release <ID автомобиля>, roadblock <описание>, blocks, clearblock <ID>.');
  }
  if (isFactionMember(player, 'fsb')) {
    message(player, 'ФСБ: /fsb calls|respond <ID>|complete <ID>, /fsb report <описание>, /fsb orders; заместитель/директор: /fsb order <статик ID> <основание>.');
  }
  if (isFactionMember(player, 'rosgvardiya')) {
    message(player, 'Росгвардия (ФСВНГ): /rosgvardiya calls|respond <ID>|complete <ID>|posts|arrest-support <статик ID>; посты — /rosgvardiya post start <ID>|finish|cancel.');
  }
  if (isFactionMember(player, 'army')) {
    message(player, 'ВС РФ: /army posts; guard start <ID поста>|finish|cancel; patrol start|checkpoint <ID>|complete|cancel; range start|finish|cancel. Поставки — /supply orders, accept <ID>, deliver <ID>; рейсы снабжения считаются колоннами.');
  }
  if (isFactionMember(player, 'fso')) {
    message(player, 'ФСО: /fso requests, /fso accept <ID>, /fso complete <ID>, /fso status, /fso cancel <ID>.');
  }
  const factionDetails = factionMemberDetails(player);
  if (canRequestFsoEscort(factionDetails)) {
    message(player, 'Правительство: /speccom escort — запросить сопровождение; /speccom status и /speccom cancel <ID> — проверить или отменить запрос.');
  }
  if (isSupplyFactionMember(player)) {
    message(player, 'Ведомственное снабжение: /supply request <medkit|armor_vest|pistol|carbine> <количество>, /supply stock, /supply take <предмет> <количество>.');
  }
  message(player, 'Фракции: /faction invite <faction|org> <статик ID>, /faction accept|decline <ID>, /faction leave <faction|org>, /faction uniform — надеть или снять форму у раздевалки.');
  if (adminIsAuthorized(player)) {
    message(player, '/factionadmin createorg <статик ID лидера> <название> или /factionadmin setrank <faction|org> <ID группы> <статик ID> <ранг; для настраиваемых фракций — ID звания из планшета>.');
    message(player, '/agencyadmin uniformroom <фракция> — настроить раздевалку здесь; uniformrooms — список; depot <ID фракции> — склад; supply-hub — загрузка ВС РФ; post <army|rosgvardiya> <base|range|checkpoint|tower|headquarters> <название> — пост на текущих координатах; posts, remove-post <ID>.');
  }
  message(player, '/conviction <статик ID> <месяцев> <причина> — добавить приговор (для разрешённых ID)');
  message(player, 'Телефон: стрелка вверх или Tab. Доступны SMS, банк, GPS, вакансии, такси и объявления.');
  message(player, 'Маркетплейс: открой приложение «Маркет» в телефоне. Транспорт и предметы покупаются через сервер; остальные разделы содержат контактные объявления.');
  message(player, 'Автомобиль: наведи камеру на машину и нажми E. Управляй ключами в приложении «Моя машина».');
  message(player, 'Автосалон: нажми E у отметки в городе, чтобы посмотреть каталог машин.');
  message(player, 'Бизнесы: нажми E у маркера или введи /business; администратор создаёт точки через /businessadmin create <цена> <название>.');
  message(player, 'Машина: двигатель 2, замок L, радио Q; поворотники [ ] и аварийка \\. Заправка — E у АЗС.');
  message(player,
    `Администраторам: /veh <${AdminTestVehicles.getSupportedModelIds(Dealership.VEHICLES).join('|')}> — тестовый автомобиль; /fly — полёт.`);
  message(player, 'Администраторам: /coords — показать координаты текущей точки.');
  message(player, 'Тестовая карта: /maptest — перейти на terrain-сектор Тулы. HUD: /hudtest — проверить уведомление.');
}

function sendBusinessUiEvent(player, event, args) {
  try {
    player.call(event, args);
    return true;
  } catch (error) {
    console.error(`[RageRP businesses] Could not send "${event}" to player:`, error);
    return false;
  }
}

function sendBusinessLocations(player) {
  sendBusinessUiEvent(
    player,
    'ragerp:business:locations',
    [JSON.stringify(
      businessManager.publicLocations().concat(gasStationManager.publicLocations())
    )]
  );
}

function refreshBusinessLocations() {
  mp.players.forEach((player) => {
    if (player.dimension !== 0 || !characterFor(player)) return;
    try {
      sendBusinessLocations(player);
    } catch (error) {
      console.error('[RageRP businesses] Could not update business locations:', error);
    }
  });
}

function refreshOpenGasStationPanels(stationId) {
  mp.players.forEach((player) => {
    if (!openBusinesses.has(player.id) ||
        openBusinessTypes.get(player.id) !== 'gas-station' ||
        openBusinessIds.get(player.id) !== stationId) return;
    const account = getAccount(player);
    if (!account || !account.character) return;
    const state = gasStationManager.stateFor(
      stationId,
      ensureStaticId(account),
      account.character
    );
    if (state) {
      sendBusinessUiEvent(
        player,
        'ragerp:business:state',
        [JSON.stringify(state)]
      );
    }
  });
}

function openBusinessPanel(player) {
  const character = characterFor(player);
  if (!character || player.dimension !== 0) {
    message(player, 'Бизнесы доступны только персонажу в основном измерении.');
    return false;
  }
  if (player.vehicle) {
    message(player, 'Выйди из автомобиля, чтобы взаимодействовать с бизнесом.');
    return false;
  }
  if (openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openMarketplaces.has(player.id) ||
      openGarages.has(player.id) || hudNotifications.has(player.id)) {
    message(player, 'Сначала закрой другое окно.');
    return false;
  }

  const business = businessManager.nearestBusiness(
    player.position,
    Businesses.INTERACTION_RADIUS
  );
  const gasStation = gasStationManager.nearestStation(
    player.position,
    GasStations.INTERACTION_RADIUS
  );
  const businessDistance = business
    ? distanceSquared(player.position, business.position)
    : Infinity;
  const stationDistance = gasStation
    ? distanceSquared(player.position, gasStation.position)
    : Infinity;
  const selected = stationDistance < businessDistance ? gasStation : business;
  if (!selected) {
    message(player, 'Рядом нет точки бизнеса.');
    return false;
  }

  const account = getAccount(player);
  const staticId = ensureStaticId(account);
  const type = selected === gasStation ? 'gas-station' : 'business';
  const state = type === 'gas-station'
    ? gasStationManager.stateFor(selected.id, staticId, character)
    : businessManager.stateFor(
      selected.id,
      staticId,
      character,
      gasStationManager.ownsStation(staticId) ? 1 : 0
    );
  if (!state) {
    message(player, 'Не удалось загрузить данные бизнеса.');
    return false;
  }

  openBusinesses.add(player.id);
  openBusinessIds.set(player.id, selected.id);
  openBusinessTypes.set(player.id, type);
  if (!sendBusinessUiEvent(player, 'ragerp:business:open', [JSON.stringify(state)])) {
    openBusinesses.delete(player.id);
    openBusinessIds.delete(player.id);
    openBusinessTypes.delete(player.id);
    message(player, 'Не удалось открыть интерфейс бизнеса.');
    return false;
  }
  return true;
}

function businessActionMessage(error) {
  const messages = {
    'already-owned': 'Этот бизнес уже куплен.',
    'business-not-found': 'Бизнес не найден.',
    'business-limit': 'Достигнут лимит бизнесов.',
    'owner-limit': `Можно владеть не более чем ${Businesses.MAX_OWNED_BUSINESSES} бизнесом.`,
    'insufficient-funds': 'Недостаточно средств на выбранном счёте.',
    'insufficient-business-funds': 'На счёте бизнеса недостаточно средств.',
    'not-owner': 'Управлять бизнесом может только владелец.',
    'invalid-price': 'Укажи корректную цену.',
    'invalid-quantity': 'Укажи корректное количество.',
    'invalid-product': 'Товар не найден.',
    'out-of-stock': 'Этого товара нет в наличии.',
    'stock-limit': 'На складе уже недостаточно места.',
    'invalid-payment-method': 'Выбери наличные или банковский счёт.',
    'invalid-request': 'Некорректная операция.',
    'invalid-balance': 'Не удалось проверить баланс.',
    'inventory-full': 'В инвентаре недостаточно места.',
    'no-space': 'В инвентаре недостаточно свободных слотов.',
    'too-heavy': 'Покупка превысит допустимый вес инвентаря.',
    'station-not-found': 'АЗС не найдена.',
    'order-limit': 'На станции слишком много заказов. Попробуй позже.',
    'station-capacity': 'На станции недостаточно места для новой поставки.',
    'order-not-found': 'Заказ не найден.',
    'order-not-cancellable': 'Этот заказ уже принят водителем или завершён.',
    'order-unavailable': 'Заказ уже принят другим водителем.',
    'driver-busy': 'Сначала заверши уже принятый рейс.',
    'out-of-stock': 'На этой АЗС недостаточно топлива.',
    'invalid-balance': 'Операцию нельзя провести из-за ограничения баланса.'
  };
  return messages[error] || 'Операцию выполнить не удалось.';
}

function handleBusinessAdminCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (!adminIsAuthorized(player)) {
    message(player, 'Доступ к управлению бизнесами запрещён.');
    return;
  }

  if (String(args[0] || '').toLowerCase() !== 'create') {
    message(player, 'Использование: /businessadmin create <цена> <название>.');
    return;
  }

  const purchasePrice = /^\d+$/.test(String(args[1] || ''))
    ? Number(args[1])
    : NaN;
  const name = args.slice(2).join(' ').trim();
  if (player.dimension !== 0 || player.vehicle || !Number.isSafeInteger(purchasePrice) ||
      purchasePrice < 1 || purchasePrice > Businesses.MAX_BUSINESS_PRICE ||
      name.length < 2) {
    message(player, `Использование: /businessadmin create <цена 1–${Businesses.MAX_BUSINESS_PRICE}> <название>.`);
    return;
  }

  try {
    const result = businessManager.createBusiness(
      name,
      player.position,
      purchasePrice,
      factionStaticId(player)
    );
    if (result.error) {
      const errorMessages = {
        'invalid-name': 'Название должно содержать от 2 до 48 символов.',
        'invalid-position': 'Не удалось определить точку создания.',
        'invalid-price': 'Указана некорректная цена.',
        'location-occupied': 'Слишком близко уже создан другой бизнес.',
        'business-limit': 'Достигнут максимальный лимит точек бизнеса.'
      };
      message(player, errorMessages[result.error] || 'Не удалось создать бизнес.');
      return;
    }

    refreshBusinessLocations();
    message(player, `Бизнес «${result.business.name}» создан (${result.business.id}), цена покупки ${formatMoney(purchasePrice)}.`);
  } catch (error) {
    console.error('[RageRP businesses] Could not create a business:', error);
    message(player, 'Не удалось сохранить бизнес.');
  }
}

function factionScope(value) {
  const scope = String(value || '').toLowerCase();
  if (scope === 'faction') return 'faction';
  if (scope === 'org' || scope === 'organization') return 'organization';
  return null;
}

function factionStaticId(player) {
  const account = getAccount(player);
  return account ? ensureStaticId(account) : null;
}

function notifyFactionPlayer(player, text) {
  if (openFactionPanels.has(player.id)) {
    player.call('ragerp:factions:notice', [text]);
  } else {
    message(player, text);
  }
}

function sendFactionPanelState(player, eventName) {
  if (!player || !characterFor(player)) return;
  const state = factionManager.snapshot(factionStaticId(player));
  if (state) {
    state.canEditFactionRanks = adminIsAuthorized(player);
    player.call(eventName || 'ragerp:factions:update', [JSON.stringify(state)]);
  }
}

function refreshOpenFactionPanels() {
  mp.players.forEach((player) => {
    if (openFactionPanels.has(player.id)) sendFactionPanelState(player);
  });
}

function updateOnlineFactionMember(staticId) {
  const online = findOnlinePlayerByStaticId(staticId);
  if (!online) return;
  updateHud(online.player);
  const session = factionUniformTimeTracker.session(online.player.id);
  if (session && !factionUniformSessionMatches(getAccount(online.player), session)) {
    stopInvalidFactionUniformSession(
      online.player,
      characterFor(online.player)
    );
  }
}

function notifyOnlineFactionMember(staticId, text) {
  const online = findOnlinePlayerByStaticId(staticId);
  if (online) notifyFactionPlayer(online.player, text);
}

function factionEntityForCharacter(character, scope) {
  return factionManager.membership(character, scope);
}

function isMchsMember(player) {
  const character = characterFor(player);
  const membership = character
    ? factionManager.membership(character, 'faction')
    : null;
  return Boolean(membership && membership.id === 'mchs');
}

function isMedicalMember(player) {
  const character = characterFor(player);
  const membership = character
    ? factionManager.membership(character, 'faction')
    : null;
  return Boolean(membership && membership.id === 'medical');
}

function isPoliceMember(player) {
  const character = characterFor(player);
  const membership = character
    ? factionManager.membership(character, 'faction')
    : null;
  return Boolean(membership && membership.id === 'police');
}

function lawEnforcementFactionFor(player) {
  const character = characterFor(player);
  const membership = character
    ? factionManager.membership(character, 'faction')
    : null;
  return membership && PlayerInteraction.isLawEnforcementFaction(membership.id)
    ? membership
    : null;
}

function isLawEnforcementMember(player) {
  return Boolean(lawEnforcementFactionFor(player));
}

function factionMemberDetails(player) {
  const character = characterFor(player);
  const membership = character
    ? factionManager.membership(character, 'faction')
    : null;
  return membership
    ? {
        character,
        membership,
        rank: factionManager.rankFor(character, 'faction'),
        staticId: factionStaticId(player)
      }
    : null;
}

function isFactionMember(player, factionId) {
  const details = factionMemberDetails(player);
  return Boolean(details && (!factionId || details.membership.id === factionId));
}

function isSupplyFactionMember(player) {
  const details = factionMemberDetails(player);
  return Boolean(details &&
    AgencyOperations.SUPPLY_FACTION_IDS.includes(details.membership.id));
}

function isSeniorAgencyMember(details) {
  return Boolean(details && details.rank &&
    (details.rank.tier === 'senior' || details.rank.tier === 'leader'));
}

function factionIdFromInput(value) {
  const normalized = String(value || '').trim().toLowerCase();
  const faction = Factions.FACTIONS.find((entry) =>
    entry.id === normalized ||
    entry.name.toLowerCase() === normalized ||
    entry.aliases.some((alias) => alias.toLowerCase() === normalized)
  );
  return faction ? faction.id : null;
}

function notifyAgencyFactionMembers(factionId, text) {
  mp.players.forEach((player) => {
    if (isFactionMember(player, factionId)) message(player, text);
  });
}

function formatLawCallPosition(position) {
  return `${Math.round(position.x)}, ${Math.round(position.y)}`;
}

function activeLawCallById(callId) {
  const factionIds = ['police', 'gibdd', 'fsb', 'rosgvardiya'];
  for (const factionId of factionIds) {
    const call = lawEnforcementManager.getCall(callId, factionId, Date.now());
    if (call) return call;
  }
  return null;
}

function createLawEnforcementCall(player, factionId, type, description, details) {
  if (player.dimension !== 0 || !Police.isValidPosition(player.position)) {
    message(player, 'Вызов доступен только в игровом мире.');
    return null;
  }
  const account = getAccount(player);
  const staticId = ensureStaticId(account);
  const now = Date.now();
  const lastCall = lawCallCooldowns.get(staticId) || 0;
  const remaining = 2 * 60 * 1000 - (now - lastCall);
  if (remaining > 0) {
    message(player, `Повторное сообщение доступно через ${Math.ceil(remaining / 1000)} сек.`);
    return null;
  }

  const request = Object.assign({
    factionId,
    type,
    reporterStaticId: staticId,
    description,
    position: player.position
  }, details || {});
  const result = lawEnforcementManager.createCall(request, now);
  if (result.error) {
    message(player, result.error === 'too-many-calls'
      ? 'Очередь ведомства заполнена. Попробуй сообщить позже.'
      : 'Не удалось зарегистрировать вызов.');
    return null;
  }

  lawCallCooldowns.set(staticId, now);
  const call = result.call;
  const factionName = agencyFactionName(factionId);
  message(player, `Сообщение передано в ${factionName}. Номер вызова: ${call.id}.`);
  notifyAgencyFactionMembers(
    factionId,
    `Вызов ${call.id}: ${call.description}; координаты ${formatLawCallPosition(call.position)}.`
  );
  return call;
}

function setAgencyWaypoint(player, position) {
  player.call('ragerp:phone:waypoint', [JSON.stringify({
    x: Number(position.x),
    y: Number(position.y)
  })]);
}

function agencyFactionName(factionId) {
  const faction = Factions.FACTIONS.find((entry) => entry.id === factionId);
  return faction ? faction.name : factionId;
}

function notifyPoliceMembers(text) {
  mp.players.forEach((player) => {
    if (isPoliceMember(player)) message(player, text);
  });
}

function policeDistanceSquared(first, second) {
  if (!Police.isValidPosition(first) || !Police.isValidPosition(second)) {
    return Infinity;
  }
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function isNearPoliceStation(position) {
  return policeDistanceSquared(position, Police.POLICE_STATION_POSITION) <= 12 * 12;
}

function formatPolicePosition(position) {
  return `${Math.round(position.x)}, ${Math.round(position.y)}`;
}

function personalVehicleInfoById(vehicleId) {
  let result = null;
  for (const entity of spawnedStarterVehicles.values()) {
    if (!entity || !mp.vehicles.exists(entity)) continue;
    const vehicleInfo = starterVehicleForEntity(entity);
    if (vehicleInfo && vehicleInfo.vehicle.vehicleId === vehicleId) {
      result = vehicleInfo;
      break;
    }
  }
  if (result) return result;

  const spawned = spawnedPurchasedVehicles.get(vehicleId);
  if (!spawned || !spawned.entity || !mp.vehicles.exists(spawned.entity)) return null;
  return starterVehicleForEntity(spawned.entity);
}

function lockStolenVehicleForOwner(vehicleId) {
  const vehicleInfo = personalVehicleInfoById(vehicleId);
  if (!vehicleInfo) {
    hotwiredVehicles.delete(vehicleId);
    return null;
  }

  const updatedVehicle = Object.assign({}, vehicleInfo.vehicle, { locked: true });
  persistVehicleRecord(vehicleInfo.account, updatedVehicle);
  hotwiredVehicles.delete(vehicleId);
  vehicleInfo.entity.engine = false;
  vehicleInfo.entity.locked = true;
  vehicleDoorStates.delete(vehicleId);
  return vehicleInfo;
}

function releasePoliceEscort(suspectStaticId, notice) {
  const escort = policeEscorts.get(suspectStaticId);
  if (!escort) return null;
  policeEscorts.delete(suspectStaticId);

  const target = findOnlinePlayerByStaticId(suspectStaticId);
  if (target) {
    target.player.call('ragerp:police:restrained', [false]);
    if (notice) message(target.player, notice);
  }
  return escort;
}

function releasePoliceHandcuffs(targetStaticId, notice) {
  const restraint = policeHandcuffs.get(targetStaticId);
  if (!restraint) return null;
  policeHandcuffs.delete(targetStaticId);

  const target = findOnlinePlayerByStaticId(targetStaticId);
  if (target) {
    target.player.call('ragerp:police:restrained', [false]);
    if (notice) message(target.player, notice);
  }
  return restraint;
}

function cleanupPoliceEscortsForPlayer(staticId) {
  releasePoliceEscort(staticId, 'Сопровождение прекращено.');
  releasePoliceHandcuffs(staticId, 'Наручники сняты: взаимодействие прекращено.');
  Array.from(policeEscorts.entries()).forEach(([suspectStaticId, escort]) => {
    if (escort.officerStaticId === staticId ||
        escort.rosgvardiyaStaticId === staticId) {
      releasePoliceEscort(suspectStaticId, 'Сопровождение прекращено.');
    }
  });
  Array.from(policeHandcuffs.entries()).forEach(([targetStaticId, restraint]) => {
    if (restraint.officerStaticId === staticId) {
      releasePoliceHandcuffs(
        targetStaticId,
        'Наручники сняты: сотрудник отключился или покинул сцену.'
      );
    }
  });
}

function releasePoliceCustody(staticId) {
  const record = accountByStaticId(staticId);
  if (!record || !record.account.character) return false;
  const character = record.account.character;
  character.position = Object.assign({}, Police.RELEASE_POSITION);
  const online = playerByAccountKey(record.key);
  if (online) {
    online.freezePosition(false);
    online.dimension = 0;
    online.position = new mp.Vector3(
      Police.RELEASE_POSITION.x,
      Police.RELEASE_POSITION.y,
      Police.RELEASE_POSITION.z
    );
    online.call('ragerp:police:restrained', [false]);
    message(online, 'Срок заключения завершён. Ты освобождён.');
  }
  return true;
}

function processPoliceTheftAlert(alert, player) {
  const call = policeManager.recordTheftAlert(alert, Date.now());
  if (!call) {
    console.error('[RageRP police] Could not record a vehicle theft dispatch.');
    return null;
  }

  if (alert.stage === 'vehicle-started') {
    const account = getAccount(player);
    const character = characterFor(player);
    const staticId = account ? ensureStaticId(account) : null;
    const previousWanted = character && character.policeWanted
      ? Object.assign({}, character.policeWanted)
      : null;
    const previousReputation = Reputation.scoreFor(character);
    const sameActiveTheft = Boolean(
      character &&
      character.policeWanted &&
      character.policeWanted.vehicleId === call.vehicleId &&
      policeManager.remainingMs('wanted', staticId, character, Date.now()) > 0
    );
    const wanted = policeManager.setWanted(staticId, character, call, Date.now());
    if (wanted.error) {
      console.error('[RageRP police] Could not create a wanted record:', wanted.error);
      return call;
    }
    const reputationChange = sameActiveTheft
      ? null
      : Reputation.adjust(character, -Reputation.CONFIRMED_THEFT_PENALTY);

    try {
      saveAccounts();
    } catch (error) {
      policeManager.clearWanted(staticId, character);
      character.reputation = previousReputation;
      if (previousWanted) {
        character.policeWanted = previousWanted;
        policeManager.resumeCharacter(staticId, character, Date.now());
      }
      console.error('[RageRP police] Could not persist a wanted record:', error);
      message(player, 'Розыск не удалось сохранить. Обратись к администратору.');
      return call;
    }
    const reputationNotice = reputationChange && reputationChange.applied < 0
      ? ` Репутация: ${reputationChange.current}/${Reputation.MAX_REPUTATION}.`
      : '';
    message(player, `Зафиксирован угон автомобиля. Ты объявлен в розыск.${reputationNotice}`);
  }

  const description = call.stage === 'vehicle-started'
    ? `Угон подтверждён: ${call.plate}, ${formatPolicePosition(call.position)}; подозреваемый ${call.suspectStaticId}.`
    : `Возможная попытка угона: ${call.plate}, ${formatPolicePosition(call.position)}.`;
  notifyPoliceMembers(`Вызов ${call.id}: ${description} Используй /police calls.`);
  return call;
}

function sendMchsIncidentState(player) {
  if (!player || !characterFor(player)) return;
  const incidents = isMchsMember(player)
    ? mchsManager.activeIncidentsAt(Date.now())
    : [];
  player.call('ragerp:mchs:incidents', [JSON.stringify(incidents)]);
}

function broadcastMchsIncidentState() {
  mp.players.forEach((player) => {
    if (isMchsMember(player)) sendMchsIncidentState(player);
  });
}

function notifyMchsMembers(text) {
  mp.players.forEach((player) => {
    if (isMchsMember(player)) message(player, text);
  });
}

function medicalIncidentStateForClient(player) {
  if (!isMedicalMember(player) || player.dimension !== 0) return [];
  return Array.from(medicalIncidents.values(), (incident) => ({
    id: incident.id,
    patientName: incident.patientName,
    position: incident.position
  }));
}

function sendMedicalIncidentState(player) {
  if (!player || !characterFor(player)) return;
  player.call('ragerp:medical:incidents', [
    JSON.stringify(medicalIncidentStateForClient(player))
  ]);
}

function broadcastMedicalIncidentState() {
  mp.players.forEach(sendMedicalIncidentState);
}

function notifyMedicalMembers(text) {
  mp.players.forEach((player) => {
    if (isMedicalMember(player)) message(player, text);
  });
}

function removeMedicalIncidentForPatient(patientId) {
  medicalAdrenalineAttempts.delete(patientId);
  const patientState = medicalDownedPlayers.get(patientId);
  if (!patientState || !patientState.incidentId) return false;

  const incident = medicalIncidents.get(patientState.incidentId);
  if (incident && incident.operationMedicId !== null) {
    const operation = medicalOperations.get(incident.operationMedicId);
    medicalOperations.delete(incident.operationMedicId);
    if (operation && mp.players.exists(operation.medic)) {
      operation.medic.call('ragerp:medical:defib:result', [
        JSON.stringify({ success: false, message: 'Вызов завершён.' })
      ]);
    }
  }
  medicalIncidents.delete(patientState.incidentId);
  patientState.incidentId = null;
  broadcastMedicalIncidentState();
  return true;
}

function updateMedicalDownedScreen(player, status, notice) {
  const patientState = medicalDownedPlayers.get(player.id);
  if (!patientState) return;
  const character = characterFor(player);
  const inventory = character ? ensureCharacterInventory(character) : null;
  const adrenalineAttempt = medicalAdrenalineAttempts.get(player.id);
  player.call('ragerp:medical:downed-state', [JSON.stringify({
    status,
    notice: notice || '',
    remainingMs: Math.max(0, patientState.respawnAt - Date.now()),
    hasIncident: Boolean(patientState.incidentId),
    adrenalineCount: inventory ? Inventory.countItems(inventory, 'adrenaline') : 0,
    injectionRemainingMs: adrenalineAttempt
      ? Math.max(0, adrenalineAttempt.completesAt - Date.now())
      : 0
  })]);
}

function showMedicalDownedScreen(player, patientState, now) {
  const character = characterFor(player);
  if (!character) return;
  const inventory = ensureCharacterInventory(character);
  const adrenalineAttempt = medicalAdrenalineAttempts.get(player.id);
  player.call('ragerp:medical:downed', [JSON.stringify({
    name: `${character.firstName} ${character.lastName}`,
    remainingMs: Math.max(0, patientState.respawnAt - now),
    status: patientState.incidentId ? 'waiting' : 'downed',
    hasIncident: Boolean(patientState.incidentId),
    adrenalineCount: Inventory.countItems(inventory, 'adrenaline'),
    injectionRemainingMs: adrenalineAttempt
      ? Math.max(0, adrenalineAttempt.completesAt - now)
      : 0
  })]);
}

function registerDownedPlayer(player, now) {
  const account = getAccount(player);
  if (!account || !account.character || player.dimension !== 0 ||
      !isValidPosition(player.position)) return false;
  let patientState = medicalDownedPlayers.get(player.id);
  if (!patientState) {
    patientState = {
      player,
      position: {
        x: Number(player.position.x),
        y: Number(player.position.y),
        z: Number(player.position.z)
      },
      respawnAt: now + Medical.DOWNED_TIMEOUT_MS,
      incidentId: null
    };
    medicalDownedPlayers.set(player.id, patientState);
  }
  showMedicalDownedScreen(player, patientState, now);
  return true;
}

function beginMedicalAdrenalineUse(player) {
  const patientState = medicalDownedPlayers.get(player.id);
  const account = getAccount(player);
  const character = account && account.character;
  if (!patientState || !character || player.dimension !== 0 ||
      Number(player.health) > 0) {
    return;
  }

  const now = Date.now();
  if (now >= patientState.respawnAt) {
    respawnDownedPlayerAtHospital(player);
    return;
  }
  if (medicalAdrenalineAttempts.has(player.id)) {
    updateMedicalDownedScreen(player, 'injecting');
    return;
  }
  if (now + Medical.ADRENALINE_INJECTION_MS >= patientState.respawnAt) {
    updateMedicalDownedScreen(
      player,
      patientState.incidentId ? 'waiting' : 'downed',
      'Скоро тебя отправят в ЦГБ №7; дождись завершения таймера.'
    );
    return;
  }

  const incident = patientState.incidentId
    ? medicalIncidents.get(patientState.incidentId)
    : null;
  if (incident && incident.operationMedicId !== null) {
    updateMedicalDownedScreen(
      player,
      'waiting',
      'Врач уже проводит реанимацию; дождись результата.'
    );
    return;
  }

  const inventory = ensureCharacterInventory(character);
  const attempt = Medical.prepareAdrenalineAttempt({
    isDowned: true,
    roll: Math.random(),
    inventory
  });
  if (attempt.error) {
    updateMedicalDownedScreen(
      player,
      patientState.incidentId ? 'waiting' : 'downed',
      attempt.error === 'no-adrenaline'
        ? 'У тебя нет адреналина в инвентаре.'
        : 'Не удалось начать укол адреналина.'
    );
    return;
  }

  const previousInventory = character.inventory;
  character.inventory = attempt.inventory;
  try {
    saveAccounts();
  } catch (error) {
    character.inventory = previousInventory;
    console.error('[RageRP medical] Could not save adrenaline use:', error);
    updateMedicalDownedScreen(
      player,
      patientState.incidentId ? 'waiting' : 'downed',
      'Не удалось сохранить использование адреналина; предмет возвращён.'
    );
    return;
  }

  medicalAdrenalineAttempts.set(player.id, {
    player,
    success: attempt.success,
    completesAt: now + Medical.ADRENALINE_INJECTION_MS
  });
  setTimeout(
    () => finishExpiredMedicalAdrenalineAttempts(Date.now()),
    Medical.ADRENALINE_INJECTION_MS
  );
  updateMedicalDownedScreen(player, 'injecting');
}

function finishExpiredMedicalAdrenalineAttempts(now) {
  for (const [playerId, attempt] of medicalAdrenalineAttempts) {
    if (now < attempt.completesAt) continue;
    const player = attempt.player;
    const patientState = medicalDownedPlayers.get(playerId);
    if (!patientState || !mp.players.exists(player)) {
      medicalAdrenalineAttempts.delete(playerId);
      continue;
    }
    if (Number(player.health) > 0) {
      medicalAdrenalineAttempts.delete(playerId);
      removeMedicalIncidentForPatient(playerId);
      medicalDownedPlayers.delete(playerId);
      player.call('ragerp:medical:close', []);
      updateHud(player);
      continue;
    }
    if (!attempt.success) {
      medicalAdrenalineAttempts.delete(playerId);
      updateMedicalDownedScreen(
        player,
        patientState.incidentId ? 'waiting' : 'downed',
        'Адреналин не подействовал. Предмет израсходован.'
      );
      message(player, 'Адреналин не подействовал. Попробуй вызвать медиков.');
      continue;
    }

    const account = getAccount(player);
    const character = account && account.character;
    if (!character) {
      medicalAdrenalineAttempts.delete(playerId);
      updateMedicalDownedScreen(
        player,
        patientState.incidentId ? 'waiting' : 'downed',
        'Не удалось завершить укол адреналина.'
      );
      continue;
    }

    const previousPosition = character.position
      ? Object.assign({}, character.position)
      : null;
    const revivePosition = Object.assign({}, patientState.position);
    character.position = revivePosition;
    try {
      saveAccounts();
      spawnPlayer(player, character, revivePosition);
      player.health = Medical.ADRENALINE_REVIVE_HEALTH;
    } catch (error) {
      if (Number(player.health) > 0) {
        player.health = Medical.ADRENALINE_REVIVE_HEALTH;
        console.error('[RageRP medical] Adrenaline revival spawned with partial state:', error);
      } else {
        character.position = previousPosition;
        try {
          saveAccounts();
        } catch (rollbackError) {
          console.error('[RageRP medical] Could not roll back a failed adrenaline revival:', rollbackError);
        }
        console.error('[RageRP medical] Could not complete an adrenaline revival:', error);
        medicalAdrenalineAttempts.delete(playerId);
        updateMedicalDownedScreen(
          player,
          patientState.incidentId ? 'waiting' : 'downed',
          'Не удалось завершить укол. Адреналин израсходован.'
        );
        continue;
      }
    }

    medicalAdrenalineAttempts.delete(playerId);
    removeMedicalIncidentForPatient(playerId);
    medicalDownedPlayers.delete(playerId);
    player.call('ragerp:medical:close', []);
    updateHud(player);
    message(player, 'Адреналин подействовал. Ты восстановил 50 HP.');
  }
}

function respawnDownedPlayerAtHospital(player) {
  const patientState = medicalDownedPlayers.get(player.id);
  const account = getAccount(player);
  const character = account && account.character;
  if (!patientState || !character) return false;

  medicalAdrenalineAttempts.delete(player.id);
  const previousPosition = character.position
    ? Object.assign({}, character.position)
    : null;
  character.position = Object.assign({}, Medical.HOSPITAL_POSITION);
  try {
    saveAccounts();
  } catch (error) {
    character.position = previousPosition;
    patientState.respawnAt = Date.now() + 5000;
    console.error('[RageRP medical] Could not save hospital respawn:', error);
    const notice = 'Не удалось сохранить отправку в ЦГБ №7; повторяем попытку.';
    message(player, notice);
    updateMedicalDownedScreen(player, patientState.incidentId ? 'waiting' : 'downed', notice);
    return false;
  }

  try {
    spawnPlayer(player, character, Medical.HOSPITAL_POSITION);
  } catch (error) {
    character.position = previousPosition;
    patientState.respawnAt = Date.now() + 5000;
    try {
      saveAccounts();
    } catch (rollbackError) {
      console.error('[RageRP medical] Could not roll back hospital respawn:', rollbackError);
    }
    console.error('[RageRP medical] Could not spawn a patient at the hospital:', error);
    const notice = 'Не удалось отправить тебя в ЦГБ №7; повторяем попытку.';
    message(player, notice);
    updateMedicalDownedScreen(player, patientState.incidentId ? 'waiting' : 'downed', notice);
    return false;
  }

  removeMedicalIncidentForPatient(player.id);
  medicalDownedPlayers.delete(player.id);
  medicalOperations.forEach((operation, medicId) => {
    if (operation.patientId === player.id) medicalOperations.delete(medicId);
  });
  player.call('ragerp:medical:close', []);
  updateHud(player);
  message(player, 'Ты отправлен в ЦГБ №7.');
  return true;
}

function respawnExpiredMedicalPatients(now) {
  medicalDownedPlayers.forEach((patientState, playerId) => {
    const player = patientState.player;
    if (!mp.players.exists(player)) {
      removeMedicalIncidentForPatient(playerId);
      medicalDownedPlayers.delete(playerId);
      return;
    }
    if (now >= patientState.respawnAt) respawnDownedPlayerAtHospital(player);
  });
}

function formatMchsPosition(position) {
  return `${Math.round(position.x)}, ${Math.round(position.y)}`;
}

function handleMedicalDownedAction(player, action) {
  const patientState = medicalDownedPlayers.get(player.id);
  if (!patientState || !characterFor(player) || player.dimension !== 0 ||
      !['call-ambulance', 'hospital', 'use-adrenaline'].includes(action)) {
    return;
  }

  const now = Date.now();
  if (now >= patientState.respawnAt) {
    respawnDownedPlayerAtHospital(player);
    return;
  }
  if (action === 'use-adrenaline') {
    beginMedicalAdrenalineUse(player);
    return;
  }
  if (action === 'hospital') {
    updateMedicalDownedScreen(player, patientState.incidentId ? 'waiting' : 'downed');
    return;
  }
  if (patientState.incidentId) {
    updateMedicalDownedScreen(player, 'waiting');
    message(player, 'Вызов скорой уже отправлен.');
    return;
  }
  if (medicalIncidents.size >= 64) {
    const notice = 'Диспетчерская ЦГБ №7 сейчас перегружена.';
    message(player, notice);
    updateMedicalDownedScreen(player, 'downed', notice);
    return;
  }

  const account = getAccount(player);
  const character = account && account.character;
  if (!character) return;
  const incidentId = crypto.randomBytes(12).toString('hex');
  const incident = {
    id: incidentId,
    patientId: player.id,
    patientName: `${character.firstName} ${character.lastName}`,
    position: Object.assign({}, patientState.position),
    operationMedicId: null
  };
  patientState.incidentId = incidentId;
  medicalIncidents.set(incidentId, incident);
  message(player, 'Вызов скорой передан диспетчеру ЦГБ №7.');
  notifyMedicalMembers(
    `Вызов скорой: ${incident.patientName}, координаты ${formatMchsPosition(incident.position)}.`
  );
  updateMedicalDownedScreen(player, 'waiting');
  broadcastMedicalIncidentState();
}

function beginMedicalResuscitation(player, incidentId) {
  if (typeof incidentId !== 'string' || !/^[a-f0-9]{24}$/i.test(incidentId) ||
      !characterFor(player) || !isMedicalMember(player) ||
      player.dimension !== 0 || player.vehicle || Number(player.health) <= 0 ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || hudNotifications.has(player.id)) {
    return;
  }

  const incident = medicalIncidents.get(incidentId);
  const patientState = incident && medicalDownedPlayers.get(incident.patientId);
  if (!incident || !patientState || !mp.players.exists(patientState.player)) {
    message(player, 'Этот вызов уже завершён или истёк.');
    return;
  }
  if (Date.now() >= patientState.respawnAt) {
    respawnDownedPlayerAtHospital(patientState.player);
    return;
  }
  if (incident.operationMedicId !== null) {
    message(player, 'Другой сотрудник уже проводит реанимацию.');
    return;
  }
  if (medicalAdrenalineAttempts.has(incident.patientId)) {
    message(player, 'Пациент проходит укол адреналина. Дождись его результата.');
    return;
  }
  if (patientState.player.health > 0) {
    removeMedicalIncidentForPatient(incident.patientId);
    medicalDownedPlayers.delete(incident.patientId);
    patientState.player.call('ragerp:medical:close', []);
    updateHud(patientState.player);
    message(player, 'Пациент больше не нуждается в реанимации.');
    return;
  }
  if (distanceSquared(player.position, incident.position) >
      Medical.TREATMENT_RADIUS * Medical.TREATMENT_RADIUS) {
    message(player, 'Подойди к пациенту ближе.');
    return;
  }

  const startedAt = Date.now();
  const operation = {
    incidentId,
    patientId: incident.patientId,
    medic: player,
    startedAt,
    delayMs: 1800 + Math.floor(Math.random() * 1800),
    windowMs: 600
  };
  incident.operationMedicId = player.id;
  medicalOperations.set(player.id, operation);
  player.call('ragerp:medical:defib:start', [JSON.stringify({
    incidentId,
    patientName: incident.patientName,
    delayMs: operation.delayMs,
    windowMs: operation.windowMs,
    elapsedMs: Date.now() - startedAt
  })]);
}

function finishMedicalResuscitation(player, operation, success, messageText) {
  medicalOperations.delete(player.id);
  const incident = medicalIncidents.get(operation.incidentId);
  if (incident && incident.operationMedicId === player.id) {
    incident.operationMedicId = null;
  }
  player.call('ragerp:medical:defib:result', [JSON.stringify({
    success,
    message: messageText
  })]);
}

function handleMedicalDefibrillatorShock(player) {
  const operation = medicalOperations.get(player.id);
  if (!operation) return;
  const incident = medicalIncidents.get(operation.incidentId);
  const patientState = incident && medicalDownedPlayers.get(operation.patientId);
  const elapsedMs = Date.now() - operation.startedAt;
  if (!incident || !patientState ||
      incident.operationMedicId !== player.id ||
      !mp.players.exists(patientState.player) ||
      !isMedicalMember(player) || player.dimension !== 0 || player.vehicle ||
      distanceSquared(player.position, incident.position) >
        Medical.TREATMENT_RADIUS * Medical.TREATMENT_RADIUS ||
      !Medical.shockTimingSucceeded(elapsedMs, operation.delayMs, operation.windowMs)) {
    finishMedicalResuscitation(
      player,
      operation,
      false,
      'Разряд не попал в нужный ритм. Подойди к пациенту и попробуй снова.'
    );
    return;
  }
  if (patientState.player.health > 0) {
    finishMedicalResuscitation(player, operation, false, 'Пациент больше не нуждается в реанимации.');
    removeMedicalIncidentForPatient(operation.patientId);
    medicalDownedPlayers.delete(operation.patientId);
    patientState.player.call('ragerp:medical:close', []);
    updateHud(patientState.player);
    return;
  }

  const medicAccount = getAccount(player);
  const patientAccount = getAccount(patientState.player);
  const medicCharacter = medicAccount && medicAccount.character;
  const patientCharacter = patientAccount && patientAccount.character;
  if (!medicCharacter || !patientCharacter ||
      !Number.isSafeInteger(medicCharacter.cash) || medicCharacter.cash < 0 ||
      !Number.isSafeInteger(medicCharacter.cash + 1000)) {
    finishMedicalResuscitation(player, operation, false, 'Не удалось начислить вознаграждение.');
    return;
  }

  const previousCash = medicCharacter.cash;
  const previousPosition = patientCharacter.position
    ? Object.assign({}, patientCharacter.position)
    : null;
  const patientPosition = Object.assign({}, patientState.position);
  const now = Date.now();
  medicCharacter.cash += 1000;
  patientCharacter.position = patientPosition;
  try {
    saveAccounts();
    spawnPlayer(patientState.player, patientCharacter, patientPosition);
  } catch (error) {
    if (Number(patientState.player.health) > 0) {
      patientState.player.health = Medical.REVIVE_HEALTH;
      console.error('[RageRP medical] Revival spawned the patient with partial state:', error);
    } else {
      medicCharacter.cash = previousCash;
      patientCharacter.position = previousPosition;
      try {
        saveAccounts();
      } catch (rollbackError) {
        console.error('[RageRP medical] Could not roll back a failed revival:', rollbackError);
      }
      console.error('[RageRP medical] Could not complete a revival:', error);
      finishMedicalResuscitation(
        player,
        operation,
        false,
        'Не удалось завершить реанимацию. Попробуй снова.'
      );
      return;
    }
  }

  medicalOperations.delete(player.id);
  medicalIncidents.delete(operation.incidentId);
  medicalDownedPlayers.delete(operation.patientId);
  patientState.player.call('ragerp:medical:close', []);
  updateHud(player);
  updateHud(patientState.player);
  message(player, 'Реанимация успешна. Получено вознаграждение: 1 000 ₽.');
  message(patientState.player, 'Тебя реанимировали сотрудники ЦГБ №7. Здоровье восстановлено до 100%.');
  player.call('ragerp:medical:defib:result', [JSON.stringify({
    success: true,
    message: 'Вы успешно провели реанимацию.'
  })]);
  Admin.recordLog(
    'item_transfer',
    'medical_revive',
    ensureStaticId(medicAccount),
    ensureStaticId(patientAccount),
    `ЦГБ №7: реанимация успешна; выплата 1 000 ₽; ${new Date(now).toISOString()}.`
  );
  broadcastMedicalIncidentState();
}

function handleEmergencyCall(player, args) {
  const serviceNumber = String(args[0] || '');
  if (!['101', '102', '103', '104', '105'].includes(serviceNumber)) {
    message(player, 'Использование: /call 101 — пожар; 102 — УВД; 103 — ГИБДД; 104 — ФСБ; 105 — Росгвардия (ФСВНГ).');
    return;
  }
  if (!requireCharacter(player)) return;
  if (serviceNumber !== '101') {
    const description = args.slice(1).join(' ').trim();
    if (description.length < 8 || description.length > 200) {
      message(player, `Использование: /call ${serviceNumber} <краткое описание, 8–200 символов>.`);
      return;
    }
    const factionId = {
      '102': 'police',
      '103': 'gibdd',
      '104': 'fsb',
      '105': 'rosgvardiya'
    }[serviceNumber];
    const type = {
      police: 'public-report',
      gibdd: 'traffic-incident',
      fsb: 'special-investigation',
      rosgvardiya: 'public-order'
    }[factionId];
    try {
      createLawEnforcementCall(player, factionId, type, description);
    } catch (error) {
      console.error('[RageRP law enforcement] Could not create a public call:', error);
      message(player, 'Не удалось сохранить вызов. Попробуй позже.');
    }
    return;
  }
  if (player.dimension !== 0 || !Mchs.isValidPosition(player.position)) {
    message(player, 'Вызов пожарных доступен только в игровом мире.');
    return;
  }

  const account = getAccount(player);
  const staticId = ensureStaticId(account);
  const now = Date.now();
  const remaining = mchsCallCooldownMs -
    (now - (mchsCallCooldowns.get(staticId) || 0));
  if (remaining > 0) {
    message(player, `Повторный вызов доступен через ${Math.ceil(remaining / 1000)} сек.`);
    return;
  }

  const incident = mchsManager.createIncident({
    source: 'citizen_call',
    callerStaticId: staticId,
    position: player.position
  }, now);
  if (!incident) {
    message(player, 'Сейчас диспетчерская не может принять этот вызов. Попробуй позже.');
    return;
  }

  mchsCallCooldowns.set(staticId, now);
  message(player, 'Сообщение о пожаре передано диспетчеру МЧС.');
  notifyMchsMembers(
    `Вызов 101: предполагаемый пожар, координаты ${formatMchsPosition(incident.position)}.`
  );
  broadcastMchsIncidentState();
}

function handleMchsFires(player) {
  if (!requireCharacter(player)) return;
  if (!isMchsMember(player)) {
    message(player, 'Команда доступна только сотрудникам МЧС.');
    return;
  }

  const incidents = mchsManager.activeIncidentsAt(Date.now());
  if (!incidents.length) {
    message(player, 'Активных вызовов нет.');
    return;
  }

  incidents.forEach((incident, index) => {
    const location = incident.siteName || 'точка вызова';
    message(
      player,
      `${index + 1}. ${location} · ${formatMchsPosition(incident.position)} · ID ${incident.id}`
    );
  });
}

function handlePoliceCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (!isPoliceMember(player)) {
    message(player, 'Команда доступна только сотрудникам УВД.');
    return;
  }

  const action = String(args[0] || '').toLowerCase();
  const officerStaticId = factionStaticId(player);
  const now = Date.now();
  if (action === 'calls') {
    const agencyCalls = lawEnforcementManager.callsFor('police', now);
    const calls = policeManager.activeCallsAt(now);
    if (!calls.length && !agencyCalls.length) {
      message(player, 'Активных вызовов УВД нет.');
      return;
    }

    agencyCalls.forEach((call) => {
      const assigned = call.assignedStaticId
        ? `; экипаж ${call.assignedStaticId}`
        : '';
      message(
        player,
        `${call.id}: ${call.description}; ${formatLawCallPosition(call.position)}${assigned}.`
      );
    });
    calls.forEach((call) => {
      const state = call.stage === 'vehicle-started'
        ? `угон подтверждён, подозреваемый ${call.suspectStaticId}`
        : 'возможная попытка угона, личность неизвестна';
      const assigned = call.assignedOfficerStaticId
        ? `; экипаж ${call.assignedOfficerStaticId}`
        : '';
      message(
        player,
        `${call.id}: ${state}; ${call.plate}, ${call.model}; ${formatPolicePosition(call.position)}${assigned}.`
      );
    });
    return;
  }

  if (action === 'respond') {
    const callId = String(args[1] || '');
    const agencyAssignment = lawEnforcementManager.assignCall(
      callId,
      'police',
      officerStaticId,
      now
    );
    if (!agencyAssignment.error) {
      const call = agencyAssignment.call;
      setAgencyWaypoint(player, call.position);
      message(player, `Вызов ${call.id} принят. Маршрут отмечен на GPS.`);
      return;
    }
    const result = policeManager.assignCall(callId, officerStaticId, now);
    if (result.error) {
      const notices = {
        'invalid-request': 'Укажи полный ID вызова.',
        'call-not-found': 'Вызов уже закрыт или истёк.',
        'call-already-assigned': 'Этот вызов уже принял другой сотрудник.',
        'call-not-open': 'Этот вызов уже принял другой сотрудник.'
      };
      message(player, notices[result.error] || 'Не удалось принять вызов.');
      return;
    }

    const call = result.call;
    player.call('ragerp:phone:waypoint', [JSON.stringify({
      x: call.position.x,
      y: call.position.y
    })]);
    message(player, `Вызов ${call.id} принят. Маршрут отмечен на GPS.`);
    return;
  }

  if (action === 'complete') {
    if (player.dimension !== 0) {
      message(player, 'Закрыть вызов можно только в обычном игровом мире.');
      return;
    }
    const result = lawEnforcementManager.completeCall(
      String(args[1] || ''),
      'police',
      officerStaticId,
      player.position,
      now
    );
    const errors = {
      'call-not-found': 'Вызов не найден или уже закрыт.',
      'not-assigned': 'Завершить вызов может только назначенный сотрудник.',
      'not-at-scene': 'Для закрытия вызова нужно находиться не дальше 25 м от места происшествия.',
      'too-soon': 'Перед закрытием вызова нужно отработать не менее 30 секунд.'
    };
    if (result.error) {
      message(player, errors[result.error] || 'Не удалось закрыть вызов.');
      return;
    }
    message(player, `Вызов ${result.call.id} закрыт.`);
    return;
  }

  if (action === 'wanted') {
    const wantedAccounts = Object.keys(accounts)
      .map((key) => ({ key, account: accounts[key] }))
      .filter((entry) => entry.account && entry.account.character &&
        entry.account.character.policeWanted)
      .slice(0, 20);
    if (!wantedAccounts.length) {
      message(player, 'Активных розыскных записей нет.');
      return;
    }

    wantedAccounts.forEach((entry) => {
      const character = entry.account.character;
      const staticId = ensureStaticId(entry.account);
      const online = playerByAccountKey(entry.key);
      const remaining = policeManager.remainingMs(
        'wanted',
        staticId,
        character,
        now
      );
      if (remaining <= 0) return;
      const name = `${character.firstName} ${character.lastName}`;
      const presence = online ? 'в городе' : 'не в городе';
      message(
        player,
        `${staticId} — ${name}, ${presence}, осталось ${Math.ceil(remaining / 60000)} мин.; ${character.policeWanted.reason === 'fsb-warrant' ? `ордер ФСБ: ${character.policeWanted.details}; выдал ${character.policeWanted.issuedBy}` : `дело ${character.policeWanted.caseId}`}.`
      );
    });
    return;
  }

  if (action === 'escort') {
    const suspectStaticId = String(args[1] || '');
    if (!/^\d{3}-\d{3}$/.test(suspectStaticId) ||
        !player.vehicle || player.seat !== -1 ||
        player.dimension !== 0) {
      message(player, 'Использование: сядь за руль транспорта и введи /police escort <статик ID> рядом с разыскиваемым.');
      return;
    }

    const target = findOnlinePlayerByStaticId(suspectStaticId);
    if (!target || !target.player) {
      const accountTarget = accountByStaticId(suspectStaticId);
      const targetCharacter = accountTarget && accountTarget.account.character;
      if (!targetCharacter || !targetCharacter.policeWanted) {
        message(player, 'Разыскиваемый персонаж не найден.');
      } else {
        message(player, 'Разрешено задерживать только игрока, который сейчас в городе.');
      }
      return;
    }

    const suspect = target.player;
    const suspectCharacter = characterFor(suspect);
    const wanted = suspectCharacter && suspectCharacter.policeWanted;
    if (!wanted || policeManager.remainingMs(
      'wanted',
      suspectStaticId,
      suspectCharacter,
      now
    ) <= 0) {
      message(player, 'У этого персонажа нет активного розыска.');
      return;
    }
    if (suspect === player || suspect.dimension !== player.dimension ||
        suspect.vehicle ||
        policeDistanceSquared(player.position, suspect.position) > 4 * 4 ||
        policeEscorts.has(suspectStaticId)) {
      message(player, 'Подойди к разыскиваемому на расстояние до 4 м; он должен быть вне транспорта.');
      return;
    }

    const jointRequest = activeJointDetentionRequest(suspectStaticId, now);
    if (jointRequest) {
      const jointCall = lawEnforcementManager.getCall(
        jointRequest.callId,
        'police',
        now
      );
      const rosMember = findOnlinePlayerByStaticId(
        jointRequest.rosgvardiyaStaticId
      );
      if (!jointCall || jointCall.assignedStaticId !== officerStaticId ||
          !rosMember || !isFactionMember(rosMember.player, 'rosgvardiya') ||
          rosMember.player.dimension !== suspect.dimension ||
          policeDistanceSquared(rosMember.player.position, suspect.position) > 8 * 8) {
        message(player, 'Для совместного задержания прими вызов УВД и дождись сотрудника Росгвардии рядом с подозреваемым.');
        return;
      }
    }

    const call = policeManager.getCall(wanted.caseId, now);
    if (!call && wanted.reason !== 'fsb-warrant') {
      message(player, 'Основание для задержания не найдено или срок розыска истёк.');
      return;
    }
    if (call && call.assignedOfficerStaticId &&
        call.assignedOfficerStaticId !== officerStaticId) {
      message(player, 'Дело сопровождает другой сотрудник.');
      return;
    }
    if (call && !call.assignedOfficerStaticId) {
      const assignment = policeManager.assignCall(call.id, officerStaticId, now);
      if (assignment.error) {
        message(player, 'Не удалось принять вызов по этому делу.');
        return;
      }
    }
    if (typeof suspect.putIntoVehicle !== 'function') {
      console.error('[RageRP police] RAGE:MP Player.putIntoVehicle is unavailable.');
      message(player, 'Сервер не поддерживает посадку задержанного в транспорт.');
      return;
    }

    try {
      suspect.putIntoVehicle(player.vehicle, 0);
    } catch (error) {
      console.error('[RageRP police] Could not seat a suspect for escort:', error);
      message(player, 'Не удалось посадить задержанного в транспорт.');
      return;
    }
    if (suspect.vehicle !== player.vehicle || suspect.seat !== 0) {
      message(player, 'Посадка не завершилась. Освободи пассажирское место и попробуй снова.');
      return;
    }

    policeEscorts.set(suspectStaticId, {
      officerStaticId,
      callId: wanted.caseId,
      vehicle: player.vehicle,
      rosgvardiyaStaticId: jointRequest
        ? jointRequest.rosgvardiyaStaticId
        : null
    });
    suspect.call('ragerp:police:restrained', [true]);
    message(player, `${target.name} доставляется в участок.`);
    message(suspect, 'Ты задержан. Ожидай оформления в полицейском участке.');
    return;
  }

  if (action === 'arrest') {
    const suspectStaticId = String(args[1] || '');
    const target = findOnlinePlayerByStaticId(suspectStaticId);
    const escort = policeEscorts.get(suspectStaticId);
    const suspect = target && target.player;
    const suspectCharacter = suspect && characterFor(suspect);
    const wanted = suspectCharacter && suspectCharacter.policeWanted;
    if (!/^\d{3}-\d{3}$/.test(suspectStaticId) ||
        !escort || escort.officerStaticId !== officerStaticId ||
        !suspect || !wanted || wanted.caseId !== escort.callId) {
      message(player, 'Сначала начни сопровождение разыскиваемого: /police escort <статик ID>.');
      return;
    }
    if (escort.rosgvardiyaStaticId) {
      const rosMember = findOnlinePlayerByStaticId(escort.rosgvardiyaStaticId);
      if (!rosMember || !isFactionMember(rosMember.player, 'rosgvardiya') ||
          rosMember.player.dimension !== 0 ||
          policeDistanceSquared(rosMember.player.position, player.position) > 12 * 12) {
        message(player, 'Совместное задержание требует присутствия сотрудника Росгвардии у участка.');
        return;
      }
    }
    if (!player.vehicle || player.seat !== -1 ||
        suspect.vehicle !== player.vehicle || suspect.seat !== 0 ||
        suspect.dimension !== 0 || !isNearPoliceStation(player.position)) {
      message(player, 'Доставь задержанного в полицейском транспорте к участку.');
      return;
    }
    if (typeof suspect.removeFromVehicle !== 'function' ||
        typeof suspect.putIntoVehicle !== 'function') {
      console.error('[RageRP police] RAGE:MP vehicle seat methods are unavailable.');
      message(player, 'Сервер не поддерживает оформление задержания.');
      return;
    }

    const escortVehicle = player.vehicle;
    try {
      suspect.removeFromVehicle();
    } catch (error) {
      console.error('[RageRP police] Could not remove a suspect from the escort vehicle:', error);
      message(player, 'Не удалось высадить задержанного для оформления.');
      return;
    }
    if (suspect.vehicle === escortVehicle) {
      message(player, 'Задержанный остался в транспорте. Попробуй оформить задержание ещё раз.');
      return;
    }

    const account = getAccount(suspect);
    const previousWanted = Object.assign({}, wanted, {
      remainingMs: policeManager.remainingMs(
        'wanted',
        suspectStaticId,
        suspectCharacter,
        now
      )
    });
    const previousPosition = suspectCharacter.position;
    const previousHotwiredVehicle = hotwiredVehicles.get(wanted.vehicleId);
    const custody = policeManager.startCustody(
      suspectStaticId,
      suspectCharacter,
      wanted.caseId,
      now
    );
    if (custody.error) {
      try {
        suspect.putIntoVehicle(escortVehicle, 0);
      } catch (error) {
        policeEscorts.delete(suspectStaticId);
        suspect.call('ragerp:police:restrained', [false]);
        console.error('[RageRP police] Could not restore suspect after booking validation:', error);
      }
      message(player, 'Не удалось оформить задержание: активный розыск не найден.');
      return;
    }

    suspectCharacter.position = Object.assign({}, Police.CUSTODY_POSITION);
    try {
      if (wanted.reason === 'vehicle-theft') {
        const vehicleInfo = lockStolenVehicleForOwner(wanted.vehicleId);
        if (!vehicleInfo) saveAccounts();
      } else {
        saveAccounts();
      }
    } catch (error) {
      policeManager.clearCustody(suspectStaticId, suspectCharacter);
      suspectCharacter.policeWanted = previousWanted;
      policeManager.resumeCharacter(suspectStaticId, suspectCharacter, Date.now());
      suspectCharacter.position = previousPosition;
      if (previousHotwiredVehicle) {
        hotwiredVehicles.set(wanted.vehicleId, previousHotwiredVehicle);
      }
      try {
        if (!suspect.vehicle) suspect.putIntoVehicle(escortVehicle, 0);
      } catch (restoreError) {
        policeEscorts.delete(suspectStaticId);
        suspect.call('ragerp:police:restrained', [false]);
        console.error('[RageRP police] Could not restore suspect to escort vehicle:', restoreError);
      }
      console.error('[RageRP police] Could not persist an arrest:', error);
      message(player, 'Задержание отменено: не удалось сохранить данные.');
      return;
    }

    if (escort.rosgvardiyaStaticId) {
      const jointRequest = activeJointDetentionRequest(suspectStaticId, now);
      if (jointRequest && jointRequest.callId) {
        try {
          const completedSupport = lawEnforcementManager.completeAssignedCall(
            jointRequest.callId,
            'police',
            officerStaticId,
            now
          );
          if (completedSupport.error) {
            console.error('[RageRP law enforcement] Could not close the joint detention call:', completedSupport.error);
            message(player, 'Арест оформлен, но вызов совместного задержания не удалось закрыть.');
          }
        } catch (error) {
          console.error('[RageRP law enforcement] Could not persist joint detention completion:', error);
          message(player, 'Арест оформлен, но состояние вызова совместного задержания не сохранилось.');
        }
      }
    }
    policeEscorts.delete(suspectStaticId);
    jointDetentionRequests.delete(suspectStaticId);
    policeManager.resolveCall(wanted.caseId, now);
    suspect.call('ragerp:police:restrained', [true]);
    suspect.dimension = 0;
    suspect.position = new mp.Vector3(
      Police.CUSTODY_POSITION.x,
      Police.CUSTODY_POSITION.y,
      Police.CUSTODY_POSITION.z
    );
    suspect.freezePosition(true);
    message(player, `Задержание оформлено. Срок: 5 минут; статик ID ${suspectStaticId}.`);
    message(suspect, 'Ты помещён под стражу на 5 минут.');
    console.info(`[RageRP police] ${officerStaticId} booked ${suspectStaticId} on case ${wanted.caseId}.`);
    return;
  }

  message(player, 'Команды УВД: /police calls, /police respond <ID>, /police complete <ID>, /police wanted, /police escort <статик ID>, /police arrest <статик ID>.');
}

function findPersonalVehicleRecordById(vehicleId) {
  for (const [accountKey, account] of Object.entries(accounts)) {
    if (!account || !account.character) continue;
    const starterVehicle = account.character.starterVehicle;
    if (starterVehicle && starterVehicle.vehicleId === vehicleId) {
      return {
        accountKey,
        account,
        vehicle: starterVehicle,
        ownerStaticId: ensureStaticId(account),
        vehicleType: 'starter'
      };
    }
    const purchasedVehicle = purchasedVehicleById(account, vehicleId);
    if (purchasedVehicle) {
      return {
        accountKey,
        account,
        vehicle: purchasedVehicle,
        ownerStaticId: ensureStaticId(account),
        vehicleType: 'purchased'
      };
    }
  }
  return null;
}

function nearestRegisteredPersonalVehicle(player, radius) {
  let nearest = null;
  const maximumDistanceSquared = radius * radius;
  mp.vehicles.forEach((entity) => {
    if (entity.dimension !== player.dimension ||
        !Police.isValidPosition(entity.position)) return;
    const distanceSquared = policeDistanceSquared(player.position, entity.position);
    if (distanceSquared > maximumDistanceSquared ||
        (nearest && distanceSquared >= nearest.distanceSquared)) return;
    const info = starterVehicleForEntity(entity);
    if (info) nearest = { info, distanceSquared };
  });
  return nearest;
}

function handleInteragencySupportCommand(player, args) {
  if (!requireCharacter(player)) return;
  const details = factionMemberDetails(player);
  if (!details || !['police', 'gibdd', 'fsb', 'rosgvardiya']
    .includes(details.membership.id)) {
    message(player, 'Запрашивать межведомственное подкрепление могут только сотрудники правоохранительных ведомств.');
    return;
  }
  const targetFactionId = factionIdFromInput(args[0]);
  const sourceCallId = String(args[1] || '');
  const supportedFactions = ['police', 'gibdd', 'fsb', 'rosgvardiya'];
  let sourceCall = activeLawCallById(sourceCallId);
  if (!sourceCall && details.membership.id === 'police') {
    const theftCall = policeManager.getCall(sourceCallId, Date.now());
    if (theftCall) {
      sourceCall = {
        id: theftCall.id,
        factionId: 'police',
        type: 'vehicle-theft',
        targetStaticId: theftCall.suspectStaticId,
        description: theftCall.stage === 'vehicle-started'
          ? `Подтверждённый угон ${theftCall.plate}`
          : `Попытка угона ${theftCall.plate}`,
        position: theftCall.position
      };
    }
  }
  if (!supportedFactions.includes(targetFactionId) ||
      targetFactionId === details.membership.id ||
      !sourceCall || sourceCall.factionId !== details.membership.id) {
    message(player, 'Использование: /support <УВД|ГИБДД|ФСБ|Росгвардия> <ID вашего активного вызова>.');
    return;
  }
  const description =
    `Подкрепление по вызову ${sourceCall.id}: ${sourceCall.description}`.slice(0, 240);
  try {
    const result = createLawEnforcementCall(
      player,
      targetFactionId,
      'interagency-support',
      description,
      {
        sourceFactionId: details.membership.id,
        sourceCallId: sourceCall.id,
        targetStaticId: sourceCall.targetStaticId
      }
    );
    if (result) {
      message(player, `Запрос подкрепления ${result.id} отправлен в ${agencyFactionName(targetFactionId)}.`);
    }
  } catch (error) {
    console.error('[RageRP law enforcement] Could not create a support request:', error);
    message(player, 'Не удалось сохранить запрос подкрепления.');
  }
}

function handleFsbWarrantCommand(player, args, details) {
  const rank = details && details.rank;
  if (!rank || (rank.tier !== 'leader' && rank.id !== 'fsb_17')) {
    message(player, 'Ордер могут выписывать только заместитель директора или директор ФСБ.');
    return;
  }

  const action = String(args[0] || '').toLowerCase();
  const issuerStaticId = details.staticId;
  if (action === 'orders') {
    const now = Date.now();
    const entries = Object.values(accounts)
      .filter((account) => account && account.character &&
        account.character.policeWanted &&
        account.character.policeWanted.reason === 'fsb-warrant' &&
        policeManager.remainingMs(
          'wanted',
          String(account.staticId || ''),
          account.character,
          now
        ) > 0)
      .slice(0, 20);
    if (!entries.length) {
      message(player, 'Активных ордеров ФСБ нет.');
      return;
    }
    entries.forEach((account) => {
      const character = account.character;
      const wanted = character.policeWanted;
      const remaining = policeManager.remainingMs(
        'wanted',
        ensureStaticId(account),
        character,
        now
      );
      if (remaining <= 0) return;
      message(
        player,
        `${ensureStaticId(account)} — ${character.firstName} ${character.lastName}; ${wanted.details}; выдал ${wanted.issuedBy}; дело ${wanted.caseId}.`
      );
    });
    return;
  }
  if (action !== 'order' || args.length < 3) {
    message(player, 'ФСБ: /fsb calls, /fsb respond <ID>, /fsb complete <ID>, /fsb orders, /fsb order <статик ID> <основание>.');
    return;
  }

  const targetStaticId = String(args[1] || '');
  const reason = args.slice(2).join(' ').trim();
  const target = accountByStaticId(targetStaticId);
  if (!/^\d{3}-\d{3}$/.test(targetStaticId) ||
      targetStaticId === issuerStaticId || !target || !target.account.character ||
      reason.length < 8 || reason.length > 200) {
    message(player, 'Укажи существующего персонажа и основание длиной 8–200 символов.');
    return;
  }

  const now = Date.now();
  const caseId = crypto.randomBytes(12).toString('hex');
  const result = policeManager.setWarrant(
    targetStaticId,
    target.account.character,
    {
      caseId,
      vehicleId: crypto.randomBytes(16).toString('hex'),
      issuedBy: issuerStaticId,
      reason
    },
    now
  );
  if (result.error) {
    message(player, result.error === 'already-wanted'
      ? 'У персонажа уже есть активный розыск; новый ордер не создан.'
      : 'Не удалось оформить ордер.');
    return;
  }
  try {
    saveAccounts();
  } catch (error) {
    policeManager.clearWanted(targetStaticId, target.account.character);
    console.error('[RageRP FSB] Could not save a warrant:', error);
    message(player, 'Ордер отменён: не удалось сохранить данные.');
    return;
  }

  const suspect = findOnlinePlayerByStaticId(targetStaticId);
  if (suspect) message(suspect.player, 'ФСБ выдало ордер на задержание. Сотрудники УВД могут доставить тебя в участок.');
  notifyPoliceMembers(`ФСБ выдало ордер на задержание ${targetStaticId}. Основание: ${reason}. Дело ${caseId}; используй /police escort и /police arrest.`);
  message(player, `Ордер ФСБ оформлен на ${targetStaticId}. Дело ${caseId}; УВД получило уведомление.`);
}

function handleGibddCommand(player, args, details) {
  const action = String(args[0] || '').toLowerCase();
  const officerStaticId = details.staticId;
  const now = Date.now();
  if (action === 'check') {
    if (player.dimension !== 0) {
      message(player, 'Проверка автомобиля доступна только в обычном игровом мире.');
      return;
    }
    const nearest = nearestRegisteredPersonalVehicle(player, 6);
    if (!nearest) {
      message(player, 'В радиусе 6 м нет зарегистрированного личного автомобиля.');
      return;
    }
    const info = nearest.info;
    const vehicle = info.vehicle;
    const notices = lawEnforcementManager.trafficNoticesFor(info.ownerStaticId, 3);
    message(player, `ПТС: владелец ${info.ownerStaticId}; номер ${vehicle.plate} ${vehicle.region}; модель ${vehicle.model}; ID ${vehicle.vehicleId}.`);
    message(player, vehicle.impound
      ? `Статус: спецстоянка ГИБДД (${vehicle.impound.reason}).`
      : 'Статус: регистрации личного автомобиля ограничений нет.');
    notices.forEach((notice) => {
      message(player, `Предупреждение ${new Date(notice.createdAt).toLocaleString()}: ${notice.reason}.`);
    });
    return;
  }
  if (action === 'warn') {
    const targetStaticId = String(args[1] || '');
    const reason = args.slice(2).join(' ').trim();
    const target = findOnlinePlayerByStaticId(targetStaticId);
    if (player.dimension !== 0 || !target || target.player === player ||
        !target.player.vehicle ||
        target.player.seat !== -1 ||
        target.player.dimension !== player.dimension ||
        policeDistanceSquared(player.position, target.player.position) > 8 * 8 ||
        reason.length < 3 || reason.length > 200) {
      message(player, 'Использование: /gibdd warn <водитель в 8 м> <причина>. Штраф не списывается.');
      return;
    }
    const info = starterVehicleForEntity(target.player.vehicle);
    const plate = info
      ? `${info.vehicle.plate} ${info.vehicle.region}`
      : String(target.player.vehicle.numberPlate || 'UNKNOWN').slice(0, 24);
    try {
      const result = lawEnforcementManager.recordTrafficNotice({
        officerStaticId,
        subjectStaticId: targetStaticId,
        plate,
        reason
      }, now);
      if (result.error) {
        message(player, 'Не удалось сохранить предупреждение.');
        return;
      }
      message(player, `Водителю ${targetStaticId} вынесено предупреждение без штрафа.`);
      message(target.player, `ГИБДД вынесло предупреждение: ${reason}. Денежный штраф не начислен.`);
    } catch (error) {
      console.error('[RageRP GIBDD] Could not save a traffic notice:', error);
      message(player, 'Не удалось сохранить предупреждение.');
    }
    return;
  }
  if (action === 'notices') {
    const targetStaticId = String(args[1] || '');
    const notices = lawEnforcementManager.trafficNoticesFor(targetStaticId, 10);
    if (!notices.length) {
      message(player, 'Записанных предупреждений нет или статик ID указан неверно.');
      return;
    }
    notices.forEach((notice) => {
      message(player, `${notice.subjectStaticId}: ${notice.plate}; ${notice.reason}; сотрудник ${notice.officerStaticId}; ${new Date(notice.createdAt).toLocaleString()}.`);
    });
    return;
  }
  if (action === 'impound') {
    const vehicleId = String(args[1] || '');
    const kind = String(args[2] || '').toLowerCase();
    const description = args.slice(3).join(' ').trim();
    const info = personalVehicleInfoById(vehicleId);
    if (player.dimension !== 0 || !info || info.entity.dimension !== player.dimension ||
        policeDistanceSquared(player.position, info.entity.position) > 8 * 8 ||
        !['stolen', 'unsafe'].includes(kind) ||
        description.length > 160) {
      message(player, 'Использование: /gibdd impound <ID автомобиля> <stolen|unsafe> [описание]; автомобиль должен быть рядом и без пассажиров.');
      return;
    }
    let occupied = false;
    mp.players.forEach((otherPlayer) => {
      if (otherPlayer.vehicle === info.entity) occupied = true;
    });
    if (occupied) {
      message(player, 'Нельзя эвакуировать автомобиль, пока в нём находятся игроки.');
      return;
    }
    const confirmedTheft = kind === 'stolen' && (
      policeManager.activeCallsAt(now).some((call) =>
        call.stage === 'vehicle-started' && call.vehicleId === info.vehicle.vehicleId
      ) ||
      Object.values(accounts).some((account) => {
        const wanted = account && account.character &&
          account.character.policeWanted;
        const staticId = String(account && account.staticId || '');
        return wanted && wanted.reason === 'vehicle-theft' &&
          wanted.vehicleId === info.vehicle.vehicleId &&
          /^\d{3}-\d{3}$/.test(staticId) &&
          policeManager.remainingMs(
            'wanted',
            staticId,
            account.character,
            now
          ) > 0;
      })
    );
    if (kind === 'stolen' && !confirmedTheft) {
      message(player, 'Угон не подтверждён серверной записью; эвакуация по этому основанию запрещена.');
      return;
    }
    if (kind === 'unsafe' && description.length < 8) {
      message(player, 'Для опасной стоянки укажи подробное основание (не менее 8 символов).');
      return;
    }
    const reason = kind === 'stolen'
      ? `Подтверждённый угон${description ? `: ${description}` : ''}`
      : `Опасная стоянка: ${description}`;
    const updatedVehicle = Object.assign({}, info.vehicle, {
      impound: {
        id: crypto.randomBytes(12).toString('hex'),
        reason,
        officerStaticId,
        createdAt: now,
        previousLocked: Boolean(info.vehicle.locked)
      },
      locked: true
    });
    try {
      persistVehicleRecord(info.account, updatedVehicle);
    } catch (error) {
      console.error('[RageRP GIBDD] Could not persist vehicle impound:', error);
      message(player, 'Эвакуация отменена: не удалось сохранить автомобиль.');
      return;
    }
    clearVehicleRuntimeState(info.entity);
    unregisterVehicleFuel(info.entity);
    info.entity.destroy();
    if (info.vehicleType === 'starter') {
      spawnedStarterVehicles.delete(info.accountKey);
    } else {
      spawnedPurchasedVehicles.delete(info.vehicle.vehicleId);
    }
    message(player, `Автомобиль ${info.vehicle.plate} владельца ${info.ownerStaticId} помещён на спецстоянку без списания денег.`);
    const owner = playerByAccountKey(info.accountKey);
    if (owner) message(owner, `Твой автомобиль помещён на спецстоянку ГИБДД: ${reason}. Денежный штраф не начислен.`);
    return;
  }
  if (action === 'release') {
    const vehicleId = String(args[1] || '');
    const character = characterFor(player);
    if (!factionManager.rankCanInvite(character, 'faction')) {
      message(player, 'Снимать ограничение со спецстоянки может старший состав ГИБДД.');
      return;
    }
    const info = findPersonalVehicleRecordById(vehicleId);
    if (!info || !info.vehicle.impound) {
      message(player, 'Эвакуированный автомобиль не найден.');
      return;
    }
    const updatedVehicle = Object.assign({}, info.vehicle);
    updatedVehicle.locked = Boolean(info.vehicle.impound.previousLocked);
    delete updatedVehicle.impound;
    try {
      persistVehicleRecord(info.account, updatedVehicle);
    } catch (error) {
      console.error('[RageRP GIBDD] Could not release an impounded vehicle:', error);
      message(player, 'Не удалось снять ограничение со спецстоянки.');
      return;
    }
    message(player, `Ограничение с автомобиля ${updatedVehicle.plate} снято. Денежная плата не взималась.`);
    const owner = playerByAccountKey(info.accountKey);
    if (owner) message(owner, `ГИБДД сняло ограничение со спецстоянки. Автомобиль ${updatedVehicle.plate} снова доступен.`);
    return;
  }
  if (action === 'roadblock') {
    const description = args.slice(1).join(' ').trim();
    if (description.length < 3 || player.dimension !== 0 ||
        !Police.isValidPosition(player.position)) {
      message(player, 'Использование: /gibdd roadblock <описание и цель поста>.');
      return;
    }
    try {
      const result = lawEnforcementManager.createRoadblock({
        ownerStaticId: officerStaticId,
        description,
        position: player.position
      }, now);
      if (result.error) {
        message(player, 'Достигнут лимит активных постов или данные некорректны.');
        return;
      }
      message(player, `Пост ${result.roadblock.id} отмечен в журнале: ${formatLawCallPosition(result.roadblock.position)}. Используй /gibdd blocks для списка координат.`);
      notifyAgencyFactionMembers('gibdd', `Пост ГИБДД ${result.roadblock.id}: ${description}; ${formatLawCallPosition(result.roadblock.position)}.`);
    } catch (error) {
      console.error('[RageRP GIBDD] Could not create a roadblock:', error);
      message(player, 'Не удалось сохранить пост.');
    }
    return;
  }
  if (action === 'blocks') {
    const roadblocks = lawEnforcementManager.activeRoadblocks(now);
    if (!roadblocks.length) {
      message(player, 'Активных постов ГИБДД нет.');
      return;
    }
    roadblocks.forEach((roadblock) => {
      message(player, `${roadblock.id}: ${roadblock.description}; ${formatLawCallPosition(roadblock.position)}; ответственный ${roadblock.ownerStaticId}.`);
    });
    return;
  }
  if (action === 'clearblock') {
    const result = lawEnforcementManager.removeRoadblock(
      String(args[1] || ''),
      officerStaticId,
      factionManager.rankCanManage(characterFor(player), 'faction')
    );
    const messages = {
      'roadblock-not-found': 'Пост не найден.',
      'not-authorized': 'Убрать пост может его автор или руководство ГИБДД.'
    };
    if (result.error) {
      message(player, messages[result.error] || 'Не удалось убрать пост.');
      return;
    }
    message(player, `Пост ${result.roadblock.id} удалён.`);
    return;
  }
  message(player, 'ГИБДД: /gibdd calls|respond <ID>|complete <ID>, check, warn <статик ID> <причина>, notices <статик ID>, impound <ID автомобиля> <stolen|unsafe> [описание], release <ID автомобиля>, roadblock <описание>, blocks, clearblock <ID>.');
}

function handleLawEnforcementCommand(player, args, factionId) {
  if (!requireCharacter(player)) return;
  if (!isFactionMember(player, factionId)) {
    message(player, `Команда доступна только сотрудникам ${agencyFactionName(factionId)}.`);
    return;
  }
  const action = String(args[0] || '').toLowerCase();
  const details = factionMemberDetails(player);
  const officerStaticId = details.staticId;
  const now = Date.now();

  if (factionId === 'rosgvardiya' && action === 'post') {
    handleRosgvardiyaPostCommand(player, args);
    return;
  }
  if (factionId === 'rosgvardiya' && action === 'posts' && args.length === 1) {
    showAgencyPosts(player, 'rosgvardiya');
    return;
  }
  if (factionId === 'rosgvardiya' && action === 'arrest-support') {
    requestJointDetentionSupport(player, args);
    return;
  }

  if (action === 'calls') {
    const calls = lawEnforcementManager.callsFor(factionId, now);
    if (!calls.length) {
      message(player, `Активных вызовов ${agencyFactionName(factionId)} нет.`);
      return;
    }
    calls.forEach((call) => {
      const assigned = call.assignedStaticId
        ? `; экипаж ${call.assignedStaticId}`
        : '';
      const source = call.sourceFactionId
        ? `; подкрепление по ${agencyFactionName(call.sourceFactionId)} ${call.sourceCallId}`
        : '';
      message(player, `${call.id}: ${call.description}; ${formatLawCallPosition(call.position)}${assigned}${source}.`);
    });
    return;
  }

  if (action === 'respond') {
    const result = lawEnforcementManager.assignCall(
      String(args[1] || ''),
      factionId,
      officerStaticId,
      now
    );
    const errors = {
      'invalid-request': 'Укажи полный ID вызова.',
      'call-not-found': 'Вызов уже закрыт или истёк.',
      'call-not-open': 'Этот вызов уже принял другой сотрудник.'
    };
    if (result.error) {
      message(player, errors[result.error] || 'Не удалось принять вызов.');
      return;
    }
    setAgencyWaypoint(player, result.call.position);
    message(player, `Вызов ${result.call.id} принят. Маршрут отмечен на GPS.`);
    return;
  }

  if (action === 'complete') {
    if (player.dimension !== 0) {
      message(player, 'Закрыть вызов можно только в обычном игровом мире.');
      return;
    }
    const result = lawEnforcementManager.completeCall(
      String(args[1] || ''),
      factionId,
      officerStaticId,
      player.position,
      now
    );
    const errors = {
      'call-not-found': 'Вызов не найден или уже закрыт.',
      'not-assigned': 'Завершить вызов может только назначенный сотрудник.',
      'not-at-scene': 'Для закрытия вызова нужно находиться не дальше 25 м от места происшествия.',
      'too-soon': 'Перед закрытием вызова нужно отработать не менее 30 секунд.'
    };
    if (result.error) {
      message(player, errors[result.error] || 'Не удалось закрыть вызов.');
      return;
    }
    message(player, `Вызов ${result.call.id} закрыт.`);
    return;
  }

  if (factionId === 'gibdd') {
    handleGibddCommand(player, args, details);
    return;
  }
  if (factionId === 'fsb') {
    if (action === 'report') {
      const description = args.slice(1).join(' ').trim();
      if (description.length < 8 || description.length > 200) {
        message(player, 'Использование: /fsb report <описание расследования, 8–200 символов>.');
        return;
      }
      try {
        createLawEnforcementCall(
          player,
          'fsb',
          'special-investigation',
          description
        );
      } catch (error) {
        console.error('[RageRP FSB] Could not create an investigation:', error);
        message(player, 'Не удалось зарегистрировать расследование.');
      }
      return;
    }
    handleFsbWarrantCommand(player, args, details);
    return;
  }

  message(player, 'Росгвардия (ФСВНГ): /rosgvardiya calls, respond <ID>, complete <ID>, post start|finish, arrest-support <статик ID>.');
}

function destroyPracticeRangeTargets(postId) {
  const targets = agencyPracticeRangeObjects.get(postId) || [];
  agencyPracticeRangeTargetPositions.delete(postId);
  targets.forEach((target) => {
    if (target && typeof target.destroy === 'function' &&
        (!mp.objects || typeof mp.objects.exists !== 'function' ||
          mp.objects.exists(target))) {
      target.destroy();
    }
    if (target && target.id !== undefined) {
      agencyPracticeRangeTargets.delete(target.id);
    }
  });
  agencyPracticeRangeObjects.delete(postId);
}

function spawnPracticeRangeTargets(post) {
  destroyPracticeRangeTargets(post.id);
  if (!mp.objects || typeof mp.objects.new !== 'function' ||
      typeof mp.Vector3 !== 'function') {
    console.error('[RageRP agency operations] RAGE:MP object API is unavailable for practice targets.');
    return false;
  }

  const radians = Number(post.heading) * Math.PI / 180;
  const directionX = -Math.sin(radians);
  const directionY = Math.cos(radians);
  const targets = [];
  const targetPositions = [];
  try {
    [10, 20, 30].forEach((distance) => {
      const position = {
        x: post.position.x + directionX * distance,
        y: post.position.y + directionY * distance,
        z: post.position.z
      };
      const target = mp.objects.new(
        'prop_range_target_01',
        new mp.Vector3(
          position.x,
          position.y,
          position.z
        ),
        {
          dimension: 0,
          rotation: new mp.Vector3(0, 0, (Number(post.heading) + 180) % 360)
        }
      );
      targets.push(target);
      targetPositions.push(position);
      agencyPracticeRangeTargets.set(target.id, post.id);
    });
  } catch (error) {
    targets.forEach((target) => {
      if (target && typeof target.destroy === 'function') target.destroy();
      if (target && target.id !== undefined) {
        agencyPracticeRangeTargets.delete(target.id);
      }
    });
    console.error(`[RageRP agency operations] Could not create practice targets for "${post.name}":`, error);
    return false;
  }
  agencyPracticeRangeObjects.set(post.id, targets);
  agencyPracticeRangeTargetPositions.set(post.id, targetPositions);
  return true;
}

function beginAgencyDuty(player, details, session) {
  if (agencyDutySessions.has(details.staticId)) {
    message(player, 'У тебя уже есть активное служебное задание. Заверши его или отмени.');
    return false;
  }
  agencyDutySessions.set(details.staticId, {
    ...session,
    factionId: details.membership.id,
    staticId: details.staticId,
    startedAt: Date.now()
  });
  return true;
}

function finishAgencyDuty(player, details, activity) {
  const session = agencyDutySessions.get(details.staticId);
  if (!session || session.factionId !== details.membership.id ||
      session.activity !== activity) {
    message(player, 'У тебя нет такого активного задания.');
    return null;
  }
  agencyDutySessions.delete(details.staticId);
  return session;
}

function showAgencyPosts(player, factionId) {
  const posts = agencyOperationsManager.postsFor(factionId);
  if (!posts.length) {
    message(player, `Посты ${agencyFactionName(factionId)} ещё не настроены.`);
    return;
  }
  const labels = {
    base: 'пост базы',
    range: 'стрельбище',
    checkpoint: 'КПП',
    tower: 'вышка',
    headquarters: 'штаб'
  };
  posts.forEach((post) => {
    message(
      player,
      `${post.id}: ${labels[post.type]} «${post.name}» · ${formatPolicePosition(post.position)}.`
    );
  });
}

function handleArmyCommand(player, args) {
  if (!requireCharacter(player)) return;
  const details = factionMemberDetails(player);
  if (!details || details.membership.id !== 'army') {
    message(player, 'Команды доступны только сотрудникам ВС РФ.');
    return;
  }
  if (player.dimension !== 0 || !isValidPosition(player.position)) {
    message(player, 'Служебные задания доступны только в обычном игровом мире.');
    return;
  }

  const action = String(args[0] || '').toLowerCase();
  const subAction = String(args[1] || '').toLowerCase();
  const session = agencyDutySessions.get(details.staticId);
  const now = Date.now();

  if (action === 'posts' && args.length === 1) {
    showAgencyPosts(player, 'army');
    return;
  }

  if (action === 'guard') {
    if (subAction === 'start' && args.length === 3) {
      const post = agencyOperationsManager.post(String(args[2] || ''));
      if (!post || post.factionId !== 'army' || post.type !== 'base') {
        message(player, 'Пост ВС РФ не найден. Посмотри список командой /army posts.');
        return;
      }
      if (distanceSquared(player.position, post.position) > 20 * 20) {
        message(player, 'Подойди к указанному посту базы на расстояние до 20 м.');
        return;
      }
      if (!beginAgencyDuty(player, details, {
        activity: 'guard',
        postId: post.id
      })) return;
      message(player, `Дежурство на посту «${post.name}» началось. Завершить можно через 5 минут на месте.`);
      return;
    }
    if (subAction === 'finish' && args.length === 2) {
      if (!session || session.activity !== 'guard' ||
          session.factionId !== 'army') {
        message(player, 'У тебя нет активного дежурства на посту ВС РФ.');
        return;
      }
      const post = agencyOperationsManager.post(session.postId);
      if (!post || distanceSquared(player.position, post.position) > 20 * 20) {
        message(player, 'Для завершения вернись на свой пост.');
        return;
      }
      if (now - session.startedAt < 5 * 60 * 1000) {
        message(player, 'Для завершения дежурства нужно отработать не менее 5 минут.');
        return;
      }
      finishAgencyDuty(player, details, 'guard');
      message(player, `Дежурство на посту «${post.name}» завершено.`);
      return;
    }
    if (subAction === 'cancel' && args.length === 2) {
      const cancelled = finishAgencyDuty(player, details, 'guard');
      if (cancelled) message(player, 'Дежурство на посту отменено без зачёта.');
      return;
    }
    message(player, 'Использование: /army guard start <ID поста>|finish|cancel.');
    return;
  }

  if (action === 'patrol') {
    if (subAction === 'start' && args.length === 2) {
      if (!player.vehicle || player.seat !== -1) {
        message(player, 'Патруль начинается за рулём служебного автомобиля.');
        return;
      }
      const posts = agencyOperationsManager.postsFor('army')
        .filter((post) => post.type === 'base');
      if (posts.length < 2) {
        message(player, 'Для маршрута патруля администратор должен настроить минимум два поста ВС РФ.');
        return;
      }
      let currentPosition = player.position;
      const remaining = posts.slice();
      const route = [];
      while (remaining.length) {
        let nearestIndex = 0;
        for (let index = 1; index < remaining.length; index += 1) {
          if (distanceSquared(currentPosition, remaining[index].position) <
              distanceSquared(currentPosition, remaining[nearestIndex].position)) {
            nearestIndex = index;
          }
        }
        const [nextPost] = remaining.splice(nearestIndex, 1);
        route.push(nextPost.id);
        currentPosition = nextPost.position;
      }
      if (!beginAgencyDuty(player, details, {
        activity: 'patrol',
        route,
        nextRouteIndex: 0
      })) return;
      setAgencyWaypoint(player, posts.find((post) => post.id === route[0]).position);
      message(player, `Патрульный маршрут начат. Постов: ${route.length}; GPS отмечает первый.`);
      return;
    }
    if (subAction === 'checkpoint' && args.length === 3) {
      if (!session || session.activity !== 'patrol' ||
          session.factionId !== 'army') {
        message(player, 'У тебя нет активного патрульного маршрута.');
        return;
      }
      const postId = String(args[2] || '');
      const expectedPostId = session.route[session.nextRouteIndex];
      if (postId !== expectedPostId) {
        message(player, 'Отметь следующий пост маршрута по порядку.');
        return;
      }
      const post = agencyOperationsManager.post(postId);
      if (!post || distanceSquared(player.position, post.position) > 20 * 20) {
        message(player, 'Подойди к следующему посту на расстояние до 20 м.');
        return;
      }
      session.nextRouteIndex += 1;
      const nextPostId = session.route[session.nextRouteIndex];
      if (nextPostId) {
        const nextPost = agencyOperationsManager.post(nextPostId);
        setAgencyWaypoint(player, nextPost.position);
        message(player, `Пост «${post.name}» отмечен. Следующая точка добавлена в GPS.`);
      } else {
        message(player, `Последний пост «${post.name}» отмечен. Вернись к нему и заверши маршрут после 5 минут.`);
      }
      return;
    }
    if (subAction === 'complete' && args.length === 2) {
      if (!session || session.activity !== 'patrol' ||
          session.factionId !== 'army') {
        message(player, 'У тебя нет активного патрульного маршрута.');
        return;
      }
      if (session.nextRouteIndex !== session.route.length ||
          now - session.startedAt < 5 * 60 * 1000 ||
          !player.vehicle || player.seat !== -1) {
        message(player, 'Отметь весь маршрут, отработай не менее 5 минут и оставайся за рулём.');
        return;
      }
      const finalPost = agencyOperationsManager.post(
        session.route[session.route.length - 1]
      );
      if (!finalPost ||
          distanceSquared(player.position, finalPost.position) > 20 * 20) {
        message(player, 'Заверши маршрут у последнего поста.');
        return;
      }
      finishAgencyDuty(player, details, 'patrol');
      message(player, 'Патрульный маршрут ВС РФ завершён.');
      return;
    }
    if (subAction === 'cancel' && args.length === 2) {
      const cancelled = finishAgencyDuty(player, details, 'patrol');
      if (cancelled) message(player, 'Патрульное задание отменено без зачёта.');
      return;
    }
    message(player, 'Использование: /army patrol start|checkpoint <ID поста>|complete|cancel.');
    return;
  }

  if (action === 'range') {
    if (subAction === 'start' && args.length === 2) {
      const post = agencyOperationsManager.postsFor('army')
        .find((entry) => entry.type === 'range' &&
          distanceSquared(player.position, entry.position) <= 25 * 25);
      if (!post) {
        message(player, 'Подойди к настроенному стрельбищу ВС РФ.');
        return;
      }
      if (!(agencyPracticeRangeObjects.get(post.id) || []).length) {
        message(player, 'Мишени стрельбища не созданы. Сообщи администратору.');
        return;
      }
      if (!beginAgencyDuty(player, details, {
        activity: 'range',
        postId: post.id,
        shots: 0,
        hits: 0
      })) return;
      message(player, 'Тренировка началась. Стреляй по мишеням и заверши /army range finish.');
      return;
    }
    if (subAction === 'finish' && args.length === 2) {
      if (!session || session.activity !== 'range' ||
          session.factionId !== 'army') {
        message(player, 'У тебя нет активной тренировки на стрельбище.');
        return;
      }
      const post = agencyOperationsManager.post(session.postId);
      if (!post || distanceSquared(player.position, post.position) > 40 * 40 ||
          now - session.startedAt < 30 * 1000 || session.shots < 5) {
        message(player, 'Останься у стрельбища; нужны 30 секунд и минимум 5 выстрелов.');
        return;
      }
      finishAgencyDuty(player, details, 'range');
      const accuracy = Math.round(session.hits / session.shots * 100);
      message(player, `Тренировка завершена: попадания ${session.hits}/${session.shots} (${accuracy}%).`);
      return;
    }
    if (subAction === 'cancel' && args.length === 2) {
      const cancelled = finishAgencyDuty(player, details, 'range');
      if (cancelled) message(player, 'Тренировка отменена без зачёта.');
      return;
    }
    message(player, 'Использование: /army range start|finish|cancel у стрельбища.');
    return;
  }

  message(player, 'Команды ВС РФ: /army guard, /army patrol, /army range; поставки — /supply.');
}

function handleRosgvardiyaPostCommand(player, args) {
  if (!requireCharacter(player)) return;
  const details = factionMemberDetails(player);
  if (!details || details.membership.id !== 'rosgvardiya') {
    message(player, 'Постовую службу могут выполнять только сотрудники Росгвардии.');
    return;
  }
  if (player.dimension !== 0) {
    message(player, 'Постовая служба доступна только в обычном игровом мире.');
    return;
  }
  const action = String(args[1] || '').toLowerCase();
  if (action === 'start' && args.length === 3) {
    const post = agencyOperationsManager.post(String(args[2] || ''));
    if (!post || post.factionId !== 'rosgvardiya') {
      message(player, 'Пост Росгвардии не найден. Посмотри список командой /rosgvardiya posts.');
      return;
    }
    if (distanceSquared(player.position, post.position) > 20 * 20) {
      message(player, 'Подойди к выбранному посту на расстояние до 20 м.');
      return;
    }
    if (!beginAgencyDuty(player, details, {
      activity: 'guard',
      postId: post.id
    })) return;
    message(player, `Дежурство «${post.name}» (${post.type}) началось; минимум 5 минут на посту.`);
    return;
  }
  if (action === 'finish' && args.length === 2) {
    const session = agencyDutySessions.get(details.staticId);
    if (!session || session.factionId !== 'rosgvardiya' ||
        session.activity !== 'guard') {
      message(player, 'У тебя нет активного постового дежурства.');
      return;
    }
    const post = agencyOperationsManager.post(session.postId);
    if (!post || distanceSquared(player.position, post.position) > 20 * 20) {
      message(player, 'Для завершения вернись на свой пост.');
      return;
    }
    if (Date.now() - session.startedAt < 5 * 60 * 1000) {
      message(player, 'Для завершения дежурства нужно отработать не менее 5 минут.');
      return;
    }
    finishAgencyDuty(player, details, 'guard');
    message(player, `Дежурство «${post.name}» завершено.`);
    return;
  }
  if (action === 'cancel' && args.length === 2) {
    const cancelled = finishAgencyDuty(player, details, 'guard');
    if (cancelled) message(player, 'Постовое дежурство отменено без зачёта.');
    return;
  }
  message(player, 'Использование: /rosgvardiya post start <ID поста>|finish|cancel.');
}

function requestJointDetentionSupport(player, args) {
  if (!requireCharacter(player)) return;
  const details = factionMemberDetails(player);
  if (!details || details.membership.id !== 'rosgvardiya') {
    message(player, 'Запрос совместного задержания доступен только сотрудникам Росгвардии.');
    return;
  }
  const targetStaticId = String(args[1] || '');
  if (!/^\d{3}-\d{3}$/.test(targetStaticId) || player.dimension !== 0) {
    message(player, 'Использование: /rosgvardiya arrest-support <статик ID> рядом с разыскиваемым.');
    return;
  }
  const target = findOnlinePlayerByStaticId(targetStaticId);
  const suspect = target && target.player;
  const character = suspect && characterFor(suspect);
  const wanted = character && character.policeWanted;
  const now = Date.now();
  if (!suspect || suspect === player || !wanted ||
      policeManager.remainingMs('wanted', targetStaticId, character, now) <= 0 ||
      suspect.dimension !== 0 || suspect.vehicle ||
      policeEscorts.has(targetStaticId) ||
      policeDistanceSquared(player.position, suspect.position) > 4 * 4) {
    message(player, 'Нужен находящийся рядом и не в транспорте разыскиваемый игрок.');
    return;
  }
  const existing = jointDetentionRequests.get(targetStaticId);
  if (existing && existing.expiresAt > now) {
    message(player, `По этому задержанию уже запрошено подкрепление: ${existing.callId}.`);
    return;
  }
  const call = createLawEnforcementCall(
    player,
    'police',
    'interagency-support',
    `Совместное задержание ${targetStaticId}: требуется участие УВД`,
    { targetStaticId }
  );
  if (!call) return;
  jointDetentionRequests.set(targetStaticId, {
    rosgvardiyaStaticId: details.staticId,
    callId: call.id,
    expiresAt: now + 30 * 60 * 1000
  });
}

function activeJointDetentionRequest(targetStaticId, now) {
  const cached = jointDetentionRequests.get(targetStaticId);
  if (cached && cached.expiresAt > now) return cached;
  if (cached) jointDetentionRequests.delete(targetStaticId);

  const call = lawEnforcementManager.callsFor('police', now).find((entry) =>
    entry.type === 'interagency-support' &&
    entry.targetStaticId === targetStaticId &&
    entry.description.startsWith('Совместное задержание ')
  );
  if (!call) return null;
  const request = {
    rosgvardiyaStaticId: call.reporterStaticId,
    callId: call.id,
    expiresAt: call.expiresAt
  };
  jointDetentionRequests.set(targetStaticId, request);
  return request;
}

function recordAgencyRangeShot(player, targetPosition, targetEntity) {
  const details = factionMemberDetails(player);
  if (!details || details.membership.id !== 'army') return;
  const session = agencyDutySessions.get(details.staticId);
  if (!session || session.activity !== 'range' ||
      session.factionId !== 'army') return;
  const post = agencyOperationsManager.post(session.postId);
  if (!post || player.dimension !== 0 ||
      distanceSquared(player.position, post.position) > 40 * 40) return;
  session.shots += 1;
  const targetId = targetEntity && typeof targetEntity === 'object'
    ? targetEntity.id
    : targetEntity;
  const hitEntity = targetId !== undefined &&
    agencyPracticeRangeTargets.get(targetId) === session.postId;
  const hitPosition = isValidPosition(targetPosition) &&
    (agencyPracticeRangeTargetPositions.get(session.postId) || [])
      .some((position) => distanceSquared(targetPosition, position) <= 2.5 * 2.5);
  if (hitEntity || hitPosition) {
    session.hits += 1;
  }
}

function handleAgencyAdminCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (!adminIsAuthorized(player)) {
    message(player, 'Команда доступна только администраторам.');
    return;
  }

  const action = String(args[0] || '').toLowerCase();
  if (action === 'post' && args.length >= 4) {
    if (player.dimension !== 0 || !isValidPosition(player.position)) {
      message(player, 'Пост можно настроить только в обычном игровом мире.');
      return;
    }
    const factionId = factionIdFromInput(args[1]);
    const type = String(args[2] || '').toLowerCase();
    const name = args.slice(3).join(' ').trim();
    const result = agencyOperationsManager.setPost(
      factionId,
      type,
      name,
      player.position,
      Number(player.heading)
    );
    if (result.error) {
      message(player, result.error === 'too-many-posts'
        ? 'Достигнут лимит в 100 служебных постов.'
        : 'Неверный тип поста или название. ВС РФ: base/range; Росгвардия: checkpoint/tower/headquarters.');
      return;
    }
    if (type === 'range' && !spawnPracticeRangeTargets(result.post)) {
      message(player, `Точка стрельбища «${name}» сохранена, но мишени создать не удалось.`);
      return;
    }
    message(player, `Пост ${agencyFactionName(factionId)} «${result.post.name}» сохранён: ${formatPolicePosition(result.post.position)}.`);
    return;
  }

  if (action === 'posts' && (args.length === 1 || args.length === 2)) {
    const factionId = args.length === 2 ? factionIdFromInput(args[1]) : null;
    if (args.length === 2 && !factionId) {
      message(player, 'Укажи ID фракции army или rosgvardiya.');
      return;
    }
    const posts = agencyOperationsManager.postsFor(factionId);
    if (!posts.length) {
      message(player, 'Служебные посты не настроены.');
      return;
    }
    const labels = {
      base: 'пост базы',
      range: 'стрельбище',
      checkpoint: 'КПП',
      tower: 'вышка',
      headquarters: 'штаб'
    };
    posts.forEach((post) => {
      message(
        player,
        `${post.id}: ${agencyFactionName(post.factionId)} · ${labels[post.type]} «${post.name}» · ${formatPolicePosition(post.position)}.`
      );
    });
    return;
  }

  if (action === 'uniformroom' && args.length === 2) {
    if (player.dimension !== 0 || !isValidPosition(player.position)) {
      message(player, 'Раздевалку можно настроить только в обычном игровом мире.');
      return;
    }
    const factionId = factionIdFromInput(args[1]);
    if (!factionId ||
        !FactionUniforms.SUPPORTED_FACTION_IDS.includes(factionId)) {
      message(player, 'Укажи государственную фракцию, например army или police.');
      return;
    }
    const result = agencyOperationsManager.setUniformRoom(factionId, player.position);
    if (result.error) {
      message(player, 'Не удалось сохранить раздевалку.');
      return;
    }
    message(
      player,
      `Раздевалка ${agencyFactionName(factionId)} сохранена: ${formatPolicePosition(result.position)}.`
    );
    return;
  }

  if (action === 'uniformrooms' && args.length === 1) {
    const rooms = FactionUniforms.SUPPORTED_FACTION_IDS
      .map((factionId) => ({
        factionId,
        position: agencyOperationsManager.uniformRoom(factionId)
      }))
      .filter((entry) => entry.position);
    if (!rooms.length) {
      message(player, 'Раздевалки ведомств не настроены.');
      return;
    }
    rooms.forEach(({ factionId, position }) => {
      message(
        player,
        `${agencyFactionName(factionId)} (${factionId}): ${formatPolicePosition(position)}.`
      );
    });
    return;
  }

  if (action === 'remove-post' && args.length === 2) {
    const result = agencyOperationsManager.removePost(String(args[1] || ''));
    if (result.error) {
      message(player, 'Пост не найден.');
      return;
    }
    destroyPracticeRangeTargets(result.post.id);
    for (const [staticId, duty] of agencyDutySessions) {
      if (duty.postId !== result.post.id &&
          !(duty.route && duty.route.includes(result.post.id))) continue;
      agencyDutySessions.delete(staticId);
      notifyOnlineFactionMember(staticId, 'Твоё задание отменено: служебный пост удалён администратором.');
    }
    message(player, `Пост «${result.post.name}» удалён.`);
    return;
  }

  if (action === 'supply-hub' && args.length === 1) {
    if (player.dimension !== 0 || !isValidPosition(player.position)) {
      message(player, 'Точку можно настроить только в обычном игровом мире.');
      return;
    }
    const result = agencyOperationsManager.setSupplyHub(player.position);
    if (result.error) {
      message(player, 'Не удалось сохранить точку загрузки ВС РФ.');
      return;
    }
    message(player, `Точка загрузки ВС РФ сохранена: ${formatPolicePosition(result.position)}.`);
    return;
  }

  if (action === 'depots' && args.length === 1) {
    const supplyHub = agencyOperationsManager.supplyHub();
    if (supplyHub) {
      message(player, `Логистический пункт ВС РФ: ${formatPolicePosition(supplyHub)}.`);
    }
    const configured = Factions.FACTIONS
      .map((faction) => ({
        faction,
        position: agencyOperationsManager.depot(faction.id)
      }))
      .filter((entry) => entry.position);
    if (!configured.length) {
      message(player, 'Точки ведомств не настроены.');
      return;
    }
    configured.forEach(({ faction, position }) => {
      message(player, `${faction.name} (${faction.id}): ${formatPolicePosition(position)}.`);
    });
    return;
  }

  if (action !== 'depot' || args.length !== 2) {
    message(player, 'Использование: /agencyadmin uniformroom <фракция>, uniformrooms, depot <ID>, supply-hub, depots, post <фракция> <тип> <название>, posts [фракция], remove-post <ID>.');
    return;
  }
  if (player.dimension !== 0 || !isValidPosition(player.position)) {
    message(player, 'Точку можно настроить только в обычном игровом мире.');
    return;
  }

  const factionId = factionIdFromInput(args[1]);
  if (!factionId) {
    message(player, 'Неизвестная фракция. Используй её ID, например army, fso или government.');
    return;
  }

  const result = agencyOperationsManager.setDepot(factionId, player.position);
  if (result.error) {
    message(player, 'Для этой фракции нельзя настроить склад.');
    return;
  }
  message(player, `Точка ${agencyFactionName(factionId)} сохранена: ${formatPolicePosition(result.position)}.`);
}

function handleSupplyCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (player.dimension !== 0) {
    message(player, 'Снабжение доступно только в обычном игровом мире.');
    return;
  }

  const details = factionMemberDetails(player);
  if (!details ||
      !AgencyOperations.SUPPLY_FACTION_IDS.includes(details.membership.id)) {
    message(player, 'Снабжение доступно только сотрудникам ведомств.');
    return;
  }

  const now = Date.now();
  if (now - (agencyActionCooldowns.get(player.id) || 0) < 500) {
    message(player, 'Подожди немного перед следующим действием.');
    return;
  }
  agencyActionCooldowns.set(player.id, now);
  const action = String(args[0] || '').toLowerCase();

  if (action === 'request') {
    if (!isSeniorAgencyMember(details)) {
      message(player, 'Заказывать поставки может старший состав.');
      return;
    }
    if (args.length !== 3) {
      message(player, 'Использование: /supply request <medkit|armor_vest|pistol|carbine> <1–20>.');
      return;
    }
    const result = agencyOperationsManager.requestSupply({
      factionId: details.membership.id,
      requesterStaticId: details.staticId,
      itemId: String(args[1] || '').toLowerCase(),
      quantity: Number(args[2])
    }, now);
    const errors = {
      'invalid-request': 'Проверь предмет и количество: от 1 до 20.',
      'supply-hub-not-set': 'Администратор ещё не настроил точку загрузки ВС РФ.',
      'faction-depot-not-set': 'Для твоей фракции ещё не настроен склад.',
      'too-many-orders': 'Сейчас слишком много активных заявок.'
    };
    if (result.error) {
      message(player, errors[result.error] || 'Не удалось создать заявку.');
      return;
    }
    const order = result.order;
    message(player, `Заявка ${order.id} создана: ${AgencyOperations.SUPPLY_ITEMS[order.itemId]} × ${order.quantity}.`);
    notifyAgencyFactionMembers(
      'army',
      `Новая заявка ${order.id}: ${agencyFactionName(order.factionId)}, ${AgencyOperations.SUPPLY_ITEMS[order.itemId]} × ${order.quantity}.`
    );
    return;
  }

  if (action === 'orders') {
    if (details.membership.id !== 'army') {
      message(player, 'Список поставок доступен только сотрудникам ВС РФ.');
      return;
    }
    const orders = agencyOperationsManager.activeSupplyOrders(now);
    if (!orders.length) {
      message(player, 'Активных заявок на поставку нет.');
      return;
    }
    orders.slice(0, 20).forEach((order) => {
      const state = order.status === 'assigned'
        ? `в рейсе у ${order.assignedStaticId}`
        : 'ожидает экипаж';
      message(
        player,
        `${order.id}: ${agencyFactionName(order.factionId)} · ${AgencyOperations.SUPPLY_ITEMS[order.itemId]} × ${order.quantity} · ${state}.`
      );
    });
    return;
  }

  if (action === 'accept' || action === 'deliver') {
    if (details.membership.id !== 'army') {
      message(player, 'Поставки выполняют только сотрудники ВС РФ.');
      return;
    }
    if (args.length !== 2 || !player.vehicle) {
      message(player, `Использование: /supply ${action} <ID заявки>; нужно находиться в автомобиле.`);
      return;
    }
    const orderId = String(args[1] || '');
    if (action === 'accept') {
      const result = agencyOperationsManager.acceptSupplyOrder(
        orderId,
        details.staticId,
        player.position,
        Boolean(player.vehicle),
        now
      );
      const errors = {
        'invalid-request': 'Не удалось принять заявку.',
        'supply-hub-not-set': 'Точка загрузки ВС РФ не настроена.',
        'not-at-supply-hub': 'Прими груз на логистическом пункте ВС РФ.'
      };
      if (result.error) {
        message(player, errors[result.error] || 'Заявка уже закрыта или принята другим сотрудником.');
        return;
      }
      setAgencyWaypoint(player, result.order.destination);
      message(player, `Заявка ${orderId} принята. Доставь груз на склад ${agencyFactionName(result.order.factionId)}; маршрут отмечен на GPS.`);
      return;
    }

    const order = agencyOperationsManager.supplyOrder(orderId);
    if (!order) {
      message(player, 'Заявка не найдена.');
      return;
    }
    const result = agencyOperationsManager.completeSupplyOrder(
      orderId,
      details.staticId,
      player.position,
      Boolean(player.vehicle),
      now
    );
    const errors = {
      'order-not-assigned': 'Заявка не находится в активном рейсе.',
      'not-assigned-to-you': 'Этот рейс закреплён за другим сотрудником.',
      'order-expired': 'Срок рейса истёк; заявка снова доступна в общем списке.',
      'delivery-too-fast': 'Слишком рано завершать рейс; пройди маршрут до склада.',
      'not-at-faction-depot': 'Ты ещё не прибыл на склад ведомства.',
      'warehouse-capacity': 'На складе нет места для этого груза.'
    };
    if (result.error) {
      message(player, errors[result.error] || 'Не удалось подтвердить доставку.');
      return;
    }
    message(player, `Поставка доставлена на склад ${agencyFactionName(order.factionId)}.`);
    notifyAgencyFactionMembers(
      order.factionId,
      `Заявка ${order.id} доставлена. На складе: ${AgencyOperations.SUPPLY_ITEMS[order.itemId]} × ${result.stock[order.itemId]}.`
    );
    return;
  }

  if (action === 'cancel') {
    if (args.length !== 2 || !isSeniorAgencyMember(details)) {
      message(player, 'Использование: /supply cancel <ID заявки> (старший состав).');
      return;
    }
    const order = agencyOperationsManager.supplyOrder(String(args[1] || ''));
    if (!order || order.factionId !== details.membership.id) {
      message(player, 'Заявка не найдена в твоём ведомстве.');
      return;
    }
    const result = agencyOperationsManager.cancelSupplyOrder(order.id, details.staticId);
    if (result.error) {
      message(player, 'Отменить можно только свою заявку, пока её не принял экипаж.');
      return;
    }
    message(player, `Заявка ${order.id} отменена.`);
    return;
  }

  if (action === 'stock') {
    const stock = agencyOperationsManager.stock(details.membership.id);
    const list = Object.keys(AgencyOperations.SUPPLY_ITEMS)
      .map((itemId) => `${AgencyOperations.SUPPLY_ITEMS[itemId]}: ${stock[itemId] || 0}`)
      .join(' · ');
    message(player, `Склад ${details.membership.name}: ${list}.`);
    return;
  }

  if (action === 'take') {
    if (args.length !== 3) {
      message(player, 'Использование: /supply take <medkit|armor_vest|pistol|carbine> <1–20>.');
      return;
    }
    const itemId = String(args[1] || '').toLowerCase();
    const quantity = Number(args[2]);
    if ((itemId === 'pistol' || itemId === 'carbine') &&
        !isSeniorAgencyMember(details)) {
      message(player, 'Оружие со склада выдаёт только старший состав.');
      return;
    }
    const depot = agencyOperationsManager.depot(details.membership.id);
    if (!depot) {
      message(player, 'Склад твоего ведомства ещё не настроен.');
      return;
    }
    if (distanceSquared(player.position, depot) >
        AgencyOperations.DEPOT_RADIUS_METERS * AgencyOperations.DEPOT_RADIUS_METERS) {
      message(player, 'Подойди к складу своего ведомства.');
      return;
    }
    const character = details.character;
    const inventory = ensureCharacterInventory(character);
    const added = Inventory.addItems(inventory, itemId, quantity);
    if (added.error) {
      message(player, inventoryActionError(added.error));
      return;
    }
    const withdrawal = agencyOperationsManager.withdrawStock(
      details.membership.id,
      itemId,
      quantity
    );
    if (withdrawal.error) {
      message(player, withdrawal.error === 'not-enough-stock'
        ? 'На складе недостаточно этого предмета.'
        : 'Не удалось выдать предмет со склада.');
      return;
    }

    const previousInventory = character.inventory;
    character.inventory = added.inventory;
    try {
      saveAccounts();
    } catch (error) {
      character.inventory = previousInventory;
      try {
        agencyOperationsManager.restoreStock(details.membership.id, itemId, quantity);
      } catch (restoreError) {
        console.error('[RageRP agency operations] Could not restore stock after inventory save failure:', restoreError);
      }
      console.error('[RageRP agency operations] Could not save a warehouse withdrawal:', error);
      message(player, 'Не удалось сохранить инвентарь; выдача отменена.');
      return;
    }

    player.call('ragerp:inventory:update', [JSON.stringify(inventoryStateFor(player))]);
    updateHud(player);
    message(player, `Со склада выдано: ${AgencyOperations.SUPPLY_ITEMS[itemId]} × ${quantity}.`);
    return;
  }

  message(player, 'Команды снабжения: /supply request, /supply orders, /supply accept, /supply deliver, /supply stock, /supply take, /supply cancel.');
}

function canRequestFsoEscort(details) {
  return Boolean(details &&
    details.membership.id === 'government' &&
    details.rank &&
    ['government_03', 'government_04', 'government_05', 'government_07']
      .includes(details.rank.id));
}

function handleSpeccomCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (player.dimension !== 0) {
    message(player, 'Спецсвязь доступна только в обычном игровом мире.');
    return;
  }

  const details = factionMemberDetails(player);
  if (!canRequestFsoEscort(details)) {
    message(player, 'Запрашивать сопровождение через спецсвязь могут министр, заместитель министра, заместитель губернатора и губернатор.');
    return;
  }
  const action = String(args[0] || '').toLowerCase();
  const now = Date.now();

  if (action === 'escort') {
    if (args.length !== 1) {
      message(player, 'Использование: /speccom escort.');
      return;
    }
    const result = agencyOperationsManager.requestEscort({
      vipStaticId: details.staticId,
      vipPosition: player.position
    }, now);
    const errors = {
      'government-depot-not-set': 'Точка Правительства не настроена администратором.',
      'vip-already-at-destination': 'Представитель уже находится у точки назначения.',
      'escort-already-active': 'Для этого представителя уже есть активное задание.',
      'too-many-escorts': 'Сейчас слишком много активных сопровождений.'
    };
    if (result.error) {
      message(player, errors[result.error] || 'Не удалось создать задание сопровождения.');
      return;
    }
    const name = `${details.character.firstName || ''} ${details.character.lastName || ''}`.trim() ||
      details.staticId;
    message(player, `Запрос ${result.escort.id} отправлен ФСО через спецсвязь.`);
    notifyAgencyFactionMembers(
      'fso',
      `СПЕЦСВЯЗЬ: ${name} (${details.staticId}) запросил сопровождение до Правительства. Заявка ${result.escort.id}; /fso requests.`
    );
    return;
  }

  if (action === 'status') {
    if (args.length !== 1) {
      message(player, 'Использование: /speccom status.');
      return;
    }
    const escorts = agencyOperationsManager.escortsFor(details.staticId, now);
    if (!escorts.length) {
      message(player, 'У тебя нет активных запросов на сопровождение.');
      return;
    }
    escorts.forEach((escort) => {
      const state = escort.status === 'pending' ? 'ожидает принятия ФСО' : 'выполняется';
      message(player, `${escort.id}: ${state}; пункт назначения — Правительство.`);
    });
    return;
  }

  if (action === 'cancel') {
    if (args.length !== 2) {
      message(player, 'Использование: /speccom cancel <ID заявки>.');
      return;
    }
    const escortId = String(args[1] || '');
    const result = agencyOperationsManager.cancelEscort(escortId, details.staticId);
    if (result.error) {
      message(player, 'Отменить можно только свой открытый запрос.');
      return;
    }
    message(player, `Запрос сопровождения ${escortId} отменён.`);
    if (result.escort.officerStaticId) {
      notifyOnlineFactionMember(result.escort.officerStaticId, `Запрос сопровождения ${escortId} отменён.`);
    } else {
      notifyAgencyFactionMembers('fso', `СПЕЦСВЯЗЬ: запрос сопровождения ${escortId} отменён заявителем.`);
    }
    return;
  }

  message(player, 'Спецсвязь: /speccom escort — запросить сопровождение; /speccom status — проверить запрос; /speccom cancel <ID> — отменить его.');
}

function handleFsoCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (player.dimension !== 0) {
    message(player, 'Задание ФСО доступно только в обычном игровом мире.');
    return;
  }

  const details = factionMemberDetails(player);
  if (!details || details.membership.id !== 'fso') {
    message(player, 'Команда доступна только сотрудникам ФСО.');
    return;
  }
  const action = String(args[0] || '').toLowerCase();
  const now = Date.now();

  if (action === 'requests') {
    const requests = agencyOperationsManager.pendingEscorts(now);
    if (!requests.length) {
      message(player, 'В спецсвязи нет ожидающих запросов сопровождения.');
      return;
    }
    requests.forEach((escort) => {
      const vip = findOnlinePlayerByStaticId(escort.vipStaticId);
      const name = vip
        ? vip.name
        : escort.vipStaticId;
      message(player, `${escort.id}: ${name} (${escort.vipStaticId}) запрашивает сопровождение; /fso accept ${escort.id}.`);
    });
    return;
  }

  if (action === 'status') {
    const escorts = [
      ...agencyOperationsManager.pendingEscorts(now),
      ...agencyOperationsManager.escortsFor(details.staticId, now)
    ];
    if (!escorts.length) {
      message(player, 'Активных заданий сопровождения нет.');
      return;
    }
    escorts.forEach((escort) => {
      const state = escort.status === 'pending'
        ? 'ожидает принятия ФСО'
        : `выполняется, сотрудник ФСО ${escort.officerStaticId}`;
      message(player, `${escort.id}: представитель ${escort.vipStaticId}, ${state}; пункт назначения — Правительство.`);
    });
    return;
  }

  if (action === 'accept') {
    if (!isSeniorAgencyMember(details)) {
      message(player, 'Принять сопровождение может старший состав ФСО.');
      return;
    }
    if (args.length !== 2 || !/^[a-f0-9]{24}$/i.test(String(args[1] || ''))) {
      message(player, 'Использование: /fso accept <ID заявки>.');
      return;
    }
    const escort = agencyOperationsManager.pendingEscorts(now)
      .find((entry) => entry.id === args[1]);
    if (!escort) {
      message(player, 'Запрос не найден или уже принят другим сотрудником ФСО.');
      return;
    }
    const vip = findOnlinePlayerByStaticId(escort.vipStaticId);
    if (!vip || !vip.player || vip.player.dimension !== player.dimension) {
      message(player, 'Заявитель должен быть в сети и в том же игровом мире.');
      return;
    }
    const result = agencyOperationsManager.acceptEscort(
      escort.id,
      details.staticId,
      vip.player.position,
      now
    );
    if (result.error) {
      message(player, 'Запрос уже истёк или принят другим сотрудником ФСО.');
      return;
    }
    setAgencyWaypoint(player, result.escort.destination);
    setAgencyWaypoint(vip.player, result.escort.destination);
    message(player, `Ты принял запрос сопровождения ${escort.id}. Маршрут отмечен на GPS.`);
    message(vip.player, `ФСО приняла запрос ${escort.id}. Сотрудник ${details.character.firstName} ${details.character.lastName} выехал; маршрут отмечен на GPS.`);
    return;
  }

  if (action === 'complete' || action === 'cancel') {
    if (args.length !== 2) {
      message(player, `Использование: /fso ${action} <ID задания>.`);
      return;
    }
    const escortId = String(args[1] || '');
    if (action === 'cancel') {
      const result = agencyOperationsManager.cancelEscort(escortId, details.staticId);
      if (result.error) {
        message(player, 'Отменить можно только принятое тобой открытое сопровождение.');
        return;
      }
      if (result.escort.officerStaticId) {
        notifyOnlineFactionMember(result.escort.officerStaticId, `Сопровождение ${escortId} отменено.`);
      }
      notifyOnlineFactionMember(result.escort.vipStaticId, `Сопровождение ${escortId} отменено.`);
      return;
    }

    const escort = agencyOperationsManager.escortsFor(details.staticId, now)
      .find((entry) => entry.id === escortId);
    if (!escort || escort.status !== 'active') {
      message(player, 'Активное задание сопровождения не найдено.');
      return;
    }
    const vip = findOnlinePlayerByStaticId(escort.vipStaticId);
    if (!vip || !vip.player || vip.player.dimension !== player.dimension) {
      message(player, 'Представитель должен быть в сети и в том же игровом мире.');
      return;
    }
    const result = agencyOperationsManager.completeEscort(
      escort.id,
      details.staticId,
      escort.vipStaticId,
      player.position,
      vip.player.position,
      now
    );
    if (result.error) {
      const errorMessage = result.error === 'not-at-destination'
        ? 'Для завершения оба должны прибыть к точке Правительства и находиться рядом.'
        : result.error === 'escort-too-fast'
          ? 'Слишком рано завершать сопровождение; доставь представителя по маршруту.'
          : 'Не удалось завершить задание сопровождения.';
      message(player, errorMessage);
      return;
    }
    message(player, `Сопровождение ${escort.id} завершено.`);
    message(vip.player, 'Сопровождение завершено. Спасибо за сотрудничество.');
    return;
  }

  message(player, 'Команды ФСО: /fso requests, /fso accept <ID>, /fso complete <ID>, /fso status, /fso cancel <ID>.');
}

function handleMchsCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (!isMchsMember(player)) {
    message(player, 'Команда доступна только сотрудникам МЧС.');
    return;
  }

  const action = String(args[0] || '').toLowerCase();
  if (action === 'reports') {
    const reports = mchsManager.latestReports(5);
    if (!reports.length) {
      message(player, 'Сохранённых рапортов о пожарной безопасности пока нет.');
      return;
    }
    reports.forEach((report) => {
      const result = report.result === 'safe' ? 'нарушений нет' : 'выявлены нарушения';
      const note = report.note ? `; ${report.note.slice(0, 120)}` : '';
      const fine = report.fineAmount
        ? `; штраф ${formatMoney(report.fineAmount)} (${report.fineStatus === 'paid' ? 'оплачен' : 'не оплачен'})`
        : '';
      const owner = report.businessOwnerStaticId
        ? `; владелец ${report.businessOwnerName} (${report.businessOwnerStaticId})`
        : '';
      message(
        player,
        `${report.siteName}: ${result}${note}${owner}${fine}; ${report.inspectorName} (${report.inspectorStaticId}), ${report.createdAt}.`
      );
    });
    return;
  }

  if (action !== 'inspect') {
    message(player, 'Использование: /mchs inspect safe [описание] или /mchs inspect violation <штраф 1 000–50 000> [описание]; /mchs reports.');
    return;
  }

  const result = String(args[1] || '').toLowerCase();
  if (!['safe', 'violation'].includes(result)) {
    message(player, 'Укажи результат: /mchs inspect safe [описание] или /mchs inspect violation <штраф 1 000–50 000> [описание].');
    return;
  }
  if (player.dimension !== 0 || !Mchs.isValidPosition(player.position)) {
    message(player, 'Проверку можно оформить только в игровом мире.');
    return;
  }

  const business = businessManager.nearestBusiness(
    player.position,
    Mchs.INSPECTION_RADIUS_METERS
  );
  const site = business ? null : mchsManager.nearestInspectionSite(
    player.position,
    Mchs.INSPECTION_RADIUS_METERS
  );
  if (!business && !site) {
    message(player, 'Подойди к бизнесу или отмеченной АЗС, чтобы оформить проверку пожарной безопасности.');
    return;
  }

  let fineAmount = null;
  let noteArguments = args.slice(2);
  if (result === 'violation' && business && business.ownerStaticId) {
    fineAmount = /^\d+$/.test(String(args[2] || '')) ? Number(args[2]) : NaN;
    if (!Number.isSafeInteger(fineAmount) ||
        fineAmount < Mchs.MIN_FINE_AMOUNT || fineAmount > Mchs.MAX_FINE_AMOUNT) {
      message(
        player,
        `Укажи штраф от ${formatMoney(Mchs.MIN_FINE_AMOUNT)} до ${formatMoney(Mchs.MAX_FINE_AMOUNT)} перед описанием.`
      );
      return;
    }
    noteArguments = args.slice(3);
  }

  const note = noteArguments.join(' ').trim();
  if (note.length > 240) {
    message(player, 'Описание рапорта не должно превышать 240 символов.');
    return;
  }

  const staticId = factionStaticId(player);
  const targetId = business ? business.id : site.id;
  const cooldownKey = `${staticId}:${targetId}`;
  const now = Date.now();
  const remaining = mchsInspectionCooldownMs -
    (now - (mchsInspectionCooldowns.get(cooldownKey) || 0));
  if (remaining > 0) {
    message(player, `Повторная проверка этой точки доступна через ${Math.ceil(remaining / 1000)} сек.`);
    return;
  }

  const character = characterFor(player);
  let report;
  try {
    report = mchsManager.recordInspection({
      inspectorStaticId: staticId,
      inspectorName: `${character.firstName} ${character.lastName}`,
      siteId: business ? null : site.id,
      businessId: business ? business.id : null,
      businessName: business ? business.name : null,
      businessOwnerStaticId: business ? business.ownerStaticId : null,
      businessOwnerName: business ? business.ownerName : null,
      result,
      note,
      fineAmount
    }, now);
  } catch (error) {
    console.error('[RageRP MCHS] Could not save inspection report:', error);
    message(player, 'Не удалось сохранить рапорт. Проверь журнал сервера и попробуй позже.');
    return;
  }
  if (!report) {
    message(player, 'Не удалось оформить рапорт: проверь результат и данные персонажа.');
    return;
  }

  mchsInspectionCooldowns.set(cooldownKey, now);
  if (report.fineAmount) {
    const notice = `МЧС выписало штраф ${formatMoney(report.fineAmount)} по бизнесу «${report.businessName}». Оплатить можно в приложении банка → «Штрафы».`;
    const owner = accountByStaticId(report.businessOwnerStaticId);
    const ownerPlayer = owner ? playerByAccountKey(owner.key) : null;
    if (ownerPlayer && characterFor(ownerPlayer)) {
      message(ownerPlayer, notice);
      updatePhone(ownerPlayer, {
        fines: mchsManager.finesFor(report.businessOwnerStaticId),
        notice
      });
    }
    message(
      player,
      `Рапорт сохранён: ${report.businessName}. Владельцу ${report.businessOwnerName} (${report.businessOwnerStaticId}) выписан штраф ${formatMoney(report.fineAmount)}.`
    );
    return;
  }

  if (result === 'safe') {
    message(player, `Рапорт сохранён: ${report.siteName}, нарушений не выявлено.`);
  } else if (business && !business.ownerStaticId) {
    message(player, `Рапорт сохранён: ${business.name}. У бизнеса пока нет владельца, штраф не выписан.`);
  } else if (business) {
    message(player, `Рапорт сохранён: ${business.name}.`);
  } else {
    message(player, `Рапорт сохранён: ${site.name}; проверка не привязана к бизнесу, штраф не выписан.`);
  }
}

function handleMchsIncidentInteraction(player, incidentId) {
  if (!requireCharacter(player)) return;
  if (!isMchsMember(player)) {
    message(player, 'Тушить пожар могут только сотрудники МЧС.');
    return;
  }
  if (typeof incidentId !== 'string' || !/^[a-f0-9]{24}$/i.test(incidentId)) {
    message(player, 'Некорректный ID вызова.');
    return;
  }
  if (player.dimension !== 0 || player.vehicle || !Mchs.isValidPosition(player.position)) {
    message(player, 'Для работы на вызове выйди из автомобиля и перейди в игровой мир.');
    return;
  }

  const now = Date.now();
  const incident = mchsManager.getIncident(incidentId, now);
  if (!incident) {
    mchsOperations.delete(player.id);
    message(player, 'Этот вызов уже закрыт или истёк.');
    broadcastMchsIncidentState();
    return;
  }
  if (Mchs.distanceSquared(player.position, incident.position) >
      mchsOperationRadius * mchsOperationRadius) {
    message(player, 'Подойди ближе к месту вызова.');
    return;
  }

  const operation = mchsOperations.get(player.id);
  if (!operation || operation.incidentId !== incidentId ||
      now - operation.startedAt > 5 * 60 * 1000) {
    mchsOperations.set(player.id, { incidentId, startedAt: now });
    message(player, 'Тушение начато. Оставайся у места вызова и нажми E ещё раз через 30 секунд.');
    return;
  }

  const remaining = mchsOperationDurationMs - (now - operation.startedAt);
  if (remaining > 0) {
    message(player, `Тушение продолжается. Осталось около ${Math.ceil(remaining / 1000)} сек.`);
    return;
  }

  const character = characterFor(player);
  if (!Number.isSafeInteger(character.cash) || character.cash < 0 ||
      !Number.isSafeInteger(character.cash + mchsReward)) {
    message(player, 'Не удалось проверить баланс выплаты. Сообщи администратору.');
    return;
  }

  const previousCash = character.cash;
  const previousReputation = Reputation.scoreFor(character);
  const completed = mchsManager.completeIncident(incidentId, now);
  if (!completed) {
    mchsOperations.delete(player.id);
    message(player, 'Этот вызов уже закрыт или истёк.');
    broadcastMchsIncidentState();
    return;
  }

  character.cash += mchsReward;
  const reputationChange = Reputation.adjust(
    character,
    Reputation.MCHS_INCIDENT_REWARD
  );
  try {
    saveAccounts();
  } catch (error) {
    character.cash = previousCash;
    character.reputation = previousReputation;
    if (!mchsManager.restoreIncident(completed, now)) {
      console.error('[RageRP MCHS] Could not restore the incident after a failed reward save.');
    }
    console.error('[RageRP MCHS] Could not save fire response reward:', error);
    message(player, 'Выплату не удалось сохранить; вызов оставлен активным.');
    return;
  }

  mchsOperations.delete(player.id);
  updateHud(player);
  const reputationNotice = reputationChange.applied > 0
    ? ` Репутация: +${reputationChange.applied} (${reputationChange.current}/${Reputation.MAX_REPUTATION}).`
    : ` Репутация: ${reputationChange.current}/${Reputation.MAX_REPUTATION}.`;
  message(player, `Пожар ликвидирован. Выплата: ${formatMoney(mchsReward)}.${reputationNotice}`);
  notifyMchsMembers(`Вызов ${incidentId} закрыт сотрудником ${character.firstName}.`);
  broadcastMchsIncidentState();
}

function openFactionPanel(player) {
  const character = requireCharacter(player);
  if (!character) return;
  if (player.dimension !== 0 || openPhones.has(player.id) ||
      openInventories.has(player.id) || openDealerships.has(player.id) ||
      openMarketplaces.has(player.id) || openGarages.has(player.id) ||
      openBusinesses.has(player.id)) {
    message(player, 'Планшет фракций сейчас недоступен.');
    return;
  }

  const state = factionManager.snapshot(factionStaticId(player));
  if (!state) {
    message(player, 'Не удалось загрузить данные фракции.');
    return;
  }
  state.canEditFactionRanks = adminIsAuthorized(player);
  openFactionPanels.add(player.id);
  player.call('ragerp:factions:open', [JSON.stringify(state)]);
}

function handleFactionCommand(player, args) {
  const character = requireCharacter(player);
  if (!character) return;

  const action = String(args[0] || 'open').toLowerCase();
  if (action === 'open' || action === 'info') {
    openFactionPanel(player);
    return;
  }

  if (action === 'invite') {
    const scope = factionScope(args[1]);
    const targetStaticId = String(args[2] || '');
    if (!scope || !targetStaticId || args.length !== 3) {
      message(player, 'Использование: /faction invite <faction|org> <статик ID>.');
      return;
    }

    const membership = factionEntityForCharacter(character, scope);
    if (!membership) {
      message(player, 'Ты не состоишь в этой фракции или организации.');
      return;
    }
    const inviterStaticId = factionStaticId(player);
    const result = factionManager.invite(scope, membership.id, inviterStaticId, targetStaticId);
    if (!result.ok) {
      notifyFactionPlayer(player, result.error);
      return;
    }

    notifyFactionPlayer(player, `Приглашение в «${result.entityName}» отправлено игроку ${targetStaticId}.`);
    notifyOnlineFactionMember(
      targetStaticId,
      `Тебя пригласили в «${result.entityName}». Прими приглашение в /faction или введи /faction accept ${result.invitation.id}.`
    );
    refreshOpenFactionPanels();
    return;
  }

  if (action === 'accept' || action === 'decline') {
    const invitationId = String(args[1] || '');
    if (args.length !== 2 || !/^[a-f0-9]{24}$/i.test(invitationId)) {
      message(player, `Использование: /faction ${action} <ID приглашения>.`);
      return;
    }
    const result = action === 'accept'
      ? factionManager.accept(invitationId, factionStaticId(player))
      : factionManager.decline(invitationId, factionStaticId(player));
    if (!result.ok) {
      notifyFactionPlayer(player, result.error);
      return;
    }

    notifyFactionPlayer(
      player,
      action === 'accept'
        ? `Ты вступил в «${result.entityName}».`
        : 'Приглашение отклонено.'
    );
    updateOnlineFactionMember(factionStaticId(player));
    refreshOpenFactionPanels();
    return;
  }

  if (action === 'uniform' && args.length === 1) {
    handleFactionUniformCommand(player);
    return;
  }

  if (action === 'leave') {
    const scope = factionScope(args[1]);
    if (!scope || args.length !== 2) {
      message(player, 'Использование: /faction leave <faction|org>.');
      return;
    }
    const result = factionManager.leave(scope, factionStaticId(player));
    if (!result.ok) {
      notifyFactionPlayer(player, result.error);
      return;
    }

    notifyFactionPlayer(player, `Ты покинул «${result.entityName}».`);
    updateOnlineFactionMember(factionStaticId(player));
    refreshOpenFactionPanels();
    return;
  }

  message(player, 'Команды: /faction, /faction invite, /faction accept|decline, /faction leave, /faction uniform.');
}

function currentFactionUniformTime(character) {
  const value = character.factionSalaryUniformTimeMs;
  if (value === undefined) return 0;
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error('The saved uniform time is invalid.');
  }
  return value;
}

function restoreFactionUniformTime(character, hadSavedTime, previousValue) {
  if (hadSavedTime) character.factionSalaryUniformTimeMs = previousValue;
  else delete character.factionSalaryUniformTimeMs;
}

function factionSalaryNotice(player, payout) {
  if (!payout) return;
  message(
    player,
    `Зарплата ${formatMoney(payout.amount)} зачислена на банковский счёт. ` +
      `Ведомство: ${payout.factionName}; звание: ${payout.rankName}; ` +
      `периодов: ${payout.periods}.`
  );
}

function handleFactionUniformCommand(player) {
  const character = requireCharacter(player);
  if (!character) return;

  const details = factionMemberDetails(player);
  if (!details ||
      !FactionUniforms.SUPPORTED_FACTION_IDS.includes(details.membership.id)) {
    message(player, 'Форма доступна только сотрудникам государственных фракций.');
    return;
  }
  if (player.dimension !== 0 || !isValidPosition(player.position)) {
    message(player, 'Переодеться можно только в раздевалке обычного игрового мира.');
    return;
  }
  const room = agencyOperationsManager.uniformRoom(details.membership.id);
  if (!room) {
    message(player, 'Раздевалка фракции не настроена администратором.');
    return;
  }
  if (distanceSquared(player.position, room) >
      FACTION_UNIFORM_ROOM_RADIUS_METERS * FACTION_UNIFORM_ROOM_RADIUS_METERS) {
    message(player, 'Подойди к раздевалке своей фракции.');
    return;
  }

  const now = Date.now();
  const session = factionUniformTimeTracker.session(player.id);
  if (session &&
      session.factionId === details.membership.id &&
      session.rankId === details.rank.id) {
    if (!factionUniformSessionMatches(getAccount(player), session)) {
      stopInvalidFactionUniformSession(player, character);
      return;
    }
    const hadSavedTime = Object.prototype.hasOwnProperty.call(
      character,
      'factionSalaryUniformTimeMs'
    );
    const previousUniformTime = character.factionSalaryUniformTimeMs;
    let checkpoint;
    let payrollResult;
    try {
      checkpoint = factionUniformTimeTracker.checkpoint(player.id, character, now);
      payrollResult = FactionPayroll.processFactionPayroll(
        getAccount(player),
        checkpoint.uniformTimeMs,
        factionManager
      );
      applyAppearance(player, character.appearance);
    } catch (error) {
      if (payrollResult && payrollResult.rollback) {
        FactionPayroll.rollbackFactionPayroll(getAccount(player), payrollResult.rollback);
      }
      restoreFactionUniformTime(character, hadSavedTime, previousUniformTime);
      try {
        FactionUniforms.applyUniform(
          player,
          details.membership.id,
          character.appearance.gender,
          details.rank.tier
        );
      } catch (restoreError) {
        factionUniformTimeTracker.stop(player.id);
        console.error('[RageRP payroll] Could not restore the faction uniform:', restoreError);
      }
      console.error('[RageRP payroll] Could not finish the uniform session:', error);
      message(player, 'Не удалось снять форму и сохранить расчёт зарплаты.');
      return;
    }

    factionUniformTimeTracker.stop(player.id);
    try {
      saveAccounts();
    } catch (error) {
      if (payrollResult.rollback) {
        FactionPayroll.rollbackFactionPayroll(getAccount(player), payrollResult.rollback);
      }
      try {
        FactionUniforms.applyUniform(
          player,
          details.membership.id,
          character.appearance.gender,
          details.rank.tier
        );
        factionUniformTimeTracker.start(
          player.id,
          details.membership.id,
          details.rank.id,
          now
        );
      } catch (restoreError) {
        console.error('[RageRP payroll] Could not restore the uniform session:', restoreError);
      }
      console.error('[RageRP payroll] Could not save the uniform session:', error);
      message(player, 'Не удалось сохранить расчёт. Форма оставлена включённой.');
      return;
    }

    message(player, 'Форма снята. Начисление времени зарплаты приостановлено.');
    factionSalaryNotice(player, payrollResult.payout);
    return;
  }

  if (session) {
    try {
      applyAppearance(player, character.appearance);
      factionUniformTimeTracker.stop(player.id);
    } catch (error) {
      console.error('[RageRP payroll] Could not remove an outdated faction uniform:', error);
      message(player, 'Не удалось снять форму предыдущей фракции.');
      return;
    }
  }
  if (character.job !== 'unemployed') {
    message(player, 'Сначала закончи текущую работу, затем переоденься в форму фракции.');
    return;
  }

  const hadSavedTime = Object.prototype.hasOwnProperty.call(
    character,
    'factionSalaryUniformTimeMs'
  );
  const previousUniformTime = character.factionSalaryUniformTimeMs;
  let payrollResult;
  try {
    const uniformTimeMs = currentFactionUniformTime(character);
    character.factionSalaryUniformTimeMs = uniformTimeMs;
    FactionUniforms.applyUniform(
      player,
      details.membership.id,
      character.appearance.gender,
      details.rank.tier
    );
    payrollResult = FactionPayroll.processFactionPayroll(
      getAccount(player),
      uniformTimeMs,
      factionManager
    );
    saveAccounts();
  } catch (error) {
    if (payrollResult && payrollResult.rollback) {
      FactionPayroll.rollbackFactionPayroll(getAccount(player), payrollResult.rollback);
    }
    restoreFactionUniformTime(character, hadSavedTime, previousUniformTime);
    try {
      applyAppearance(player, character.appearance);
    } catch (restoreError) {
      console.error('[RageRP payroll] Could not restore appearance after uniform error:', restoreError);
    }
    console.error('[RageRP payroll] Could not issue a faction uniform:', error);
    message(player, 'Не удалось выдать форму. Попробуй ещё раз.');
    return;
  }

  factionUniformTimeTracker.start(
    player.id,
    details.membership.id,
    details.rank.id,
    now
  );
  message(player, 'Форма выдана. Зарплатное время начисляется, пока ты онлайн и в форме.');
}

function handleFactionAdminCommand(player, args) {
  if (!requireCharacter(player)) return;
  if (!adminIsAuthorized(player)) {
    message(player, 'Доступ к управлению фракциями запрещён.');
    return;
  }

  const action = String(args[0] || '').toLowerCase();
  const adminStaticId = factionStaticId(player);
  if (action === 'createorg') {
    const leaderStaticId = String(args[1] || '');
    const name = args.slice(2).join(' ');
    if (!leaderStaticId || !name) {
      message(player, 'Использование: /factionadmin createorg <статик ID лидера> <название>.');
      return;
    }
    const result = factionManager.createOrganization(name, leaderStaticId, adminStaticId);
    if (!result.ok) {
      message(player, result.error);
      return;
    }

    message(player, `Организация «${result.organization.name}» создана (${result.organization.id}); лидер: ${leaderStaticId}.`);
    updateOnlineFactionMember(leaderStaticId);
    notifyOnlineFactionMember(
      leaderStaticId,
      `Администратор назначил тебя лидером организации «${result.organization.name}».`
    );
    refreshOpenFactionPanels();
    return;
  }

  if (action === 'setrank') {
    const scope = factionScope(args[1]);
    const entityId = String(args[2] || '');
    const targetStaticId = String(args[3] || '');
    const rank = String(args[4] || '').toLowerCase();
    if (!scope || !entityId || !targetStaticId || args.length !== 5) {
      message(player, 'Использование: /factionadmin setrank <faction|org> <ID группы> <статик ID> <ранг; для настраиваемых фракций — ID звания из планшета>.');
      return;
    }
    const result = factionManager.assignRank(scope, entityId, targetStaticId, rank);
    if (!result.ok) {
      message(player, result.error);
      return;
    }

    message(player, `${targetStaticId}: ранг «${result.rankName}» в группе «${result.entityName}».`);
    updateOnlineFactionMember(targetStaticId);
    notifyOnlineFactionMember(
      targetStaticId,
      `Администратор изменил твой ранг в «${result.entityName}»: ${result.rankName}.`
    );
    refreshOpenFactionPanels();
    return;
  }

  message(player, 'Команды: /factionadmin createorg ...; /factionadmin setrank <faction|org> <ID группы> <статик ID> <ранг; для настраиваемых фракций — ID звания из планшета>.');
}

function parseAmount(value) {
  if (!/^\d+$/.test(String(value || ''))) {
    return null;
  }

  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount > 0 && amount <= 1000000
    ? amount
    : null;
}

function formatMoney(amount) {
  return `${Math.trunc(amount).toLocaleString('ru-RU')} ₽`;
}

function onlinePlayerCount(excludedPlayerId) {
  let count = 0;
  mp.players.forEach((onlinePlayer) => {
    if (excludedPlayerId === undefined || onlinePlayer.id !== excludedPlayerId) count += 1;
  });
  return count;
}

function hudStateFor(player) {
  const account = getAccount(player);
  const character = account.character;
  if (!character) return null;

  return {
    staticId: ensureStaticId(account),
    name: `${character.firstName} ${character.lastName}`,
    faction: String(character.faction || 'Без фракции'),
    job: String(character.job || 'unemployed'),
    cash: Number(character.cash) || 0,
    bank: Number(character.bank) || 0,
    onlineCount: onlinePlayerCount()
  };
}

function updateHud(player) {
  const state = hudStateFor(player);
  if (state) player.call('ragerp:hud:update', [JSON.stringify(state)]);
}

function broadcastHudOnlineCount(excludedPlayerId) {
  const payload = JSON.stringify({ onlineCount: onlinePlayerCount(excludedPlayerId) });
  mp.players.forEach((target) => {
    if (target.id === excludedPlayerId || !hudStateFor(target)) return;
    target.call('ragerp:hud:update', [payload]);
  });
}

function sendHudNotification(player, details) {
  const account = getAccount(player);
  if (!account.character || player.dimension !== 0) return;

  const id = `${Date.now()}-${++hudNotificationSequence}`;
  const notification = {
    id,
    title: String(details.title || 'Уведомление').slice(0, 40),
    message: String(details.message || '').slice(0, 240),
    acceptLabel: String(details.acceptLabel || 'Принять').slice(0, 24),
    declineLabel: String(details.declineLabel || 'Отказаться').slice(0, 24)
  };
  hudNotifications.set(player.id, {
    id,
    responseEvent: details.responseEvent || ''
  });
  player.call('ragerp:hud:notification', [JSON.stringify(notification)]);
}

function requireCharacter(player) {
  const character = characterFor(player);
  if (!character) {
    message(player, 'Сначала создай персонажа: /register Имя Фамилия 25');
    return null;
  }

  return character;
}

function sendStats(player, character) {
  const account = getAccount(player);
  const faction = factionManager.membership(character, 'faction');
  message(player, `${character.firstName} ${character.lastName}, ${character.age} лет`);
  message(player, `Статик ID: ${account.staticId}`);
  message(player, `Фракция: ${faction ? faction.name : 'Без фракции'}; работа: ${character.job}`);
  message(player, `Репутация: ${Reputation.scoreFor(character)}/${Reputation.MAX_REPUTATION}`);
  message(player, `Наличные: ${formatMoney(character.cash)}; банк: ${formatMoney(character.bank)}`);
}

function sendHousingState(player) {
  const account = getAccount(player);
  const session = housingSessions.get(player.id);
  const lease = account && account.character
    ? Housing.activeLease(account.character, Date.now())
    : null;
  player.call('ragerp:home:state', [JSON.stringify({
    rentalPosition: Housing.RENTAL_POSITION,
    inside: Boolean(session && player.dimension === session.dimension),
    hasLease: Boolean(lease),
    expiresAt: lease ? lease.expiresAt : null
  })]);
}

function enterHousing(player) {
  const character = requireCharacter(player);
  if (!character) return false;
  if (player.dimension !== 0 || player.vehicle ||
      !Housing.isNear(player.position, Housing.RENTAL_POSITION, Housing.RENTAL_RADIUS)) {
    message(player, 'Вход доступен пешком у точки аренды.');
    return false;
  }
  const now = Date.now();
  if (!Housing.activeLease(character, now)) {
    message(player, 'Сначала арендуй жильё: /home rent у точки аренды.');
    return false;
  }

  const dimension = Housing.DIMENSION_OFFSET + Number(player.id || 0);
  const returnPosition = Object.assign({}, Housing.RENTAL_POSITION);
  housingSessions.set(player.id, { player, dimension, returnPosition });
  character.position = Object.assign({}, returnPosition);
  player.dimension = dimension;
  player.position = new mp.Vector3(
    Housing.APARTMENT_POSITION.x,
    Housing.APARTMENT_POSITION.y,
    Housing.APARTMENT_POSITION.z
  );
  sendHousingState(player);
  message(player, 'Ты вошёл в арендованную квартиру. Нажми E или введи /home exit, чтобы выйти.');
  return true;
}

function exitHousing(player, notice) {
  const session = housingSessions.get(player.id);
  if (!session || player.dimension !== session.dimension) return false;
  housingSessions.delete(player.id);
  player.dimension = 0;
  player.position = new mp.Vector3(
    session.returnPosition.x,
    session.returnPosition.y,
    session.returnPosition.z
  );
  const account = getAccount(player);
  if (account && account.character) {
    account.character.position = Object.assign({}, session.returnPosition);
  }
  sendHousingState(player);
  if (notice) message(player, notice);
  return true;
}

function handleHousingInteraction(player) {
  const session = housingSessions.get(player.id);
  if (session) {
    if (!exitHousing(player, 'Ты вышел из квартиры.')) {
      message(player, 'Не удалось определить состояние выхода из квартиры.');
    }
    return;
  }
  if (player.dimension !== 0 || player.vehicle ||
      !Housing.isNear(player.position, Housing.RENTAL_POSITION, Housing.RENTAL_RADIUS)) {
    return;
  }
  enterHousing(player);
}

function handleHousingCommand(player, args) {
  const character = requireCharacter(player);
  if (!character) return;
  const action = String(args[0] || '').toLowerCase();
  const now = Date.now();

  if (action === 'rent') {
    if (player.dimension !== 0 || player.vehicle ||
        !Housing.isNear(player.position, Housing.RENTAL_POSITION, Housing.RENTAL_RADIUS)) {
      message(player, 'Арендовать или продлить жильё можно пешком у точки аренды.');
      return;
    }
    if (!Number.isSafeInteger(character.cash) || character.cash < Housing.RENT_PRICE) {
      message(player, `Для аренды нужно ${formatMoney(Housing.RENT_PRICE)} наличными.`);
      return;
    }

    const previousCash = character.cash;
    const previousHousing = character.housing
      ? Object.assign({}, character.housing)
      : null;
    Housing.clearExpiredLease(character, now);
    character.cash -= Housing.RENT_PRICE;
    const lease = Housing.renewLease(character, now);
    try {
      saveAccounts();
    } catch (error) {
      character.cash = previousCash;
      if (previousHousing) {
        character.housing = previousHousing;
      } else {
        delete character.housing;
      }
      console.error('[RageRP housing] Could not save a rental payment:', error);
      message(player, 'Аренда не оформлена: не удалось сохранить оплату.');
      return;
    }

    updateHud(player);
    sendHousingState(player);
    message(
      player,
      `Аренда оформлена до ${new Date(lease.expiresAt).toLocaleString('ru-RU')}. Нажми E у точки, чтобы войти.`
    );
    return;
  }

  if (action === 'enter') {
    enterHousing(player);
    return;
  }
  if (action === 'exit') {
    if (!exitHousing(player, 'Ты вышел из квартиры.')) {
      message(player, 'Ты сейчас не находишься в арендованной квартире.');
    }
    return;
  }

  const lease = Housing.activeLease(character, now);
  if (lease) {
    message(player, `Аренда действует до ${new Date(lease.expiresAt).toLocaleString('ru-RU')}.`);
    message(player, 'Нажми E у точки аренды, чтобы войти; /home rent продлевает аренду на 24 часа.');
  } else {
    message(player, `Жильё не арендовано. Цена — ${formatMoney(Housing.RENT_PRICE)} за 24 часа.`);
    message(player, 'Подойди к точке аренды у места появления и введи /home rent.');
  }
}

function createCharacter(player, firstNameValue, lastNameValue, ageValue, appearanceValue) {
  const account = getAccount(player);
  if (account.character) {
    return 'Персонаж уже зарегистрирован.';
  }

  const firstName = String(firstNameValue || '').trim();
  const lastName = String(lastNameValue || '').trim();
  const age = Number(ageValue);
  const appearance = normalizeAppearance(appearanceValue);
  if (!validRussianName.test(firstName) || !validRussianName.test(lastName) ||
      !Number.isInteger(age) || age < 18 || age > 100 || !appearance) {
    return 'Имя и фамилия — только кириллица (2–20 букв); проверь возраст и настройки внешности.';
  }

  ensureStaticId(account);
  account.character = {
    firstName,
    lastName,
    age,
    gender: appearance.gender,
    appearance,
    starterVehicle: {
      model: starterVehicleModel,
      plate: russianPlateForStaticId(account.staticId),
      region: starterVehicleRegion
    },
    cash: 5000,
    bank: 10000,
    faction: 'Civilian',
    factionRank: 'member',
    organizationId: null,
    organizationRank: null,
    job: 'unemployed',
    reputation: Reputation.START_REPUTATION,
    militaryTicket: null,
    inventory: Inventory.createEmptyInventory(),
    position: spawnPoint
  };
  saveAccounts();
  spawnPlayer(player, account.character);
  player.dimension = 0;
  player.call('ragerp:hud:show', [JSON.stringify(hudStateFor(player))]);
  message(player, `Добро пожаловать, ${firstName} ${lastName}! Начни с /help.`);
  return null;
}

function openRegistration(player) {
  const account = getAccount(player);
  ensureStaticId(account);
  player.dimension = registrationDimensionOffset + Number(player.id || 0);

  const appearance = defaultAppearance('male');
  applyAppearance(player, appearance);
  player.spawn(new mp.Vector3(registrationPoint.x, registrationPoint.y, registrationPoint.z));
  player.heading = 180;
  player.health = 100;
  previewGenders.set(player.id, appearance.gender);
  player.call('ragerp:registration:show', [account.staticId]);
}

function openAdminMenu(player) {
  if (!requireCharacter(player)) return;
  if (openBusinesses.has(player.id)) {
    message(player, 'Сначала закрой окно бизнеса.');
    return;
  }
  if (!adminIsAuthorized(player)) {
    message(player, 'Доступ в админ-меню запрещён.');
    return;
  }

  const account = getAccount(player);
  const staticId = ensureStaticId(account);
  Admin.recordLog('admin_online', 'admin_menu_open', staticId, null, 'Админ-меню открыто.');
  player.call('ragerp:admin:open', [JSON.stringify({
    staticId,
    categories: Admin.LOG_CATEGORIES,
    commandHelp: AdminCommands.COMMAND_HELP,
    players: adminPlayerSnapshot(),
    logs: Admin.getLogs(null, '', 100),
    vehicleCatalog: AdminTestVehicles.getVehicleCatalog(Dealership.VEHICLES),
    adminVehicles: adminTestVehicleSnapshot()
  })]);
}

function spawnAdminTestVehicle(player, modelId) {
  if (!requireCharacter(player)) return false;
  if (!adminIsAuthorized(player)) {
    message(player, 'Доступ к тестовому автомобилю запрещён.');
    return false;
  }

  const config = AdminTestVehicles.getVehicle(modelId, Dealership.VEHICLES);
  if (!config) {
    message(player,
      `Используй /veh <${AdminTestVehicles.getSupportedModelIds(Dealership.VEHICLES).join('|')}>.`);
    return false;
  }
  if (player.vehicle) {
    message(player, 'Выйди из текущей машины перед тестовым спавном.');
    return false;
  }
  if (!isValidPosition(player.position)) {
    message(player, 'Не удалось определить позицию для тестового спавна.');
    return false;
  }

  const numericHeading = Number(player.heading);
  const heading = Number.isFinite(numericHeading) ? numericHeading : 0;
  const position = AdminTestVehicles.spawnPosition(player.position, heading);
  if (!position) {
    message(player, 'Не удалось определить позицию для тестового спавна.');
    return false;
  }
  const normalizedModelId = modelId.trim().toLowerCase();
  const vehicle = mp.vehicles.new(mp.joaat(normalizedModelId),
    new mp.Vector3(position.x, position.y, position.z), {
      heading,
      dimension: player.dimension,
      numberPlate: config.plate,
      locked: false,
      engine: false
    });
  if (!vehicle) {
    message(player, `RAGE:MP не смог создать ${config.name}. Проверь загрузку модели.`);
    return false;
  }

  const previousVehicle = adminTestVehicles.get(player.id);
  if (previousVehicle && mp.vehicles.exists(previousVehicle)) {
    previousVehicle.destroy();
    unregisterVehicleFuel(previousVehicle);
  }
  adminTestVehicleDetails.delete(player.id);
  adminTestVehicles.set(player.id, vehicle);
  registerVehicleFuel(vehicle, sessions.get(player.id), normalizedModelId);
  const account = getAccount(player);
  const staticId = ensureStaticId(account);
  adminTestVehicleDetails.set(player.id, {
    ownerStaticId: staticId,
    ownerName: `${account.character.firstName} ${account.character.lastName}`,
    modelId: normalizedModelId,
    name: config.name,
    plate: config.plate
  });
  Admin.recordLog('admin_online', 'test_vehicle_spawn', staticId, null,
    `Создан тестовый автомобиль: ${config.name}.`);
  message(player, `Тестовый автомобиль ${config.name} создан рядом.`);
  broadcastAdminVehicleState();
  return true;
}

function deleteAdminTestVehicle(player, ownerStaticId) {
  const targetStaticId = String(ownerStaticId || '').trim();
  if (!/^\d{3}-\d{3}$/.test(targetStaticId)) {
    message(player, 'Не удалось определить владельца тестового автомобиля.');
    return;
  }

  let ownerPlayerId = null;
  let details = null;
  adminTestVehicleDetails.forEach((entry, playerId) => {
    if (entry.ownerStaticId === targetStaticId) {
      ownerPlayerId = playerId;
      details = entry;
    }
  });
  const vehicle = ownerPlayerId === null
    ? null
    : adminTestVehicles.get(ownerPlayerId);
  if (!vehicle || !mp.vehicles.exists(vehicle) || !details) {
    message(player, 'Тестовый автомобиль больше не находится в городе.');
    broadcastAdminVehicleState();
    return;
  }

  vehicle.destroy();
  unregisterVehicleFuel(vehicle);
  adminTestVehicles.delete(ownerPlayerId);
  adminTestVehicleDetails.delete(ownerPlayerId);
  const issuerStaticId = ensureStaticId(getAccount(player));
  Admin.recordLog('admin_online', 'test_vehicle_delete', issuerStaticId, targetStaticId,
    `Удалён тестовый автомобиль ${details.name} (${details.plate}).`);
  message(player, `Тестовый автомобиль ${details.name} удалён.`);
  broadcastAdminVehicleState();
}

function sendCourierRouteState(player, route) {
  const state = route ? Courier.publicRouteState(route) : { active: false };
  player.call('ragerp:courier:state', [JSON.stringify(state)]);
}

function updateCourierJobPhone(player) {
  if (openPhones.has(player.id)) {
    updatePhone(player, { jobs: courierJobPhoneState(player) });
  }
}

function closePhoneForJob(player) {
  if (!openPhones.delete(player.id)) return;
  player.call('ragerp:phone:close');
}

function cancelCourierRoute(player, notice) {
  courierRoutes.delete(player.id);
  sendCourierRouteState(player, null);
  if (notice) message(player, notice);
  updateCourierJobPhone(player);
}

function startCourierRoute(player) {
  const account = getAccount(player);
  const character = account && account.character;
  if (!character || character.job !== 'courier') return;
  if (player.dimension !== 0) {
    message(player, 'Начать курьерский маршрут можно только в городе.');
    return;
  }
  if (courierRoutes.has(player.id)) {
    const route = courierRoutes.get(player.id);
    if (Date.now() - route.startedAt > Courier.ROUTE_TIMEOUT_MS) {
      cancelCourierRoute(player, 'Срок маршрута истёк. Выдан новый маршрут.');
    } else {
      sendCourierRouteState(player, route);
      message(player,
        `Маршрут активен: доставка ${route.nextStopIndex + 1}/${route.stopIds.length}. Доберись до метки пешком и нажми E.`);
      updateCourierJobPhone(player);
      return;
    }
  }

  const route = Courier.createRoute(player.position, Date.now());
  courierRoutes.set(player.id, route);
  sendCourierRouteState(player, route);
  message(player,
    `Маршрут начат: ${route.stopIds.length} доставки по ${formatMoney(Courier.PAY_PER_DELIVERY)}. Доберись до метки, выйди из машины и нажми E. Первую посылку можно передать через 2 минуты.`);
  updateCourierJobPhone(player);
}

function handleCourierDelivery(player) {
  const route = courierRoutes.get(player.id);
  if (!route) return;

  const now = Date.now();
  const previousActionAt = courierActionCooldowns.get(player.id) || 0;
  if (now - previousActionAt < 500) return;
  courierActionCooldowns.set(player.id, now);

  const account = getAccount(player);
  const character = account && account.character;
  if (!character || character.job !== 'courier') {
    cancelCourierRoute(player, 'Курьерский маршрут отменён: активная работа курьера не найдена.');
    return;
  }

  const quote = Courier.deliveryQuote(route, {
    position: player.position,
    dimension: player.dimension,
    inVehicle: Boolean(player.vehicle),
    cash: character.cash
  }, now);
  if (quote.error) {
    if (quote.error === 'route-expired' || quote.error === 'no-active-route') {
      cancelCourierRoute(player, 'Срок маршрута истёк. Выдан новый маршрут.');
      startCourierRoute(player);
    } else if (quote.error === 'too-soon') {
      message(player, `Передай посылку через ${Math.ceil(quote.retryAfterMs / 1000)} сек.`);
    } else if (quote.error === 'too-far') {
      message(player, 'Подойди к отмеченному месту доставки пешком.');
    } else if (quote.error === 'exit-vehicle') {
      message(player, 'Выйди из машины, чтобы передать посылку.');
    } else if (quote.error === 'invalid-dimension') {
      message(player, 'Доставка доступна только в городе.');
    } else {
      message(player, 'Не удалось проверить доставку. Маршрут не изменён.');
    }
    return;
  }

  const previousCash = character.cash;
  const previousJobProgress = JobSystem.snapshotProgress(character);
  const experience = JobSystem.awardExperience(character, 'courier', jobXpMultiplier);
  if (experience.error) {
    message(player, 'Не удалось начислить опыт профессии. Доставка не засчитана.');
    return;
  }
  character.cash = quote.cashAfter;
  try {
    saveAccounts();
  } catch (error) {
    character.cash = previousCash;
    JobSystem.restoreProgress(character, previousJobProgress);
    try {
      saveAccounts();
    } catch (rollbackError) {
      console.error('[RageRP courier] Could not roll back failed delivery payment:', rollbackError);
    }
    console.error('[RageRP courier] Could not save delivery payment:', error);
    message(player, 'Выплата отменена: не удалось сохранить баланс.');
    return;
  }

  const deliveredStop = Courier.currentStop(route);
  Courier.advanceRoute(route, now);
  try {
    const recorded = Admin.recordLog(
      'item_transfer',
      'courier_delivery',
      null,
      ensureStaticId(account),
      `Доставка ${route.nextStopIndex}/${route.stopIds.length} (${deliveredStop.name}): ${formatMoney(quote.reward)}.`
    );
    if (!recorded) {
      console.error('[RageRP courier] Could not add delivery to the admin log.');
    }
  } catch (error) {
    console.error('[RageRP courier] Could not record delivery in the admin log:', error);
  }
  updateHud(player);

  if (quote.completed) {
    courierRoutes.delete(player.id);
    sendCourierRouteState(player, null);
    message(player,
      `Маршрут завершён: ${route.stopIds.length} доставки, всего получено ${formatMoney(quote.reward * route.stopIds.length)}. Новый маршрут выдан автоматически.`);
    startCourierRoute(player);
    return;
  }

  sendCourierRouteState(player, route);
  message(player,
    `Посылка доставлена (${route.nextStopIndex}/${route.stopIds.length}). Получено ${formatMoney(quote.reward)} и ${experience.gained} XP. Следующая точка отмечена на карте.`);
  updateCourierJobPhone(player);
}

function applyCourierUniform(player, character, uniformId) {
  const uniform = Courier.uniformFor(uniformId, character.gender);
  if (!uniform) throw new TypeError('Invalid courier uniform.');
  player.setClothes(3, uniform.torso, 0, 0);
  player.setClothes(4, uniform.legs, 0, 0);
  player.setClothes(6, uniform.shoes, 0, 0);
  player.setClothes(8, uniform.undershirt, 0, 0);
  player.setClothes(11, uniform.top, 0, 0);
}

function fuelTruckerVehicleSpawnPosition() {
  const offsets = [
    { x: 0, y: 0 },
    { x: 0, y: 9 },
    { x: 0, y: 18 },
    { x: 0, y: 27 }
  ];
  for (const offset of offsets) {
    const position = {
      x: GasStations.DEPOT.vehicleSpawnPosition.x + offset.x,
      y: GasStations.DEPOT.vehicleSpawnPosition.y + offset.y,
      z: GasStations.DEPOT.vehicleSpawnPosition.z
    };
    const trailerPosition = fuelTruckerTrailerSpawnPosition(
      position,
      GasStations.DEPOT.heading
    );
    let occupied = false;
    mp.vehicles.forEach((vehicle) => {
      if (vehicle.dimension === 0 &&
          (distanceSquared(vehicle.position, position) < 64 ||
            distanceSquared(vehicle.position, trailerPosition) < 64)) {
        occupied = true;
      }
    });
    if (!occupied) return position;
  }
  return null;
}

function destroyFuelTruckerVehicle(route) {
  if (route && route.trailer && mp.vehicles.exists(route.trailer)) {
    route.trailer.destroy();
  }
  if (route && route.vehicle && mp.vehicles.exists(route.vehicle)) {
    route.vehicle.destroy();
  }
}

function fuelTruckerTrailerSpawnPosition(position, heading) {
  const radians = Number(heading) * Math.PI / 180;
  return {
    x: position.x - Math.sin(radians) * 9,
    y: position.y - Math.cos(radians) * 9,
    z: position.z
  };
}

function releaseFuelTruckerRoute(player, staticId, notify) {
  const route = fuelTruckerRoutes.get(player.id);
  if (!route) return false;
  try {
    gasStationManager.releaseOrder(route.orderId, staticId);
  } catch (error) {
    console.error('[RageRP trucker] Could not release an unfinished fuel order:', error);
  }
  destroyFuelTruckerVehicle(route);
  fuelTruckerRoutes.delete(player.id);
  player.call('ragerp:trucker:route', [JSON.stringify(null)]);
  if (notify) message(player, notify);
  return true;
}

function startFuelTruckerOrder(player, orderId) {
  const character = characterFor(player);
  const account = getAccount(player);
  if (!character || !account || character.job !== 'fuel-trucker') {
    phoneNotice(player, 'Для этого рейса нужно быть трудоустроенным дальнобойщиком.');
    return false;
  }
  if (!isAtFuelTruckerDepot(player) || player.vehicle) {
    phoneNotice(player, 'Принять заказ и получить бензовоз можно только на базе, пешком.');
    return false;
  }
  if (fuelTruckerRoutes.has(player.id)) {
    phoneNotice(player, 'Сначала заверши текущий рейс.');
    return false;
  }
  if (typeof orderId !== 'string' || orderId.length > 24) {
    phoneNotice(player, 'Выбери корректный заказ АЗС.');
    return false;
  }

  const staticId = ensureStaticId(account);
  let assignment;
  try {
    assignment = gasStationManager.assignOrder(orderId, staticId);
  } catch (error) {
    console.error('[RageRP trucker] Could not assign a fuel order:', error);
    phoneNotice(player, 'Не удалось сохранить заказ. Попробуй позже.');
    return false;
  }
  if (assignment.error) {
    phoneNotice(player, businessActionMessage(assignment.error));
    updatePhone(player, { jobs: courierJobPhoneState(player) });
    return false;
  }

  const position = fuelTruckerVehicleSpawnPosition();
  if (!position || typeof player.putIntoVehicle !== 'function') {
    try {
      gasStationManager.releaseOrder(orderId, staticId);
    } catch (error) {
      console.error('[RageRP trucker] Could not return an unspawned order:', error);
    }
    phoneNotice(player, position
      ? 'Не удалось выдать бензовоз: функция посадки недоступна.'
      : 'На базе нет свободного места для бензовоза.');
    return false;
  }

  let vehicle;
  let trailer;
  try {
    vehicle = mp.vehicles.new(
      mp.joaat('phantom'),
      new mp.Vector3(position.x, position.y, position.z),
      {
        heading: GasStations.DEPOT.heading,
        dimension: 0,
        numberPlate: `FT${staticId.replace('-', '')}`,
        locked: false,
        engine: true
      }
    );
    if (!vehicle) throw new Error('RAGE:MP could not create the work truck.');
    const trailerPosition = fuelTruckerTrailerSpawnPosition(
      position,
      GasStations.DEPOT.heading
    );
    trailer = mp.vehicles.new(
      mp.joaat('tanker'),
      new mp.Vector3(trailerPosition.x, trailerPosition.y, trailerPosition.z),
      {
        heading: GasStations.DEPOT.heading,
        dimension: 0,
        locked: false,
        engine: false
      }
    );
    if (!trailer) throw new Error('RAGE:MP could not create the tanker trailer.');
  } catch (error) {
    if (trailer && mp.vehicles.exists(trailer)) trailer.destroy();
    if (vehicle && mp.vehicles.exists(vehicle)) vehicle.destroy();
    try {
      gasStationManager.releaseOrder(orderId, staticId);
    } catch (releaseError) {
      console.error('[RageRP trucker] Could not return an order after vehicle creation failed:', releaseError);
    }
    console.error('[RageRP trucker] Could not spawn the truck and tanker trailer:', error);
    phoneNotice(player, 'Не удалось создать служебный бензовоз. Заказ возвращён в список.');
    return false;
  }

  try {
    player.putIntoVehicle(vehicle, -1);
  } catch (error) {
    destroyFuelTruckerVehicle({ vehicle, trailer });
    try {
      gasStationManager.releaseOrder(orderId, staticId);
    } catch (releaseError) {
      console.error('[RageRP trucker] Could not return an order after seat assignment failed:', releaseError);
    }
    console.error('[RageRP trucker] Could not seat the driver in the work truck:', error);
    phoneNotice(player, 'Не удалось посадить тебя в бензовоз. Заказ возвращён в список.');
    return false;
  }

  const station = gasStationManager.stationById(assignment.stationId);
  if (!station) {
    destroyFuelTruckerVehicle({ vehicle, trailer });
    try {
      gasStationManager.releaseOrder(orderId, staticId);
    } catch (error) {
      console.error('[RageRP trucker] Could not release an order whose station disappeared:', error);
    }
    phoneNotice(player, 'АЗС для этого заказа больше недоступна.');
    return false;
  }
  const route = {
    orderId,
    stationId: assignment.stationId,
    driverStaticId: staticId,
    vehicle,
    trailer
  };
  fuelTruckerRoutes.set(player.id, route);
  player.call('ragerp:trucker:attach-trailer', [vehicle.id, trailer.id]);
  player.call('ragerp:trucker:route', [JSON.stringify({
    orderId,
    stationName: station.name,
    position: station.position,
    vehicleId: vehicle.id,
    trailerId: trailer.id
  })]);
  message(player, `Бензовоз выдан. Доставь ${GasStations.FUEL_ORDER_LITERS} л на «${station.name}».`);
  updatePhone(player, { jobs: courierJobPhoneState(player) });
  closePhoneForJob(player);
  return true;
}

function workActivityErrorMessage(error) {
  const messages = {
    'no-active-route': 'Сначала начни рабочий маршрут.',
    'route-expired': 'Срок маршрута истёк. Начни новый маршрут у работодателя.',
    'invalid-dimension': 'Работа доступна только в городе.',
    'enter-vehicle': 'Для этого задания нужно находиться в выданной служебной машине.',
    'exit-vehicle': 'Выйди из автомобиля, чтобы выполнить это действие.',
    'too-far': 'Подойди к текущей рабочей метке.',
    'too-soon': 'Подожди перед следующим рабочим действием.',
    'outside-zone': 'В этой зоне нельзя выполнять выбранную работу.',
    'not-underwater': 'Для поиска тайника нужно погрузиться под воду.',
    'need-detector': 'Сначала купи металлоискатель у работодателя.',
    'need-bait': 'Закончилась наживка. Купи её у работодателя.',
    'need-rod': 'Сначала купи удочку у работодателя.',
    'need-diving-suit': 'Для погружения нужен комплект дайвера.',
    'inventory-limit': 'Склад профессии заполнен. Сдай собранное.',
    'not-at-market': 'Сдать находки можно только у приёмщика.',
    'nothing-to-sell': 'У тебя нет находок для сдачи.',
    'invalid-sale': 'Не удалось рассчитать стоимость находок.',
    'not-at-shop': 'Покупки доступны только у работодателя.',
    'invalid-item': 'Такого товара нет в ассортименте.',
    'level-required': 'Для этой покупки нужен более высокий уровень.',
    'insufficient-cash': 'Недостаточно наличных для покупки.',
    'already-owned': 'Этот инструмент уже куплен.',
    'not-at-workbench': 'Рецепт можно изготовить только у рабочего стола.',
    'missing-ingredients': 'Не хватает ингредиентов для рецепта.',
    'not-at-stall': 'Продажа доступна только у торгового фургона.',
    'out-of-stock': 'Порции закончились. Пополни запас.',
    'invalid-balance': 'Не удалось проверить баланс. Действие отменено.',
    'invalid-state': 'Рабочее действие недоступно в текущем состоянии.',
    'invalid-time': 'Не удалось проверить время действия.'
  };
  return messages[error] || 'Рабочее действие не выполнено.';
}

function persistJobActivity(player, character, outcome, actionName) {
  const previousCash = character.cash;
  const previousProgress = JobSystem.snapshotProgress(character);
  const hadJobData = Object.prototype.hasOwnProperty.call(character, 'jobData');
  const previousJobData = hadJobData
    ? JSON.parse(JSON.stringify(character.jobData))
    : null;

  if (Object.prototype.hasOwnProperty.call(outcome, 'cashAfter')) {
    if (!Number.isSafeInteger(outcome.cashAfter) || outcome.cashAfter < 0) {
      phoneNotice(player, 'Не удалось проверить баланс. Рабочее действие отменено.');
      return false;
    }
    character.cash = outcome.cashAfter;
  }
  if (outcome.data) {
    JobActivities.storeJobData(character, character.job, outcome.data);
  }
  const experience = outcome.awardExperience === false
    ? null
    : JobSystem.awardExperience(character, character.job, jobXpMultiplier);
  if (experience && experience.error) {
    character.cash = previousCash;
    JobSystem.restoreProgress(character, previousProgress);
    if (hadJobData) character.jobData = previousJobData;
    else delete character.jobData;
    phoneNotice(player, 'Не удалось начислить опыт. Рабочее действие отменено.');
    return false;
  }

  try {
    saveAccounts();
  } catch (error) {
    character.cash = previousCash;
    JobSystem.restoreProgress(character, previousProgress);
    if (hadJobData) character.jobData = previousJobData;
    else delete character.jobData;
    try {
      saveAccounts();
    } catch (rollbackError) {
      console.error(`[RageRP work] Could not roll back ${actionName}:`, rollbackError);
    }
    console.error(`[RageRP work] Could not save ${actionName}:`, error);
    phoneNotice(player, 'Рабочее действие отменено: не удалось сохранить данные.');
    return false;
  }

  updateHud(player);
  updatePhone(player, { jobs: courierJobPhoneState(player) });
  return true;
}

function destroyWorkVehicle(playerId) {
  const vehicle = workVehicles.get(playerId);
  workVehicles.delete(playerId);
  if (vehicle && mp.vehicles.exists(vehicle)) vehicle.destroy();
}

function workVehicleSpawnPosition(jobId) {
  const employer = JobActivities.employerFor(jobId);
  if (!employer) return null;
  const offsets = [
    { x: 0, y: 8 },
    { x: 8, y: 0 },
    { x: -8, y: 0 },
    { x: 0, y: -8 },
    { x: 8, y: 8 },
    { x: -8, y: 8 }
  ];
  for (const offset of offsets) {
    const position = {
      x: employer.x + offset.x,
      y: employer.y + offset.y,
      z: employer.z
    };
    let occupied = false;
    mp.vehicles.forEach((vehicle) => {
      if (vehicle.dimension === 0 &&
          distanceSquared(vehicle.position, position) < 64) {
        occupied = true;
      }
    });
    if (!occupied) return position;
  }
  return null;
}

function issueWorkVehicle(player, jobId, level) {
  const currentVehicle = workVehicles.get(player.id);
  if (player.vehicle) {
    if (currentVehicle && player.vehicle === currentVehicle &&
        mp.vehicles.exists(currentVehicle)) return currentVehicle;
    phoneNotice(player, 'Выйди из личного транспорта, чтобы получить рабочую машину.');
    return null;
  }
  if (typeof player.putIntoVehicle !== 'function') {
    phoneNotice(player, 'Сервер не поддерживает выдачу служебного транспорта.');
    return null;
  }

  if (currentVehicle && mp.vehicles.exists(currentVehicle) &&
      currentVehicle.dimension === 0 &&
      distanceSquared(currentVehicle.position, player.position) <= 14 * 14) {
    try {
      player.putIntoVehicle(currentVehicle, -1);
      return currentVehicle;
    } catch (error) {
      console.error('[RageRP work] Could not return the issued work vehicle:', error);
      phoneNotice(player, 'Не удалось посадить тебя в рабочий транспорт.');
      return null;
    }
  }
  if (currentVehicle) destroyWorkVehicle(player.id);

  const model = JobActivities.vehicleModelFor(jobId, level);
  if (!model) {
    phoneNotice(player, 'Для этой работы не настроена служебная машина.');
    return null;
  }
  const position = workVehicleSpawnPosition(jobId);
  if (!position) {
    phoneNotice(player, 'У работодателя нет свободного места для служебной машины.');
    return null;
  }

  const account = getAccount(player);
  const staticId = ensureStaticId(account).replace(/-/g, '');
  let vehicle;
  try {
    vehicle = mp.vehicles.new(
      mp.joaat(model),
      new mp.Vector3(position.x, position.y, position.z),
      {
        heading: 0,
        dimension: 0,
        numberPlate: `WR${staticId}`,
        locked: false,
        engine: true
      }
    );
    if (!vehicle) throw new Error('RAGE:MP could not create the work vehicle.');
    player.putIntoVehicle(vehicle, -1);
  } catch (error) {
    if (vehicle && mp.vehicles.exists(vehicle)) vehicle.destroy();
    console.error(`[RageRP work] Could not issue ${model} to player:`, error);
    phoneNotice(player, 'Не удалось выдать служебный транспорт. Попробуй ещё раз.');
    return null;
  }

  workVehicles.set(player.id, vehicle);
  return vehicle;
}

function startWorkRoute(player, character) {
  const jobId = character.job;
  if (!JobActivities.WORKS[jobId] ||
      JobActivities.WORKS[jobId].mode !== 'route') return false;
  if (player.dimension !== 0 || !JobActivities.isAtEmployer(
    jobId,
    player.position,
    player.dimension
  )) {
    phoneNotice(player, 'Начать маршрут можно только у работодателя в городе.');
    return false;
  }
  const activeRoute = workRoutes.get(player.id);
  if (activeRoute) {
    if (Date.now() - activeRoute.startedAt > JobActivities.ROUTE_TIMEOUT_MS) {
      workRoutes.delete(player.id);
      phoneNotice(player, 'Предыдущий маршрут истёк. Начинаю новый.');
    } else {
      phoneNotice(player, 'У тебя уже есть активный маршрут.');
      return false;
    }
  }
  const profile = JobSystem.progressFor(character, jobId);
  if (JobActivities.WORKS[jobId].requiresVehicle &&
      !issueWorkVehicle(player, jobId, profile.level)) return false;
  const route = JobActivities.createRoute(jobId, player.position, Date.now(), profile.level);
  workRoutes.set(player.id, route);
  const stop = JobActivities.currentStop(route);
  if (stop) {
    player.call('ragerp:phone:waypoint', [JSON.stringify({
      x: stop.position.x,
      y: stop.position.y
    })]);
  }
  updatePhone(player, { jobs: courierJobPhoneState(player) });
  phoneNotice(player, `Рабочий маршрут начат: ${route.stopIds.length} точек. Следуй по GPS.`);
  closePhoneForJob(player);
  return true;
}

function handleJobActivityAction(player, action, data) {
  if (!action.startsWith('job-work-')) return false;
  const character = characterFor(player);
  if (!character || !JobActivities.WORKS[character.job]) {
    phoneNotice(player, 'Для этого действия нужно быть устроенным на соответствующую работу.');
    return true;
  }

  const jobId = character.job;
  const now = Date.now();
  const previousActionAt = workActionCooldowns.get(player.id) || 0;
  if (now - previousActionAt < 400) return true;
  workActionCooldowns.set(player.id, now);

  if (action === 'job-work-waypoint') {
    const zones = JobActivities.WORKS[jobId].zones || [];
    const zoneIndex = Number(data.zoneIndex);
    if (!Number.isInteger(zoneIndex) || zoneIndex < 0 || zoneIndex >= zones.length) {
      phoneNotice(player, 'Выбери рабочую зону из списка.');
      return true;
    }
    player.call('ragerp:phone:waypoint', [JSON.stringify({
      x: zones[zoneIndex].x,
      y: zones[zoneIndex].y
    })]);
    return true;
  }

  if (action === 'job-work-market') {
    const market = JobActivities.WORKS[jobId].sellPoint;
    if (!market) {
      phoneNotice(player, 'У этой профессии нет отдельного пункта приёма.');
      return true;
    }
    player.call('ragerp:phone:waypoint', [JSON.stringify({
      x: market.x,
      y: market.y
    })]);
    return true;
  }

  if (action === 'job-work-start') {
    startWorkRoute(player, character);
    return true;
  }

  if (action === 'job-work-step') {
    const route = workRoutes.get(player.id);
    const workVehicle = workVehicles.get(player.id);
    const inRequiredVehicle = JobActivities.WORKS[jobId].requiresVehicle
      ? Boolean(workVehicle && mp.vehicles.exists(workVehicle) &&
        player.vehicle === workVehicle)
      : Boolean(player.vehicle);
    const quote = JobActivities.routeQuote(route, {
      position: player.position,
      dimension: player.dimension,
      inVehicle: inRequiredVehicle,
      cash: character.cash
    }, now, JobSystem.progressFor(character, jobId).level);
    if (quote.error) {
      if (quote.error === 'route-expired') {
        workRoutes.delete(player.id);
        player.call('ragerp:jobs:clear-waypoint');
      }
      phoneNotice(player, workActivityErrorMessage(quote.error));
      updatePhone(player, { jobs: courierJobPhoneState(player) });
      return true;
    }
    if (!persistJobActivity(player, character, {
      cashAfter: quote.cashAfter
    }, `${jobId} route task`)) return true;
    const completed = JobActivities.advanceRoute(route, now);
    if (completed) {
      workRoutes.delete(player.id);
      player.call('ragerp:jobs:clear-waypoint');
      phoneNotice(player, `Маршрут завершён. Начислено ${formatMoney(quote.reward)} ₽ и ${JobSystem.XP_PER_TASK * jobXpMultiplier} XP.`);
    } else {
      const nextStop = JobActivities.currentStop(route);
      if (nextStop) {
        player.call('ragerp:phone:waypoint', [JSON.stringify({
          x: nextStop.position.x,
          y: nextStop.position.y
        })]);
      }
      phoneNotice(player, `Задание выполнено: ${quote.stopName}. Получено ${formatMoney(quote.reward)} ₽.`);
    }
    updatePhone(player, { jobs: courierJobPhoneState(player) });
    return true;
  }

  if (action === 'job-work-collect') {
    const result = JobActivities.collect(jobId, character, {
      position: player.position,
      dimension: player.dimension,
      inVehicle: Boolean(player.vehicle)
    }, now);
    if (result.error) {
      phoneNotice(player, workActivityErrorMessage(result.error));
      return true;
    }
    if (!persistJobActivity(player, character, { data: result.data }, `${jobId} collection`)) {
      return true;
    }
    phoneNotice(player, `Найдено: ${result.itemName} ×${result.quantity}.`);
    return true;
  }

  if (action === 'job-work-sell') {
    const result = JobActivities.sellAll(
      jobId,
      character,
      player.position,
      player.dimension
    );
    if (result.error) {
      phoneNotice(player, workActivityErrorMessage(result.error));
      return true;
    }
    const cashAfter = Number(character.cash) + result.total;
    if (!persistJobActivity(player, character, {
      data: result.data,
      cashAfter
    }, `${jobId} sale`)) return true;
    phoneNotice(player, `Сдано ${result.quantity} шт. Получено ${formatMoney(result.total)} ₽.`);
    return true;
  }

  if (action === 'job-work-buy') {
    const itemId = typeof data.itemId === 'string' && data.itemId.length <= 32
      ? data.itemId
      : '';
    const result = JobActivities.purchaseGear(
      jobId,
      character,
      itemId,
      player.position,
      player.dimension,
      JobSystem.progressFor(character, jobId).level
    );
    if (result.error) {
      phoneNotice(player, workActivityErrorMessage(result.error));
      return true;
    }
    if (!persistJobActivity(player, character, {
      data: result.data,
      cashAfter: result.cashAfter,
      awardExperience: false
    }, `${jobId} equipment purchase`)) return true;
    phoneNotice(player, `Куплено: ${result.itemName}.`);
    return true;
  }

  if (action === 'job-work-craft') {
    const result = JobActivities.craftMushroomExtract(
      character,
      player.position,
      player.dimension
    );
    if (result.error) {
      phoneNotice(player, workActivityErrorMessage(result.error));
      return true;
    }
    if (!persistJobActivity(player, character, { data: result.data }, 'mushroom crafting')) {
      return true;
    }
    phoneNotice(player, `Изготовлено: ${result.itemName}.`);
    return true;
  }

  if (action === 'job-work-stock') {
    const result = JobActivities.buyIngredients(
      jobId,
      character,
      player.position,
      player.dimension
    );
    if (result.error) {
      phoneNotice(player, workActivityErrorMessage(result.error));
      return true;
    }
    if (!persistJobActivity(player, character, {
      data: result.data,
      cashAfter: result.cashAfter,
      awardExperience: false
    }, 'shawarma ingredients purchase')) return true;
    phoneNotice(player, `Запас пополнен: ${result.quantity} порций.`);
    return true;
  }

  if (action === 'job-work-serve') {
    const result = JobActivities.sellServing(
      jobId,
      character,
      player.position,
      player.dimension,
      now
    );
    if (result.error) {
      phoneNotice(player, workActivityErrorMessage(result.error));
      return true;
    }
    if (!persistJobActivity(player, character, {
      data: result.data,
      cashAfter: result.cashAfter
    }, 'shawarma sale')) return true;
    phoneNotice(player, `Порция продана. Получено ${formatMoney(result.reward)} ₽.`);
    return true;
  }

  phoneNotice(player, 'Неизвестное рабочее действие.');
  return true;
}

function handleCourierJobAction(player, action, data) {
  const account = getAccount(player);
  const character = account && account.character;
  if (!character) return true;

  if (action === 'job-apply') {
    const selectedJob = JobSystem.JOB_CATALOG.find((job) =>
      job.id === data.jobId && job.available
    );
    const genericWorkplace = selectedJob && JobActivities.employerFor(data.jobId);
    if (!selectedJob || (!['courier', 'fuel-trucker'].includes(data.jobId) &&
        !genericWorkplace)) {
      phoneNotice(player, 'Эта вакансия пока недоступна.');
      return true;
    }
    if (character.job !== 'unemployed') {
      phoneNotice(player, 'Сначала нужно завершить текущее трудоустройство.');
      return true;
    }
    if (courierApplications.has(player.id) || truckerApplications.has(player.id) ||
        workApplications.has(player.id)) {
      phoneNotice(player, 'У тебя уже есть активный отклик на работу.');
      return true;
    }
    if (genericWorkplace) {
      workApplications.set(player.id, {
        jobId: data.jobId,
        createdAt: Date.now()
      });
      player.call('ragerp:phone:waypoint', [JSON.stringify({
        x: genericWorkplace.x,
        y: genericWorkplace.y
      })]);
      updatePhone(player, { jobs: courierJobPhoneState(player) });
      phoneNotice(player, `Отклик принят. GPS отмечает работодателя «${selectedJob.title}».`);
      message(player, `Отклик принят. GPS отмечает работодателя «${selectedJob.title}».`);
      if (!JobActivities.isAtEmployer(data.jobId, player.position, player.dimension)) {
        closePhoneForJob(player);
      }
      return true;
    }
    const applicationMap = data.jobId === 'courier'
      ? courierApplications
      : truckerApplications;
    applicationMap.set(player.id, { jobId: data.jobId, createdAt: Date.now() });
    const location = data.jobId === 'courier'
      ? Courier.OFFICE.position
      : GasStations.DEPOT.employmentPosition;
    player.call('ragerp:phone:waypoint', [JSON.stringify({
      x: location.x,
      y: location.y
    })]);
    updatePhone(player, { jobs: courierJobPhoneState(player) });
    const employerName = data.jobId === 'courier'
      ? 'курьерскую службу'
      : 'базу дальнобойщиков';
    phoneNotice(player, `Отклик принят. GPS отмечает ${employerName}.`);
    message(player, `Отклик принят. GPS отмечает ${employerName}.`);
    if (data.jobId === 'courier' && isAtCourierOffice(player)) {
      openCourierEmploymentOffer(player);
    } else if (data.jobId === 'fuel-trucker' && isAtFuelTruckerDepot(player)) {
      openTruckerEmploymentPhone(player, true);
    } else {
      closePhoneForJob(player);
    }
    return true;
  }

  if (action === 'job-cancel-application') {
    const cancelledCourier = courierApplications.delete(player.id);
    const cancelledTrucker = truckerApplications.delete(player.id);
    const cancelledWork = workApplications.delete(player.id);
    if (!cancelledCourier && !cancelledTrucker && !cancelledWork) {
      phoneNotice(player, 'Активного отклика нет.');
      return true;
    }
    courierOfficeVisits.delete(player.id);
    truckerDepotVisits.delete(player.id);
    player.call('ragerp:jobs:clear-waypoint');
    updatePhone(player, { jobs: courierJobPhoneState(player) });
    phoneNotice(player, 'Отклик отозван.');
    closePhoneForJob(player);
    return true;
  }

  if (action === 'job-hire') {
    const application = courierApplications.get(player.id) ||
      truckerApplications.get(player.id);
    const jobId = typeof data.jobId === 'string'
      ? data.jobId
      : application && application.jobId;
    if (JobActivities.employerFor(jobId)) {
      const workApplication = workApplications.get(player.id);
      if (character.job !== 'unemployed' || !workApplication ||
          workApplication.jobId !== jobId ||
          !JobActivities.isAtEmployer(jobId, player.position, player.dimension)) {
        phoneNotice(player, 'Трудоустройство недоступно: проверь отклик и подойди к работодателю.');
        return true;
      }
      const previousJob = character.job;
      character.job = jobId;
      try {
        saveAccounts();
      } catch (error) {
        character.job = previousJob;
        console.error(`[RageRP work] Could not save employment for ${jobId}:`, error);
        phoneNotice(player, 'Не удалось сохранить трудоустройство. Попробуй ещё раз.');
        return true;
      }
      workApplications.delete(player.id);
      player.call('ragerp:jobs:clear-waypoint');
      phoneNotice(player, `Ты устроился на работу «${JobSystem.JOB_CATALOG.find((job) => job.id === jobId).title}».`);
      updateHud(player);
      updatePhone(player, { jobs: courierJobPhoneState(player) });
      if (JobActivities.WORKS[jobId].mode === 'route') {
        startWorkRoute(player, character);
      } else {
        closePhoneForJob(player);
      }
      return true;
    }
    if (jobId === 'fuel-trucker') {
      if (character.job !== 'unemployed' || !application ||
          application.jobId !== 'fuel-trucker' || !isAtFuelTruckerDepot(player)) {
        phoneNotice(player, 'Трудоустройство недоступно: проверь отклик и подойди на базу.');
        return true;
      }
      const previousJob = character.job;
      character.job = 'fuel-trucker';
      try {
        saveAccounts();
      } catch (error) {
        character.job = previousJob;
        console.error('[RageRP trucker] Could not save employment:', error);
        phoneNotice(player, 'Не удалось сохранить трудоустройство. Попробуй ещё раз.');
        return true;
      }
      truckerApplications.delete(player.id);
      truckerDepotVisits.delete(player.id);
      player.call('ragerp:jobs:clear-waypoint');
      phoneNotice(player, 'Ты устроился дальнобойщиком. Открытые рейсы доступны в телефоне на базе.');
      updateHud(player);
      updatePhone(player, { jobs: courierJobPhoneState(player) });
      closePhoneForJob(player);
      return true;
    }

    const uniformId = typeof data.uniformId === 'string' &&
      data.uniformId.length <= 32
      ? data.uniformId
      : '';
    if (character.job !== 'unemployed' || !application ||
        application.jobId !== 'courier' || jobId !== 'courier' ||
        !isAtCourierOffice(player)) {
      phoneNotice(player, 'Трудоустройство недоступно: проверь отклик и подойди к работодателю.');
      return true;
    }
    if (!Courier.uniformFor(uniformId, character.gender)) {
      phoneNotice(player, 'Выбери один из доступных комплектов формы.');
      return true;
    }

    const previousJob = character.job;
    const hadUniformId = Object.prototype.hasOwnProperty.call(character, 'courierUniformId');
    const previousUniformId = character.courierUniformId;
    try {
      applyCourierUniform(player, character, uniformId);
    } catch (error) {
      console.error('[RageRP courier] Could not apply the selected uniform:', error);
      try {
        applyAppearance(player, character.appearance);
      } catch (restoreError) {
    if (factionUniformTimeTracker.session(player.id)) {
      phoneNotice(player, 'Сними форму фракции в раздевалке перед трудоустройством.');
      return true;
    }
        console.error('[RageRP courier] Could not restore appearance after uniform failure:', restoreError);
      }
      phoneNotice(player, 'Не удалось применить форму. Трудоустройство не оформлено.');
      return true;
    }

    character.job = 'courier';
    character.courierUniformId = uniformId;
    try {
      saveAccounts();
    } catch (error) {
      character.job = previousJob;
      if (hadUniformId) character.courierUniformId = previousUniformId;
      else delete character.courierUniformId;
      try {
        applyAppearance(player, character.appearance);
      } catch (restoreError) {
        console.error('[RageRP courier] Could not restore appearance after save failure:', restoreError);
      }
      console.error('[RageRP courier] Could not save employment:', error);
      phoneNotice(player, 'Не удалось сохранить трудоустройство. Попробуй ещё раз.');
      return true;
    }

    courierApplications.delete(player.id);
    player.call('ragerp:jobs:clear-waypoint');
    phoneNotice(player, 'Ты устроился курьером. Первый маршрут уже отмечен на карте.');
    updateHud(player);
    startCourierRoute(player);
    updateCourierJobPhone(player);
    closePhoneForJob(player);
    return true;
  }

  if (action === 'job-resign') {
    if (JobActivities.employerFor(character.job)) {
      if (!JobActivities.isAtEmployer(
        character.job,
        player.position,
        player.dimension
      )) {
        phoneNotice(player, 'Уволиться можно только у работодателя.');
        return true;
      }
      const activeRoute = workRoutes.get(player.id);
      if (activeRoute &&
          Date.now() - activeRoute.startedAt > JobActivities.ROUTE_TIMEOUT_MS) {
        workRoutes.delete(player.id);
      }
      if (workRoutes.has(player.id)) {
        phoneNotice(player, 'Сначала заверши активный маршрут.');
        return true;
      }
      const assignedVehicle = workVehicles.get(player.id);
      if (assignedVehicle && player.vehicle === assignedVehicle) {
        phoneNotice(player, 'Выйди из служебной машины перед увольнением.');
        return true;
      }
      const previousJob = character.job;
      character.job = 'unemployed';
      try {
        saveAccounts();
      } catch (error) {
        character.job = previousJob;
        console.error('[RageRP work] Could not save resignation:', error);
        phoneNotice(player, 'Не удалось сохранить увольнение. Трудоустройство не изменено.');
        return true;
      }
      workApplications.delete(player.id);
      workRoutes.delete(player.id);
      destroyWorkVehicle(player.id);
      player.call('ragerp:jobs:clear-waypoint');
      phoneNotice(player, 'Ты уволился. Прогресс и предметы профессии сохранены.');
      updateHud(player);
      updatePhone(player, { jobs: courierJobPhoneState(player) });
      closePhoneForJob(player);
      return true;
    }
    if (character.job === 'fuel-trucker') {
      if (!isAtFuelTruckerDepot(player)) {
        phoneNotice(player, 'Уволиться можно только на базе дальнобойщиков.');
        return true;
      }
      if (fuelTruckerRoutes.has(player.id)) {
        phoneNotice(player, 'Сначала доставь принятый груз.');
        return true;
      }
      const previousJob = character.job;
      character.job = 'unemployed';
      try {
        saveAccounts();
      } catch (error) {
        character.job = previousJob;
        console.error('[RageRP trucker] Could not save resignation:', error);
        phoneNotice(player, 'Не удалось сохранить увольнение. Трудоустройство не изменено.');
        return true;
      }
      truckerApplications.delete(player.id);
      player.call('ragerp:jobs:clear-waypoint');
      phoneNotice(player, 'Ты уволился из топливной сети.');
      updateHud(player);
      updatePhone(player, { jobs: courierJobPhoneState(player) });
      closePhoneForJob(player);
      return true;
    }

    if (character.job !== 'courier' || !isAtCourierOffice(player)) {
      phoneNotice(player, 'Уволиться можно только у работодателя.');
      return true;
    }

    const previousUniformId = character.courierUniformId || 'set-1';
    try {
      applyAppearance(player, character.appearance);
    } catch (error) {
      console.error('[RageRP courier] Could not restore appearance before resignation:', error);
      phoneNotice(player, 'Не удалось снять форму. Трудоустройство не изменено.');
      return true;
    }

    character.job = 'unemployed';
    delete character.courierUniformId;
    try {
      saveAccounts();
    } catch (error) {
      character.job = 'courier';
      character.courierUniformId = previousUniformId;
      try {
        applyCourierUniform(player, character, previousUniformId);
      } catch (restoreError) {
        console.error('[RageRP courier] Could not restore uniform after resignation failure:', restoreError);
      }
      console.error('[RageRP courier] Could not save resignation:', error);
      phoneNotice(player, 'Не удалось сохранить увольнение. Трудоустройство не изменено.');
      return true;
    }

    courierApplications.delete(player.id);
    cancelCourierRoute(player, 'Ты уволился из курьерской службы. Форма снята.');
    player.call('ragerp:jobs:clear-waypoint');
    updateHud(player);
    updateCourierJobPhone(player);
    closePhoneForJob(player);
    return true;
  }

  if (action === 'job-accept-fuel-order') {
    startFuelTruckerOrder(player, data.orderId);
    return true;
  }

  return false;
}

function marketplaceStateFor(player) {
  const account = getAccount(player);
  const character = characterFor(player);
  if (!character) return null;
  const staticId = ensureStaticId(account);
  return marketplaceManager.stateFor(
    account,
    staticId,
    character,
    ensureCharacterInventory(character)
  );
}

function sendMarketplaceState(player, eventName) {
  if (!mp.players.exists(player) || !openMarketplaces.has(player.id)) return;
  const state = marketplaceStateFor(player);
  if (state) player.call(eventName || 'ragerp:marketplace:update', [JSON.stringify(state)]);
}

function marketplaceNotice(player, text) {
  if (!mp.players.exists(player)) return;
  const notice = String(text || '').slice(0, 200);
  if (openMarketplaces.has(player.id)) {
    player.call('ragerp:marketplace:notice', [notice]);
  } else {
    message(player, notice);
  }
}

function openMarketplacePanel(player) {
  const character = characterFor(player);
  if (!character) {
    message(player, 'Сначала создай персонажа, чтобы пользоваться маркетплейсом.');
    return false;
  }
  if (medicalDownedPlayers.has(player.id)) {
    message(player, 'Во время нокаута маркетплейс недоступен.');
    return false;
  }
  if (openMarketplaces.has(player.id)) {
    sendMarketplaceState(player, 'ragerp:marketplace:update');
    return true;
  }
  if (openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || openGarages.has(player.id) ||
      openRefuelMenus.has(player.id) || hudNotifications.has(player.id)) {
    message(player, 'Закрой текущее меню, чтобы открыть маркетплейс.');
    return false;
  }
  try {
    openMarketplaces.add(player.id);
    const state = marketplaceStateFor(player);
    player.call('ragerp:marketplace:open', [JSON.stringify(state)]);
    return true;
  } catch (error) {
    openMarketplaces.delete(player.id);
    console.error('[RageRP marketplace] Could not open marketplace:', error);
    message(player, 'Не удалось открыть маркетплейс. Попробуй позже.');
    return false;
  }
}

function handleMarketplaceAction(player, action, payload) {
  if (!openMarketplaces.has(player.id) || !characterFor(player) ||
      typeof action !== 'string' || typeof payload !== 'string' ||
      payload.length > 4096) return;
  const previousActionAt = marketplaceActionCooldowns.get(player.id) || 0;
  const actionCooldown = action === 'create' ? 5000 : 500;
  if (Date.now() - previousActionAt < actionCooldown) return;

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    marketplaceNotice(player, 'Не удалось обработать действие маркетплейса.');
    return;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    marketplaceNotice(player, 'Некорректные данные объявления.');
    return;
  }
  marketplaceActionCooldowns.set(player.id, Date.now());

  const account = getAccount(player);
  const staticId = ensureStaticId(account);
  const character = account.character;
  const sellerName = `${character.firstName} ${character.lastName}`;
  let result;
  let successMessage = '';

  try {
    if (action === 'create') {
      if (data.category === 'transport') {
        result = marketplaceManager.createVehicleListing(
          account,
          staticId,
          sellerName,
          data
        );
      } else if (data.category === 'items') {
        result = marketplaceManager.createItemListing(
          account,
          staticId,
          sellerName,
          data
        );
      } else {
        result = marketplaceManager.createContactListing(
          account,
          staticId,
          sellerName,
          data
        );
      }
      if (!result.error) {
        successMessage = 'Объявление опубликовано. Срока истечения нет.';
        updateInventoryClient(player);
      }
    } else if (action === 'cancel') {
      result = marketplaceManager.cancelListing(account, staticId, data.listingId);
      if (!result.error) {
        successMessage = 'Объявление снято. Выставленный актив возвращён.';
        updateInventoryClient(player);
      }
    } else if (action === 'favorite') {
      result = marketplaceManager.toggleFavorite(account, data.listingId);
    } else if (action === 'purchase') {
      result = marketplaceManager.buyListing(
        account,
        staticId,
        sellerName,
        data.listingId,
        data.paymentMethod
      );
      if (!result.error) {
        successMessage = `Покупка завершена за ${formatMoney(result.price)}.`;
        updateHud(player);
        updateInventoryClient(player);
        restoreInventoryWeapons(player, ensureCharacterInventory(character));
        const sellerKey = Object.keys(accounts).find((key) =>
          accounts[key] === result.sellerAccount
        );
        const sellerPlayer = sellerKey ? playerByAccountKey(sellerKey) : null;
        if (sellerPlayer) {
          updateHud(sellerPlayer);
          updatePhone(sellerPlayer, {
            cash: Number(result.sellerAccount.character.cash) || 0,
            bank: Number(result.sellerAccount.character.bank) || 0
          });
          if (openMarketplaces.has(sellerPlayer.id)) {
            sendMarketplaceState(sellerPlayer, 'ragerp:marketplace:update');
            marketplaceNotice(
              sellerPlayer,
              `Твоё объявление «${result.listing.title}» куплено за ${formatMoney(result.price)}.`
            );
          } else {
            message(sellerPlayer, `Твоё объявление «${result.listing.title}» куплено за ${formatMoney(result.price)}.`);
          }
        }
      }
    } else {
      return;
    }

    if (result && result.error) {
      const notices = {
        'invalid-listing': 'Проверь данные объявления и попробуй снова.',
        'vehicle-not-found': 'Этот купленный автомобиль больше не принадлежит тебе.',
        'invalid-vehicle-list': 'Не удалось проверить список личных автомобилей.',
        'vehicle-impounded': 'Нельзя выставить автомобиль под арестом.',
        'vehicle-not-stored': 'Поставь автомобиль в гараж перед публикацией.',
        'vehicle-limit': `Нельзя превысить лимит в ${PersonalVehicles.LIMIT} купленных автомобилей.`,
        'vehicle-already-owned': 'Этот автомобиль уже числится у владельца.',
        'insufficient-items': 'В инвентаре недостаточно выбранных предметов.',
        'inventory-full': 'В инвентаре покупателя или владельца недостаточно места.',
        'listing-not-found': 'Объявление уже недоступно.',
        'own-listing': 'Нельзя купить собственное объявление.',
        'contact-only': 'Свяжись с продавцом: эта категория не поддерживает оплату через маркет.',
        'seller-unavailable': 'Данные продавца недоступны.',
        'invalid-payment-method': 'Выбери наличные или банковский счёт.',
        'invalid-balance': 'Не удалось безопасно проверить баланс сделки.',
        'insufficient-funds': 'Недостаточно средств на выбранном способе оплаты.'
      };
      marketplaceNotice(player, notices[result.error] || 'Операция не выполнена.');
    } else {
      if (successMessage) marketplaceNotice(player, successMessage);
      sendMarketplaceState(player, 'ragerp:marketplace:update');
    }
  } catch (error) {
    console.error('[RageRP marketplace] Action failed:', error);
    marketplaceNotice(player, 'Операция отменена: не удалось сохранить данные.');
    sendMarketplaceState(player, 'ragerp:marketplace:update');
  }
}

function handleCommand(player, command) {
  const parts = String(command || '').trim().replace(/^\/+/, '').split(/\s+/);
  const name = (parts.shift() || '').toLowerCase();
  const args = parts;

  if (name === 'veh') {
    spawnAdminTestVehicle(player, args.length === 1 ? args[0] : '');
    return;
  }

  if (name === 'bmwm5g90') {
    spawnAdminTestVehicle(player, 'bmwm5g90');
    return;
  }

  if (name === 'fly') {
    if (!requireCharacter(player)) return;
    if (!adminIsAuthorized(player)) {
      message(player, 'Доступ к режиму fly запрещён.');
      return;
    }

    const enabled = !adminFlyingPlayers.has(player.id);
    if (enabled && player.vehicle) {
      message(player, 'Выйди из автомобиля перед включением режима fly.');
      return;
    }
    if (enabled) {
      adminFlyingPlayers.add(player.id);
    } else {
      adminFlyingPlayers.delete(player.id);
    }
    player.call('ragerp:admin:fly', [enabled]);
    const account = getAccount(player);
    const staticId = ensureStaticId(account);
    Admin.recordLog('admin_online', enabled ? 'fly_on' : 'fly_off', staticId, null,
      enabled ? 'Администратор включил режим fly.' : 'Администратор выключил режим fly.');
    message(player, enabled
      ? 'Режим fly включён. Мышь — осмотр, WASD — движение, Space/Ctrl — вверх/вниз, Shift — ускорение.'
      : 'Режим fly выключен.');
    return;
  }

  if (name === 'coords') {
    if (!requireCharacter(player)) return;
    if (!adminIsAuthorized(player)) {
      message(player, 'Доступ к команде /coords запрещён.');
      return;
    }
    if (player.dimension !== 0) {
      message(player, 'Координаты можно снять только в обычном игровом мире.');
      return;
    }
    const position = AdminCommands.formatPosition(player.position);
    if (!position) {
      message(player, 'Не удалось определить текущие координаты.');
      return;
    }
    message(player, `Текущая позиция: ${position}.`);
    return;
  }

  if (name === 'admin') {
    openAdminMenu(player);
    return;
  }

  if (name === 'business') {
    openBusinessPanel(player);
    return;
  }

  if (name === 'businessadmin') {
    handleBusinessAdminCommand(player, args);
    return;
  }

  if (name === 'hudtest') {
    if (!requireCharacter(player)) return;
    sendHudNotification(player, {
      title: 'Уведомление',
      message: 'Демо-событие: зафиксирована поломка светофора. Направиться на ремонт?',
      acceptLabel: 'Принять',
      declineLabel: 'Отказаться',
      responseEvent: 'ragerp:hud:demo-response'
    });
    return;
  }

  if (name === 'maptest') {
    if (!requireCharacter(player)) return;
    player.dimension = 0;
    player.position = new mp.Vector3(mapTestPoint.x, mapTestPoint.y, mapTestPoint.z);
    message(player, 'Перемещение на тестовый terrain-сектор Тулы.');
    return;
  }

  if (name === 'help') {
    showHelp(player);
    return;
  }

  if (name === 'inventorygive') {
    if (!requireCharacter(player)) return;
    const issuerAccount = getAccount(player);
    const issuerStaticId = ensureStaticId(issuerAccount);
    if (!inventoryAdminStaticIds.size) {
      message(player, 'Команда отключена: задай RAGERP_INVENTORY_ADMIN_IDS перед запуском сервера.');
      return;
    }
    if (!inventoryAdminStaticIds.has(issuerStaticId)) {
      message(player, 'У тебя нет прав выдавать предметы.');
      return;
    }

    const targetStaticId = String(args[0] || '');
    const itemId = String(args[1] || '').toLowerCase();
    const quantity = /^\d{1,3}$/.test(String(args[2] || '')) ? Number(args[2]) : 0;
    if (!/^\d{3}-\d{3}$/.test(targetStaticId) ||
        !Inventory.ITEM_DEFINITIONS[itemId] ||
        !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      message(player, 'Использование: /inventorygive <статик ID> <medkit|adrenaline|armor_vest|pistol|carbine|lockpick> <1–100>.');
      return;
    }

    const target = accountByStaticId(targetStaticId);
    if (!target || !target.account.character) {
      message(player, 'Персонаж с таким статик ID не найден.');
      return;
    }
    const targetCharacter = target.account.character;
    const result = Inventory.addItems(ensureCharacterInventory(targetCharacter), itemId, quantity);
    if (result.error) {
      inventoryNotice(player, inventoryActionError(result.error));
      return;
    }

    targetCharacter.inventory = result.inventory;
    saveAccounts();
    const targetPlayer = playerByAccountKey(target.key);
    if (targetPlayer) {
      updateInventoryClient(targetPlayer);
      message(targetPlayer, `Получен предмет: ${Inventory.ITEM_DEFINITIONS[itemId].name} ×${quantity}.`);
    }
    console.info(`[RageRP inventory] ${issuerStaticId} granted ${itemId} x${quantity} to ${targetStaticId}.`);
    message(player, `Выдано: ${Inventory.ITEM_DEFINITIONS[itemId].name} ×${quantity}; получатель ${targetStaticId}.`);
    return;
  }

  if (name === 'conviction') {
    const issuerCharacter = requireCharacter(player);
    if (!issuerCharacter) return;

    const issuerAccount = getAccount(player);
    const issuerStaticId = ensureStaticId(issuerAccount);
    if (!justiceAdminStaticIds.size) {
      message(player, 'Команда отключена: задай RAGERP_JUSTICE_ADMIN_IDS перед запуском сервера.');
      return;
    }
    if (!justiceAdminStaticIds.has(issuerStaticId)) {
      message(player, 'У тебя нет прав добавлять судебные записи.');
      return;
    }

    const targetStaticId = String(args[0] || '');
    const termMonths = /^\d{1,3}$/.test(String(args[1] || '')) ? Number(args[1]) : 0;
    const reason = args.slice(2).join(' ').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
    if (!/^\d{3}-\d{3}$/.test(targetStaticId) ||
        !Number.isInteger(termMonths) || termMonths < 1 || termMonths > 120 ||
        !reason || reason.length > 120) {
      message(player, 'Использование: /conviction <статик ID> <месяцев 1–120> <причина до 120 символов>.');
      return;
    }

    const target = accountByStaticId(targetStaticId);
    if (!target || !target.account.character) {
      message(player, 'Персонаж с таким статик ID не найден.');
      return;
    }

    const targetCharacter = target.account.character;
    const records = criminalRecordsFor(targetCharacter);
    if (records.length >= 100) {
      message(player, 'В деле уже максимальное количество записей.');
      return;
    }

    const issuedAt = Date.now();
    const expiresAt = addCalendarMonths(issuedAt, termMonths);
    const record = {
      id: `${issuedAt}-${records.length + 1}`,
      issuedAt,
      termMonths,
      expiresAt,
      reason,
      issuerName: `${issuerCharacter.firstName} ${issuerCharacter.lastName}`,
      issuerStaticId
    };
    targetCharacter.criminalRecords = records.concat(record);
    saveAccounts();

    updateOpenPhones({ online: onlinePhoneState() });
    const targetPlayer = playerByAccountKey(target.key);
    if (targetPlayer) {
      updatePhone(targetPlayer, {
        criminalRecords: targetCharacter.criminalRecords,
        notice: 'В личное дело добавлена судебная запись.'
      });
      message(targetPlayer, 'В личное дело добавлена судебная запись.');
    }

    message(player, `Приговор добавлен. Срок: ${termMonths} мес.; погашение: ${new Date(expiresAt).toLocaleDateString('ru-RU', { timeZone: 'UTC' })}.`);
    return;
  }

  if (name === 'register') {
    const gender = String(args[3] || 'male').toLowerCase();
    const error = allowedGenders.has(gender)
      ? createCharacter(player, args[0], args[1], args[2], defaultAppearance(gender))
      : 'Пол укажи как male или female.';
    if (error) message(player, error);
    return;
  }

  if (name === 'me') {
    const character = requireCharacter(player);
    const text = args.join(' ').trim().slice(0, 120);
    if (!character) return;
    if (!text) {
      message(player, 'Использование: /me <действие>');
      return;
    }

    const position = player.position;
    const line = `* ${character.firstName} ${character.lastName} ${text}`;
    mp.players.forEach((target) => {
      const targetPosition = target.position;
      const dx = position.x - targetPosition.x;
      const dy = position.y - targetPosition.y;
      const dz = position.z - targetPosition.z;
      if (dx * dx + dy * dy + dz * dz <= 20 * 20) {
        target.outputChatBox(line);
      }
    });
    return;
  }

  if (name === 'stats') {
    const character = requireCharacter(player);
    if (character) sendStats(player, character);
    return;
  }

  if (name === 'rep') {
    const character = requireCharacter(player);
    if (character) {
      message(
        player,
        `Репутация: ${Reputation.scoreFor(character)}/${Reputation.MAX_REPUTATION}.`
      );
      message(player, '+1 за завершённый вызов МЧС; −5 за подтверждённый угон. Репутацию нельзя купить.');
    }
    return;
  }

  if (name === 'home') {
    handleHousingCommand(player, args);
    return;
  }

  if (name === 'bank') {
    const character = requireCharacter(player);
    if (character) {
      message(player, `Наличные: ${formatMoney(character.cash)}; счёт: ${formatMoney(character.bank)}.`);
    }
    return;
  }

  if (name === 'deposit' || name === 'withdraw') {
    const character = requireCharacter(player);
    if (!character) return;

    const amount = parseAmount(args[0]);
    if (amount === null) {
      message(player, `Использование: /${name} <сумма до 1000000>.`);
      return;
    }

    const from = name === 'deposit' ? 'cash' : 'bank';
    const to = name === 'deposit' ? 'bank' : 'cash';
    if (character[from] < amount) {
      message(player, 'Недостаточно средств.');
      return;
    }

    character[from] -= amount;
    character[to] += amount;
    saveAccounts();
    updateHud(player);
    message(player, `Переведено ${formatMoney(amount)}. Наличные: ${formatMoney(character.cash)}; банк: ${formatMoney(character.bank)}.`);
    return;
  }

  if (name === 'call') {
    handleEmergencyCall(player, args);
    return;
  }

  if (name === 'police') {
    handlePoliceCommand(player, args);
    return;
  }

  if (name === 'uvd') {
    handlePoliceCommand(player, args);
    return;
  }

  if (name === 'gibdd' || name === 'fsb' || name === 'rosgvardiya') {
    handleLawEnforcementCommand(player, args, name);
    return;
  }

  if (name === 'army') {
    handleArmyCommand(player, args);
    return;
  }

  if (name === 'support') {
    handleInteragencySupportCommand(player, args);
    return;
  }

  if (name === 'supply') {
    handleSupplyCommand(player, args);
    return;
  }

  if (name === 'fso') {
    handleFsoCommand(player, args);
    return;
  }

  if (name === 'speccom') {
    handleSpeccomCommand(player, args);
    return;
  }

  if (name === 'agencyadmin') {
    handleAgencyAdminCommand(player, args);
    return;
  }

  if (name === 'fires') {
    handleMchsFires(player);
    return;
  }

  if (name === 'mchs') {
    handleMchsCommand(player, args);
    return;
  }

  if (name === 'faction') {
    handleFactionCommand(player, args);
    return;
  }

  if (name === 'factionadmin') {
    handleFactionAdminCommand(player, args);
    return;
  }

  if (name === 'joinfaction') {
    if (requireCharacter(player)) {
      message(player, 'Вступление во фракцию доступно по приглашению. Используй /faction.');
    }
    return;
  }

  if (name) {
    message(player, 'Неизвестная команда. Используй /help.');
  }
}

setInterval(() => {
  const now = Date.now();
  const result = policeManager.tick(now);
  let stateChanged = result.changed;
  result.expiredWanted.forEach((staticId) => {
    const target = findOnlinePlayerByStaticId(staticId);
    if (target) {
      message(target.player, 'Срок розыска истёк.');
      notifyPoliceMembers(`Розыск игрока ${staticId} автоматически снят.`);
    }
  });
  result.releasedFromCustody.forEach((staticId) => {
    releasePoliceCustody(staticId);
  });
  for (const [playerId, session] of housingSessions) {
    const player = session.player;
    if (!mp.players.exists(player)) {
      housingSessions.delete(playerId);
      continue;
    }
    const account = getAccount(player);
    const character = account && account.character;
    if (Housing.activeLease(character, now)) continue;
    Housing.clearExpiredLease(character, now);
    if (!exitHousing(player, 'Срок аренды закончился. Ты вышел из квартиры.')) {
      housingSessions.delete(playerId);
      sendHousingState(player);
      message(player, 'Срок аренды закончился.');
    }
    stateChanged = true;
  }
  mp.players.forEach((player) => {
    const account = getAccount(player);
    const character = account && account.character;
    if (!Housing.clearExpiredLease(character, now)) return;
    stateChanged = true;
    if (!housingSessions.has(player.id)) {
      sendHousingState(player);
      message(player, 'Срок аренды жилья закончился.');
    }
  });
  if (stateChanged) {
    try {
      saveAccounts();
    } catch (error) {
      console.error('[RageRP state] Could not save police or housing timers:', error);
    }
  }
}, 1000);

mp.events.add('ragerp:courier:deliver', (player) => {
  handleCourierDelivery(player);
});

mp.events.add('ragerp:trucker:deliver', (player) => {
  const now = Date.now();
  if (now - (fuelTruckerCooldowns.get(player.id) || 0) < 750) return;
  fuelTruckerCooldowns.set(player.id, now);

  const account = getAccount(player);
  const character = account && account.character;
  const route = fuelTruckerRoutes.get(player.id);
  if (!character || character.job !== 'fuel-trucker' || !route ||
      !route.vehicle || !player.vehicle ||
      player.dimension !== 0 || player.vehicle.id !== route.vehicle.id) {
    message(player, 'Подъедь к метке сдачи на служебном тягаче с цистерной.');
    return;
  }
  const station = gasStationManager.stationById(route.stationId);
  const vehicle = route.vehicle;
  const trailer = route.trailer;
  if (!station || !vehicle || !mp.vehicles.exists(vehicle) ||
      !trailer || !mp.vehicles.exists(trailer) ||
      vehicle.dimension !== 0 ||
      trailer.dimension !== 0 ||
      distanceSquared(vehicle.position, station.position) >
        TRUCKER_DELIVERY_TRUCK_RADIUS * TRUCKER_DELIVERY_TRUCK_RADIUS ||
      distanceSquared(trailer.position, station.position) >
        TRUCKER_DELIVERY_TRAILER_RADIUS * TRUCKER_DELIVERY_TRAILER_RADIUS ||
      distanceSquared(trailer.position, vehicle.position) >
        TRUCKER_DELIVERY_COMBINATION_RADIUS * TRUCKER_DELIVERY_COMBINATION_RADIUS) {
    message(player, 'Поставь тягач и цистерну в зелёную зону разгрузки у АЗС.');
    return;
  }

  const staticId = ensureStaticId(account);
  let result;
  const previousJobProgress = JobSystem.snapshotProgress(character);
  const experience = JobSystem.awardExperience(
    character,
    'fuel-trucker',
    jobXpMultiplier
  );
  if (experience.error) {
    message(player, 'Не удалось начислить опыт профессии. Доставка не засчитана.');
    return;
  }
  try {
    result = gasStationManager.deliverOrder(
      station.id,
      route.orderId,
      staticId,
      character
    );
  } catch (error) {
    JobSystem.restoreProgress(character, previousJobProgress);
    console.error('[RageRP trucker] Could not complete a fuel delivery:', error);
    message(player, 'Доставка отменена: не удалось сохранить операцию. Попробуй позже.');
    return;
  }
  if (result.error) {
    JobSystem.restoreProgress(character, previousJobProgress);
    message(player, businessActionMessage(result.error));
    return;
  }

  fuelTruckerRoutes.delete(player.id);
  destroyFuelTruckerVehicle(route);
  refreshOpenGasStationPanels(station.id);
  player.call('ragerp:trucker:route', [JSON.stringify(null)]);
  player.call('ragerp:jobs:clear-waypoint');
  updateHud(player);
  message(player,
    `Доставка принята: ${result.liters.toLocaleString('ru-RU')} л. Получено ${formatMoney(result.reward)} и ${experience.gained} XP.`);
  updateCourierJobPhone(player);
});

mp.events.add('playerJoin', (player) => {
  const account = getAccount(player);
  const staticId = ensureStaticId(account);
  Admin.recordLog('auth_logs', 'player_connected', null, staticId,
    `Игрок подключился: ${player.name || 'Без имени'}.`);
  if (!Number.isSafeInteger(account.playtimeMs) || account.playtimeMs < 0) {
    account.playtimeMs = 0;
  }
  mediaSettingsFor(account);
  playtimeCheckpointAt.set(player.id, Date.now());
  console.log(`[RageRP] ${player.name} connected.`);
  broadcastHudOnlineCount();
});

mp.events.add('playerReady', async (player) => {
  const adminDatabase = await adminInitialization;
  if (!adminDatabase.ok) {
    player.kick('Не удалось проверить блокировки. Попробуйте подключиться позже.');
    return;
  }

  const account = getAccount(player);
  const ban = Admin.getBan(ensureStaticId(account));
  if (ban) {
    player.kick(`Админ-блокировка: ${ban.reason}`);
    Admin.recordLog('auth_logs', 'banned_connect_attempt', ban.createdBy,
      ensureStaticId(account), `Причина: ${ban.reason}`);
    return;
  }
  const character = account.character;
  if (!character) {
    openRegistration(player);
    return;
  }

  const reputationChanged = Reputation.normalizeCharacter(character);
  const expiredLease = Housing.clearExpiredLease(character, Date.now());
  if (reputationChanged || expiredLease) {
    try {
      saveAccounts();
    } catch (error) {
      console.error('[RageRP character] Could not normalize housing/reputation data:', error);
    }
  }

  ensureStarterVehicle(account);
  spawnPlayer(player, character);
  sendMedicalIncidentState(player);
  const staticId = ensureStaticId(account);
  const resumedPoliceState = policeManager.resumeCharacter(
    staticId,
    character,
    Date.now()
  );
  if (resumedPoliceState.changed) {
    try {
      saveAccounts();
    } catch (error) {
      console.error('[RageRP police] Could not normalize police state:', error);
    }
  }
  if (character.policeCustody) {
    character.position = Object.assign({}, Police.CUSTODY_POSITION);
    player.position = new mp.Vector3(
      Police.CUSTODY_POSITION.x,
      Police.CUSTODY_POSITION.y,
      Police.CUSTODY_POSITION.z
    );
    player.freezePosition(true);
    player.call('ragerp:police:restrained', [true]);
    message(
      player,
      `Ты продолжаешь отбывать срок: ${Math.ceil(policeManager.remainingMs(
        'custody',
        staticId,
        character,
        Date.now()
      ) / 60000)} мин.`
    );
  } else if (character.policeWanted) {
    message(
      player,
      `Ты находишься в розыске. Осталось ${Math.ceil(policeManager.remainingMs(
        'wanted',
        staticId,
        character,
        Date.now()
      ) / 60000)} мин.`
    );
  }
  player.call('ragerp:hud:show', [JSON.stringify(hudStateFor(player))]);
  message(player, `С возвращением, ${character.firstName}. Используй /help.`);
  const unpaidFines = mchsManager.finesFor(ensureStaticId(account))
    .filter((fine) => fine.status === 'unpaid');
  if (unpaidFines.length) {
    const total = unpaidFines.reduce((sum, fine) => sum + fine.amount, 0);
    message(
      player,
      `У тебя ${unpaidFines.length} неоплаченных штрафа МЧС на ${formatMoney(total)}. Оплата доступна в телефоне: Один Банк → Штрафы.`
    );
  }
});

mp.events.add('ragerp:client:ui-ready', (player) => {
  const account = getAccount(player);
  player.call('ragerp:jobs:office:location', [JSON.stringify({
    position: Courier.OFFICE.position,
    radius: Courier.OFFICE_INTERACTION_RADIUS
  })]);
  player.call('ragerp:jobs:trucker:depot:location', [JSON.stringify({
    position: GasStations.DEPOT.employmentPosition,
    radius: GasStations.DEPOT.radius
  })]);
  player.call('ragerp:dealership:location', [JSON.stringify({
    position: Dealership.DEALERSHIP_POSITION,
    radius: Dealership.INTERACTION_RADIUS
  })]);
  player.call('ragerp:garage:location', [JSON.stringify({
    position: Garage.GARAGE_POSITION,
    radius: Garage.INTERACTION_RADIUS
  })]);
  sendBusinessLocations(player);
  if (!account.character) {
    player.call('ragerp:registration:show', [ensureStaticId(account)]);
    return;
  }

  sendHousingState(player);
  if (player.dimension !== 0) return;
  sendMchsIncidentState(player);
  const staticId = ensureStaticId(account);
  player.call('ragerp:police:restrained', [
    Boolean(account.character.policeCustody || policeEscorts.has(staticId) ||
      policeHandcuffs.has(staticId))
  ]);
  player.call('ragerp:hud:show', [JSON.stringify(hudStateFor(player))]);
  if (account.character.job === 'courier') {
    startCourierRoute(player);
  }
});

function dealershipCatalogFor(player) {
  const account = getAccount(player);
  const purchase = PersonalVehicles.purchaseState(
    purchasedVehiclesFor(account),
    marketplaceManager.reservedVehicleCountFor(account)
  );
  return Dealership.VEHICLES.map((vehicle) =>
    PersonalVehicles.getVehicleConfig(vehicle.id)
      ? Object.assign({}, vehicle, {
        purchasable: true,
        purchasedCount: purchase.count,
        purchaseLimit: purchase.limit,
        canPurchase: purchase.canPurchase
      })
      : vehicle);
}

function sendDealershipPurchaseResult(player, success, notice) {
  player.call('ragerp:dealership:purchase-result', [JSON.stringify({
    success,
    notice,
    vehicles: dealershipCatalogFor(player)
  })]);
}

mp.events.add('ragerp:marketplace:request-open', (player) => {
  if (!openPhones.has(player.id)) return;
  closePhoneForJob(player);
  openMarketplacePanel(player);
});

mp.events.add('ragerp:marketplace:action', (player, action, payload) => {
  handleMarketplaceAction(player, action, payload);
});

mp.events.add('ragerp:marketplace:close', (player) => {
  openMarketplaces.delete(player.id);
  marketplaceActionCooldowns.delete(player.id);
});

mp.events.add('ragerp:garage:request-open', (player) => {
  if (!requireCharacter(player) || openGarages.has(player.id) ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openMarketplaces.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) ||
      hudNotifications.has(player.id) ||
      player.vehicle || !Garage.isNear(player.position, player.dimension)) {
    return;
  }

  try {
    openGarages.add(player.id);
    player.call('ragerp:garage:open', [JSON.stringify(garageStateFor(player))]);
  } catch (error) {
    openGarages.delete(player.id);
    console.error('[RageRP garage] Could not open vehicle list:', error);
    message(player, 'Не удалось открыть гараж.');
  }
});

mp.events.add('ragerp:garage:close-request', (player) => {
  openGarages.delete(player.id);
});

mp.events.add('ragerp:garage:retrieve', (player, vehicleId) => {
  if (!openGarages.has(player.id) || !requireCharacter(player) ||
      player.vehicle || !Garage.isNear(player.position, player.dimension) ||
      typeof vehicleId !== 'string' || vehicleId.length > 128) {
    return;
  }

  try {
    retrieveGarageVehicle(player, vehicleId);
  } catch (error) {
    console.error('[RageRP garage] Could not retrieve personal vehicle:', error);
    message(player, 'Не удалось выдать автомобиль. Попробуй позже.');
  }
});

mp.events.add('ragerp:garage:store', (player) => {
  if (!requireCharacter(player) || player.dimension !== 0 ||
      !Garage.isNear(player.position, player.dimension)) return;
  if (!player.vehicle) return;
  if (player.seat !== -1) {
    message(player, 'Поставить автомобиль в гараж может только водитель.');
    return;
  }
  if (!Garage.isNear(player.vehicle.position, player.vehicle.dimension)) return;

  const vehicle = player.vehicle;
  const vehicleInfo = starterVehicleForEntity(vehicle);
  if (!vehicleInfo || vehicleInfo.accountKey !== sessions.get(player.id)) {
    message(player, 'В гараж можно поставить только свою личную машину.');
    return;
  }
  let hasOtherOccupants = false;
  mp.players.forEach((otherPlayer) => {
    if (otherPlayer !== player && otherPlayer.vehicle === vehicle) {
      hasOtherOccupants = true;
    }
  });
  if (hasOtherOccupants) {
    message(player, 'Попроси пассажиров выйти перед тем, как поставить машину в гараж.');
    return;
  }
  if (vehicle.engine === true) {
    message(player, 'Заглуши двигатель перед тем, как поставить машину в гараж.');
    return;
  }

  const fuelRecord = vehicleFuelRecords.get(vehicle);
  if (fuelRecord) {
    VehicleFuel.setFuelForAccount(
      vehicleInfo.account,
      fuelRecord.model,
      fuelRecord.fuel,
      fuelRecord.vehicleId
    );
  }
  try {
    saveAccounts();
    lastFuelAccountsSaveAt = Date.now();
    vehicleAccountsDirty = false;
  } catch (error) {
    console.error('[RageRP garage] Could not save vehicle state before storing:', error);
    message(player, 'Не удалось сохранить автомобиль. Он остался в городе.');
    return;
  }

  clearVehicleRuntimeState(vehicle);
  unregisterVehicleFuel(vehicle);
  if (vehicleInfo.vehicleType === 'starter') {
    spawnedStarterVehicles.delete(vehicleInfo.accountKey);
  }
  vehicle.destroy();
  player.call('ragerp:garage:notice', ['Автомобиль поставлен в гараж.']);
});

mp.events.add('ragerp:dealership:request-open', (player) => {
  if (!characterFor(player) || openDealerships.has(player.id) ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openMarketplaces.has(player.id) ||
      openFactionPanels.has(player.id) || openBusinesses.has(player.id) ||
      hudNotifications.has(player.id) ||
      !Dealership.isNearDealership(player.position, player.dimension)) {
    return;
  }

  try {
    openDealerships.add(player.id);
    player.call('ragerp:dealership:open', [JSON.stringify(dealershipCatalogFor(player))]);
  } catch (error) {
    openDealerships.delete(player.id);
    openBusinesses.delete(player.id);
    openBusinessIds.delete(player.id);
    openBusinessTypes.delete(player.id);
    businessActionCooldowns.delete(player.id);
    console.error('[RageRP dealership] Could not open vehicle catalog:', error);
    message(player, 'Не удалось открыть каталог автосалона.');
  }
});

mp.events.add('ragerp:dealership:purchase', (player, vehicleId, paymentMethod) => {
  if (!characterFor(player) || player.dimension !== 0 ||
      !openDealerships.has(player.id) ||
      !Dealership.isNearDealership(player.position, player.dimension)) {
    return;
  }

  const account = getAccount(player);
  const character = account.character;
  const vehicles = purchasedVehiclesFor(account);
  const quote = PersonalVehicles.purchaseQuote(
    vehicleId,
    vehicles,
    paymentMethod,
    character,
    marketplaceManager.reservedVehicleCountFor(account)
  );
  if (quote.error) {
    const notices = {
      'vehicle-limit': `Достигнут лимит: не более ${PersonalVehicles.LIMIT} личных автомобилей.`,
      'insufficient-funds': 'Недостаточно средств на выбранном способе оплаты.',
      'invalid-payment-method': 'Выбери наличные или банковский счёт.',
      'vehicle-not-purchasable': 'Эту модель пока нельзя купить.'
    };
    try {
      sendDealershipPurchaseResult(
        player,
        false,
        notices[quote.error] || 'Не удалось проверить покупку.'
      );
    } catch (error) {
      console.error('[RageRP dealership] Could not return purchase status:', error);
    }
    return;
  }

  let vehicleRecord;
  try {
    vehicleRecord = PersonalVehicles.createVehicleRecord(
      newVehicleId(),
      newVehiclePlate(),
      vehicleId
    );
    if (vehicleRecord.error) throw new Error('Could not create the purchased vehicle record.');
    const normalized = VehicleAccess.normalizeVehicleRecord(
      vehicleRecord,
      ensureStaticId(account),
      newVehicleId
    );
    if (normalized.error) throw new Error('Could not normalize the purchased vehicle record.');
    vehicleRecord = normalized.vehicle;
  } catch (error) {
    console.error('[RageRP dealership] Could not prepare vehicle purchase:', error);
    sendDealershipPurchaseResult(
      player,
      false,
      'Не удалось подготовить документы автомобиля. Попробуй позже.'
    );
    return;
  }

  const previousVehicles = character.purchasedVehicles;
  const previousBalance = character[quote.paymentMethod];
  character.purchasedVehicles = vehicles.concat([vehicleRecord]);
  character[quote.paymentMethod] = quote.balanceAfter;
  try {
    saveAccounts();
  } catch (error) {
    character.purchasedVehicles = previousVehicles;
    character[quote.paymentMethod] = previousBalance;
    console.error('[RageRP dealership] Could not save vehicle purchase:', error);
    sendDealershipPurchaseResult(
      player,
      false,
      'Покупка отменена: не удалось сохранить данные. Деньги не списаны.'
    );
    return;
  }

  updateHud(player);
  sendDealershipPurchaseResult(
    player,
    true,
    `Куплен ${vehicleRecord.name}. Вызови его через приложение «Моя машина».`
  );
});

mp.events.add('ragerp:dealership:close', (player) => {
  openDealerships.delete(player.id);
  openRefuelMenus.delete(player.id);
  refuelPurchaseCooldowns.delete(player.id);
});

mp.events.add('ragerp:factions:close-request', (player) => {
  openFactionPanels.delete(player.id);
});

mp.events.add('ragerp:factions:action', (player, action, payload) => {
  if (!openFactionPanels.has(player.id) || typeof action !== 'string' ||
      action.length > 24 || typeof payload !== 'string' || payload.length > 512 ||
      player.dimension !== 0 || !characterFor(player)) {
    return;
  }

  const now = Date.now();
  if (now - (factionActionCooldowns.get(player.id) || 0) < 200) {
    notifyFactionPlayer(player, 'Подожди немного перед следующим действием.');
    return;
  }
  factionActionCooldowns.set(player.id, now);

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    notifyFactionPlayer(player, 'Не удалось прочитать действие планшета.');
    return;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    notifyFactionPlayer(player, 'Некорректное действие планшета.');
    return;
  }

  try {
    const staticId = factionStaticId(player);
    if (action === 'refresh') {
      sendFactionPanelState(player);
      return;
    }

    if (action === 'invite') {
      const scope = factionScope(data.scope);
      const membership = scope ? factionEntityForCharacter(characterFor(player), scope) : null;
      if (!scope || !membership) {
        notifyFactionPlayer(player, 'Ты не состоишь в этой фракции или организации.');
        return;
      }
      const targetStaticId = String(data.targetStaticId || '');
      const result = factionManager.invite(scope, membership.id, staticId, targetStaticId);
      if (!result.ok) {
        notifyFactionPlayer(player, result.error);
        return;
      }

      notifyFactionPlayer(player, `Приглашение в «${result.entityName}» отправлено.`);
      notifyOnlineFactionMember(
        targetStaticId,
        `Тебя пригласили в «${result.entityName}». Открой /faction, чтобы принять или отклонить приглашение.`
      );
      refreshOpenFactionPanels();
      return;
    }

    if (action === 'accept' || action === 'decline') {
      const invitationId = String(data.invitationId || '');
      if (!/^[a-f0-9]{24}$/i.test(invitationId)) {
        notifyFactionPlayer(player, 'Некорректный ID приглашения.');
        return;
      }
      const result = action === 'accept'
        ? factionManager.accept(invitationId, staticId)
        : factionManager.decline(invitationId, staticId);
      if (!result.ok) {
        notifyFactionPlayer(player, result.error);
        return;
      }

      notifyFactionPlayer(
        player,
        action === 'accept'
          ? `Ты вступил в «${result.entityName}».`
          : 'Приглашение отклонено.'
      );
      if (action === 'accept') updateOnlineFactionMember(staticId);
      sendMchsIncidentState(player);
      refreshOpenFactionPanels();
      return;
    }

    if (action === 'leave') {
      const scope = factionScope(data.scope);
      if (!scope) {
        notifyFactionPlayer(player, 'Укажи тип: фракция или организация.');
        return;
      }
      const result = factionManager.leave(scope, staticId);
      if (!result.ok) {
        notifyFactionPlayer(player, result.error);
        return;
      }
      notifyFactionPlayer(player, `Ты покинул «${result.entityName}».`);
      updateOnlineFactionMember(staticId);
      sendMchsIncidentState(player);
      refreshOpenFactionPanels();
      return;
    }

    if (action === 'set-rank') {
      const scope = factionScope(data.scope);
      const membership = scope ? factionEntityForCharacter(characterFor(player), scope) : null;
      if (!scope || !membership) {
        notifyFactionPlayer(player, 'Ты не состоишь в этой фракции или организации.');
        return;
      }
      const targetStaticId = String(data.targetStaticId || '');
      const result = factionManager.setMemberRank(
        scope,
        membership.id,
        staticId,
        targetStaticId,
        String(data.rank || '')
      );
      if (!result.ok) {
        notifyFactionPlayer(player, result.error);
        return;
      }

      notifyFactionPlayer(
        player,
        `Ранг игрока ${targetStaticId} изменён на «${result.rankName}».`
      );
      notifyOnlineFactionMember(
        targetStaticId,
        `Твой ранг в «${result.entityName}» изменён: ${result.rankName}.`
      );
      refreshOpenFactionPanels();
      return;
    }

    if (action === 'faction-rank-add' || action === 'faction-rank-update' ||
        action === 'faction-rank-move' || action === 'faction-rank-remove') {
      if (!adminIsAuthorized(player)) {
        notifyFactionPlayer(player, 'Редактировать звания может только администратор.');
        return;
      }

      const factionId = String(data.factionId || '').toLowerCase();
      let result;
      if (action === 'faction-rank-add') {
        result = factionManager.addFactionRank(factionId, data.name, data.tier);
      } else if (action === 'faction-rank-update') {
        result = factionManager.updateFactionRank(
          factionId,
          data.rankId,
          data.name,
          data.tier
        );
      } else if (action === 'faction-rank-move') {
        result = factionManager.moveFactionRank(factionId, data.rankId, data.direction);
      } else {
        result = factionManager.removeFactionRank(factionId, data.rankId);
      }
      if (!result.ok) {
        notifyFactionPlayer(player, result.error);
        return;
      }

      notifyFactionPlayer(player, 'Список званий обновлён.');
      refreshOpenFactionPanels();
      return;
    }

    notifyFactionPlayer(player, 'Неизвестное действие планшета.');
  } catch (error) {
    console.error('[RageRP factions] Panel action failed:', error);
    notifyFactionPlayer(player, 'Не удалось сохранить действие фракции. Попробуй позже.');
  }
});

mp.events.add('ragerp:mchs:interact', (player, incidentId) => {
  handleMchsIncidentInteraction(player, incidentId);
});

mp.events.add('ragerp:home:interact', (player) => {
  handleHousingInteraction(player);
});
      updateOnlineFactionMember(targetStaticId);

mp.events.add('ragerp:business:request-open', (player) => {
  openBusinessPanel(player);
});

mp.events.add('ragerp:business:close', (player) => {
  openBusinesses.delete(player.id);
  openBusinessIds.delete(player.id);
  openBusinessTypes.delete(player.id);
  businessActionCooldowns.delete(player.id);
});

mp.events.add('ragerp:business:action', (player, action, payload) => {
  const businessId = openBusinessIds.get(player.id);
  if (!openBusinesses.has(player.id) || !businessId ||
      typeof action !== 'string' || action.length > 32 ||
      typeof payload !== 'string' || payload.length > 512 ||
      player.dimension !== 0 || !characterFor(player)) {
    return;
  }

  const now = Date.now();
  if (now - (businessActionCooldowns.get(player.id) || 0) < 200) {
    player.call('ragerp:business:notice', ['Подожди немного перед следующей операцией.']);
    return;
  }
  businessActionCooldowns.set(player.id, now);

  const businessType = openBusinessTypes.get(player.id) || 'business';
  const nearbyBusiness = businessType === 'gas-station'
    ? gasStationManager.nearestStation(player.position, GasStations.INTERACTION_RADIUS)
    : businessManager.nearestBusiness(player.position, Businesses.INTERACTION_RADIUS);
  if (!nearbyBusiness || nearbyBusiness.id !== businessId) {
    openBusinesses.delete(player.id);
    openBusinessIds.delete(player.id);
    openBusinessTypes.delete(player.id);
    player.call('ragerp:business:close', []);
    message(player, 'Ты отошёл от бизнеса.');
    return;
  }

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    player.call('ragerp:business:notice', ['Не удалось прочитать операцию.']);
    return;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    player.call('ragerp:business:notice', ['Некорректная операция.']);
    return;
  }

  const account = getAccount(player);
  const character = account.character;
  const staticId = ensureStaticId(account);
  const ownerName = `${character.firstName} ${character.lastName}`;
  let result;
  let accountChanged = false;
  if (businessType === 'gas-station') {
    try {
      if (action === 'purchase') {
        result = gasStationManager.purchase(
          businessId,
          staticId,
          ownerName,
          character,
          data.paymentMethod
        );
        accountChanged = !result.error;
      } else if (action === 'deposit' || action === 'withdraw') {
        result = gasStationManager.transferBalance(
          businessId,
          staticId,
          character,
          data.paymentMethod,
          Number(data.amount),
          action
        );
        accountChanged = !result.error;
      } else if (action === 'order-fuel') {
        result = gasStationManager.orderFuel(businessId, staticId);
      } else if (action === 'cancel-fuel-order') {
        result = gasStationManager.cancelOrder(
          businessId,
          String(data.orderId || ''),
          staticId
        );
      } else {
        result = { error: 'invalid-request' };
      }
    } catch (error) {
      console.error(`[RageRP gas stations] Action "${action}" failed:`, error);
      sendBusinessUiEvent(
        player,
        'ragerp:business:notice',
        ['Операция отменена: не удалось сохранить данные АЗС.']
      );
      const failedState = gasStationManager.stateFor(businessId, staticId, character);
      if (failedState) {
        sendBusinessUiEvent(
          player,
          'ragerp:business:state',
          [JSON.stringify(failedState)]
        );
      }
      return;
    }

    const stationSuccessMessages = {
      purchase: `АЗС куплена за ${formatMoney(result.price)}.`,
      deposit: `Внесено ${formatMoney(result.amount)} на счёт АЗС.`,
      withdraw: `Снято ${formatMoney(result.amount)} со счёта АЗС.`,
      'order-fuel': 'Заказ бензовоза создан. Счёт АЗС уменьшен на 15 000 ₽.',
      'cancel-fuel-order': `Заказ отменён. Возвращено ${formatMoney(result.refund)}.`
    };
    sendBusinessUiEvent(
      player,
      'ragerp:business:notice',
      [result.error
        ? businessActionMessage(result.error)
        : stationSuccessMessages[action] || businessActionMessage('invalid-request')]
    );
    if (accountChanged) updateHud(player);
    const stationState = gasStationManager.stateFor(businessId, staticId, character);
    if (stationState) {
      sendBusinessUiEvent(
        player,
        'ragerp:business:state',
        [JSON.stringify(stationState)]
      );
    }
    if (action === 'purchase') refreshBusinessLocations();
    return;
  }

  try {
    if (action === 'purchase') {
      if (gasStationManager.ownsStation(staticId)) {
        result = { error: 'owner-limit' };
      } else {
        result = businessManager.purchase(
          businessId,
          staticId,
          ownerName,
          character,
          data.paymentMethod
        );
        accountChanged = !result.error;
      }
    } else if (action === 'set-price') {
      result = businessManager.setProductPrice(
        businessId,
        staticId,
        data.productId,
        Number(data.price)
      );
    } else if (action === 'order-stock') {
      result = businessManager.orderStock(
        businessId,
        staticId,
        data.productId,
        Number(data.quantity)
      );
    } else if (action === 'deposit' || action === 'withdraw') {
      result = businessManager.transferBalance(
        businessId,
        staticId,
        character,
        data.paymentMethod,
        Number(data.amount),
        action
      );
      accountChanged = !result.error;
    } else if (action === 'buy-product') {
      result = businessManager.sellProduct(
        businessId,
        staticId,
        character,
        data.productId,
        Number(data.quantity),
        data.paymentMethod
      );
      accountChanged = !result.error;
    } else {
      result = { error: 'invalid-request' };
    }
  } catch (error) {
    console.error(`[RageRP businesses] Action "${action}" failed:`, error);
    sendBusinessUiEvent(
      player,
      'ragerp:business:notice',
      ['Операция отменена: не удалось сохранить данные.']
    );
    const failedState = businessManager.stateFor(
      businessId,
      staticId,
      character,
      gasStationManager.ownsStation(staticId) ? 1 : 0
    );
    if (failedState) {
      sendBusinessUiEvent(
        player,
        'ragerp:business:state',
        [JSON.stringify(failedState)]
      );
    }
    return;
  }

  const successMessages = {
    purchase: `Бизнес куплен за ${formatMoney(result.price)}.`,
    'set-price': 'Цена товара обновлена.',
    'order-stock': `Поставка оформлена. Списано ${formatMoney(result.cost)}.`,
    deposit: `Внесено ${formatMoney(result.amount)} на счёт бизнеса.`,
    withdraw: `Снято ${formatMoney(result.amount)} со счёта бизнеса.`,
    'buy-product': `Покупка оформлена на ${formatMoney(result.total)}.`
  };
  sendBusinessUiEvent(
    player,
    'ragerp:business:notice',
    [result.error ? businessActionMessage(result.error) : successMessages[action]]
  );

  if (accountChanged) {
    try {
      updateHud(player);
      if (action === 'buy-product') updateInventoryClient(player);
    } catch (error) {
      console.error('[RageRP businesses] Transaction saved, but HUD refresh failed:', error);
    }
  }
  const state = businessManager.stateFor(
    businessId,
    staticId,
    character,
    gasStationManager.ownsStation(staticId) ? 1 : 0
  );
  if (state) {
    sendBusinessUiEvent(
      player,
      'ragerp:business:state',
      [JSON.stringify(state)]
    );
  }
});

mp.events.add('ragerp:inventory:request-open', (player) => {
  const character = characterFor(player);
  if (!character || player.dimension !== 0 || openPhones.has(player.id) ||
      openDealerships.has(player.id) || openMarketplaces.has(player.id) ||
      openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) ||
      hudNotifications.has(player.id)) {
    message(player, 'Инвентарь сейчас недоступен.');
    return;
  }

  try {
    const state = inventoryStateFor(player);
    openInventories.add(player.id);
    player.call('ragerp:inventory:open', [JSON.stringify(state)]);
  } catch (error) {
    openInventories.delete(player.id);
    console.error('[RageRP inventory] Could not open inventory:', error);
    message(player, 'Не удалось открыть инвентарь.');
  }
});

mp.events.add('ragerp:inventory:close', (player) => {
  openInventories.delete(player.id);
  closeVehicleTrunk(player);
});

mp.events.add('ragerp:inventory:action', (player, action, payload) => {
  if (!openInventories.has(player.id) || typeof action !== 'string' ||
      typeof payload !== 'string' || payload.length > 512 ||
      player.dimension !== 0 || !characterFor(player)) {
    return;
  }
  const now = Date.now();
  if (now - (inventoryActionCooldowns.get(player.id) || 0) < 120) {
    inventoryNotice(player, 'Подожди немного перед следующим действием.');
    return;
  }
  inventoryActionCooldowns.set(player.id, now);

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    inventoryNotice(player, 'Не удалось прочитать действие инвентаря.');
    return;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    inventoryNotice(player, 'Некорректное действие инвентаря.');
    return;
  }

  try {
    if (action === 'vehicle-transfer') {
      const result = performVehicleInventoryTransfer(player, data);
      if (result.error) inventoryNotice(player, inventoryActionError(result.error));
      return;
    }
    if (action === 'vehicle-move') {
      const result = performVehicleInventoryMove(player, data);
      if (result.error) inventoryNotice(player, inventoryActionError(result.error));
      return;
    }
    const result = performInventoryAction(player, action, data);
    if (result.error) inventoryNotice(player, inventoryActionError(result.error));
  } catch (error) {
    console.error('[RageRP inventory] Action failed:', error);
    inventoryNotice(player, 'Не удалось сохранить инвентарь. Попробуй позже.');
  }
});

mp.events.add('ragerp:inventory:quick-use', (player, quickSlot) => {
  if (openInventories.has(player.id) || openPhones.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) ||
      player.dimension !== 0 || !characterFor(player)) {
    return;
  }
  if (!Number.isInteger(quickSlot) || quickSlot < 0 ||
      quickSlot >= Inventory.QUICK_SLOT_COUNT) {
    return;
  }
  const now = Date.now();
  if (now - (inventoryActionCooldowns.get(player.id) || 0) < 120) return;
  inventoryActionCooldowns.set(player.id, now);

  try {
    const result = performInventoryAction(player, 'use-quick', { quickSlot });
    if (result.error) inventoryNotice(player, inventoryActionError(result.error));
  } catch (error) {
    console.error('[RageRP inventory] Quick-slot use failed:', error);
    inventoryNotice(player, 'Не удалось использовать предмет. Попробуй позже.');
  }
});

mp.events.add('playerDamage', (player) => {
  const attempt = medicalAdrenalineAttempts.get(player.id);
  if (attempt) {
    medicalAdrenalineAttempts.delete(player.id);
    const patientState = medicalDownedPlayers.get(player.id);
    if (patientState) {
      updateMedicalDownedScreen(
        player,
        patientState.incidentId ? 'waiting' : 'downed',
        'Укол прерван из-за полученного урона. Адреналин израсходован.'
      );
    }
  }
  updateInventoryClient(player);
});

mp.events.add('ragerp:phone:request-open', (player) => {
  const character = characterFor(player);
  if (!character || player.dimension !== 0) {
    player.call('ragerp:phone:notice', ['Сначала создай персонажа, чтобы пользоваться телефоном.']);
    return;
  }
  if (openInventories.has(player.id) || openDealerships.has(player.id) ||
      openMarketplaces.has(player.id) ||
      openFactionPanels.has(player.id) || openBusinesses.has(player.id)) {
    player.call('ragerp:phone:notice', ['Телефон сейчас недоступен.']);
    return;
  }

  const account = getAccount(player);
  if (!Array.isArray(account.messages)) account.messages = [];
  ensureStaticId(account);
  openPhones.add(player.id);
  player.call('ragerp:phone:open', [JSON.stringify(phoneStateFor(player))]);
});

mp.events.add('ragerp:phone:close', (player) => {
  openPhones.delete(player.id);
});

function openCourierEmploymentOffer(player) {
  const character = characterFor(player);
  const application = courierApplications.get(player.id);
  if (!character || character.job !== 'unemployed' || !application ||
      application.jobId !== 'courier' || !isAtCourierOffice(player) ||
      courierOfficeVisits.has(player.id)) {
    return false;
  }
  if (openInventories.has(player.id) || openDealerships.has(player.id) ||
      openMarketplaces.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id)) {
    message(player, 'Закрой текущее меню, чтобы открыть форму трудоустройства.');
    return false;
  }

  courierOfficeVisits.add(player.id);
  const jobs = courierJobPhoneState(player, { showOffer: true });
  if (openPhones.has(player.id)) {
    player.call('ragerp:phone:job-offer', [JSON.stringify(Object.assign(
      phoneStateFor(player),
      { initialApp: 'jobs', jobs }
    ))]);
    return true;
  }

  const account = getAccount(player);
  if (!Array.isArray(account.messages)) account.messages = [];
  ensureStaticId(account);
  openPhones.add(player.id);
  player.call('ragerp:phone:open', [JSON.stringify(Object.assign(
    phoneStateFor(player),
    { initialApp: 'jobs', jobs }
  ))]);
  return true;
}

function openTruckerEmploymentPhone(player, force) {
  const character = characterFor(player);
  const application = truckerApplications.get(player.id);
  if (!character || !isAtFuelTruckerDepot(player) || player.vehicle ||
      (truckerDepotVisits.has(player.id) && !force)) {
    return false;
  }
  if (openInventories.has(player.id) || openDealerships.has(player.id) ||
      openMarketplaces.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id)) {
    message(player, 'Закрой текущее меню, чтобы открыть форму трудоустройства.');
    return false;
  }

  truckerDepotVisits.add(player.id);
  const jobs = courierJobPhoneState(player, {
    showOffer: Boolean(
      character.job === 'unemployed' &&
      application &&
      application.jobId === 'fuel-trucker'
    )
  });
  if (openPhones.has(player.id)) {
    player.call('ragerp:phone:job-offer', [JSON.stringify(Object.assign(
      phoneStateFor(player),
      { initialApp: 'jobs', jobs }
    ))]);
    return true;
  }

  const account = getAccount(player);
  if (!Array.isArray(account.messages)) account.messages = [];
  ensureStaticId(account);
  openPhones.add(player.id);
  player.call('ragerp:phone:open', [JSON.stringify(Object.assign(
    phoneStateFor(player),
    { initialApp: 'jobs', jobs }
  ))]);
  return true;
}

mp.events.add('ragerp:jobs:office:request', (player) => {
  openCourierEmploymentOffer(player);
});

mp.events.add('ragerp:jobs:office:leave', (player) => {
  if (!isAtCourierOffice(player)) courierOfficeVisits.delete(player.id);
});

mp.events.add('ragerp:jobs:trucker:depot:request', (player) => {
  openTruckerEmploymentPhone(player);
});

mp.events.add('ragerp:jobs:trucker:depot:leave', (player) => {
  if (player.vehicle || !isAtFuelTruckerDepot(player)) {
    truckerDepotVisits.delete(player.id);
  }
});

mp.events.add('ragerp:phone:call:answer', (player, callId, accepted) => {
  if (typeof callId !== 'string' || callId.length > 64 || typeof accepted !== 'boolean') return;
  answerPhoneCall(player, callId, accepted);
});

mp.events.add('ragerp:phone:call:end', (player) => {
  endPhoneCall(player);
});

mp.events.add('ragerp:media:settings', (player, payload) => {
  if (typeof payload !== 'string' || payload.length > 1024) return;
  let settings;
  try {
    settings = JSON.parse(payload);
  } catch (error) {
    console.error('[RageRP media] Could not parse media settings:', error);
    return;
  }
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return;

  const account = getAccount(player);
  const mediaSettings = mediaSettingsFor(account);
  let changed = false;
  if (typeof settings.voiceMuteUnderHours === 'number' &&
      Number.isFinite(settings.voiceMuteUnderHours)) {
    const threshold = Math.round(Math.max(0, Math.min(200, settings.voiceMuteUnderHours)));
    if (mediaSettings.voiceMuteUnderHours !== threshold) {
      mediaSettings.voiceMuteUnderHours = threshold;
      changed = true;
    }
  }
  if (typeof settings.showCallNotifications === 'boolean' &&
      mediaSettings.showCallNotifications !== settings.showCallNotifications) {
    mediaSettings.showCallNotifications = settings.showCallNotifications;
    changed = true;
  }
  if (changed) saveAccounts();
});

mp.events.add('ragerp:vehicle:toggle-lock', (player) => {
  if (player.dimension !== 0 || !characterFor(player) ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) ||
      hudNotifications.has(player.id)) {
    return;
  }

  const lastToggle = vehicleLockCooldowns.get(player.id) || 0;
  if (Date.now() - lastToggle < 500) return;
  vehicleLockCooldowns.set(player.id, Date.now());

  const key = sessions.get(player.id);
  const vehicle = player.vehicle || spawnedStarterVehicles.get(key);
  if (!vehicle || !mp.vehicles.exists(vehicle)) {
    spawnedStarterVehicles.delete(key);
    message(player, 'Твоя личная машина сейчас не находится в городе.');
    return;
  }

  const vehicleInfo = starterVehicleForEntity(vehicle);
  if (!vehicleInfo) {
    message(player, 'У тебя нет доступа к этому автомобилю.');
    return;
  }
  try {
    toggleVehicleLock(player, vehicleInfo);
  } catch (error) {
    console.error('[RageRP vehicle] Could not update vehicle lock:', error);
    message(player, 'Не удалось сохранить состояние замка.');
  }
});

mp.events.add('ragerp:vehicle:toggle-engine', (player) => {
  if (!characterFor(player) || openPhones.has(player.id) ||
      openInventories.has(player.id) || openDealerships.has(player.id) ||
      openFactionPanels.has(player.id) || openBusinesses.has(player.id) ||
      hudNotifications.has(player.id)) {
    return;
  }

  const vehicle = player.vehicle;
  if (!vehicle) return;
  if (player.seat !== -1) {
    message(player, 'Завести или заглушить двигатель может только водитель.');
    return;
  }

  const vehicleInfo = starterVehicleForEntity(vehicle);
  if (vehicleInfo && !hasVehicleAccess(player, vehicleInfo) && !vehicle.engine) {
    message(player, 'Для запуска двигателя нужен ключ или успешно взломанный замок.');
    return;
  }

  const account = getAccount(player);
  const staticId = account ? ensureStaticId(account) : null;
  const stolenVehicleStart = Boolean(
    !vehicle.engine &&
    vehicleInfo &&
    vehicleInfo.entity === vehicle &&
    vehicle.dimension === 0 &&
    hotwiredVehicles.get(vehicleInfo.vehicle.vehicleId) === vehicle &&
    !VehicleAccess.hasKey(
      vehicleInfo.vehicle,
      vehicleInfo.ownerStaticId,
      staticId
    )
  );
  const fuelRecord = vehicleFuelRecords.get(vehicle);
  if (!vehicle.engine && fuelRecord && fuelRecord.fuel <= 0) {
    message(player, 'Топливо закончилось. Заправь автомобиль на АЗС.');
    sendVehicleFuel(player, vehicle, fuelRecord);
    return;
  }

  vehicle.engine = !vehicle.engine;
  if (fuelRecord) {
    fuelRecord.lastEngineTickAt = Date.now();
    sendVehicleFuel(player, vehicle, fuelRecord);
    vehicleFuelDisplayStates.delete(player.id);
  }
  message(player, vehicle.engine ? 'Двигатель запущен.' : 'Двигатель заглушён.');
  if (vehicle.engine && stolenVehicleStart) {
    maybeSendPoliceTheftAlert('vehicle-started', player, vehicleInfo);
  }
});

mp.events.add('playerEnterVehicle', (player, vehicle, seat) => {
  if (adminFlyingPlayers.delete(player.id)) {
    player.call('ragerp:admin:fly', [false]);
    message(player, 'Режим fly отключён при посадке в автомобиль.');
  }
  if (seat !== -1) return;
  const vehicleInfo = starterVehicleForEntity(vehicle);
  if (vehicleInfo && !hasVehicleAccess(player, vehicleInfo)) {
    vehicle.engine = false;
  }
});

mp.events.add('ragerp:vehicle:interaction', (player, action, vehicleId) => {
  if (typeof action !== 'string' || !Number.isSafeInteger(vehicleId) ||
      vehicleId < 0 || !characterFor(player) || player.dimension !== 0 ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) ||
      hudNotifications.has(player.id)) {
    return;
  }
  const vehicle = mp.vehicles.at(vehicleId);
  if (!vehicle || vehicle.dimension !== player.dimension ||
      !playerNearVehicle(player, vehicle, 3.5)) {
    message(player, 'Подойди ближе к автомобилю.');
    return;
  }

  if (action === 'trunk') {
    openVehicleTrunk(player, vehicle);
  } else if (action === 'hood') {
    toggleVehicleHood(player, vehicle);
  } else if (action === 'lock') {
    const vehicleInfo = starterVehicleForEntity(vehicle);
    try {
      toggleVehicleLock(player, vehicleInfo);
    } catch (error) {
      console.error('[RageRP vehicle] Could not update vehicle lock:', error);
      message(player, 'Не удалось сохранить состояние замка.');
    }
  } else if (action === 'lockpick') {
    startTheftAttempt(player, vehicle);
  }
});

mp.events.add('ragerp:vehicle-passport:share-to', (player, targetId) => {
  if (player.dimension !== 0 || !characterFor(player)) return;
  if (!Number.isSafeInteger(targetId) || targetId < 0) {
    message(player, 'Не удалось определить игрока для показа ПТС.');
    return;
  }

  const target = findNearbyPassportTargetById(player, targetId);
  if (!target) {
    message(player, 'Игрок должен находиться рядом, не дальше 3 метров.');
    return;
  }
  requestVehiclePassportShare(player, target);
});

mp.events.add('ragerp:player-interaction:identity-request', (player, targetId) => {
  if (openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || hudNotifications.has(player.id)) return;
  const target = findNearbyInteractionTargetById(
    player,
    targetId,
    playerInteractionActionRadius
  );
  if (!target) {
    message(player, 'Игрок должен находиться рядом, не дальше 3 метров.');
    return;
  }
  requestPlayerInteraction(player, target, 'identity', null);
});

mp.events.add('ragerp:player-interaction:cash-request', (player, targetId, amountValue) => {
  if (openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || hudNotifications.has(player.id)) return;
  const target = findNearbyInteractionTargetById(
    player,
    targetId,
    playerInteractionActionRadius
  );
  if (!target) {
    message(player, 'Игрок должен находиться рядом, не дальше 3 метров.');
    return;
  }
  const amount = amountValue;
  if (!Number.isSafeInteger(amount) || amount < 1) {
    message(player, 'Укажи корректную сумму наличных.');
    return;
  }
  requestPlayerInteraction(player, target, 'cash', amount);
});

mp.events.add('ragerp:player-interaction:faction-invite', (player, targetId, scopeValue) => {
  if (openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || hudNotifications.has(player.id)) return;
  const scope = factionScope(scopeValue);
  const target = findNearbyInteractionTargetById(
    player,
    targetId,
    playerInteractionActionRadius
  );
  if (!scope || !target) {
    message(player, 'Выбери корректный тип приглашения и игрока рядом.');
    return;
  }

  const membership = factionEntityForCharacter(characterFor(player), scope);
  if (!membership) {
    message(player, scope === 'faction'
      ? 'Ты не состоишь во фракции.'
      : 'Ты не состоишь в организации.');
    return;
  }
  const now = Date.now();
  const lastAction = factionActionCooldowns.get(player.id) || 0;
  if (now - lastAction < 200) {
    message(player, 'Подожди немного перед следующим приглашением.');
    return;
  }
  factionActionCooldowns.set(player.id, now);

  const inviterStaticId = factionStaticId(player);
  const targetStaticId = factionStaticId(target);
  const result = factionManager.invite(
    scope,
    membership.id,
    inviterStaticId,
    targetStaticId
  );
  if (!result.ok) {
    notifyFactionPlayer(player, result.error);
    return;
  }
  const targetCharacter = characterFor(target);
  const targetName = `${targetCharacter.firstName} ${targetCharacter.lastName}`;
  notifyFactionPlayer(
    player,
    `Приглашение в «${result.entityName}» отправлено игроку ${targetName}.`
  );
  notifyOnlineFactionMember(
    targetStaticId,
    `Тебя пригласили в «${result.entityName}». Прими приглашение в /faction или введи /faction accept ${result.invitation.id}.`
  );
  refreshOpenFactionPanels();
});

function handlePlayerPoliceInteraction(player, action, targetId) {
  const faction = lawEnforcementFactionFor(player);
  if (!faction) {
    message(player, 'Действие доступно только правоохранительным ведомствам.');
    return;
  }
  if (action === 'detain') {
    if (!isPoliceMember(player)) {
      message(player, 'Сопровождение и оформление ареста доступны сотрудникам УВД.');
      return;
    }
    const target = findNearbyInteractionTargetById(player, targetId, 4);
    if (!target) {
      message(player, 'Подойди к игроку на расстояние до 4 метров.');
      return;
    }
    const suspectStaticId = factionStaticId(target);
    handlePoliceCommand(player, [
      policeEscorts.has(suspectStaticId) ? 'arrest' : 'escort',
      suspectStaticId
    ]);
    return;
  }

  if (action !== 'cuffs' && action !== 'search') return;
  const target = findNearbyInteractionTargetById(
    player,
    targetId,
    playerInteractionActionRadius
  );
  if (!target) {
    message(player, 'Игрок должен находиться рядом, не дальше 3 метров.');
    return;
  }
  const now = Date.now();
  const lastAction = policeInteractionCooldowns.get(player.id) || 0;
  if (now - lastAction < 1000) {
    message(player, 'Подожди немного перед следующим действием.');
    return;
  }
  policeInteractionCooldowns.set(player.id, now);

  const targetStaticId = factionStaticId(target);
  const targetCharacter = characterFor(target);
  if (!targetCharacter) return;

  if (action === 'cuffs') {
    const restraint = policeHandcuffs.get(targetStaticId);
    if (restraint) {
      if (restraint.officerStaticId !== factionStaticId(player)) {
        message(player, 'Снять наручники может только сотрудник, который их надел.');
        return;
      }
      releasePoliceHandcuffs(targetStaticId, 'Сотрудник снял с тебя наручники.');
      message(player, `Наручники сняты с ${target.name || 'игрока'}.`);
      return;
    }
    if (policeEscorts.has(targetStaticId) || targetCharacter.policeCustody) {
      message(player, 'Игрок уже задержан сотрудниками УВД.');
      return;
    }
    const targetHealth = Number(target.health);
    if (target === player || target.vehicle ||
        medicalDownedPlayers.has(target.id) ||
        !Number.isFinite(targetHealth) || targetHealth <= 0) {
      message(player, 'Нельзя надеть наручники на этого игрока сейчас.');
      return;
    }
    policeHandcuffs.set(targetStaticId, {
      officerStaticId: factionStaticId(player),
      factionId: faction.id,
      cuffedAt: now
    });
    target.call('ragerp:police:restrained', [true]);
    message(player, `Наручники надеты на ${target.name || 'игрока'}.`);
    message(target, `Сотрудник ${faction.name} надел на тебя наручники.`);
    console.info(`[RageRP police interaction] ${factionStaticId(player)} cuffed ${targetStaticId} (${faction.id}).`);
    return;
  }

  const restrained = policeHandcuffs.has(targetStaticId) ||
    policeEscorts.has(targetStaticId) || Boolean(targetCharacter.policeCustody);
  if (!restrained) {
    message(player, 'Перед обыском игрок должен быть задержан или находиться в наручниках.');
    return;
  }

  const inventory = ensureCharacterInventory(targetCharacter);
  const contents = PlayerInteraction.inventorySummary(
    inventory,
    Inventory.ITEM_DEFINITIONS
  );
  message(player, `Обыск ${target.name || targetStaticId}:`);
  if (!contents.length) {
    message(player, 'Инвентарь пуст.');
  } else {
    contents.forEach((item) => {
      message(player, `${item.name} ×${item.quantity}`);
    });
  }
  message(target, `Сотрудник ${faction.name} провёл обыск. Предметы не изымались.`);
  Admin.recordLog(
    'inventory_search',
    'law_enforcement_search',
    factionStaticId(player),
    targetStaticId,
    `Обыск без изъятия предметов; найдено типов предметов: ${contents.length}.`
  );
}

mp.events.add('ragerp:police:interact', (player, action, targetId) => {
  if (!characterFor(player) || player.dimension !== 0 ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || hudNotifications.has(player.id)) return;
  if (!['detain', 'cuffs', 'search'].includes(action)) {
    message(player, 'Неизвестное полицейское взаимодействие.');
    return;
  }
  handlePlayerPoliceInteraction(player, action, targetId);
});

mp.events.add('ragerp:medical:treat', (player, targetId) => {
  if (!Number.isSafeInteger(targetId) || targetId < 0 ||
      !characterFor(player) || player.dimension !== 0 ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || hudNotifications.has(player.id)) {
    return;
  }

  const cooldownUntil = medicalTreatmentCooldowns.get(player.id) || 0;
  if (Date.now() < cooldownUntil) return;
  medicalTreatmentCooldowns.set(player.id, Date.now() + 1000);

  const nearbyTarget = onlinePhonePlayers().find((entry) =>
    entry.player.id === targetId
  );
  if (!nearbyTarget || nearbyTarget.player === player ||
      nearbyTarget.player.dimension !== player.dimension ||
      distanceSquared(player.position, nearbyTarget.player.position) >
        Medical.TREATMENT_RADIUS * Medical.TREATMENT_RADIUS) {
    message(player, 'Игрок должен находиться рядом, не дальше 3 метров.');
    return;
  }

  const account = getAccount(player);
  const targetAccount = getAccount(nearbyTarget.player);
  const character = account && account.character;
  const targetCharacter = targetAccount && targetAccount.character;
  if (!character || !targetCharacter) return;

  const membership = factionManager.membership(character, 'faction');
  const treatment = Medical.prepareTreatment({
    isMedicalStaff: Boolean(membership && membership.id === 'medical'),
    distanceSquared: distanceSquared(player.position, nearbyTarget.player.position),
    targetHealth: nearbyTarget.player.health,
    inventory: ensureCharacterInventory(character)
  });
  if (treatment.error) {
    const notices = {
      'not-medical-staff': 'Оказывать медицинскую помощь может только сотрудник Минздрава.',
      'target-too-far': 'Игрок должен находиться рядом, не дальше 3 метров.',
      'target-unavailable': 'Нельзя оказать помощь этому игроку.',
      'health-full': 'У игрока нет необходимости в лечении.',
      'no-medkit': 'Для лечения нужна аптечка.'
    };
    message(player, notices[treatment.error] || 'Не удалось оказать медицинскую помощь.');
    return;
  }

  const previousInventory = character.inventory;
  const previousHealth = nearbyTarget.player.health;
  character.inventory = treatment.inventory;
  nearbyTarget.player.health = treatment.healthAfter;
  try {
    saveAccounts();
  } catch (error) {
    character.inventory = previousInventory;
    nearbyTarget.player.health = previousHealth;
    console.error('[RageRP medical] Could not save treatment state:', error);
    message(player, 'Не удалось сохранить лечение; аптечка возвращена.');
    return;
  }

  updateInventoryClient(player);
  updateHud(nearbyTarget.player);
  message(player, `Ты оказал помощь: восстановлено ${treatment.healthRestored} HP.`);
  message(nearbyTarget.player, `${character.firstName} ${character.lastName} оказал тебе помощь.`);
  Admin.recordLog(
    'item_transfer',
    'medical_treatment',
    ensureStaticId(account),
    ensureStaticId(targetAccount),
    `Минздрав: восстановлено ${treatment.healthRestored} HP; использована 1 аптечка.`
  );
});

mp.events.add('ragerp:medical:downed-action', (player, action) => {
  handleMedicalDownedAction(player, action);
});

mp.events.add('ragerp:medical:death', (player) => {
  if (Number(player.health) > 0 || medicalDownedPlayers.has(player.id)) return;
  registerDownedPlayer(player, Date.now());
});

mp.events.add('ragerp:medical:interact', (player, incidentId) => {
  beginMedicalResuscitation(player, incidentId);
});

mp.events.add('ragerp:medical:defib:shock', (player, incidentId) => {
  const operation = medicalOperations.get(player.id);
  if (!operation || operation.incidentId !== incidentId) return;
  handleMedicalDefibrillatorShock(player);
});

mp.events.add('ragerp:medical:defib:cancel', (player, incidentId) => {
  const operation = medicalOperations.get(player.id);
  if (!operation || operation.incidentId !== incidentId) return;
  finishMedicalResuscitation(player, operation, false, 'Реанимация прервана.');
});

function refuelVehicleName(model) {
  const names = {
    blista: 'Dinka Blista',
    bmwm5g90: 'BMW M5 G90',
    ragerp_vaz2106: 'ВАЗ-2106',
    ragerp_vaz2114: 'ВАЗ-2114',
    '2103': 'ВАЗ-2103',
    vaz2114: 'ВАЗ-2114'
  };
  return names[String(model || '').toLowerCase()] || String(model || 'Автомобиль');
}

function refuelStateFor(player, context) {
  if (!player || !context || !context.vehicle || !mp.vehicles.exists(context.vehicle)) {
    return null;
  }
  const record = vehicleFuelRecords.get(context.vehicle);
  const account = record && accounts[record.accountKey];
  const character = account && account.character;
  const station = gasStationManager.stationById(context.stationId);
  if (!record || !character || !station) return null;
  const currentFuelLiters = VehicleFuel.fuelLitersForPercent(record.model, record.fuel);
  const tankCapacityLiters = VehicleFuel.tankCapacityForModel(record.model);
  if (currentFuelLiters === null || !tankCapacityLiters) return null;

  return {
    stationId: station.id,
    stationName: station.name,
    stationStockLiters: station.fuelStockLiters,
    vehicleName: refuelVehicleName(record.model),
    currentFuelLiters,
    tankCapacityLiters,
    maxLiters: VehicleFuel.maxRefillLiters(
      record.model,
      record.fuel,
      station.fuelStockLiters
    ),
    pricePerLiter: GasStations.FUEL_PRICE_PER_LITER,
    player: {
      cash: Number(character.cash) || 0,
      bank: Number(character.bank) || 0
    }
  };
}

mp.events.add('ragerp:vehicle:service', (player) => {
  if (!characterFor(player) || player.dimension !== 0 ||
      openPhones.has(player.id) || openInventories.has(player.id) ||
      openMarketplaces.has(player.id) ||
      openDealerships.has(player.id) || openFactionPanels.has(player.id) ||
      openBusinesses.has(player.id) || openRefuelMenus.has(player.id)) return;

  const now = Date.now();
  const lastAttempt = vehicleRefuelCooldowns.get(player.id) || 0;
  if (now - lastAttempt < 1500) return;
  vehicleRefuelCooldowns.set(player.id, now);

  const vehicle = player.vehicle;
  if (!vehicle) {
    message(player, 'Сядь в автомобиль, чтобы заправиться или помыть его.');
    return;
  }
  if (player.seat !== -1) {
    message(player, 'Обслуживать автомобиль может только водитель.');
    return;
  }
  const record = vehicleFuelRecords.get(vehicle);
  if (!record) {
    message(player, 'Обслуживание доступно только для личных автомобилей и тестового BMW M5.');
    return;
  }
  if (!VehicleFuel.isAccountOwner(sessions.get(player.id), record.accountKey)) {
    message(player, 'Обслуживать этот автомобиль может только его владелец.');
    return;
  }
  if (vehicle.engine === true) {
    message(player, 'Заглуши двигатель перед обслуживанием.');
    return;
  }

  const account = accounts[record.accountKey];
  const character = account && account.character;
  if (!character) return;
  const cash = Number(character.cash);

  const isNearGasStation = VehicleFuel.isNearGasStation(player.position);
  if (VehicleStats.isNearCarWash(player.position) && !isNearGasStation) {
    if (record.stats.dirtLevel <= 0) {
      message(player, 'Автомобиль уже чистый.');
      return;
    }
    const quote = VehicleStats.washQuote(cash);
    if (!quote) {
      message(player, 'Не удалось проверить наличные для оплаты мойки.');
      return;
    }
    if (!quote.affordable) {
      message(player, `Недостаточно наличных. Мойка стоит ${formatMoney(quote.cost)}.`);
      return;
    }

    const previousCash = character.cash;
    const previousDirt = record.stats.dirtLevel;
    character.cash = cash - quote.cost;
    VehicleStats.setDirtLevel(record.stats, 0);
    try {
      saveAccounts();
      lastFuelAccountsSaveAt = now;
      vehicleAccountsDirty = false;
    } catch (error) {
      character.cash = previousCash;
      VehicleStats.setDirtLevel(record.stats, previousDirt);
      console.error('[RageRP vehicle] Could not save car wash transaction:', error);
      message(player, 'Мойка отменена: не удалось сохранить оплату. Попробуй позже.');
      return;
    }

    broadcastVehicleDirt(vehicle, record);
    vehicleFuelDisplayStates.delete(player.id);
    sendVehicleFuel(player, vehicle, record);
    message(player, `Автомобиль помыт. Списано ${formatMoney(quote.cost)}.`);
    updateHud(player);
    return;
  }

  if (!isNearGasStation) {
    message(player, 'Подъедь к стандартной АЗС или автомойке GTA V.');
    return;
  }

  const station = gasStationManager.nearestStation(
    player.position,
    VehicleFuel.GAS_STATION_RADIUS_METERS
  );
  if (!station) {
    message(player, 'Не удалось определить эту АЗС.');
    return;
  }
  const context = { stationId: station.id, vehicle };
  const refuelState = refuelStateFor(player, context);
  if (!refuelState) {
    message(player, 'Не удалось загрузить данные заправки.');
    return;
  }
  if (refuelState.maxLiters <= 0) {
    message(player, station.fuelStockLiters <= 0
      ? 'На этой АЗС временно закончилось топливо.'
      : 'Топливный бак уже полон.');
    return;
  }
  openRefuelMenus.set(player.id, context);
  try {
    player.call('ragerp:refuel:open', [JSON.stringify(refuelState)]);
  } catch (error) {
    openRefuelMenus.delete(player.id);
    console.error('[RageRP refuel] Could not open refueling interface:', error);
    message(player, 'Не удалось открыть интерфейс заправки.');
  }
});

mp.events.add('ragerp:refuel:purchase', (player, payload) => {
  const context = openRefuelMenus.get(player.id);
  if (!context || typeof payload !== 'string' || payload.length > 256 ||
      !characterFor(player) || player.dimension !== 0) return;
  const now = Date.now();
  if (now - (refuelPurchaseCooldowns.get(player.id) || 0) < 500) return;
  refuelPurchaseCooldowns.set(player.id, now);

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    player.call('ragerp:refuel:notice', ['Некорректный запрос заправки.']);
    return;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    player.call('ragerp:refuel:notice', ['Некорректный запрос заправки.']);
    return;
  }

  const vehicle = context.vehicle;
  const record = vehicle && mp.vehicles.exists(vehicle)
    ? vehicleFuelRecords.get(vehicle)
    : null;
  const accountKey = sessions.get(player.id);
  const account = accountKey && accounts[accountKey];
  const character = account && account.character;
  const station = gasStationManager.stationById(context.stationId);
  const nearest = gasStationManager.nearestStation(
    player.position,
    VehicleFuel.GAS_STATION_RADIUS_METERS
  );
  if (!record || !character || player.vehicle !== vehicle || player.seat !== -1 ||
      !station || !nearest || nearest.id !== station.id ||
      !VehicleFuel.isAccountOwner(accountKey, record.accountKey) ||
      vehicle.engine === true) {
    openRefuelMenus.delete(player.id);
    player.call('ragerp:refuel:close', []);
    message(player, 'Заправка отменена: автомобиль или АЗС больше не подходят.');
    return;
  }

  const liters = Number(data.liters);
  const currentFuelLiters = VehicleFuel.fuelLitersForPercent(record.model, record.fuel);
  const capacityLiters = VehicleFuel.tankCapacityForModel(record.model);
  const maximumLiters = VehicleFuel.maxRefillLiters(
    record.model,
    record.fuel,
    station.fuelStockLiters
  );
  if (!Number.isSafeInteger(liters) || liters < 1 || liters > maximumLiters ||
      currentFuelLiters === null || !capacityLiters) {
    player.call('ragerp:refuel:notice', ['Выбранный объём превышает свободное место в баке или запас АЗС.']);
    const updatedState = refuelStateFor(player, context);
    if (updatedState) {
      player.call('ragerp:refuel:state', [JSON.stringify(updatedState)]);
    }
    return;
  }

  let result;
  try {
    result = gasStationManager.sellFuel(
      station.id,
      ensureStaticId(account),
      character,
      data.paymentMethod,
      liters,
      currentFuelLiters,
      (newFuelLiters) => {
        const fuelPercent = VehicleFuel.percentForFuelLiters(record.model, newFuelLiters);
        if (fuelPercent === null) return null;
        const updatedFuel = VehicleFuel.setFuelForAccount(
          account,
          record.model,
          fuelPercent,
          record.vehicleId
        );
        if (updatedFuel !== null) record.fuel = updatedFuel;
        return updatedFuel;
      }
    );
  } catch (error) {
    console.error('[RageRP refuel] Fuel purchase failed:', error);
    player.call('ragerp:refuel:notice', ['Заправка отменена: не удалось сохранить операцию.']);
    return;
  }
  if (result.error) {
    player.call('ragerp:refuel:notice', [businessActionMessage(result.error)]);
    const updatedState = refuelStateFor(player, context);
    if (updatedState) {
      player.call('ragerp:refuel:state', [JSON.stringify(updatedState)]);
    }
    return;
  }

  lastFuelAccountsSaveAt = now;
  vehicleAccountsDirty = false;
  vehicleFuelDisplayStates.delete(player.id);
  sendVehicleFuel(player, vehicle, record);
  updateHud(player);
  refreshOpenGasStationPanels(station.id);
  const updatedState = refuelStateFor(player, context);
  if (updatedState) {
    player.call('ragerp:refuel:state', [JSON.stringify(updatedState)]);
  }
  player.call('ragerp:refuel:notice', [
    `Заправлено ${result.liters} л. Списано ${formatMoney(result.total)}.`
  ]);
});

mp.events.add('ragerp:refuel:close', (player) => {
  openRefuelMenus.delete(player.id);
  refuelPurchaseCooldowns.delete(player.id);
});

mp.events.add('ragerp:vehicle:stats:request', (player, vehicleIdValue) => {
  const vehicleId = Number(vehicleIdValue);
  if (!Number.isInteger(vehicleId)) return;
  const now = Date.now();
  let playerRequests = vehicleStatsRequestCooldowns.get(player.id);
  if (!playerRequests) {
    playerRequests = new Map();
    vehicleStatsRequestCooldowns.set(player.id, playerRequests);
  }
  const lastRequest = playerRequests.get(vehicleId) || 0;
  if (now - lastRequest < 500) return;
  playerRequests.set(vehicleId, now);
  trackedFuelVehicles.forEach((record, vehicle) => {
    if (Number(vehicle.id) !== vehicleId ||
        !mp.vehicles.exists(vehicle) || player.dimension !== vehicle.dimension) return;
    const distance = VehicleStats.distanceMeters(player.position, vehicle.position);
    if (distance === null || distance > 250) return;
    player.call('ragerp:vehicle:dirt:update', [vehicle.id, record.stats.dirtLevel]);
  });
});

mp.events.add('ragerp:vehicle:signals:set', (player, signal) => {
  if (typeof signal !== 'string' ||
      !['left', 'right', 'hazards'].includes(signal) ||
      !characterFor(player) || player.dimension !== 0) return;
  const vehicle = player.vehicle;
  if (!vehicle || player.seat !== -1) return;
  const record = vehicleFuelRecords.get(vehicle);
  if (!record) return;
  const now = Date.now();
  const lastSignalChange = vehicleSignalCooldowns.get(player.id) || 0;
  if (now - lastSignalChange < 250) return;
  vehicleSignalCooldowns.set(player.id, now);

  if (signal === 'hazards') {
    const enabled = !record.signals.hazards;
    record.signals = { left: false, right: false, hazards: enabled };
  } else {
    const enabled = !record.signals[signal] || record.signals.hazards;
    record.signals = {
      left: signal === 'left' && enabled,
      right: signal === 'right' && enabled,
      hazards: false
    };
  }
  broadcastVehicleSignals(vehicle, record);
});

mp.events.add('ragerp:phone:action', (player, action, payload) => {
  if (!openPhones.has(player.id) || typeof action !== 'string' ||
      typeof payload !== 'string' || payload.length > 4096 ||
      player.dimension !== 0 || !characterFor(player)) {
    return;
  }

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    phoneNotice(player, 'Не удалось прочитать запрос телефона.');
    return;
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    phoneNotice(player, 'Некорректный запрос телефона.');
    return;
  }

  const account = getAccount(player);
  const character = account.character;

  if (handleCourierJobAction(player, action, data)) return;
  if (handleJobActivityAction(player, action, data)) return;

  if (action === 'refresh') {
    updatePhone(player, phoneStateFor(player));
    return;
  }

  if (action === 'vehicle-passport:targets') {
    updatePhone(player, {
      vehiclePassportTargets: nearbyVehiclePassportTargets(player),
      vehiclePassportTargetsLoading: false
    });
    return;
  }

  if (action === 'vehicle-passport:share') {
    const targetStaticId = String(data.targetStaticId || '').trim();
    if (!/^\d{3}-\d{3}$/.test(targetStaticId)) {
      phoneNotice(player, 'Выбери игрока из списка рядом.');
      return;
    }

    const target = findNearbyPassportTarget(player, targetStaticId);
    if (!target) {
      phoneNotice(player, 'Игрок должен находиться рядом, не дальше 3 метров.');
      updatePhone(player, { vehiclePassportTargets: nearbyVehiclePassportTargets(player) });
      return;
    }
    requestVehiclePassportShare(player, target);
    return;
  }

  if (action === 'vehicle-passport:answer') {
    const request = vehiclePassportShareRequests.get(player.id);
    const requestId = String(data.requestId || '');
    if (!request || request.requestId !== requestId || typeof data.accepted !== 'boolean') {
      phoneNotice(player, 'Запрос на просмотр ПТС уже недействителен.');
      return;
    }
    if (!data.accepted) {
      clearVehiclePassportShare(
        player.id,
        null,
        `${request.targetName} отказался от просмотра ПТС.`
      );
      return;
    }

    if (!mp.players.exists(request.sender) ||
        !findNearbyPassportTarget(request.sender, ensureStaticId(account))) {
      clearVehiclePassportShare(
        player.id,
        'Игрок, показывающий ПТС, уже не рядом.',
        'Показ ПТС отменён: игрок отошёл слишком далеко или вышел.'
      );
      return;
    }

    clearTimeout(request.timeout);
    vehiclePassportShareRequests.delete(player.id);
    player.call('ragerp:phone:passport:request', [JSON.stringify(null)]);
    updatePhone(player, {
      vehiclePassportDisplay: request.passport
    });
    vehiclePassportShareNotice(request.sender, `${request.targetName} открыл ваш ПТС.`);
    return;
  }

  if (action === 'player-interaction:answer') {
    if (typeof data.requestId !== 'string' || data.requestId.length > 64) {
      phoneNotice(player, 'Некорректный запрос взаимодействия.');
      return;
    }
    answerPlayerInteractionRequest(player, data.requestId, data.accepted);
    return;
  }

  if (action === 'phone-call') {
    startPhoneCall(player, data.targetId);
    return;
  }

  if (action === 'starter-vehicle') {
    try {
      summonStarterVehicle(player);
    } catch (error) {
      console.error('[RageRP] Starter vehicle summon failed:', error);
      phoneNotice(player, 'Не удалось вызвать автомобиль. Попробуй позже.');
    }
    return;
  }

  if (action === 'owned-vehicle') {
    try {
      summonPurchasedVehicle(player, String(data.vehicleId || ''));
    } catch (error) {
      console.error('[RageRP] Purchased vehicle summon failed:', error);
      phoneNotice(player, 'Не удалось вызвать автомобиль. Попробуй позже.');
    }
    return;
  }

  if (action === 'vehicle-key:grant' || action === 'vehicle-key:revoke') {
    const targetStaticId = String(data.staticId || '').trim();
    if (!VehicleAccess.STATIC_ID_PATTERN.test(targetStaticId)) {
      phoneNotice(player, 'Укажи корректный статик ID получателя.');
      return;
    }

    const target = accountByStaticId(targetStaticId);
    if (!target || !target.account.character) {
      phoneNotice(player, 'Персонаж с таким статик ID не найден.');
      return;
    }

    const ownerStaticId = ensureStaticId(account);
    const vehicleId = data.vehicleId === undefined
      ? ''
      : String(data.vehicleId).trim();
    if (vehicleId && !VehicleAccess.VEHICLE_ID_PATTERN.test(vehicleId)) {
      phoneNotice(player, 'Не удалось определить личный автомобиль.');
      return;
    }
    const vehicle = vehicleId
      ? purchasedVehicleById(account, vehicleId)
      : ensureStarterVehicle(account);
    if (!vehicle) {
      phoneNotice(player, 'Этот автомобиль не найден в твоём гараже.');
      return;
    }
    const result = action === 'vehicle-key:grant'
      ? VehicleAccess.grantKey(vehicle, ownerStaticId, targetStaticId)
      : VehicleAccess.revokeKey(vehicle, targetStaticId);
    if (result.error) {
      phoneNotice(player, result.error === 'already-granted'
        ? 'У этого игрока уже есть ключ.'
        : result.error === 'not-granted'
          ? 'У этого игрока нет ключа.'
          : result.error === 'owner-already-has-key'
            ? 'Владелец уже имеет ключ.'
            : 'Не удалось изменить доступ к автомобилю.');
      return;
    }

    try {
      persistVehicleRecord(account, result.vehicle);
    } catch (error) {
      console.error('[RageRP vehicle] Could not save key access:', error);
      phoneNotice(player, 'Не удалось сохранить доступ к автомобилю.');
      return;
    }

    const onlineTarget = onlinePhonePlayers().find((person) =>
      person.staticId === targetStaticId
    );
    if (onlineTarget) {
      if (action === 'vehicle-key:revoke') {
        const starterVehicle = ensureStarterVehicle(account);
        const spawnedPurchased = spawnedPurchasedVehicles.get(vehicle.vehicleId);
        const spawnedVehicle = starterVehicle.vehicleId === vehicle.vehicleId
          ? spawnedStarterVehicles.get(sessions.get(player.id))
          : spawnedPurchased && spawnedPurchased.entity;
        if (spawnedVehicle && onlineTarget.player.vehicle === spawnedVehicle) {
          spawnedVehicle.engine = false;
        }
        const trunkSession = openVehicleTrunks.get(onlineTarget.player.id);
        if (trunkSession && trunkSession.vehicleId === vehicle.vehicleId) {
          closeVehicleTrunk(onlineTarget.player);
          openInventories.delete(onlineTarget.player.id);
          onlineTarget.player.call('ragerp:inventory:close');
        }
        message(onlineTarget.player, 'Доступ к автомобилю отозван владельцем.');
      } else {
        message(onlineTarget.player,
          `Владелец выдал тебе ключ от автомобиля ${vehicle.name || vehicle.plate}.`);
      }
    }

    const ownedVehicles = purchasedVehicleStatesFor(player);
    updatePhone(player, {
      starterVehicle: starterVehicleState(player),
      vehicleKeys: vehicleKeysFor(player),
      ownedVehicles,
      numbers: phoneNumbersFor(starterVehicleState(player), ownedVehicles)
    });
    phoneNotice(player, action === 'vehicle-key:grant'
      ? `Ключ выдан игроку ${targetStaticId}.`
      : `Ключ игрока ${targetStaticId} отозван.`);
    return;
  }

  if (action === 'gps-location') {
    const destinations = {
      city_hall: { x: -545.25, y: -204.34 },
      hospital: { x: 298.4, y: -584.8 },
      police: { x: 425.1, y: -979.5 },
      bank: { x: 150.0, y: -1040.0 },
      spawn: { x: spawnPoint.x, y: spawnPoint.y }
    };
    const destination = destinations[data.key];
    if (!destination) {
      phoneNotice(player, 'Эта точка не найдена.');
      return;
    }
    player.call('ragerp:phone:waypoint', [JSON.stringify(destination)]);
    return;
  }

  if (action === 'gps-player') {
    const staticId = String(data.staticId || '');
    const target = onlinePhonePlayers().find((person) => person.staticId === staticId);
    if (!target || target.player === player) {
      phoneNotice(player, 'Игрок не найден в городе.');
      return;
    }
    player.call('ragerp:phone:waypoint', [JSON.stringify({ x: target.x, y: target.y })]);
    phoneNotice(player, `Маршрут к игроку ${target.name} отмечен на GPS.`);
    return;
  }

  if (action === 'fine:pay') {
    const fineId = typeof data.fineId === 'string' ? data.fineId : '';
    if (!/^[a-f0-9]{24}$/i.test(fineId)) {
      phoneNotice(player, 'Не удалось определить штраф.');
      return;
    }

    let result;
    try {
      result = mchsManager.payFine(
        fineId,
        ensureStaticId(account),
        character,
        saveAccounts
      );
    } catch (error) {
      console.error('[RageRP MCHS] Could not save fine payment:', error);
      phoneNotice(
        player,
        error.rollbackError
          ? 'Сбой при сохранении оплаты и отката. Проверь баланс и сообщи администратору.'
          : 'Не удалось сохранить оплату штрафа. Попробуй позже.'
      );
      updatePhone(player, {
        bank: character.bank,
        fines: mchsManager.finesFor(ensureStaticId(account))
      });
      return;
    }

    const fineErrors = {
      'fine-not-found': 'Штраф не найден или выписан другому персонажу.',
      'fine-already-paid': 'Этот штраф уже оплачен.',
      'insufficient-funds': 'На банковском счёте недостаточно средств.',
      'invalid-balance': 'Не удалось проверить баланс. Сообщи администратору.',
      'invalid-request': 'Не удалось выполнить оплату штрафа.'
    };
    if (result.error) {
      phoneNotice(player, fineErrors[result.error] || 'Не удалось выполнить оплату штрафа.');
      updatePhone(player, {
        bank: character.bank,
        fines: mchsManager.finesFor(ensureStaticId(account))
      });
      return;
    }

    updateHud(player);
    updatePhone(player, {
      bank: character.bank,
      fines: mchsManager.finesFor(ensureStaticId(account)),
      notice: `Штраф ${formatMoney(result.fine.amount)} оплачен.`
    });
    return;
  }

  if (action === 'bank') {
    const amount = parseAmount(data.amount);
    if (amount === null) {
      phoneNotice(player, 'Укажи сумму от 1 до 1 000 000 ₽.');
      return;
    }

    if (data.operation === 'deposit') {
      if (character.cash < amount) {
        phoneNotice(player, 'Недостаточно наличных.');
        return;
      }
      character.cash -= amount;
      character.bank += amount;
    } else if (data.operation === 'withdraw') {
      if (character.bank < amount) {
        phoneNotice(player, 'Недостаточно средств на счёте.');
        return;
      }
      character.bank -= amount;
      character.cash += amount;
    } else if (data.operation === 'transfer') {
      const targetId = String(data.targetId || '');
      const target = /^\d{3}-\d{3}$/.test(targetId) ? accountByStaticId(targetId) : null;
      if (!target || !target.account.character || target.account === account) {
        phoneNotice(player, 'Получатель не найден или указан некорректно.');
        return;
      }
      if (character.bank < amount) {
        phoneNotice(player, 'Недостаточно средств на счёте.');
        return;
      }
      character.bank -= amount;
      target.account.character.bank = (Number(target.account.character.bank) || 0) + amount;
      const receiver = playerByAccountKey(target.key);
      if (receiver) {
        updateHud(receiver);
        updatePhone(receiver, {
          cash: Number(target.account.character.cash) || 0,
          bank: target.account.character.bank
        });
        phoneNotice(receiver, `На счёт поступило ${formatMoney(amount)} от ${character.firstName} ${character.lastName}.`);
      }
    } else {
      phoneNotice(player, 'Выбери корректную банковскую операцию.');
      return;
    }

    saveAccounts();
    updateHud(player);
    updatePhone(player, {
      cash: character.cash,
      bank: character.bank,
      notice: `Операция выполнена. Баланс счёта: ${formatMoney(character.bank)}.`
    });
    return;
  }

  if (action === 'message') {
    const targetId = String(data.targetId || '');
    const body = typeof data.body === 'string'
      ? data.body.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
      : '';
    if (!/^\d{3}-\d{3}$/.test(targetId) || !body || body.length > 300) {
      phoneNotice(player, 'Укажи контакт и сообщение длиной до 300 символов.');
      return;
    }
    const lastSent = phoneMessageCooldowns.get(player.id) || 0;
    if (Date.now() - lastSent < 1500) {
      phoneNotice(player, 'Подожди немного перед отправкой следующего SMS.');
      return;
    }

    const target = accountByStaticId(targetId);
    if (!target || !target.account.character || target.account === account) {
      phoneNotice(player, 'Получатель не найден.');
      return;
    }

    phoneMessageCooldowns.set(player.id, Date.now());
    const entry = {
      fromId: account.staticId,
      toId: targetId,
      fromName: `${character.firstName} ${character.lastName}`,
      toName: `${target.account.character.firstName} ${target.account.character.lastName}`,
      body,
      at: Date.now()
    };
    if (!Array.isArray(account.messages)) account.messages = [];
    if (!Array.isArray(target.account.messages)) target.account.messages = [];
    account.messages.push(entry);
    target.account.messages.push(entry);
    account.messages = account.messages.slice(-100);
    target.account.messages = target.account.messages.slice(-100);
    saveAccounts();

    updatePhone(player, {
      messages: account.messages,
      notice: `SMS отправлено: ${entry.toName}.`
    });
    const recipient = playerByAccountKey(target.key);
    if (recipient) {
      updatePhone(recipient, { messages: target.account.messages });
      phoneNotice(recipient, `Новое SMS от ${entry.fromName}.`);
    }
    return;
  }

  if (action === 'ad') {
    const text = typeof data.text === 'string'
      ? data.text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
      : '';
    if (!text || text.length > 180) {
      phoneNotice(player, 'Объявление должно содержать от 1 до 180 символов.');
      return;
    }
    const lastPosted = phoneAdCooldowns.get(player.id) || 0;
    if (Date.now() - lastPosted < 10000) {
      phoneNotice(player, 'Подожди перед публикацией следующего объявления.');
      return;
    }

    phoneAdCooldowns.set(player.id, Date.now());
    phoneAds.push({
      authorId: account.staticId,
      authorName: `${character.firstName} ${character.lastName}`,
      text,
      createdAt: Date.now()
    });
    if (phoneAds.length > 30) phoneAds.shift();
    updateOpenPhones({ ads: phoneAds.slice(-30) });
    mp.players.forEach((target) => phoneNotice(target, `Новое объявление от ${character.firstName} ${character.lastName}.`));
    return;
  }

  if (action === 'taxi-request') {
    const lastRequest = taxiRequestCooldowns.get(player.id) || 0;
    if (Date.now() - lastRequest < 15000) {
      phoneNotice(player, 'Подожди перед созданием нового вызова такси.');
      return;
    }
    const activeRequest = taxiCalls.find((call) =>
      call.requesterId === account.staticId && call.status === 'open'
    );
    if (activeRequest) {
      phoneNotice(player, 'У тебя уже есть активный вызов такси.');
      return;
    }

    taxiRequestCooldowns.set(player.id, Date.now());
    taxiCalls.push({
      id: `${Date.now()}-${++taxiCallSequence}`,
      requesterId: account.staticId,
      requesterName: `${character.firstName} ${character.lastName}`,
      x: Number(player.position.x),
      y: Number(player.position.y),
      status: 'open',
      driverId: '',
      driverName: '',
      createdAt: Date.now()
    });
    if (taxiCalls.length > 20) taxiCalls.shift();
    broadcastTaxiCalls(`Новый вызов такси от ${character.firstName} ${character.lastName}.`);
    return;
  }

  if (action === 'taxi-accept') {
    const taxiCall = taxiCalls.find((call) => call.id === String(data.id || ''));
    if (!taxiCall || taxiCall.status !== 'open' || taxiCall.requesterId === account.staticId) {
      phoneNotice(player, 'Этот вызов уже принят или недоступен.');
      return;
    }
    taxiCall.status = 'accepted';
    taxiCall.driverId = account.staticId;
    taxiCall.driverName = `${character.firstName} ${character.lastName}`;
    taxiCall.acceptedAt = Date.now();
    broadcastTaxiCalls(`${taxiCall.driverName} принял вызов такси.`);
    player.call('ragerp:phone:waypoint', [JSON.stringify({ x: taxiCall.x, y: taxiCall.y })]);
    return;
  }

  phoneNotice(player, 'В этом приложении такой команды нет.');
});

mp.events.add('ragerp:registration:preview', (player, payload) => {
  if (typeof payload !== 'string' || payload.length > 8192) return;
  const account = getAccount(player);
  if (account.character ||
      player.dimension !== registrationDimensionOffset + Number(player.id || 0)) {
    return;
  }

  const lastUpdate = previewUpdates.get(player.id) || 0;
  if (Date.now() - lastUpdate < 75) return;
  previewUpdates.set(player.id, Date.now());

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    return;
  }

  const appearance = normalizeAppearance(data);
  if (!appearance) return;

  const previousGender = previewGenders.get(player.id);
  applyAppearance(player, appearance);
  previewGenders.set(player.id, appearance.gender);
  if (previousGender !== appearance.gender) {
    player.call('ragerp:registration:refresh-drawables');
  }
});

mp.events.add('ragerp:registration:rotate', (player, direction) => {
  const step = Number(direction);
  if ((step !== -1 && step !== 1) ||
      player.dimension !== registrationDimensionOffset + Number(player.id || 0) ||
      characterFor(player)) {
    return;
  }

  const lastUpdate = rotationUpdates.get(player.id) || 0;
  if (Date.now() - lastUpdate < 100) return;
  rotationUpdates.set(player.id, Date.now());

  const currentHeading = Number.isFinite(player.heading) ? player.heading : 180;
  player.heading = (currentHeading + step * 12 + 360) % 360;
});

mp.events.add('ragerp:registration:submit', (player, payload) => {
  if (player.dimension !== registrationDimensionOffset + Number(player.id || 0)) {
    player.call('ragerp:registration:feedback', ['Сессия создания персонажа завершена. Перезайди на сервер.']);
    return;
  }

  if (typeof payload !== 'string' || payload.length > 1024) {
    player.call('ragerp:registration:feedback', ['Форма отправлена некорректно. Попробуй ещё раз.']);
    return;
  }

  let data;
  try {
    data = JSON.parse(payload);
  } catch (error) {
    player.call('ragerp:registration:feedback', ['Не удалось прочитать данные формы. Попробуй ещё раз.']);
    return;
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    player.call('ragerp:registration:feedback', ['Проверь заполнение формы и попробуй ещё раз.']);
    return;
  }

  try {
    const error = createCharacter(player, data.firstName, data.lastName, data.age, data.appearance);
    if (error) {
      player.call('ragerp:registration:feedback', [error]);
      return;
    }

    player.call('ragerp:registration:success');
  } catch (error) {
    console.error('[RageRP] Registration failed:', error);
    player.call('ragerp:registration:feedback', ['Не удалось сохранить персонажа. Попробуй позже.']);
  }
});

mp.events.add('playerCommand', (player, command) => {
  try {
    handleCommand(player, command);
  } catch (error) {
    console.error('[RageRP] Command failed:', error);
    message(player, 'Команда не выполнена из-за внутренней ошибки. Попробуй позже.');
  }
});

mp.events.add('playerWeaponShot', (player, targetPosition, targetEntity) => {
  recordAgencyRangeShot(player, targetPosition, targetEntity);
});

mp.events.add('ragerp:hud:answer', (player, notificationId, accepted) => {
  const notification = hudNotifications.get(player.id);
  if (!notification || notification.id !== String(notificationId) ||
      typeof accepted !== 'boolean') {
    return;
  }

  hudNotifications.delete(player.id);
  if (notification.responseEvent) {
    mp.events.call(notification.responseEvent, player, accepted);
  }
});

mp.events.add('ragerp:hud:demo-response', (player, accepted) => {
  if (typeof accepted !== 'boolean') return;
  message(player, accepted
    ? 'Демо-уведомление принято.'
    : 'Демо-уведомление отклонено.');
});

mp.events.add('ragerp:admin:request-open', (player) => {
  openAdminMenu(player);
});

mp.events.add('ragerp:admin:close', (player) => {
  if (!adminIsAuthorized(player)) return;
  const account = getAccount(player);
  Admin.recordLog('admin_online', 'admin_menu_close', ensureStaticId(account), null,
    'Админ-меню закрыто.');
});

mp.events.add('ragerp:admin:logs', (player, payload) => {
  if (!adminIsAuthorized(player)) return;
  let request = null;
  try {
    request = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch (error) {
    return;
  }
  if (!request || typeof request !== 'object') return;
  const category = typeof request.category === 'string' ? request.category : null;
  const search = typeof request.search === 'string' ? request.search.slice(0, 100) : '';
  player.call('ragerp:admin:logs-response', [JSON.stringify({
    category,
    logs: Admin.getLogs(category, search, 250),
    players: adminPlayerSnapshot()
  })]);
});

mp.events.add('ragerp:admin:action', (player, payload) => {
  if (!adminIsAuthorized(player)) return;
  let request = null;
  try {
    request = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch (error) {
    message(player, 'Некорректная команда админ-меню.');
    return;
  }
  if (!request || typeof request !== 'object' || typeof request.action !== 'string') return;

  const issuerAccount = getAccount(player);
  const issuerStaticId = ensureStaticId(issuerAccount);
  const targetStaticId = typeof request.targetStaticId === 'string'
    ? request.targetStaticId
    : '';
  const target = targetStaticId ? findOnlinePlayerByStaticId(targetStaticId) : null;

  switch (request.action) {
    case 'spawn_test_vehicle':
      spawnAdminTestVehicle(player, request.modelId);
      break;

    case 'delete_test_vehicle':
      deleteAdminTestVehicle(player, request.ownerStaticId);
      break;

    case 'spectate':
    case 'teleport':
      if (!target) {
        message(player, 'Игрок не найден в сети.');
        return;
      }
      player.position = new mp.Vector3(target.x, target.y, target.z);
      if (request.action === 'spectate') {
        player.freezePosition(true);
        adminFrozenPlayers.set(player.id, true);
      }
      Admin.recordLog('admin_online', request.action, issuerStaticId, targetStaticId,
        request.action === 'spectate'
          ? 'Администратор переместился к игроку для наблюдения.'
          : 'Администратор телепортировался к игроку.');
      message(player, request.action === 'spectate'
        ? `Режим наблюдения: ${target.name}.`
        : `Телепорт к ${target.name}.`);
      break;

    case 'freeze':
      if (!target) {
        message(player, 'Игрок не найден в сети.');
        return;
      }
      const frozen = adminFrozenPlayers.get(target.player.id) !== true;
      adminFrozenPlayers.set(target.player.id, frozen);
      target.player.freezePosition(frozen);
      Admin.recordLog('admin_online', frozen ? 'freeze' : 'unfreeze',
        issuerStaticId, targetStaticId, frozen ? 'Игрок заморожен.' : 'Игрок разморожен.');
      message(player, frozen ? `${target.name} заморожен.` : `${target.name} разморожен.`);
      break;

    case 'warn':
      if (!target) {
        message(player, 'Игрок не найден в сети.');
        return;
      }
      const warnReason = String(request.reason || 'Предупреждение администратора').slice(0, 500);
      sendHudNotification(target.player, {
        title: 'Предупреждение',
        message: warnReason,
        acceptLabel: 'Понятно',
        declineLabel: 'Закрыть'
      });
      Admin.recordLog('appeals', 'warn', issuerStaticId, targetStaticId, warnReason);
      break;

    case 'kick':
      if (!target) {
        message(player, 'Игрок не найден в сети.');
        return;
      }
      const kickReason = String(request.reason || 'Кик администратором').slice(0, 500);
      Admin.recordLog('auth_logs', 'kick', issuerStaticId, targetStaticId, kickReason);
      target.player.kick(kickReason);
      break;

    case 'ban':
      if (!/^\d{3}-\d{3}$/.test(targetStaticId)) {
        message(player, 'Укажи корректный статик ID для бана.');
        return;
      }
      const banReason = String(request.reason || 'Блокировка администратором').slice(0, 500);
      const durationDays = Number(request.durationDays);
      const banResult = Admin.addBan(targetStaticId, banReason, issuerStaticId,
        Number.isFinite(durationDays) ? durationDays : 7);
      if (!banResult.ok) {
        message(player, 'Не удалось сохранить блокировку.');
        return;
      }
      Admin.recordLog('auth_logs', 'ban', issuerStaticId, targetStaticId, banReason);
      if (target) target.player.kick(banReason);
      message(player, `Игрок ${targetStaticId} заблокирован.`);
      break;

    case 'unban':
      if (!/^\d{3}-\d{3}$/.test(targetStaticId)) {
        message(player, 'Укажи корректный статик ID.');
        return;
      }
      Admin.removeBan(targetStaticId);
      Admin.recordLog('auth_logs', 'unban', issuerStaticId, targetStaticId,
        'Администратор снял блокировку.');
      message(player, `Блокировка ${targetStaticId} снята.`);
      break;

    case 'give_money':
      if (!target) {
        message(player, 'Игрок не найден в сети.');
        return;
      }
      const amount = Number(request.amount);
      if (!Number.isInteger(amount) || amount < 1 || amount > 10000000) {
        message(player, 'Сумма должна быть от 1 до 10 000 000 ₽.');
        return;
      }
      const targetAccount = getAccount(target.player);
      if (!targetAccount.character) {
        message(player, 'У игрока нет созданного персонажа.');
        return;
      }
      targetAccount.character.cash += amount;
      saveAccounts();
      updateHud(target.player);
      Admin.recordLog('item_transfer', 'give_money', issuerStaticId, targetStaticId,
        `Выдано наличных: ${amount} ₽.`);
      message(player, `Игроку ${target.name} выдано ${amount} ₽.`);
      break;

    case 'give_item':
      if (!target) {
        message(player, 'Игрок не найден в сети.');
        return;
      }
      const itemId = String(request.itemId || '');
      const quantity = Number(request.quantity);
      if (!Inventory.ITEM_DEFINITIONS[itemId] ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
        message(player, 'Некорректный предмет или количество.');
        return;
      }
      const targetAccountWithInventory = getAccount(target.player);
      if (!targetAccountWithInventory.character) {
        message(player, 'У игрока нет созданного персонажа.');
        return;
      }
      const inventory = ensureCharacterInventory(targetAccountWithInventory.character);
      const result = Inventory.addItems(inventory, itemId, quantity);
      if (result.error) {
        message(player, 'Предмет не помещается в инвентарь.');
        return;
      }
      targetAccountWithInventory.character.inventory = result.inventory;
      saveAccounts();
      if (openInventories.has(target.player.id)) {
        target.player.call('ragerp:inventory:update',
          [JSON.stringify(inventoryStateFor(target.player))]);
      }
      Admin.recordLog('universal_inventory', 'give_item', issuerStaticId, targetStaticId,
        `Выдано предметов: ${itemId} × ${quantity}.`);
      message(player, `${target.name}: выдано ${itemId} × ${quantity}.`);
      break;

    case 'player_info':
      if (!target) {
        message(player, 'Игрок не найден в сети.');
        return;
      }
      const targetAccountInfo = getAccount(target.player);
      player.call('ragerp:admin:player-info', [JSON.stringify({
        staticId: target.staticId,
        name: target.name,
        faction: targetAccountInfo.character && targetAccountInfo.character.faction
          ? targetAccountInfo.character.faction
          : 'Без фракции',
        cash: targetAccountInfo.character ? targetAccountInfo.character.cash : 0,
        bank: targetAccountInfo.character ? targetAccountInfo.character.bank : 0,
        dimension: target.player.dimension,
        position: { x: target.x, y: target.y, z: target.z },
        ban: Admin.getBan(target.staticId)
      })]);
      Admin.recordLog('inventory_search', 'player_info', issuerStaticId, targetStaticId,
        'Просмотрена информация о игроке.');
      break;

    default:
      message(player, 'Неизвестное админ-действие.');
  }
});

mp.events.add('playerDeath', (player) => {
  const account = getAccount(player);
  if (account) {
    const staticId = ensureStaticId(account);
    cleanupPoliceEscortsForPlayer(staticId);
    Array.from(playerInteractionRequests.entries()).forEach(([targetId, request]) => {
      if (request.senderStaticId !== staticId &&
          request.targetStaticId !== staticId) return;
      clearPlayerInteractionRequest(
        targetId,
        request.senderStaticId === staticId
          ? 'Запрос отменён: отправитель погиб.'
          : null,
        request.targetStaticId === staticId
          ? 'Запрос отменён: получатель погиб.'
          : null
      );
    });
  }
  if (housingSessions.has(player.id)) {
    exitHousing(player, 'Ты покинул квартиру после смерти.');
  }
  if (adminFlyingPlayers.delete(player.id)) {
    player.call('ragerp:admin:fly', [false]);
  }
  if (!account || !account.character || player.dimension !== 0 ||
      !isValidPosition(player.position)) {
    return;
  }
  if (medicalDownedPlayers.has(player.id)) {
    if (medicalAdrenalineAttempts.has(player.id)) {
      medicalAdrenalineAttempts.delete(player.id);
      const state = medicalDownedPlayers.get(player.id);
      updateMedicalDownedScreen(
        player,
        state.incidentId ? 'waiting' : 'downed',
        'Укол прерван: персонаж погиб. Адреналин израсходован.'
      );
    }
    return;
  }

  registerDownedPlayer(player, Date.now());
});

mp.events.add('playerQuit', (player) => {
  const disconnectAt = Date.now();
  const playtimeUpdated = checkpointPlayerPlaytime(player, disconnectAt);
  const uniformCheckpoint = checkpointFactionUniformOnDisconnect(player, disconnectAt);
  let policeStateChanged = false;
  courierRoutes.delete(player.id);
  courierActionCooldowns.delete(player.id);
  courierApplications.delete(player.id);
  workApplications.delete(player.id);
  workRoutes.delete(player.id);
  destroyWorkVehicle(player.id);
  workActionCooldowns.delete(player.id);
  courierOfficeVisits.delete(player.id);
  truckerApplications.delete(player.id);
  truckerDepotVisits.delete(player.id);
  fuelTruckerCooldowns.delete(player.id);
  const activeFuelTruckerRoute = fuelTruckerRoutes.get(player.id);
  if (activeFuelTruckerRoute) {
    try {
      gasStationManager.releaseOrder(
        activeFuelTruckerRoute.orderId,
        activeFuelTruckerRoute.driverStaticId
      );
    } catch (error) {
      console.error('[RageRP trucker] Could not release the disconnected driver order:', error);
    }
    destroyFuelTruckerVehicle(activeFuelTruckerRoute);
    fuelTruckerRoutes.delete(player.id);
  }
  const adminTestVehicle = adminTestVehicles.get(player.id);
  if (adminTestVehicle && mp.vehicles.exists(adminTestVehicle)) {
    adminTestVehicle.destroy();
    unregisterVehicleFuel(adminTestVehicle);
  }
  adminTestVehicles.delete(player.id);
  adminTestVehicleDetails.delete(player.id);
  broadcastAdminVehicleState();
  adminFlyingPlayers.delete(player.id);
  mchsOperations.delete(player.id);
  medicalTreatmentCooldowns.delete(player.id);
  medicalAdrenalineAttempts.delete(player.id);
  const medicalOperation = medicalOperations.get(player.id);
  if (medicalOperation) {
    const incident = medicalIncidents.get(medicalOperation.incidentId);
    if (incident && incident.operationMedicId === player.id) {
      incident.operationMedicId = null;
    }
    medicalOperations.delete(player.id);
  }
  if (medicalDownedPlayers.has(player.id)) {
    removeMedicalIncidentForPatient(player.id);
    medicalDownedPlayers.delete(player.id);
  } else if (medicalOperation) {
    broadcastMedicalIncidentState();
  }
  const account = getAccount(player);
  if (account) {
    const staticId = ensureStaticId(account);
    agencyActionCooldowns.delete(player.id);
    agencyDutySessions.delete(staticId);
    jointDetentionRequests.forEach((request, suspectStaticId) => {
      if (request.rosgvardiyaStaticId === staticId ||
          suspectStaticId === staticId) {
        jointDetentionRequests.delete(suspectStaticId);
      }
    });
    try {
      const released = agencyOperationsManager.releaseAssignmentsFor(staticId);
      released.reopenedEscorts.forEach((escort) => {
        notifyOnlineFactionMember(
          escort.vipStaticId,
          `Сотрудник ФСО отключился; запрос ${escort.id} возвращён в очередь. ФСО назначит другого сотрудника.`
        );
      });
      released.cancelledEscorts.forEach((escort) => {
        if (escort.officerStaticId) {
          notifyOnlineFactionMember(
            escort.officerStaticId,
            `Сопровождение ${escort.id} отменено: заявитель отключился.`
          );
        } else {
          notifyAgencyFactionMembers(
            'fso',
            `СПЕЦСВЯЗЬ: заявитель отключился; запрос сопровождения ${escort.id} отменён.`
          );
        }
      });
    } catch (error) {
      console.error('[RageRP agency operations] Could not release disconnected assignments:', error);
    }
    if (account.character) {
      policeStateChanged = policeManager.pauseCharacter(
        staticId,
        account.character,
        Date.now()
      ).changed;
    }
    cleanupPoliceEscortsForPlayer(staticId);
    policeManager.releaseOfficer(staticId);
    try {
      const reopenedCalls = lawEnforcementManager.releaseAssignmentsFor(
        staticId,
        Date.now()
      );
      reopenedCalls.forEach((call) => {
        notifyAgencyFactionMembers(
          call.factionId,
          `Сотрудник ${staticId} отключился; вызов ${call.id} возвращён в очередь.`
        );
      });
    } catch (error) {
      console.error('[RageRP law enforcement] Could not release disconnected assignments:', error);
    }
  }
  if (account && account.character) {
    Admin.recordLog('auth_logs', 'player_disconnected', null,
      ensureStaticId(account), `Игрок отключился: ${player.name || 'Без имени'}.`);
  }
  openDealerships.delete(player.id);
  openMarketplaces.delete(player.id);
  marketplaceActionCooldowns.delete(player.id);
  openBusinesses.delete(player.id);
  openBusinessIds.delete(player.id);
  openBusinessTypes.delete(player.id);
  businessActionCooldowns.delete(player.id);
  openRefuelMenus.delete(player.id);
  refuelPurchaseCooldowns.delete(player.id);
  if (playtimeUpdated || policeStateChanged ||
      (uniformCheckpoint && uniformCheckpoint.changed)) {
    try {
      saveAccounts();
    } catch (error) {
      console.error('[RageRP session] Could not save disconnect state:', error);
    }
  }
  const phoneCall = phoneCallByPlayer.get(player.id);
  if (phoneCall) finishPhoneCall(phoneCall, 'Абонент отключился.');

  for (const [targetId, request] of vehiclePassportShareRequests) {
    if (request.sender !== player && request.target !== player) continue;
    clearVehiclePassportShare(
      targetId,
      request.sender === player ? 'Показ ПТС отменён: владелец отключился.' : null,
      request.target === player ? 'Показ ПТС отменён: получатель отключился.' : null
    );
  }
  for (const [targetId, request] of playerInteractionRequests) {
    if (request.sender !== player && request.target !== player) continue;
    clearPlayerInteractionRequest(
      targetId,
      request.sender === player
        ? 'Запрос отменён: отправитель отключился.'
        : null,
      request.target === player
        ? 'Запрос отменён: получатель отключился.'
        : null
    );
  }

  const key = sessions.get(player.id);
  openPhones.delete(player.id);
  openFactionPanels.delete(player.id);
  factionActionCooldowns.delete(player.id);
  closeVehicleTrunk(player);
  openInventories.delete(player.id);
  openGarages.delete(player.id);
  inventoryActionCooldowns.delete(player.id);
  phoneMessageCooldowns.delete(player.id);
  phoneAdCooldowns.delete(player.id);
  taxiRequestCooldowns.delete(player.id);
  phoneCallCooldowns.delete(player.id);
  vehicleCallCooldowns.delete(player.id);
  vehiclePassportShareCooldowns.delete(player.id);
  playerInteractionRequestCooldowns.delete(player.id);
  policeInteractionCooldowns.delete(player.id);
  vehicleLockCooldowns.delete(player.id);
  vehicleRefuelCooldowns.delete(player.id);
  vehicleStatsRequestCooldowns.delete(player.id);
  vehicleSignalCooldowns.delete(player.id);
  vehicleFuelDisplayStates.delete(player.id);
  hudNotifications.delete(player.id);
  playtimeCheckpointAt.delete(player.id);
  const theftAttempt = theftAttemptRegistry.getByPlayer(player.id);
  if (theftAttempt) cancelTheftAttempt(theftAttempt, null);
  broadcastHudOnlineCount(player.id);
  if (!key) {
    housingSessions.delete(player.id);
    return;
  }

  const starterVehicle = spawnedStarterVehicles.get(key);
  if (starterVehicle && mp.vehicles.exists(starterVehicle)) {
    clearVehicleRuntimeState(starterVehicle);
    unregisterVehicleFuel(starterVehicle);
    starterVehicle.destroy();
  }
  spawnedStarterVehicles.delete(key);
  for (const [vehicleId, spawned] of spawnedPurchasedVehicles) {
    if (!spawned || spawned.accountKey !== key) continue;
    const vehicle = spawned.entity;
    if (vehicle && mp.vehicles.exists(vehicle)) {
      clearVehicleRuntimeState(vehicle);
      if (uniformCheckpoint && uniformCheckpoint.payrollRollback) {
        FactionPayroll.rollbackFactionPayroll(
          uniformCheckpoint.account,
          uniformCheckpoint.payrollRollback
        );
      }
      unregisterVehicleFuel(vehicle);
      vehicle.destroy();
    }
    spawnedPurchasedVehicles.delete(vehicleId);
  }

  const accountFromKey = accounts[key];
  const character = accountFromKey && accountFromKey.character;
  const housingSession = housingSessions.get(player.id);
  if (character) {
    try {
      const inventory = ensureCharacterInventory(character);
      const previousEquipment = JSON.stringify(inventory.equipment);
      updateEquippedWeaponAmmo(player, inventory);
      if (previousEquipment !== JSON.stringify(inventory.equipment)) saveAccounts();
    } catch (error) {
      console.error('[RageRP inventory] Could not save weapon ammo on disconnect:', error);
    }
  }
  const lastPosition = housingSession
    ? housingSession.returnPosition
    : player.position;
  if (character && isValidPosition(lastPosition)) {
    character.position = {
      x: lastPosition.x,
      y: lastPosition.y,
      z: lastPosition.z
    };
    saveAccounts();
  }
  housingSessions.delete(player.id);

  let taxiCallsChanged = false;
  for (let index = taxiCalls.length - 1; index >= 0; index -= 1) {
    const taxiCall = taxiCalls[index];
    if (account && taxiCall.requesterId === account.staticId) {
      taxiCalls.splice(index, 1);
      taxiCallsChanged = true;
    } else if (account && taxiCall.driverId === account.staticId) {
      taxiCall.status = 'open';
      taxiCall.driverId = '';
      taxiCall.driverName = '';
      delete taxiCall.acceptedAt;
      taxiCallsChanged = true;
    }
  }

  sessions.delete(player.id);
  previewUpdates.delete(player.id);
  previewGenders.delete(player.id);
  rotationUpdates.delete(player.id);
  if (taxiCallsChanged) broadcastTaxiCalls();
  console.log(`[RageRP] ${player.name} disconnected.`);
});

agencyOperationsManager.postsFor('army')
  .filter((post) => post.type === 'range')
  .forEach((post) => spawnPracticeRangeTargets(post));

setInterval(() => {
  const now = Date.now();
  for (const [staticId, duty] of agencyDutySessions) {
    const online = findOnlinePlayerByStaticId(staticId);
    const post = duty.postId
      ? agencyOperationsManager.post(duty.postId)
      : null;
    let invalid = !online ||
      now - duty.startedAt > 2 * 60 * 60 * 1000 ||
      (online && !isFactionMember(online.player, duty.factionId));
    if (!invalid && duty.activity === 'guard') {
      invalid = !post ||
        online.player.dimension !== 0 ||
        distanceSquared(online.player.position, post.position) > 30 * 30;
    } else if (!invalid && duty.activity === 'range') {
      invalid = !post ||
        online.player.dimension !== 0 ||
        distanceSquared(online.player.position, post.position) > 40 * 40;
    } else if (!invalid && duty.activity === 'patrol') {
      invalid = duty.route.some((postId) => !agencyOperationsManager.post(postId));
    }
    if (!invalid) continue;
    agencyDutySessions.delete(staticId);
    if (online) {
      message(online.player, 'Служебное задание отменено: ты покинул зону, сменил фракцию или истёк срок задания.');
    }
  }
  jointDetentionRequests.forEach((request, suspectStaticId) => {
    if (request.expiresAt <= now) jointDetentionRequests.delete(suspectStaticId);
  });
}, 15000);

console.log('[RageRP] RP mechanics loaded.');

setInterval(() => {
  const now = Date.now();
  let changed = false;
  mp.players.forEach((player) => {
    if (checkpointPlayerPlaytime(player, now)) changed = true;
  });
  if (changed) {
    try {
      saveAccounts();
    } catch (error) {
      console.error('[RageRP session] Could not save playtime checkpoints:', error);
    }
  }
}, 60000);

setInterval(updateVoiceRoutes, 1000);
setInterval(updateVehicleFuel, 1000);
setInterval(() => {
  const now = Date.now();
  respawnExpiredMedicalPatients(now);
  finishExpiredMedicalAdrenalineAttempts(now);
  for (const [medicId, operation] of medicalOperations) {
    if (now - operation.startedAt < operation.delayMs + operation.windowMs + 800) continue;
    if (mp.players.exists(operation.medic)) {
      finishMedicalResuscitation(
        operation.medic,
        operation,
        false,
        'Время для разряда истекло. Попробуй снова.'
      );
    } else {
      medicalOperations.delete(medicId);
      const incident = medicalIncidents.get(operation.incidentId);
      if (incident && incident.operationMedicId === medicId) {
        incident.operationMedicId = null;
      }
    }
  }
}, 1000);
setInterval(() => {
  const now = Date.now();
  for (const [staticId, startedAt] of mchsCallCooldowns) {
    if (now - startedAt >= mchsCallCooldownMs) mchsCallCooldowns.delete(staticId);
  }
  for (const [key, checkedAt] of mchsInspectionCooldowns) {
    if (now - checkedAt >= mchsInspectionCooldownMs) {
      mchsInspectionCooldowns.delete(key);
    }
  }
  if (mchsManager.expireIncidents(now) > 0) broadcastMchsIncidentState();

  let mchsOnline = false;
  mp.players.forEach((player) => {
    if (isMchsMember(player)) mchsOnline = true;
  });
  if (!mchsOnline || Math.random() >= 0.35) return;

  const site = Mchs.AUTO_FIRE_SITES[
    Math.floor(Math.random() * Mchs.AUTO_FIRE_SITES.length)
  ];
  const incident = mchsManager.createIncident({
    source: 'automatic',
    siteId: site.id,
    position: site.position
  }, now);
  if (!incident) return;

  notifyMchsMembers(`Автоматическая пожарная тревога: ${site.name}.`);
  broadcastMchsIncidentState();
}, 5 * 60 * 1000);

setInterval(() => {
  const now = Date.now();
  const salaryPayments = [];
  const salaryRollbacks = [];
  let changed = false;

  mp.players.forEach((player) => {
    const account = getAccount(player);
    if (!account || !account.character) return;
    const session = factionUniformTimeTracker.session(player.id);
    if (!session) return;
    if (!factionUniformSessionMatches(account, session)) {
      stopInvalidFactionUniformSession(player, account.character);
      return;
    }

    try {
      const uniformCheckpoint = factionUniformTimeTracker.checkpoint(
        player.id,
        account.character,
        now
      );
      const result = FactionPayroll.processFactionPayroll(
        account,
        uniformCheckpoint.uniformTimeMs,
        factionManager
      );
      if (uniformCheckpoint.changed || result.changed) changed = true;
      if (result.changed && result.rollback) {
        salaryRollbacks.push({ account, rollback: result.rollback });
      }
      if (result.payout) salaryPayments.push({ player, payout: result.payout });
    } catch (error) {
      console.error(
        `[RageRP payroll] Could not process uniform salary for ${player.name}:`,
        error
      );
    }
  });

  if (!changed) return;
  try {
    saveAccounts();
  } catch (error) {
    salaryRollbacks.forEach(({ account, rollback }) => {
      FactionPayroll.rollbackFactionPayroll(account, rollback);
    });
    console.error('[RageRP payroll] Could not save uniform salary:', error);
    return;
  }
  salaryPayments.forEach(({ player, payout }) => {
    factionSalaryNotice(player, payout);
  });
}, 60000);

const crypto = require('crypto');

const DISPATCH_TTL_MS = 20 * 60 * 1000;
const MAX_ACTIVE_CALLS = 100;
const WANTED_DURATION_MS = 60 * 60 * 1000;
const CUSTODY_DURATION_MS = 5 * 60 * 1000;
const TIMER_PERSIST_INTERVAL_MS = 30 * 1000;
const STATIC_ID_PATTERN = /^\d{3}-\d{3}$/;
const CALL_ID_PATTERN = /^[a-f0-9]{24}$/i;
const VEHICLE_ID_PATTERN = /^[a-f0-9]{32}$/i;
const DISPATCH_STAGES = new Set(['attempt', 'vehicle-started']);

const POLICE_STATION_POSITION = Object.freeze({
  x: 425.1,
  y: -979.5,
  z: 30.7
});
const CUSTODY_POSITION = Object.freeze({
  x: 459.7,
  y: -994.1,
  z: 24.9
});
const RELEASE_POSITION = Object.freeze({
  x: 425.1,
  y: -979.5,
  z: 30.7
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidPosition(position) {
  return position &&
    [position.x, position.y, position.z].every((value) =>
      Number.isFinite(Number(value))
    ) &&
    Math.abs(Number(position.x)) <= 10000 &&
    Math.abs(Number(position.y)) <= 10000 &&
    Math.abs(Number(position.z)) <= 1000;
}

function copyCall(call) {
  return Object.assign({}, call, {
    position: Object.assign({}, call.position)
  });
}

function timerField(kind) {
  return kind === 'wanted' ? 'policeWanted' : 'policeCustody';
}

function timerDuration(kind) {
  return kind === 'wanted' ? WANTED_DURATION_MS : CUSTODY_DURATION_MS;
}

function validTimerState(kind, state) {
  return isRecord(state) &&
    CALL_ID_PATTERN.test(String(state.caseId || '')) &&
    Number.isSafeInteger(state.remainingMs) &&
    state.remainingMs > 0 &&
    state.remainingMs <= timerDuration(kind) &&
    (kind !== 'wanted' || VEHICLE_ID_PATTERN.test(String(state.vehicleId || '')));
}

class PoliceManager {
  constructor(options) {
    const config = options || {};
    this.dispatchTtlMs = Number.isSafeInteger(config.dispatchTtlMs) &&
      config.dispatchTtlMs > 0
      ? config.dispatchTtlMs
      : DISPATCH_TTL_MS;
    this.maxActiveCalls = Number.isSafeInteger(config.maxActiveCalls) &&
      config.maxActiveCalls > 0
      ? config.maxActiveCalls
      : MAX_ACTIVE_CALLS;
    this.wantedDurationMs = Number.isSafeInteger(config.wantedDurationMs) &&
      config.wantedDurationMs > 0
      ? config.wantedDurationMs
      : WANTED_DURATION_MS;
    this.custodyDurationMs = Number.isSafeInteger(config.custodyDurationMs) &&
      config.custodyDurationMs > 0
      ? config.custodyDurationMs
      : CUSTODY_DURATION_MS;
    this.timerPersistIntervalMs =
      Number.isSafeInteger(config.timerPersistIntervalMs) &&
      config.timerPersistIntervalMs > 0
        ? config.timerPersistIntervalMs
        : TIMER_PERSIST_INTERVAL_MS;
    this.activeCalls = new Map();
    this.callIdByVehicleId = new Map();
    this.activeTimers = new Map();
  }

  expireCalls(now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    let removed = 0;
    for (const [id, call] of this.activeCalls) {
      if (call.expiresAt > currentTime) continue;
      this.activeCalls.delete(id);
      if (this.callIdByVehicleId.get(call.vehicleId) === id) {
        this.callIdByVehicleId.delete(call.vehicleId);
      }
      removed += 1;
    }
    return removed;
  }

  recordTheftAlert(input, now) {
    const request = input || {};
    const currentTime = Number.isFinite(now) ? now : Date.now();
    this.expireCalls(currentTime);
    const stage = String(request.stage || '');
    const vehicleId = String(request.vehicleId || '');
    const plate = String(request.plate || '');
    const model = String(request.model || '');
    const dimension = Number(request.dimension);
    const suspectStaticId = request.suspectStaticId || null;
    if (!DISPATCH_STAGES.has(stage) ||
        !VEHICLE_ID_PATTERN.test(vehicleId) ||
        !plate || plate.length > 24 ||
        !model || model.length > 64 ||
        !isValidPosition(request.position) ||
        !Number.isSafeInteger(dimension) || dimension !== 0 ||
        (stage === 'vehicle-started' &&
          !STATIC_ID_PATTERN.test(String(suspectStaticId || ''))) ||
        (stage === 'attempt' && suspectStaticId !== null)) {
      return null;
    }

    const existingId = this.callIdByVehicleId.get(vehicleId);
    const existing = existingId && this.activeCalls.get(existingId);
    if (existing) {
      existing.stage = existing.stage === 'vehicle-started' ||
        stage === 'vehicle-started'
        ? 'vehicle-started'
        : 'attempt';
      existing.suspectStaticId = stage === 'vehicle-started'
        ? suspectStaticId
        : existing.suspectStaticId;
      existing.position = {
        x: Number(request.position.x),
        y: Number(request.position.y),
        z: Number(request.position.z)
      };
      existing.updatedAt = currentTime;
      existing.expiresAt = currentTime + this.dispatchTtlMs;
      return copyCall(existing);
    }

    if (this.activeCalls.size >= this.maxActiveCalls) {
      if (stage === 'attempt') return null;
      const oldest = Array.from(this.activeCalls.values())
        .sort((left, right) => left.createdAt - right.createdAt)[0];
      if (oldest) {
        this.activeCalls.delete(oldest.id);
        this.callIdByVehicleId.delete(oldest.vehicleId);
      }
    }

    const call = {
      id: crypto.randomBytes(12).toString('hex'),
      vehicleId,
      plate,
      model,
      stage,
      suspectStaticId,
      position: {
        x: Number(request.position.x),
        y: Number(request.position.y),
        z: Number(request.position.z)
      },
      createdAt: currentTime,
      updatedAt: currentTime,
      expiresAt: currentTime + this.dispatchTtlMs,
      assignedOfficerStaticId: null
    };
    this.activeCalls.set(call.id, call);
    this.callIdByVehicleId.set(vehicleId, call.id);
    return copyCall(call);
  }

  activeCallsAt(now) {
    this.expireCalls(now);
    return Array.from(this.activeCalls.values(), copyCall);
  }

  getCall(id, now) {
    this.expireCalls(now);
    const call = this.activeCalls.get(String(id || ''));
    return call ? copyCall(call) : null;
  }

  assignCall(id, officerStaticId, now) {
    this.expireCalls(now);
    if (!CALL_ID_PATTERN.test(String(id || '')) ||
        !STATIC_ID_PATTERN.test(String(officerStaticId || ''))) {
      return { error: 'invalid-request' };
    }
    const call = this.activeCalls.get(id);
    if (!call) return { error: 'call-not-found' };
    if (call.assignedOfficerStaticId &&
        call.assignedOfficerStaticId !== officerStaticId) {
      return { error: 'call-already-assigned' };
    }
    call.assignedOfficerStaticId = officerStaticId;
    return { call: copyCall(call) };
  }

  releaseOfficer(officerStaticId) {
    let released = 0;
    this.activeCalls.forEach((call) => {
      if (call.assignedOfficerStaticId === officerStaticId) {
        call.assignedOfficerStaticId = null;
        released += 1;
      }
    });
    return released;
  }

  resolveCall(id, now) {
    this.expireCalls(now);
    const call = this.activeCalls.get(String(id || ''));
    if (!call) return null;
    this.activeCalls.delete(call.id);
    if (this.callIdByVehicleId.get(call.vehicleId) === call.id) {
      this.callIdByVehicleId.delete(call.vehicleId);
    }
    return copyCall(call);
  }

  setWanted(staticId, character, call, now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    if (!STATIC_ID_PATTERN.test(String(staticId || '')) ||
        !isRecord(character) || !call ||
        !CALL_ID_PATTERN.test(String(call.id || '')) ||
        !VEHICLE_ID_PATTERN.test(String(call.vehicleId || '')) ||
        character.policeCustody) {
      return { error: 'invalid-request' };
    }

    const existing = character.policeWanted;
    if (existing && existing.vehicleId === call.vehicleId) {
      const remainingMs = this.remainingMs(
        'wanted',
        staticId,
        character,
        currentTime
      );
      if (remainingMs > 0) {
        character.policeWanted = Object.assign({}, existing, {
          caseId: call.id,
          remainingMs
        });
        this.startTimer('wanted', staticId, character, currentTime);
        return { wanted: Object.assign({}, character.policeWanted) };
      }
    }

    character.policeWanted = {
      caseId: call.id,
      vehicleId: call.vehicleId,
      reason: 'vehicle-theft',
      createdAt: currentTime,
      remainingMs: this.wantedDurationMs
    };
    this.startTimer('wanted', staticId, character, currentTime);
    return { wanted: Object.assign({}, character.policeWanted) };
  }

  setWarrant(staticId, character, warrant, now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    const request = warrant || {};
    if (!STATIC_ID_PATTERN.test(String(staticId || '')) ||
        !isRecord(character) || character.policeCustody ||
        !CALL_ID_PATTERN.test(String(request.caseId || '')) ||
        !VEHICLE_ID_PATTERN.test(String(request.vehicleId || '')) ||
        !STATIC_ID_PATTERN.test(String(request.issuedBy || '')) ||
        typeof request.reason !== 'string' ||
        request.reason.trim().length < 3 ||
        request.reason.trim().length > 200) {
      return { error: 'invalid-request' };
    }

    if (character.policeWanted &&
        this.remainingMs('wanted', staticId, character, currentTime) > 0) {
      return { error: 'already-wanted' };
    }

    character.policeWanted = {
      caseId: request.caseId,
      vehicleId: request.vehicleId,
      reason: 'fsb-warrant',
      details: request.reason.trim(),
      issuedBy: request.issuedBy,
      createdAt: currentTime,
      remainingMs: this.wantedDurationMs
    };
    this.startTimer('wanted', staticId, character, currentTime);
    return { wanted: Object.assign({}, character.policeWanted) };
  }

  startCustody(staticId, character, caseId, now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    if (!STATIC_ID_PATTERN.test(String(staticId || '')) ||
        !isRecord(character) ||
        !character.policeWanted ||
        character.policeWanted.caseId !== caseId ||
        !CALL_ID_PATTERN.test(String(caseId || '')) ||
        this.remainingMs('wanted', staticId, character, currentTime) <= 0 ||
        character.policeCustody) {
      return { error: 'not-wanted' };
    }

    this.activeTimers.delete(this.timerKey('wanted', staticId));
    delete character.policeWanted;
    character.policeCustody = {
      caseId,
      startedAt: currentTime,
      remainingMs: this.custodyDurationMs
    };
    this.startTimer('custody', staticId, character, currentTime);
    return { custody: Object.assign({}, character.policeCustody) };
  }

  resumeCharacter(staticId, character, now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    let changed = false;
    ['wanted', 'custody'].forEach((kind) => {
      const field = timerField(kind);
      const state = character && character[field];
      if (state === undefined) return;
      if (!validTimerState(kind, state)) {
        delete character[field];
        changed = true;
        return;
      }
      this.startTimer(kind, staticId, character, currentTime);
    });
    return { changed };
  }

  pauseCharacter(staticId, character, now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    let changed = false;
    ['wanted', 'custody'].forEach((kind) => {
      const key = this.timerKey(kind, staticId);
      const timer = this.activeTimers.get(key);
      if (!timer) return;
      this.updateTimer(timer, currentTime);
      const field = timerField(kind);
      if (timer.remainingMs <= 0) {
        delete character[field];
      } else {
        character[field].remainingMs = timer.remainingMs;
      }
      this.activeTimers.delete(key);
      changed = true;
    });
    return { changed };
  }

  clearWanted(staticId, character) {
    if (!character || !character.policeWanted) return false;
    this.activeTimers.delete(this.timerKey('wanted', staticId));
    delete character.policeWanted;
    return true;
  }

  clearCustody(staticId, character) {
    if (!character || !character.policeCustody) return false;
    this.activeTimers.delete(this.timerKey('custody', staticId));
    delete character.policeCustody;
    return true;
  }

  remainingMs(kind, staticId, character, now) {
    const state = character && character[timerField(kind)];
    if (!state || !Number.isSafeInteger(state.remainingMs)) return 0;
    const timer = this.activeTimers.get(this.timerKey(kind, staticId));
    if (!timer) return state.remainingMs;
    const elapsed = Math.max(0, (Number.isFinite(now) ? now : Date.now()) -
      timer.lastTickAt);
    return Math.max(0, timer.remainingMs - elapsed);
  }

  tick(now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    const result = {
      changed: false,
      expiredWanted: [],
      releasedFromCustody: []
    };
    for (const [key, timer] of this.activeTimers) {
      this.updateTimer(timer, currentTime);
      const field = timerField(timer.kind);
      if (timer.remainingMs <= 0) {
        delete timer.character[field];
        this.activeTimers.delete(key);
        result.changed = true;
        if (timer.kind === 'wanted') {
          result.expiredWanted.push(timer.staticId);
        } else {
          result.releasedFromCustody.push(timer.staticId);
        }
        continue;
      }
      timer.character[field].remainingMs = timer.remainingMs;
      if (currentTime - timer.lastPersistAt >= this.timerPersistIntervalMs) {
        timer.lastPersistAt = currentTime;
        result.changed = true;
      }
    }
    return result;
  }

  timerKey(kind, staticId) {
    return `${kind}:${staticId}`;
  }

  startTimer(kind, staticId, character, now) {
    const key = this.timerKey(kind, staticId);
    const state = character[timerField(kind)];
    this.activeTimers.set(key, {
      kind,
      staticId,
      character,
      remainingMs: state.remainingMs,
      lastTickAt: now,
      lastPersistAt: now
    });
  }

  updateTimer(timer, now) {
    const elapsed = Math.max(0, now - timer.lastTickAt);
    timer.remainingMs = Math.max(0, timer.remainingMs - elapsed);
    timer.lastTickAt = now;
  }
}

module.exports = {
  CUSTODY_DURATION_MS,
  CUSTODY_POSITION,
  DISPATCH_TTL_MS,
  MAX_ACTIVE_CALLS,
  POLICE_STATION_POSITION,
  RELEASE_POSITION,
  TIMER_PERSIST_INTERVAL_MS,
  WANTED_DURATION_MS,
  PoliceManager,
  isValidPosition
};

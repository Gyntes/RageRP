const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const STATE_VERSION = 1;
const STATIC_ID_PATTERN = /^\d{3}-\d{3}$/;
const CALL_ID_PATTERN = /^[a-f0-9]{24}$/i;
const FACTION_IDS = new Set(['police', 'gibdd', 'fsb', 'rosgvardiya']);
const CALL_TYPES = Object.freeze({
  police: new Set(['public-report', 'interagency-support']),
  gibdd: new Set(['traffic-incident', 'interagency-support']),
  fsb: new Set(['special-investigation', 'interagency-support']),
  rosgvardiya: new Set(['public-order', 'interagency-support'])
});
const CALL_STATUSES = new Set(['pending', 'assigned', 'completed', 'cancelled']);
const CALL_TTL_MS = 30 * 60 * 1000;
const MIN_RESPONSE_TIME_MS = 30 * 1000;
const RESPONSE_RADIUS_METERS = 25;
const MAX_ACTIVE_CALLS_PER_FACTION = 50;
const MAX_STORED_RECORDS = 500;
const MAX_TRAFFIC_NOTICES = 1000;
const MAX_ROADBLOCKS = 20;
const ROADBLOCK_TTL_MS = 90 * 60 * 1000;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidPosition(position) {
  return isRecord(position) &&
    Number.isFinite(Number(position.x)) &&
    Number.isFinite(Number(position.y)) &&
    Number.isFinite(Number(position.z)) &&
    Math.abs(Number(position.x)) <= 10000 &&
    Math.abs(Number(position.y)) <= 10000 &&
    Math.abs(Number(position.z)) <= 1000;
}

function copyPosition(position) {
  return {
    x: Number(position.x),
    y: Number(position.y),
    z: Number(position.z)
  };
}

function distanceSquared(first, second) {
  if (!isValidPosition(first) || !isValidPosition(second)) return Infinity;
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function copyCall(call) {
  return { ...call, position: copyPosition(call.position) };
}

function validCall(call) {
  return isRecord(call) &&
    CALL_ID_PATTERN.test(String(call.id || '')) &&
    FACTION_IDS.has(call.factionId) &&
    CALL_TYPES[call.factionId].has(call.type) &&
    STATIC_ID_PATTERN.test(String(call.reporterStaticId || '')) &&
    (call.sourceFactionId === null || FACTION_IDS.has(call.sourceFactionId)) &&
    (call.sourceCallId === null ||
      CALL_ID_PATTERN.test(String(call.sourceCallId || ''))) &&
    (call.targetStaticId === null ||
      STATIC_ID_PATTERN.test(String(call.targetStaticId || ''))) &&
    typeof call.description === 'string' &&
    call.description.length >= 3 && call.description.length <= 240 &&
    isValidPosition(call.position) &&
    CALL_STATUSES.has(call.status) &&
    Number.isSafeInteger(call.createdAt) &&
    Number.isSafeInteger(call.expiresAt) &&
    (call.assignedStaticId === null ||
      STATIC_ID_PATTERN.test(String(call.assignedStaticId || ''))) &&
    (call.assignedAt === null || Number.isSafeInteger(call.assignedAt)) &&
    (call.completedAt === null || Number.isSafeInteger(call.completedAt)) &&
    (call.status !== 'assigned' ||
      (call.assignedStaticId !== null && call.assignedAt !== null)) &&
    (call.status !== 'pending' ||
      (call.assignedStaticId === null && call.assignedAt === null)) &&
    (call.status !== 'completed' || call.completedAt !== null) &&
    ((call.sourceFactionId === null) === (call.sourceCallId === null));
}

function boundedCalls(calls) {
  const active = calls.filter((call) =>
    call.status === 'pending' || call.status === 'assigned'
  );
  const historyLimit = Math.max(0, MAX_STORED_RECORDS - active.length);
  const history = calls.filter((call) =>
    call.status !== 'pending' && call.status !== 'assigned'
  ).slice(-historyLimit);
  return history.concat(active).sort((left, right) =>
    left.createdAt - right.createdAt
  );
}

function validNotice(notice) {
  return isRecord(notice) &&
    CALL_ID_PATTERN.test(String(notice.id || '')) &&
    STATIC_ID_PATTERN.test(String(notice.officerStaticId || '')) &&
    STATIC_ID_PATTERN.test(String(notice.subjectStaticId || '')) &&
    typeof notice.plate === 'string' &&
    notice.plate.length > 0 && notice.plate.length <= 24 &&
    typeof notice.reason === 'string' &&
    notice.reason.length >= 3 && notice.reason.length <= 200 &&
    Number.isSafeInteger(notice.createdAt);
}

function validRoadblock(roadblock) {
  return isRecord(roadblock) &&
    CALL_ID_PATTERN.test(String(roadblock.id || '')) &&
    STATIC_ID_PATTERN.test(String(roadblock.ownerStaticId || '')) &&
    typeof roadblock.description === 'string' &&
    roadblock.description.length >= 3 && roadblock.description.length <= 160 &&
    isValidPosition(roadblock.position) &&
    Number.isSafeInteger(roadblock.createdAt) &&
    Number.isSafeInteger(roadblock.expiresAt);
}

function initialState() {
  return {
    version: STATE_VERSION,
    calls: [],
    trafficNotices: [],
    roadblocks: []
  };
}

function validState(state) {
  return isRecord(state) &&
    state.version === STATE_VERSION &&
    Array.isArray(state.calls) &&
    state.calls.length <= MAX_STORED_RECORDS &&
    state.calls.every(validCall) &&
    Array.isArray(state.trafficNotices) &&
    state.trafficNotices.length <= MAX_TRAFFIC_NOTICES &&
    state.trafficNotices.every(validNotice) &&
    Array.isArray(state.roadblocks) &&
    state.roadblocks.length <= MAX_ROADBLOCKS &&
    state.roadblocks.every(validRoadblock);
}

class LawEnforcementManager {
  constructor(options) {
    if (!options || typeof options.filePath !== 'string' || !options.filePath) {
      throw new TypeError('LawEnforcementManager requires a file path.');
    }

    this.filePath = options.filePath;
    this.state = this.loadState();
  }

  loadState() {
    let state;
    try {
      state = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return initialState();
      throw error;
    }

    if (!validState(state)) {
      throw new Error('Law enforcement storage has an invalid format.');
    }

    const now = Date.now();
    let changed = false;
    const calls = state.calls.map((call) => {
      if (call.status !== 'pending' && call.status !== 'assigned') return call;
      changed = true;
      if (call.expiresAt <= now) return { ...call, status: 'cancelled' };
      return {
        ...call,
        status: 'pending',
        assignedStaticId: null,
        assignedAt: null,
        expiresAt: now + CALL_TTL_MS
      };
    });
    const roadblocks = state.roadblocks.filter((roadblock) => {
      if (roadblock.expiresAt > now) return true;
      changed = true;
      return false;
    });
    const recovered = { ...state, calls, roadblocks };
    if (changed) this.saveState(recovered);
    return recovered;
  }

  saveState(state) {
    const temporaryPath = `${this.filePath}.tmp`;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(temporaryPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(temporaryPath, this.filePath);
    this.state = state;
  }

  createCall(input, now) {
    const request = input || {};
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    this.expire(currentTime);
    const factionId = String(request.factionId || '');
    const type = String(request.type || '');
    const reporterStaticId = String(request.reporterStaticId || '');
    const sourceFactionId = request.sourceFactionId === undefined
      ? null
      : request.sourceFactionId;
    const sourceCallId = request.sourceCallId === undefined
      ? null
      : request.sourceCallId;
    const targetStaticId = request.targetStaticId === undefined
      ? null
      : request.targetStaticId;
    const description = String(request.description || '').trim();
    if (!FACTION_IDS.has(factionId) ||
        !CALL_TYPES[factionId].has(type) ||
        !STATIC_ID_PATTERN.test(reporterStaticId) ||
        (sourceFactionId !== null && !FACTION_IDS.has(sourceFactionId)) ||
        (sourceCallId !== null &&
          !CALL_ID_PATTERN.test(String(sourceCallId || ''))) ||
        (targetStaticId !== null &&
          !STATIC_ID_PATTERN.test(String(targetStaticId || ''))) ||
        ((sourceFactionId === null) !== (sourceCallId === null)) ||
        description.length < 3 || description.length > 240 ||
        !isValidPosition(request.position)) {
      return { error: 'invalid-request' };
    }
    if (this.state.calls.filter((call) =>
      call.factionId === factionId &&
      (call.status === 'pending' || call.status === 'assigned')
    ).length >= MAX_ACTIVE_CALLS_PER_FACTION) {
      return { error: 'too-many-calls' };
    }
    if (sourceCallId && this.state.calls.some((call) =>
      call.factionId === factionId &&
      call.sourceCallId === sourceCallId &&
      (call.status === 'pending' || call.status === 'assigned')
    )) {
      return { error: 'duplicate-source-call' };
    }

    const call = {
      id: crypto.randomBytes(12).toString('hex'),
      factionId,
      type,
      reporterStaticId,
      sourceFactionId,
      sourceCallId,
      targetStaticId,
      description,
      position: copyPosition(request.position),
      status: 'pending',
      createdAt: currentTime,
      expiresAt: currentTime + CALL_TTL_MS,
      assignedStaticId: null,
      assignedAt: null,
      completedAt: null
    };
    this.saveState({
      ...this.state,
      calls: boundedCalls([...this.state.calls, call])
    });
    return { call: copyCall(call) };
  }

  callsFor(factionId, now) {
    if (!FACTION_IDS.has(factionId)) return [];
    this.expire(now);
    return this.state.calls
      .filter((call) =>
        call.factionId === factionId &&
        (call.status === 'pending' || call.status === 'assigned')
      )
      .map(copyCall);
  }

  getCall(callId, factionId, now) {
    if (!FACTION_IDS.has(factionId)) return null;
    this.expire(now);
    const call = this.state.calls.find((entry) =>
      entry.id === callId &&
      entry.factionId === factionId &&
      (entry.status === 'pending' || entry.status === 'assigned')
    );
    return call ? copyCall(call) : null;
  }

  assignCall(callId, factionId, officerStaticId, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    if (!CALL_ID_PATTERN.test(String(callId || '')) ||
        !FACTION_IDS.has(factionId) ||
        !STATIC_ID_PATTERN.test(String(officerStaticId || ''))) {
      return { error: 'invalid-request' };
    }
    this.expire(currentTime);
    const index = this.state.calls.findIndex((call) =>
      call.id === callId && call.factionId === factionId
    );
    if (index < 0) return { error: 'call-not-found' };
    const call = this.state.calls[index];
    if (call.status !== 'pending') return { error: 'call-not-open' };
    const calls = this.state.calls.slice();
    calls[index] = {
      ...call,
      status: 'assigned',
      assignedStaticId: officerStaticId,
      assignedAt: currentTime
    };
    this.saveState({ ...this.state, calls });
    return { call: copyCall(calls[index]) };
  }

  completeCall(callId, factionId, officerStaticId, officerPosition, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    if (!isValidPosition(officerPosition)) return { error: 'invalid-position' };
    this.expire(currentTime);
    const index = this.state.calls.findIndex((call) =>
      call.id === callId && call.factionId === factionId
    );
    if (index < 0) return { error: 'call-not-found' };
    const call = this.state.calls[index];
    if (call.status !== 'assigned' ||
        call.assignedStaticId !== officerStaticId) {
      return { error: 'not-assigned' };
    }
    if (distanceSquared(officerPosition, call.position) >
        RESPONSE_RADIUS_METERS * RESPONSE_RADIUS_METERS) {
      return { error: 'not-at-scene' };
    }
    if (call.assignedAt === null ||
        currentTime - call.assignedAt < MIN_RESPONSE_TIME_MS) {
      return { error: 'too-soon' };
    }
    const calls = this.state.calls.slice();
    calls[index] = {
      ...call,
      status: 'completed',
      completedAt: currentTime
    };
    this.saveState({ ...this.state, calls });
    return { call: copyCall(calls[index]) };
  }

  completeAssignedCall(callId, factionId, officerStaticId, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    if (!CALL_ID_PATTERN.test(String(callId || '')) ||
        !FACTION_IDS.has(factionId) ||
        !STATIC_ID_PATTERN.test(String(officerStaticId || ''))) {
      return { error: 'invalid-request' };
    }
    this.expire(currentTime);
    const index = this.state.calls.findIndex((call) =>
      call.id === callId && call.factionId === factionId
    );
    if (index < 0) return { error: 'call-not-found' };
    const call = this.state.calls[index];
    if (call.status !== 'assigned' ||
        call.assignedStaticId !== officerStaticId) {
      return { error: 'not-assigned' };
    }
    const calls = this.state.calls.slice();
    calls[index] = {
      ...call,
      status: 'completed',
      completedAt: currentTime
    };
    this.saveState({ ...this.state, calls });
    return { call: copyCall(calls[index]) };
  }

  releaseAssignmentsFor(staticId, now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    let changed = false;
    const reopenedCalls = [];
    const calls = this.state.calls.map((call) => {
      if (call.status !== 'assigned' || call.assignedStaticId !== staticId) return call;
      changed = true;
      const reopened = {
        ...call,
        status: 'pending',
        assignedStaticId: null,
        assignedAt: null,
        expiresAt: currentTime + CALL_TTL_MS
      };
      reopenedCalls.push(copyCall(reopened));
      return reopened;
    });
    if (changed) this.saveState({ ...this.state, calls });
    return reopenedCalls;
  }

  recordTrafficNotice(input, now) {
    const request = input || {};
    const reason = String(request.reason || '').trim();
    const plate = String(request.plate || '').trim();
    if (!STATIC_ID_PATTERN.test(String(request.officerStaticId || '')) ||
        !STATIC_ID_PATTERN.test(String(request.subjectStaticId || '')) ||
        !plate || plate.length > 24 ||
        reason.length < 3 || reason.length > 200) {
      return { error: 'invalid-request' };
    }
    const notice = {
      id: crypto.randomBytes(12).toString('hex'),
      officerStaticId: request.officerStaticId,
      subjectStaticId: request.subjectStaticId,
      plate,
      reason,
      createdAt: Number.isSafeInteger(now) ? now : Date.now()
    };
    const trafficNotices = [...this.state.trafficNotices, notice]
      .slice(-MAX_TRAFFIC_NOTICES);
    this.saveState({ ...this.state, trafficNotices });
    return { notice: { ...notice } };
  }

  trafficNoticesFor(subjectStaticId, limit) {
    if (!STATIC_ID_PATTERN.test(String(subjectStaticId || ''))) return [];
    const count = Number.isSafeInteger(limit) ? Math.max(0, Math.min(20, limit)) : 5;
    if (count === 0) return [];
    return this.state.trafficNotices
      .filter((notice) => notice.subjectStaticId === subjectStaticId)
      .slice(-count)
      .reverse()
      .map((notice) => ({ ...notice }));
  }

  createRoadblock(input, now) {
    const request = input || {};
    const description = String(request.description || '').trim();
    if (!STATIC_ID_PATTERN.test(String(request.ownerStaticId || '')) ||
        description.length < 3 || description.length > 160 ||
        !isValidPosition(request.position)) {
      return { error: 'invalid-request' };
    }
    this.expire(now);
    if (this.state.roadblocks.length >= MAX_ROADBLOCKS) {
      return { error: 'too-many-roadblocks' };
    }
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    const roadblock = {
      id: crypto.randomBytes(12).toString('hex'),
      ownerStaticId: request.ownerStaticId,
      description,
      position: copyPosition(request.position),
      createdAt: currentTime,
      expiresAt: currentTime + ROADBLOCK_TTL_MS
    };
    this.saveState({
      ...this.state,
      roadblocks: [...this.state.roadblocks, roadblock]
    });
    return { roadblock: { ...roadblock, position: copyPosition(roadblock.position) } };
  }

  activeRoadblocks(now) {
    this.expire(now);
    return this.state.roadblocks.map((roadblock) => ({
      ...roadblock,
      position: copyPosition(roadblock.position)
    }));
  }

  removeRoadblock(roadblockId, staticId, canManage) {
    const roadblock = this.state.roadblocks.find((entry) => entry.id === roadblockId);
    if (!roadblock) return { error: 'roadblock-not-found' };
    if (roadblock.ownerStaticId !== staticId && !canManage) {
      return { error: 'not-authorized' };
    }
    this.saveState({
      ...this.state,
      roadblocks: this.state.roadblocks.filter((entry) => entry.id !== roadblockId)
    });
    return { roadblock: { ...roadblock, position: copyPosition(roadblock.position) } };
  }

  expire(now) {
    const currentTime = Number.isSafeInteger(now) ? now : Date.now();
    let changed = false;
    const calls = this.state.calls.map((call) => {
      if ((call.status === 'pending' || call.status === 'assigned') &&
          call.expiresAt <= currentTime) {
        changed = true;
        return { ...call, status: 'cancelled' };
      }
      return call;
    });
    const roadblocks = this.state.roadblocks.filter((roadblock) => {
      if (roadblock.expiresAt > currentTime) return true;
      changed = true;
      return false;
    });
    if (changed) this.saveState({ ...this.state, calls, roadblocks });
  }
}

module.exports = {
  CALL_TTL_MS,
  LawEnforcementManager,
  MAX_ACTIVE_CALLS_PER_FACTION,
  MAX_ROADBLOCKS,
  MIN_RESPONSE_TIME_MS,
  RESPONSE_RADIUS_METERS
};

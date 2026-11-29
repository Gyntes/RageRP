const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MAX_ACTIVE_INCIDENTS = 5;
const INCIDENT_TTL_MS = 20 * 60 * 1000;
const INSPECTION_RADIUS_METERS = 18;
const MAX_STORED_REPORTS = 200;
const MAX_STORED_FINES = 1000;
const MAX_UNPAID_FINES = 1000;
const MIN_FINE_AMOUNT = 1000;
const MAX_FINE_AMOUNT = 50000;
const INSPECTION_RESULTS = new Set(['safe', 'violation']);
const businessIdPattern = /^biz-[a-f0-9]{16}$/;
const staticIdPattern = /^\d{3}-\d{3}$/;

const INSPECTION_SITES = Object.freeze([
  Object.freeze({
    id: 'davis',
    name: 'АЗС Davis',
    position: Object.freeze({ x: 265.65, y: -1261.31, z: 29.29 })
  }),
  Object.freeze({
    id: 'little-seoul',
    name: 'АЗС Little Seoul',
    position: Object.freeze({ x: -724.62, y: -935.16, z: 19.21 })
  }),
  Object.freeze({
    id: 'la-mesa',
    name: 'АЗС La Mesa',
    position: Object.freeze({ x: 819.65, y: -1028.85, z: 26.40 })
  }),
  Object.freeze({
    id: 'mirror-park',
    name: 'АЗС Mirror Park',
    position: Object.freeze({ x: 1181.38, y: -330.85, z: 69.32 })
  }),
  Object.freeze({
    id: 'vinewood',
    name: 'АЗС Vinewood',
    position: Object.freeze({ x: 620.84, y: 269.10, z: 103.09 })
  })
]);

const AUTO_FIRE_SITES = Object.freeze(INSPECTION_SITES.slice(0, 4));
const inspectionSiteById = new Map(INSPECTION_SITES.map((site) => [site.id, site]));

function isValidPosition(position) {
  return position &&
    Number.isFinite(Number(position.x)) &&
    Number.isFinite(Number(position.y)) &&
    Number.isFinite(Number(position.z)) &&
    Math.abs(Number(position.x)) <= 10000 &&
    Math.abs(Number(position.y)) <= 10000 &&
    Math.abs(Number(position.z)) <= 1000;
}

function distanceSquared(first, second) {
  if (!isValidPosition(first) || !isValidPosition(second)) return Infinity;
  const dx = Number(first.x) - Number(second.x);
  const dy = Number(first.y) - Number(second.y);
  const dz = Number(first.z) - Number(second.z);
  return dx * dx + dy * dy + dz * dz;
}

function copyIncident(incident) {
  return {
    ...incident,
    position: { ...incident.position }
  };
}

function hasUnpaidFine(report) {
  return report && report.fineStatus === 'unpaid' &&
    Number.isSafeInteger(report.fineAmount) && report.fineAmount > 0;
}

function retainReports(reports) {
  const recentIds = new Set(reports.slice(-MAX_STORED_REPORTS).map((report) => report.id));
  const fineIds = new Set(
    reports
      .filter((report) => Number.isSafeInteger(report.fineAmount))
      .slice(-MAX_STORED_FINES)
      .map((report) => report.id)
  );
  return reports.filter((report) =>
    recentIds.has(report.id) || fineIds.has(report.id) || hasUnpaidFine(report)
  );
}

function validStoredReport(report) {
  if (!report || typeof report !== 'object' || Array.isArray(report) ||
      !/^[a-f0-9]{24}$/i.test(report.id) ||
      !staticIdPattern.test(report.inspectorStaticId) ||
      typeof report.inspectorName !== 'string' ||
      report.inspectorName.length < 1 ||
      report.inspectorName.length > 64 ||
      !INSPECTION_RESULTS.has(report.result) ||
      typeof report.note !== 'string' ||
      report.note.length > 240 ||
      typeof report.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(report.createdAt))) {
    return false;
  }

  const businessId = report.businessId === undefined ? null : report.businessId;
  const hasBusiness = typeof businessId === 'string' &&
    businessIdPattern.test(businessId) &&
    typeof report.businessName === 'string' &&
    report.businessName.length >= 2 &&
    report.businessName.length <= 48 &&
    report.siteId === null;
  const hasSite = businessId === null && inspectionSiteById.has(report.siteId);
  if ((!hasBusiness && !hasSite) || typeof report.siteName !== 'string' ||
      report.siteName.length < 1 || report.siteName.length > 80) {
    return false;
  }

  const ownerStaticId = report.businessOwnerStaticId === undefined
    ? null
    : report.businessOwnerStaticId;
  const ownerName = report.businessOwnerName === undefined ? null : report.businessOwnerName;
  if (ownerStaticId !== null &&
      (!hasBusiness || !staticIdPattern.test(ownerStaticId) ||
       typeof ownerName !== 'string' || ownerName.length < 1 || ownerName.length > 80)) {
    return false;
  }

  const fineAmount = report.fineAmount === undefined ? null : report.fineAmount;
  const fineStatus = report.fineStatus === undefined ? null : report.fineStatus;
  const finePaidAt = report.finePaidAt === undefined ? null : report.finePaidAt;
  if (fineAmount === null) {
    return fineStatus === null && finePaidAt === null;
  }

  return hasBusiness &&
    ownerStaticId !== null &&
    report.result === 'violation' &&
    Number.isSafeInteger(fineAmount) &&
    fineAmount >= MIN_FINE_AMOUNT &&
    fineAmount <= MAX_FINE_AMOUNT &&
    ((fineStatus === 'unpaid' && finePaidAt === null) ||
      (fineStatus === 'paid' && typeof finePaidAt === 'string' &&
       Number.isFinite(Date.parse(finePaidAt))));
}

function loadReports(filePath) {
  if (!filePath) return [];

  let contents;
  try {
    contents = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }

  const parsed = JSON.parse(contents);
  if (!Array.isArray(parsed) || !parsed.every(validStoredReport)) {
    throw new Error('MCHS inspection report data has an invalid format.');
  }
  return retainReports(parsed);
}

function saveReports(filePath, reports) {
  if (!filePath) return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(reports, null, 2), 'utf8');
  fs.renameSync(temporaryPath, filePath);
}

class MchsManager {
  constructor(options) {
    const config = options || {};
    this.maxActiveIncidents = Number.isSafeInteger(config.maxActiveIncidents) &&
      config.maxActiveIncidents > 0
      ? config.maxActiveIncidents
      : MAX_ACTIVE_INCIDENTS;
    this.incidentTtlMs = Number.isSafeInteger(config.incidentTtlMs) &&
      config.incidentTtlMs > 0
      ? config.incidentTtlMs
      : INCIDENT_TTL_MS;
    this.reportFilePath = config.reportFilePath || null;
    this.activeIncidents = new Map();
    this.reports = loadReports(this.reportFilePath);
  }

  createIncident(input, now) {
    const request = input || {};
    const createdAt = Number.isFinite(now) ? now : Date.now();
    this.expireIncidents(createdAt);
    if (this.activeIncidents.size >= this.maxActiveIncidents ||
        !isValidPosition(request.position) ||
        !['citizen_call', 'automatic'].includes(request.source)) {
      return null;
    }

    const site = request.siteId ? inspectionSiteById.get(request.siteId) : null;
    if (request.siteId && !site) return null;
    const position = {
      x: Number(request.position.x),
      y: Number(request.position.y),
      z: Number(request.position.z)
    };
    const nearbyIncident = Array.from(this.activeIncidents.values()).some((incident) =>
      distanceSquared(incident.position, position) <= 40 * 40
    );
    if (nearbyIncident) return null;

    const incident = {
      id: crypto.randomBytes(12).toString('hex'),
      source: request.source,
      callerStaticId: /^\d{3}-\d{3}$/.test(request.callerStaticId || '')
        ? request.callerStaticId
        : null,
      siteId: site ? site.id : null,
      siteName: site ? site.name : null,
      position,
      createdAt,
      expiresAt: createdAt + this.incidentTtlMs
    };
    this.activeIncidents.set(incident.id, incident);
    return copyIncident(incident);
  }

  expireIncidents(now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    let removed = 0;
    for (const [id, incident] of this.activeIncidents) {
      if (incident.expiresAt <= currentTime) {
        this.activeIncidents.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  activeIncidentsAt(now) {
    this.expireIncidents(now);
    return Array.from(this.activeIncidents.values(), copyIncident);
  }

  getIncident(id, now) {
    this.expireIncidents(now);
    const incident = this.activeIncidents.get(id);
    return incident ? copyIncident(incident) : null;
  }

  completeIncident(id, now) {
    this.expireIncidents(now);
    const incident = this.activeIncidents.get(id);
    if (!incident) return null;
    this.activeIncidents.delete(id);
    return copyIncident(incident);
  }

  restoreIncident(incident, now) {
    const currentTime = Number.isFinite(now) ? now : Date.now();
    if (!incident || typeof incident.id !== 'string' ||
        !/^[a-f0-9]{24}$/i.test(incident.id) ||
        !isValidPosition(incident.position) ||
        !Number.isFinite(incident.expiresAt) ||
        incident.expiresAt <= currentTime ||
        this.activeIncidents.has(incident.id) ||
        this.activeIncidents.size >= this.maxActiveIncidents) {
      return false;
    }
    this.activeIncidents.set(incident.id, copyIncident(incident));
    return true;
  }

  nearestInspectionSite(position, radius) {
    const allowedRadius = Number.isFinite(Number(radius))
      ? Math.max(0, Number(radius))
      : INSPECTION_RADIUS_METERS;
    const radiusSquared = allowedRadius * allowedRadius;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const site of INSPECTION_SITES) {
      const currentDistance = distanceSquared(position, site.position);
      if (currentDistance <= radiusSquared && currentDistance < nearestDistance) {
        nearest = site;
        nearestDistance = currentDistance;
      }
    }
    return nearest;
  }

  recordInspection(input, now) {
    const request = input || {};
    const site = inspectionSiteById.get(request.siteId);
    const businessId = request.businessId || null;
    const businessName = String(request.businessName || '').trim();
    const businessOwnerStaticId = request.businessOwnerStaticId || null;
    const businessOwnerName = request.businessOwnerName
      ? String(request.businessOwnerName).trim()
      : null;
    const inspectorName = String(request.inspectorName || '').trim();
    const note = String(request.note || '').trim();
    const hasBusiness = typeof businessId === 'string' &&
      businessIdPattern.test(businessId) &&
      businessName.length >= 2 && businessName.length <= 48 &&
      request.siteId === null;
    const hasSite = !businessId && site;
    const fineAmount = request.fineAmount === undefined || request.fineAmount === null
      ? null
      : Number(request.fineAmount);
    const hasFine = fineAmount !== null;
    if ((!hasBusiness && !hasSite) ||
        (businessOwnerStaticId !== null &&
          (!hasBusiness || !staticIdPattern.test(businessOwnerStaticId) ||
           !businessOwnerName || businessOwnerName.length > 80)) ||
        (hasFine &&
          (!hasBusiness || !businessOwnerStaticId || request.result !== 'violation' ||
           !Number.isSafeInteger(fineAmount) ||
           fineAmount < MIN_FINE_AMOUNT || fineAmount > MAX_FINE_AMOUNT ||
           this.reports.filter(hasUnpaidFine).length >= MAX_UNPAID_FINES)) ||
        !staticIdPattern.test(request.inspectorStaticId || '') ||
        !inspectorName || inspectorName.length > 64 ||
        !INSPECTION_RESULTS.has(request.result) || note.length > 240) {
      return null;
    }

    const createdAt = Number.isFinite(now) ? now : Date.now();
    const report = {
      id: crypto.randomBytes(12).toString('hex'),
      inspectorStaticId: request.inspectorStaticId,
      inspectorName,
      siteId: hasBusiness ? null : site.id,
      siteName: hasBusiness ? businessName : site.name,
      businessId: hasBusiness ? businessId : null,
      businessName: hasBusiness ? businessName : null,
      businessOwnerStaticId: hasBusiness ? businessOwnerStaticId : null,
      businessOwnerName: hasBusiness ? businessOwnerName : null,
      result: request.result,
      note,
      fineAmount,
      fineStatus: hasFine ? 'unpaid' : null,
      finePaidAt: null,
      createdAt: new Date(createdAt).toISOString()
    };
    const nextReports = retainReports(this.reports.concat(report));
    saveReports(this.reportFilePath, nextReports);
    this.reports = nextReports;
    return { ...report };
  }

  finesFor(staticId) {
    if (!staticIdPattern.test(String(staticId || ''))) return [];
    return this.reports
      .filter((report) => report.businessOwnerStaticId === staticId && report.fineAmount)
      .slice()
      .reverse()
      .map((report) => ({
        id: report.id,
        businessName: report.businessName,
        inspectorName: report.inspectorName,
        amount: report.fineAmount,
        note: report.note,
        status: report.fineStatus,
        createdAt: report.createdAt,
        paidAt: report.finePaidAt
      }));
  }

  payFine(fineId, staticId, character, saveAccounts, now) {
    if (typeof fineId !== 'string' || !/^[a-f0-9]{24}$/i.test(fineId) ||
        !staticIdPattern.test(String(staticId || '')) ||
        !character || typeof saveAccounts !== 'function') {
      return { error: 'invalid-request' };
    }

    const report = this.reports.find((entry) => entry.id === fineId);
    if (!report || report.businessOwnerStaticId !== staticId ||
        !report.fineAmount) return { error: 'fine-not-found' };
    if (report.fineStatus !== 'unpaid') return { error: 'fine-already-paid' };
    if (!Number.isSafeInteger(character.bank) || character.bank < 0) {
      return { error: 'invalid-balance' };
    }
    if (character.bank < report.fineAmount) {
      return { error: 'insufficient-funds' };
    }

    const previousReports = this.reports;
    const previousBank = character.bank;
    const paidAt = new Date(Number.isFinite(now) ? now : Date.now()).toISOString();
    const paidReport = { ...report, fineStatus: 'paid', finePaidAt: paidAt };
    const nextReports = retainReports(this.reports.map((entry) =>
      entry.id === fineId ? paidReport : entry
    ));
    let reportsSaved = false;
    try {
      character.bank -= report.fineAmount;
      saveReports(this.reportFilePath, nextReports);
      reportsSaved = true;
      this.reports = nextReports;
      saveAccounts();
      return {
        fine: {
          id: paidReport.id,
          amount: paidReport.fineAmount,
          businessName: paidReport.businessName,
          status: paidReport.fineStatus,
          paidAt: paidReport.finePaidAt
        },
        bank: character.bank
      };
    } catch (error) {
      character.bank = previousBank;
      this.reports = previousReports;
      if (reportsSaved) {
        try {
          saveReports(this.reportFilePath, previousReports);
        } catch (rollbackError) {
          const failure = new Error('Fine payment failed and its rollback could not be saved.');
          failure.cause = error;
          failure.rollbackError = rollbackError;
          throw failure;
        }
      }
      throw error;
    }
  }

  latestReports(limit) {
    const count = Number.isSafeInteger(limit) ? Math.max(0, Math.min(20, limit)) : 5;
    if (count === 0) return [];
    return this.reports.slice(-count).reverse().map((report) => ({ ...report }));
  }
}

module.exports = {
  AUTO_FIRE_SITES,
  INCIDENT_TTL_MS,
  INSPECTION_RADIUS_METERS,
  INSPECTION_SITES,
  MAX_ACTIVE_INCIDENTS,
  MAX_FINE_AMOUNT,
  MAX_UNPAID_FINES,
  MIN_FINE_AMOUNT,
  MchsManager,
  distanceSquared,
  isValidPosition
};

const vehicles = Object.freeze({
  blista: Object.freeze({ name: 'Blista', plate: 'TESTBLI' }),
  bmwm5g90: Object.freeze({ name: 'BMW M5 G90', plate: 'TESTM5' }),
  ragerp_vaz2106: Object.freeze({ name: 'ВАЗ-2106', plate: 'TEST2106' }),
  ragerp_vaz2114: Object.freeze({ name: 'ВАЗ-2114', plate: 'TEST2114' })
});
const dlcVehicles = require('./dlc-vehicle-models.json');

function getVehicle(modelId, dealershipVehicles) {
  if (typeof modelId !== 'string') return null;
  const normalizedModelId = modelId.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(vehicles, normalizedModelId)) {
    return vehicles[normalizedModelId];
  }

  const catalogVehicle = getVehicleCatalog(dealershipVehicles).find((vehicle) =>
    vehicle.spawnable && vehicle.modelId === normalizedModelId
  );
  return catalogVehicle
    ? { name: catalogVehicle.name, plate: catalogVehicle.plate }
    : null;
}

function getVehicleCatalog(dealershipVehicles) {
  const catalog = Object.keys(vehicles).map((modelId) => ({
    modelId,
    name: vehicles[modelId].name,
    plate: vehicles[modelId].plate,
    spawnable: true
  }));
  const knownModels = new Set(catalog.map((vehicle) => vehicle.modelId));
  const knownCatalogIds = new Set();

  dlcVehicles.forEach((vehicle) => {
    const modelId = vehicle.modelId;
    if (knownModels.has(modelId)) return;
    knownModels.add(modelId);
    catalog.push({
      modelId,
      name: vehicle.name || modelId,
      plate: `TEST${modelId.replace(/[^a-z0-9]/g, '').slice(0, 4).toUpperCase()}`,
      spawnable: true
    });
  });

  (Array.isArray(dealershipVehicles) ? dealershipVehicles : []).forEach((vehicle) => {
    if (!vehicle || typeof vehicle !== 'object') return;
    const catalogId = String(vehicle.id || '').trim();
    const name = typeof vehicle.name === 'string' && vehicle.name.trim()
      ? vehicle.name.trim()
      : catalogId;
    const modelId = typeof vehicle.model === 'string'
      ? vehicle.model.trim().toLowerCase()
      : '';
    if (modelId && /^[a-z0-9_]+$/.test(modelId)) {
      if (knownModels.has(modelId)) return;
      knownModels.add(modelId);
      catalog.push({
        modelId,
        name: name || modelId,
        plate: `TEST${modelId.replace(/[^a-z0-9]/g, '').slice(0, 4).toUpperCase()}`,
        spawnable: true
      });
      return;
    }

    if (!catalogId || knownCatalogIds.has(catalogId)) return;
    knownCatalogIds.add(catalogId);
    catalog.push({
      catalogId,
      modelId: '',
      name: name || catalogId,
      plate: '',
      spawnable: false
    });
  });
  return catalog;
}

function getSupportedModelIds(dealershipVehicles) {
  return getVehicleCatalog(dealershipVehicles)
    .filter((vehicle) => vehicle.spawnable)
    .map((vehicle) => vehicle.modelId);
}

function spawnPosition(position, heading, distance) {
  const x = Number(position && position.x);
  const y = Number(position && position.y);
  const z = Number(position && position.z);
  const angle = Number(heading);
  const offset = distance === undefined ? 5 : Number(distance);
  if (![x, y, z, angle, offset].every(Number.isFinite) || offset < 0) return null;

  const radians = angle * Math.PI / 180;
  return {
    x: x - Math.sin(radians) * offset,
    y: y + Math.cos(radians) * offset,
    z: z + 0.3
  };
}

module.exports = {
  getVehicle,
  getVehicleCatalog,
  getSupportedModelIds,
  spawnPosition
};

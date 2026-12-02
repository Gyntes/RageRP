(function (root, factory) {
  const logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
  if (root) root.ragerpDashboardLogic = logic;
})(typeof globalThis !== 'undefined' ? globalThis :
  typeof window !== 'undefined' ? window : null, function () {
  const supportedVehicleModels = Object.freeze([
    'blista',
    'bmwm5g90',
    'ragerp_vaz2106',
    'ragerp_vaz2114',
    '2103',
    'vaz2114'
  ]);
  const supportedVehicleModelSet = new Set(supportedVehicleModels);

  function isSupportedVehicleModel(model) {
    return typeof model === 'string' &&
      supportedVehicleModelSet.has(model.toLowerCase());
  }

  function vehicleDisplayName(model) {
    if (model === 'bmwm5g90') return 'BMW M5';
    if (model === 'ragerp_vaz2106' || model === '2103') return 'ВАЗ-2106';
    if (model === 'ragerp_vaz2114' || model === 'vaz2114') return 'ВАЗ-2114';
    return 'Blista';
  }

  function formatOdometer(value) {
    const kilometers = Number(value);
    if (!Number.isFinite(kilometers)) return '0000000.0';
    const [whole, fraction] = Math.max(0, Math.min(1000000000, kilometers))
      .toFixed(1)
      .split('.');
    return `${whole.padStart(7, '0')}.${fraction}`;
  }

  return {
    isCheckEngineRequired: function (engineHealth) {
      const health = Number(engineHealth);
      return Number.isFinite(health) && health <= 500;
    },
    formatOdometer,
    isSupportedVehicleModel,
    supportedVehicleModels,
    vehicleDisplayName
  };
});

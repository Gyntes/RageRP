require('./ragerp/dashboard/logic');
require('./ragerp');
globalThis.__loadTulaVanillaSuppressionData = function() {
  if (!globalThis.__tulaVanillaSuppressionData) {
    require('./ragerp/data/tula_vanilla_suppression.js');
  }
  const data = globalThis.__tulaVanillaSuppressionData;
  if (!data) throw new Error('Tula vanilla suppression data did not load.');
  return data;
};
require('./ragerp/maptest-suppression');

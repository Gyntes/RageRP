const SUPPORTED_FACTION_IDS = Object.freeze([
  'police',
  'gibdd',
  'fsb',
  'rosgvardiya',
  'fso',
  'fsin',
  'mchs',
  'prosecutor',
  'investigative_committee',
  'medical',
  'government',
  'army'
]);

const UNIFORMS = Object.freeze({
  police: Object.freeze({ torso: 0, legs: 0, shoes: 0, undershirt: 0, top: 1 }),
  gibdd: Object.freeze({ torso: 0, legs: 1, shoes: 1, undershirt: 0, top: 2 }),
  fsb: Object.freeze({ torso: 0, legs: 2, shoes: 2, undershirt: 0, top: 3 }),
  rosgvardiya: Object.freeze({ torso: 0, legs: 3, shoes: 0, undershirt: 0, top: 4 }),
  fso: Object.freeze({ torso: 0, legs: 0, shoes: 1, undershirt: 0, top: 5 }),
  fsin: Object.freeze({ torso: 0, legs: 1, shoes: 2, undershirt: 0, top: 6 }),
  mchs: Object.freeze({ torso: 0, legs: 2, shoes: 0, undershirt: 0, top: 7 }),
  prosecutor: Object.freeze({ torso: 0, legs: 3, shoes: 1, undershirt: 0, top: 8 }),
  investigative_committee: Object.freeze({
    torso: 0,
    legs: 0,
    shoes: 2,
    undershirt: 0,
    top: 9
  }),
  medical: Object.freeze({ torso: 0, legs: 1, shoes: 0, undershirt: 0, top: 10 }),
  government: Object.freeze({ torso: 0, legs: 2, shoes: 1, undershirt: 0, top: 11 }),
  army: Object.freeze({ torso: 0, legs: 3, shoes: 2, undershirt: 0, top: 12 })
});

const ARMY_RANK_UNIFORMS = Object.freeze({
  member: Object.freeze({
    style: 'field',
    male: Object.freeze({
      torso: 0,
      legs: 9,
      shoes: 24,
      undershirt: 0,
      vest: 15,
      top: 232,
      headwear: Object.freeze({ slot: 0, drawable: 6, texture: 0 })
    }),
    female: Object.freeze({
      torso: 0,
      legs: 11,
      shoes: 24,
      undershirt: 0,
      vest: 17,
      top: 242,
      headwear: Object.freeze({ slot: 0, drawable: 6, texture: 0 })
    })
  }),
  senior: Object.freeze({
    style: 'service',
    male: Object.freeze({
      torso: 0,
      legs: 9,
      shoes: 24,
      undershirt: 0,
      vest: 15,
      top: 233,
      headwear: Object.freeze({ slot: 0, drawable: 6, texture: 0 })
    }),
    female: Object.freeze({
      torso: 0,
      legs: 11,
      shoes: 24,
      undershirt: 0,
      vest: 17,
      top: 243,
      headwear: Object.freeze({ slot: 0, drawable: 6, texture: 0 })
    })
  }),
  leader: Object.freeze({
    style: 'command',
    male: Object.freeze({
      torso: 0,
      legs: 41,
      shoes: 24,
      undershirt: 0,
      vest: 0,
      top: 54
    }),
    female: Object.freeze({
      torso: 0,
      legs: 42,
      shoes: 24,
      undershirt: 0,
      vest: 0,
      top: 47
    })
  })
});

function uniformFor(factionId, gender, rankTier) {
  if (!SUPPORTED_FACTION_IDS.includes(factionId) ||
      (gender !== 'male' && gender !== 'female')) return null;
  if (factionId === 'army') {
    const armyUniform = ARMY_RANK_UNIFORMS[rankTier] ||
      ARMY_RANK_UNIFORMS.member;
    return { style: armyUniform.style, ...armyUniform[gender] };
  }
  return { ...UNIFORMS[factionId] };
}

function applyUniform(player, factionId, gender, rankTier) {
  if (!player ||
      typeof player.setClothes !== 'function' ||
      typeof player.clearProp !== 'function') {
    throw new TypeError('RAGE:MP clothing API is unavailable.');
  }
  const uniform = uniformFor(factionId, gender, rankTier);
  if (!uniform) throw new TypeError('Invalid faction uniform.');
  if (uniform.headwear && typeof player.setProp !== 'function') {
    throw new TypeError('RAGE:MP prop API is unavailable.');
  }

  player.clearProp(0);
  player.setClothes(3, uniform.torso, 0, 0);
  player.setClothes(4, uniform.legs, 0, 0);
  player.setClothes(6, uniform.shoes, 0, 0);
  player.setClothes(8, uniform.undershirt, 0, 0);
  player.setClothes(9, uniform.vest || 0, 0, 0);
  player.setClothes(11, uniform.top, 0, 0);
  if (uniform.headwear) {
    player.setProp(
      uniform.headwear.slot,
      uniform.headwear.drawable,
      uniform.headwear.texture
    );
  }
}

module.exports = {
  SUPPORTED_FACTION_IDS,
  applyUniform,
  uniformFor
};

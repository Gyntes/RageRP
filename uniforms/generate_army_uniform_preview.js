const fs = require('node:fs');
const path = require('node:path');

const obj = ['mtllib army_uniform_base.mtl'];
let vertexCount = 0;
const stats = { vertices: 0, faces: 0, variants: 0 };

function vecAdd(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function vecSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vecScale(a, scale) {
  return [a[0] * scale, a[1] * scale, a[2] * scale];
}

function vecCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function vecNormalize(value) {
  const length = Math.hypot(value[0], value[1], value[2]);
  return value.map((component) => component / length);
}

function addMesh(name, material, vertices, faces) {
  obj.push(`o ${name}`, `usemtl ${material}`);
  const start = vertexCount + 1;
  for (const vertex of vertices) {
    obj.push(`v ${vertex.map((part) => part.toFixed(5)).join(' ')}`);
    vertexCount += 1;
  }
  for (const face of faces) {
    obj.push(`f ${face.map((index) => start + index).join(' ')}`);
    stats.faces += 1;
  }
  stats.vertices += vertices.length;
}

function addBox(name, material, center, size) {
  const [x, y, z] = center;
  const [width, depth, height] = size;
  const x0 = x - width / 2;
  const x1 = x + width / 2;
  const y0 = y - depth / 2;
  const y1 = y + depth / 2;
  const z0 = z - height / 2;
  const z1 = z + height / 2;
  const vertices = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]
  ];
  const faces = [
    [0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4],
    [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]
  ];
  addMesh(name, material, vertices, faces);
}

function addSphere(name, material, center, radius, segments = 10, rings = 6) {
  const vertices = [];
  const faces = [];
  vertices.push([center[0], center[1], center[2] + radius[2]]);
  for (let ring = 1; ring < rings; ring += 1) {
    const theta = Math.PI * ring / rings;
    for (let segment = 0; segment < segments; segment += 1) {
      const phi = Math.PI * 2 * segment / segments;
      vertices.push([
        center[0] + radius[0] * Math.sin(theta) * Math.cos(phi),
        center[1] + radius[1] * Math.sin(theta) * Math.sin(phi),
        center[2] + radius[2] * Math.cos(theta)
      ]);
    }
  }
  const bottomIndex = vertices.length;
  vertices.push([center[0], center[1], center[2] - radius[2]]);
  for (let segment = 0; segment < segments; segment += 1) {
    const next = (segment + 1) % segments;
    faces.push([0, 1 + segment, 1 + next]);
  }
  for (let ring = 0; ring < rings - 2; ring += 1) {
    const currentStart = 1 + ring * segments;
    const nextStart = currentStart + segments;
    for (let segment = 0; segment < segments; segment += 1) {
      const next = (segment + 1) % segments;
      faces.push([
        currentStart + segment,
        nextStart + segment,
        nextStart + next,
        currentStart + next
      ]);
    }
  }
  const lastRing = 1 + (rings - 2) * segments;
  for (let segment = 0; segment < segments; segment += 1) {
    const next = (segment + 1) % segments;
    faces.push([lastRing + segment, bottomIndex, lastRing + next]);
  }
  addMesh(name, material, vertices, faces);
}

function addLoft(name, material, centerX, centerY, rings) {
  const vertices = [];
  const faces = [];
  const corners = [
    [-0.62, -1], [0.62, -1], [1, -0.62], [1, 0.62],
    [0.62, 1], [-0.62, 1], [-1, 0.62], [-1, -0.62]
  ];
  for (const [z, width, depth] of rings) {
    for (const [xFactor, yFactor] of corners) {
      vertices.push([
        centerX + xFactor * width,
        centerY + yFactor * depth,
        z
      ]);
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    const currentStart = ring * corners.length;
    const nextStart = currentStart + corners.length;
    for (let corner = 0; corner < corners.length; corner += 1) {
      const nextCorner = (corner + 1) % corners.length;
      faces.push([
        currentStart + corner,
        currentStart + nextCorner,
        nextStart + nextCorner,
        nextStart + corner
      ]);
    }
  }
  faces.push(Array.from({ length: corners.length - 1 }, (_, index) => corners.length - 1 - index));
  const lastStart = (rings.length - 1) * corners.length;
  faces.push(Array.from({ length: corners.length }, (_, index) => lastStart + index));
  addMesh(name, material, vertices, faces);
}

function addCylinderBetween(name, material, start, end, startRadius, endRadius, sides = 9) {
  const axis = vecNormalize(vecSub(end, start));
  const reference = Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0];
  const u = vecNormalize(vecCross(axis, reference));
  const v = vecCross(axis, u);
  const vertices = [];
  const faces = [];
  for (const [point, radius] of [[start, startRadius], [end, endRadius]]) {
    for (let side = 0; side < sides; side += 1) {
      const angle = Math.PI * 2 * side / sides;
      const offset = vecAdd(
        vecScale(u, Math.cos(angle) * radius),
        vecScale(v, Math.sin(angle) * radius)
      );
      vertices.push(vecAdd(point, offset));
    }
  }
  for (let side = 0; side < sides; side += 1) {
    const next = (side + 1) % sides;
    faces.push([side, next, sides + next, sides + side]);
  }
  faces.push(Array.from({ length: sides }, (_, index) => sides - index - 1));
  faces.push(Array.from({ length: sides }, (_, index) => sides + index));
  addMesh(name, material, vertices, faces);
}

function addFlag(cx, side, materialPrefix) {
  const patchX = cx + side * 0.33;
  const z = 1.32;
  addBox('flag_patch_backing', 'patch_border', [patchX, -0.108, z], [0.115, 0.016, 0.085]);
  const stripes = [
    ['flag_white', z + 0.025],
    ['flag_blue', z],
    ['flag_red', z - 0.025]
  ];
  for (const [material, stripeZ] of stripes) {
    addBox(`flag_${materialPrefix}_${material}`, material, [patchX, -0.119, stripeZ], [0.096, 0.008, 0.022]);
  }
}

function addFieldKit(prefix, centerX) {
  addLoft(`${prefix}_plate_carrier`, 'armor_olive', centerX, 0, [
    [1.11, 0.225, 0.15],
    [1.34, 0.285, 0.16],
    [1.48, 0.265, 0.145]
  ]);
  addBox(
    `${prefix}_front_plate`,
    'armor_dark',
    [centerX, -0.164, 1.315],
    [0.34, 0.025, 0.285]
  );
  addBox(
    `${prefix}_rear_plate`,
    'armor_dark',
    [centerX, 0.164, 1.315],
    [0.34, 0.025, 0.285]
  );
  addBox(
    `${prefix}_backpack`,
    'gear_olive',
    [centerX, 0.265, 1.39],
    [0.39, 0.25, 0.43]
  );
  addBox(
    `${prefix}_backpack_lid`,
    'armor_olive',
    [centerX, 0.265, 1.625],
    [0.34, 0.235, 0.07]
  );
  addBox(
    `${prefix}_backpack_roll`,
    'gear_olive',
    [centerX, 0.285, 1.665],
    [0.31, 0.19, 0.065]
  );
  addBox(
    `${prefix}_backpack_rear_pocket`,
    'armor_olive',
    [centerX, 0.411, 1.385],
    [0.23, 0.04, 0.18]
  );
  addBox(
    `${prefix}_backpack_rear_flap`,
    'gear_olive',
    [centerX, 0.436, 1.465],
    [0.23, 0.015, 0.028]
  );
  for (const z of [1.24, 1.53]) {
    addBox(
      `${prefix}_backpack_horizontal_strap_${z}`,
      'strap_dark',
      [centerX, 0.405, z],
      [0.36, 0.02, 0.025]
    );
  }

  for (const side of [-1, 1]) {
    addBox(
      `${prefix}_carrier_strap_${side}`,
      'gear_olive',
      [centerX + side * 0.17, -0.176, 1.34],
      [0.045, 0.025, 0.35]
    );
    addBox(
      `${prefix}_backpack_side_pouch_${side}`,
      'armor_olive',
      [centerX + side * 0.23, 0.245, 1.36],
      [0.105, 0.18, 0.22]
    );
    addBox(
      `${prefix}_backpack_compression_strap_${side}`,
      'strap_dark',
      [centerX + side * 0.17, 0.405, 1.39],
      [0.025, 0.025, 0.37]
    );
    addBox(
      `${prefix}_belt_pouch_${side}`,
      'gear_olive',
      [centerX + side * 0.235, -0.14, 0.99],
      [0.10, 0.09, 0.13]
    );
    addBox(
      `${prefix}_knee_pad_${side}`,
      'armor_olive',
      [centerX + side * 0.115, -0.089, 0.56],
      [0.145, 0.04, 0.16]
    );
  }

  addBox(
    `${prefix}_radio`,
    'gear_olive',
    [centerX + 0.215, -0.202, 1.445],
    [0.075, 0.07, 0.13]
  );
  addCylinderBetween(
    `${prefix}_radio_antenna`,
    'strap_dark',
    [centerX + 0.22, -0.205, 1.5],
    [centerX + 0.235, -0.205, 1.66],
    0.006,
    0.003,
    6
  );
}

function buildFigure(style, division, unitMaterial, centerX) {
  const prefix = `${style}_${division}`;
  const jacket = style === 'service' ? 'service_green' : 'field_olive';
  const trousers = style === 'service' ? 'service_trousers' : 'field_trousers';
  const cap = style === 'service' ? 'service_green' : 'field_olive';
  const epaulette = style === 'service' ? 'epaulette_service' : 'epaulette_field';
  const rankMark = style === 'service' ? 'rank_gold' : 'rank_field_gold';
  const handMaterial = style === 'field' ? 'field_gloves' : 'skin';
  const patchX = centerX - 0.33;

  obj.push(`g ${prefix}`);

  addSphere(`${prefix}_head`, 'skin', [centerX, 0, 1.72], [0.115, 0.12, 0.145]);
  addCylinderBetween(
    `${prefix}_neck`, 'skin',
    [centerX, 0, 1.55], [centerX, 0, 1.62], 0.075, 0.075
  );
  if (style === 'field') {
    addSphere(`${prefix}_helmet_shell`, cap, [centerX, 0, 1.99], [0.215, 0.18, 0.12]);
    addSphere(`${prefix}_helmet_rim`, cap, [centerX, -0.005, 1.925], [0.23, 0.195, 0.025]);
    addBox(
      `${prefix}_helmet_front_mount`,
      'helmet_hardware',
      [centerX, -0.176, 2.015],
      [0.075, 0.025, 0.055]
    );
    for (const side of [-1, 1]) {
      addBox(
        `${prefix}_helmet_rail_${side}`,
        'helmet_hardware',
        [centerX + side * 0.195, -0.005, 1.99],
        [0.025, 0.13, 0.035]
      );
      addCylinderBetween(
        `${prefix}_helmet_chinstrap_${side}`,
        'strap_dark',
        [centerX + side * 0.15, -0.08, 1.93],
        [centerX + side * 0.07, -0.11, 1.77],
        0.009,
        0.009,
        6
      );
    }
  } else {
    addSphere(`${prefix}_cap_crown`, cap, [centerX, 0, 1.96], [0.205, 0.17, 0.075]);
    addBox(`${prefix}_cap_band`, 'rank_gold', [centerX, -0.005, 1.925], [0.365, 0.275, 0.025]);
    addBox(`${prefix}_cap_red_piping`, 'epaulette_service', [centerX, -0.15, 1.922], [0.24, 0.012, 0.008]);
    addSphere(`${prefix}_cap_brim`, cap, [centerX, -0.105, 1.91], [0.235, 0.19, 0.025]);
    addSphere(`${prefix}_cap_crest`, 'rank_gold', [centerX, -0.176, 1.962], [0.028, 0.012, 0.032], 8, 5);
    addBox(`${prefix}_cap_crest_bar`, 'epaulette_service', [centerX, -0.183, 1.958], [0.034, 0.006, 0.006]);
  }

  addLoft(`${prefix}_jacket`, jacket, centerX, 0, [
    [1.01, 0.205, 0.115],
    [1.25, 0.225, 0.125],
    [1.52, 0.315, 0.135]
  ]);
  addBox(`${prefix}_collar_left`, 'undershirt', [centerX - 0.07, -0.145, 1.505], [0.105, 0.035, 0.08]);
  addBox(`${prefix}_collar_right`, 'undershirt', [centerX + 0.07, -0.145, 1.505], [0.105, 0.035, 0.08]);

  for (const side of [-1, 1]) {
    addCylinderBetween(
      `${prefix}_sleeve_${side}`,
      jacket,
      [centerX + side * 0.25, 0, 1.47],
      [centerX + side * 0.34, 0, 1.035],
      0.105,
      0.066
    );
    addCylinderBetween(
      `${prefix}_cuff_${side}`,
      jacket,
      [centerX + side * 0.34, 0, 1.02],
      [centerX + side * 0.34, 0, 1.075],
      0.068,
      0.068
    );
    addSphere(
      `${prefix}_hand_${side}`,
      handMaterial,
      [centerX + side * 0.34, -0.008, 0.96],
      [0.058, 0.052, 0.08],
      8,
      5
    );
    addBox(
      `${prefix}_epaulette_${side}`,
      epaulette,
      [centerX + side * 0.21, -0.02, 1.535],
      [0.145, 0.13, 0.035]
    );
    addBox(
      `${prefix}_rank_mark_${side}`,
      rankMark,
      [centerX + side * 0.21, -0.092, 1.54],
      [0.055, 0.012, 0.009]
    );
  }

  addBox(`${prefix}_belt`, 'belt', [centerX, -0.006, 1.025], [0.43, 0.255, 0.055]);
  addBox(`${prefix}_buckle`, 'rank_gold', [centerX, -0.144, 1.025], [0.075, 0.018, 0.055]);
  for (const side of [-1, 1]) {
    addCylinderBetween(
      `${prefix}_trouser_leg_${side}`,
      trousers,
      [centerX + side * 0.115, 0.015, 0.96],
      [centerX + side * 0.125, 0.015, 0.24],
      0.115,
      0.078
    );
    addBox(
      `${prefix}_boot_${side}`,
      'boots',
      [centerX + side * 0.125, -0.055, 0.13],
      [0.19, 0.34, 0.22]
    );
    addBox(
      `${prefix}_boot_sole_${side}`,
      'boot_sole',
      [centerX + side * 0.125, -0.08, 0.025],
      [0.195, 0.37, 0.035]
    );
  }

  if (style === 'field') {
    addFieldKit(prefix, centerX);
  }

  for (const side of [-1, 1]) {
    if (style === 'field') {
      addBox(
        `${prefix}_magazine_pouch_${side}`,
        'gear_olive',
        [centerX + side * 0.105, -0.205, 1.225],
        [0.09, 0.065, 0.12]
      );
      addBox(
        `${prefix}_magazine_pouch_flap_${side}`,
        'armor_olive',
        [centerX + side * 0.105, -0.242, 1.278],
        [0.092, 0.018, 0.025]
      );
    } else {
      addBox(
        `${prefix}_chest_pocket_${side}`,
        jacket,
        [centerX + side * 0.115, -0.135, 1.315],
        [0.145, 0.022, 0.125]
      );
      addBox(
        `${prefix}_pocket_flap_${side}`,
        jacket,
        [centerX + side * 0.115, -0.15, 1.375],
        [0.145, 0.018, 0.026]
      );
      addBox(
        `${prefix}_button_${side}`,
        'rank_gold',
        [centerX + side * 0.115, -0.163, 1.374],
        [0.012, 0.008, 0.012]
      );
    }
    if (style === 'field') {
      addBox(
        `${prefix}_cargo_pocket_${side}`,
        trousers,
        [centerX + side * 0.22, -0.092, 0.66],
        [0.078, 0.035, 0.15]
      );
      addBox(
        `${prefix}_cargo_flap_${side}`,
        trousers,
        [centerX + side * 0.22, -0.113, 0.725],
        [0.08, 0.018, 0.025]
      );
    }
  }

  const chestTapeY = style === 'field' ? -0.19 : -0.157;
  addBox(`${prefix}_name_tape_border`, 'patch_border', [centerX - 0.105, chestTapeY, 1.42], [0.18, 0.018, 0.052]);
  addBox(`${prefix}_name_tape`, 'name_tape', [centerX - 0.105, chestTapeY - 0.013, 1.42], [0.16, 0.009, 0.036]);
  for (let mark = 0; mark < 6; mark += 1) {
    addBox(
      `${prefix}_name_glyph_${mark}`,
      'rank_gold',
      [centerX - 0.16 + mark * 0.021, chestTapeY - 0.02, 1.42],
      [0.006, 0.006, mark % 2 === 0 ? 0.019 : 0.014]
    );
  }
  addBox(`${prefix}_service_tape`, 'service_tape', [centerX + 0.105, chestTapeY, 1.42], [0.18, 0.018, 0.052]);
  addBox(`${prefix}_service_tape_text`, 'rank_gold', [centerX + 0.105, chestTapeY - 0.013, 1.42], [0.11, 0.008, 0.006]);

  addBox(`${prefix}_unit_patch_border`, 'patch_border', [patchX, -0.112, 1.32], [0.12, 0.018, 0.125]);
  addBox(`${prefix}_unit_patch`, unitMaterial, [patchX, -0.125, 1.32], [0.096, 0.009, 0.101]);
  addBox(`${prefix}_unit_mark`, 'rank_gold', [patchX, -0.132, 1.32], [0.045, 0.006, 0.008]);
  addFlag(centerX, 1, division);

  stats.variants += 1;
}

const divisions = [
  ['military_police', 'patch_military_police'],
  ['military_commissariat', 'patch_military_commissariat'],
  ['airborne', 'patch_airborne'],
  ['medical_service', 'patch_medical']
];

const centers = [-6.3, -4.5, -2.7, -0.9, 0.9, 2.7, 4.5, 6.3];
for (let index = 0; index < divisions.length; index += 1) {
  buildFigure('service', divisions[index][0], divisions[index][1], centers[index]);
}
for (let index = 0; index < divisions.length; index += 1) {
  buildFigure('field', divisions[index][0], divisions[index][1], centers[index + divisions.length]);
}

const materialColors = {
  service_green: '0.035 0.12 0.065',
  service_trousers: '0.03 0.085 0.05',
  undershirt: '0.73 0.70 0.58',
  field_olive: '0.17 0.19 0.07',
  field_trousers: '0.12 0.13 0.05',
  armor_olive: '0.13 0.17 0.12',
  armor_dark: '0.07 0.095 0.075',
  gear_olive: '0.18 0.21 0.15',
  strap_dark: '0.055 0.07 0.055',
  helmet_hardware: '0.035 0.045 0.04',
  field_gloves: '0.12 0.15 0.105',
  epaulette_service: '0.44 0.10 0.08',
  epaulette_field: '0.22 0.25 0.16',
  rank_gold: '0.82 0.65 0.27',
  rank_field_gold: '0.58 0.53 0.30',
  boots: '0.055 0.06 0.055',
  boot_sole: '0.025 0.028 0.025',
  belt: '0.09 0.10 0.085',
  skin: '0.63 0.43 0.31',
  patch_border: '0.63 0.15 0.12',
  name_tape: '0.17 0.20 0.14',
  service_tape: '0.06 0.12 0.08',
  flag_white: '0.90 0.89 0.82',
  flag_blue: '0.10 0.22 0.58',
  flag_red: '0.68 0.12 0.12',
  patch_military_police: '0.12 0.15 0.14',
  patch_military_commissariat: '0.48 0.11 0.10',
  patch_airborne: '0.12 0.27 0.55',
  patch_medical: '0.62 0.12 0.12'
};

const mtl = [];
for (const [name, color] of Object.entries(materialColors)) {
  mtl.push(
    `newmtl ${name}`,
    `Ka ${color}`,
    `Kd ${color}`,
    'Ks 0.12 0.12 0.12',
    'Ns 24',
    'illum 2',
    ''
  );
}

const outputDirectory = path.join(process.cwd(), 'uniforms');
fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(
  path.join(outputDirectory, 'army_uniform_base.obj'),
  `${obj.join('\n')}\n`,
  'utf8'
);
fs.writeFileSync(
  path.join(outputDirectory, 'army_uniform_base.mtl'),
  `${mtl.join('\n')}\n`,
  'utf8'
);

console.log(`Created ${stats.variants} static uniform variants, ${stats.vertices} vertices, ${stats.faces} faces.`);

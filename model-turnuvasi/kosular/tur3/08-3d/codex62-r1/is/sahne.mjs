import * as THREE from './vendor/three.module.min.js';

const WIDTH = 1920;
const HEIGHT = 1080;
const DURATION = 24.0;
const PAPER = '#F4E2CF';
const INK = '#181313';
const PURPLE = '#6E0DB0';
const LIGHT = '#EFE4D6';
const MID = '#CFC2B4';
const SHADE = '#A99C8E';
const PURPLE_LIGHT = '#9C58CE';
const PURPLE_SHADE = '#440770';
const PURPLE_DOT = '#1E0234';
const PAPER_TONES = [LIGHT, MID, SHADE];
const PURPLE_TONES = [PURPLE_LIGHT, PURPLE, PURPLE_SHADE, PURPLE_DOT];

// Starts in kelimeler-s10a.json. These are kept local so startup needs no fetch.
const cue = {
  profile: 0.40, stamp: 2.46, fan: 3.62, archive: 6.36, sweep: 8.12,
  question: 10.06, sweepEnd: 11.06, channel: 11.76, game: 12.60,
  apps: 13.86, examplesOut: 15.58, dimmed: 16.84, title: 17.30,
  isolate: 19.22, isolated: 21.38, paper: 22.25, paperFull: 23.20
};

const clamp01 = x => Math.max(0, Math.min(1, x));
const mix = (a, b, u) => a + (b - a) * u;
function ease(t, start, end) {
  const u = clamp01((t - start) / (end - start));
  return u * u * (3 - 2 * u);
}
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let bits = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    bits = (bits + Math.imul(bits ^ (bits >>> 7), 61 | bits)) ^ bits;
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
  };
}
function srgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return new THREE.Vector3((value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}
const inkRGB = srgb(INK);
const paperRGB = srgb(PAPER);

const canvas = document.getElementById('webgl');
const inkCanvas = document.getElementById('etiket');
const pen = inkCanvas.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(INK);
const camera = new THREE.PerspectiveCamera(36, WIDTH / HEIGHT, 0.1, 100);

const lamp = {
  uPool: { value: new THREE.Vector2() },
  uRadius: { value: 1 },
  uAmbient: { value: 0 },
  uStrength: { value: 0 }
};
const paperTurn = { value: 0 };
const opaque = { value: 1 };
const screenCoverage = { value: 0 };

const LIGHT_POOL = `
  uniform vec2 uPool;
  uniform float uRadius;
  uniform float uAmbient;
  uniform float uStrength;
  uniform float uKey;
  uniform float uUsePool;

  float exposure(vec3 world) {
    vec2 delta = (world.xz - uPool) * vec2(1.0, 0.48);
    float pool = 1.0 - smoothstep(0.38 * uRadius, uRadius, length(delta));
    return max(uKey, uUsePool * max(uAmbient, uStrength * pool));
  }
`;
const PRINT_DOTS = `
  float printDots(float spacing, float radius) {
    const float angle = 0.70710678;
    vec2 pixel = gl_FragCoord.xy;
    vec2 turned = vec2(pixel.x - pixel.y, pixel.x + pixel.y) * angle;
    float distanceToDot = length(fract(turned / spacing) - 0.5);
    return 1.0 - smoothstep(radius - 0.065, radius + 0.065, distanceToDot);
  }
`;
// Ordered coverage keeps front and back faces depth-correct during a dissolve.
const COVERAGE = `
  uniform float uCoverage;
  void applyCoverage() {
    if (uCoverage < 1.0) {
      vec2 pixel = floor(gl_FragCoord.xy);
      vec2 low = mod(pixel, 2.0);
      vec2 high = mod(floor(pixel * 0.5), 2.0);
      float first = 2.0 * mod(low.x + low.y, 2.0) + low.y;
      float second = 2.0 * mod(high.x + high.y, 2.0) + high.y;
      if (uCoverage <= (4.0 * first + second + 0.5) / 16.0) discard;
    }
  }
`;
const TOON_VERT = `
  uniform vec3 uExpand;
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec4 point = vec4(position * uExpand, 1.0);
    vec3 direction = normal;
    #ifdef USE_INSTANCING
      point = instanceMatrix * point;
      direction = mat3(instanceMatrix) * direction;
    #endif
    vWorld = (modelMatrix * point).xyz;
    vNormal = mat3(modelMatrix) * direction;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;
const TOON_FRAG = `
  uniform vec3 uLight;
  uniform vec3 uMid;
  uniform vec3 uShade;
  uniform vec3 uDot;
  uniform vec3 uInk;
  uniform float uHalftone;
  varying vec3 vWorld;
  varying vec3 vNormal;
  ${LIGHT_POOL}
  ${PRINT_DOTS}
  ${COVERAGE}
  void main() {
    applyCoverage();
    float facing = dot(normalize(vNormal), normalize(vec3(-0.58, 0.59, 0.64)));
    vec3 color = uLight;
    if (facing < -0.10) {
      color = mix(uShade, uDot, uHalftone * printDots(6.0, 0.27));
    } else if (facing < 0.48) {
      color = uMid;
    }
    // The swatches are supplied in display sRGB.
    gl_FragColor = vec4(mix(uInk, color, exposure(vWorld)), 1.0);
  }
`;
function createToonMaterial(colors, { key = opaque, pool = false, coverage = opaque } = {}) {
  const [light, mid, shade, dots = INK] = colors;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lamp,
      uLight: { value: srgb(light) },
      uMid: { value: srgb(mid) },
      uShade: { value: srgb(shade) },
      uDot: { value: srgb(dots) },
      uInk: { value: inkRGB },
      uExpand: { value: new THREE.Vector3(1, 1, 1) },
      uHalftone: { value: light === INK ? 0 : 0.67 },
      uKey: key,
      uUsePool: { value: Number(pool) },
      uCoverage: coverage
    },
    vertexShader: TOON_VERT,
    fragmentShader: TOON_FRAG
  });
}
function createSilhouetteOutlineMaterial(geometry, thickness, coverage) {
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  return new THREE.ShaderMaterial({
    uniforms: {
      uExpand: { value: new THREE.Vector3(1 + 2 * thickness / size.x, 1 + 2 * thickness / size.y, 1) },
      uInk: { value: inkRGB },
      uCoverage: coverage
    },
    vertexShader: TOON_VERT,
    fragmentShader: `
      uniform vec3 uInk;
      ${COVERAGE}
      void main() {
        applyCoverage();
        gl_FragColor = vec4(uInk, 1.0);
      }
    `,
    side: THREE.BackSide
  });
}

function roundedShape(width, height, radius) {
  const x = width / 2;
  const y = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  return shape;
}
function slab(width, height, thickness, radius, bevel) {
  const depth = thickness - 2 * bevel;
  const shape = roundedShape(width - 2 * bevel, height - 2 * bevel, radius - bevel);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 4, bevelEnabled: true,
    bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1
  });
  return geometry.translate(0, 0, -depth / 2);
}
function addSlab(parent, geometry, material, outline, x = 0, y = 0, z = 0) {
  const piece = new THREE.Group();
  piece.position.set(x, y, z);
  piece.add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, outline));
  parent.add(piece);
  return piece;
}

// Print-like raised symbols. Every stroke has an ink edge, including the stamp.
function disk(parent, radius, material, x, y, z, depth = 0.015) {
  const geometry = new THREE.CylinderGeometry(radius, radius, depth, 40);
  geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
}
function stroke(parent, points, radius, material, z) {
  const axis = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const delta = new THREE.Vector3(b[0] - a[0], b[1] - a[1], 0);
    const length = delta.length();
    const geometry = new THREE.CapsuleGeometry(radius, length, 4, 8);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
    mesh.quaternion.setFromUnitVectors(axis, delta.divideScalar(length));
    parent.add(mesh);
  }
}
function mark(parent, shape, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 16), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

const profileCard = slab(2.56, 3.42, 0.16, 0.19, 0.047);
const portraitPlate = slab(2.04, 1.88, 0.055, 0.14, 0.015);
const midTones = [MID, SHADE, SHADE];
const inkTones = [INK, INK, INK];

function createProfile({ key = opaque, coverage = opaque, stampKey = key } = {}) {
  const settings = { key, coverage };
  const shell = (g, width) => createSilhouetteOutlineMaterial(g, width, coverage);
  const ink = createToonMaterial(inkTones, settings);
  const portraitInk = createToonMaterial(PAPER_TONES, settings);
  const paper = createToonMaterial(midTones, settings);
  const card = new THREE.Group();
  addSlab(card, profileCard, portraitInk, shell(profileCard, 0.024));
  addSlab(card, portraitPlate, paper, shell(portraitPlate, 0.018), 0, 0.31, 0.095);

  disk(card, 0.259, ink, -0.13, 0.64, 0.137);
  disk(card, 0.220, portraitInk, -0.13, 0.64, 0.151, 0.014);
  const shoulders = new THREE.Shape();
  shoulders.moveTo(-0.64, -0.30);
  shoulders.bezierCurveTo(-0.62, -0.03, -0.44, 0.29, -0.13, 0.29);
  shoulders.bezierCurveTo(0.18, 0.29, 0.36, -0.03, 0.38, -0.30);
  shoulders.closePath();
  mark(card, shoulders, ink, 0, 0, 0.142);
  const inset = new THREE.Shape();
  inset.moveTo(-0.595, -0.26);
  inset.bezierCurveTo(-0.56, -0.02, -0.40, 0.25, -0.13, 0.25);
  inset.bezierCurveTo(0.14, 0.25, 0.30, -0.02, 0.335, -0.26);
  inset.closePath();
  mark(card, inset, portraitInk, 0, 0, 0.146);

  stroke(card, [[0.70, 0.60], [0.70, 0.96]], 0.029, ink, 0.145);
  stroke(card, [[0.55, 0.82], [0.70, 0.97], [0.85, 0.82]], 0.029, ink, 0.145);
  stroke(card, [[-0.92, -0.86], [0.31, -0.86]], 0.023, ink, 0.096);
  stroke(card, [[-0.92, -1.04], [-0.12, -1.04]], 0.022, paper, 0.096);

  const stamp = new THREE.Group();
  stamp.position.set(0.78, -0.74, 0.159);
  stamp.rotation.z = -0.13;
  const stampSettings = { key: stampKey, coverage };
  const stampInk = createToonMaterial(inkTones, stampSettings);
  const stampPurple = createToonMaterial(PURPLE_TONES, stampSettings);
  const stampRing = createToonMaterial([PURPLE, PURPLE_SHADE, PURPLE_DOT, PURPLE_DOT], stampSettings);
  const stampPaper = createToonMaterial(PAPER_TONES, stampSettings);
  disk(stamp, 0.427, stampInk, 0, 0, 0, 0.05);
  disk(stamp, 0.396, stampRing, 0, 0, 0.025, 0.037);
  disk(stamp, 0.312, stampPaper, 0, 0, 0.043, 0.030);
  const check = [[-0.166, 0.002], [-0.064, -0.109], [0.167, 0.132]];
  stroke(stamp, check, 0.061, stampInk, 0.077);
  stroke(stamp, check, 0.044, stampRing, 0.109);
  stroke(stamp, check, 0.025, stampPurple, 0.135);
  card.add(stamp);
  return { card, stamp };
}

const heroKey = { value: 1 };
const hero = createProfile({ key: heroKey });
scene.add(hero.card);

const screenBox = slab(1.58, 1.17, 0.16, 0.13, 0.037);
const screenInset = slab(1.38, 0.97, 0.044, 0.071, 0.012);
const screenOutline = createSilhouetteOutlineMaterial(screenBox, 0.021, screenCoverage);
const insetOutline = createSilhouetteOutlineMaterial(screenInset, 0.012, screenCoverage);
const screenSettings = { coverage: screenCoverage };
const screenPaper = createToonMaterial(PAPER_TONES, screenSettings);
const screenMid = createToonMaterial(midTones, screenSettings);
const screenInk = createToonMaterial(inkTones, screenSettings);
const fanTargets = [
  [-2.80, 3.78, 2.75, 0.18, 0.13],
  [2.82, 3.87, 2.74, -0.15, -0.13],
  [-5.27, 2.41, 2.32, 0.24, 0.09],
  [5.00, 2.87, 2.43, -0.22, -0.09],
  [-3.51, 0.86, 2.05, 0.31, 0.02],
  [5.53, 1.19, 1.92, -0.30, -0.04],
  [3.13, 0.70, 2.41, -0.11, -0.10]
];
const screens = fanTargets.map(target => {
  const body = new THREE.Group();
  addSlab(body, screenBox, screenPaper, screenOutline);
  addSlab(body, screenInset, screenMid, insetOutline, 0, 0, 0.09);
  const miniature = createProfile(screenSettings);
  miniature.card.scale.setScalar(0.226);
  miniature.card.position.set(-0.22, 0, 0.12);
  body.add(miniature.card);
  disk(body, 0.048, screenInk, 0.224, 0.188, 0.121);
  stroke(body, [[0.151, 0.018], [0.515, 0.018]], 0.013, screenInk, 0.121);
  stroke(body, [[0.151, -0.099], [0.416, -0.099]], 0.013, screenInk, 0.121);
  scene.add(body);
  return { body, target };
});

// Screen-space stipple on 3D floor planes keeps the cast-shadow grain the same size.
const shadowGeometry = new THREE.PlaneGeometry(2, 2);
shadowGeometry.rotateX(-Math.PI / 2);
function createShadowMaterial(key, pool, density) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lamp,
      uInk: { value: inkRGB },
      uShade: { value: srgb(SHADE) },
      uKey: key,
      uUsePool: { value: Number(pool) },
      uDensity: { value: density },
      uPaperTurn: paperTurn
    },
    vertexShader: `
      varying vec2 vFoot;
      varying vec3 vWorld;
      void main() {
        vec4 point = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          point = instanceMatrix * point;
        #endif
        vFoot = uv * 2.0 - 1.0;
        vWorld = (modelMatrix * point).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uInk;
      uniform vec3 uShade;
      uniform float uPaperTurn;
      uniform float uDensity;
      varying vec2 vFoot;
      varying vec3 vWorld;
      ${LIGHT_POOL}
      ${PRINT_DOTS}
      void main() {
        float ellipse = 1.0 - smoothstep(0.24, 1.0, length(vFoot));
        float dots = printDots(6.0, 0.13 + 0.16 * ellipse);
        float alpha = ellipse * dots * exposure(vWorld) * uDensity;
        gl_FragColor = vec4(mix(uShade, uInk, uPaperTurn), alpha);
      }
    `,
    transparent: true,
    depthWrite: false
  });
}
function addShadow(key, pool, density, x, z, width, depth) {
  const shadow = new THREE.Mesh(shadowGeometry, createShadowMaterial(key, pool, density));
  shadow.position.set(x, 0.01, z);
  shadow.scale.set(width, 1, depth);
  scene.add(shadow);
  return shadow;
}
const heroShadow = addShadow(heroKey, false, 0.46, 0, 4.6, 1.95, 1.15);

const examples = [
  { kind: 'channel', x: -4.68, z: 2.66, size: 1.25, yaw: 0.18, start: cue.channel },
  { kind: 'game', x: 5.18, z: -3.70, size: 1.33, yaw: -0.16, start: cue.game },
  { kind: 'tiles', x: 3.83, z: 2.59, size: 0.94, yaw: -0.12, start: cue.apps },
  { kind: 'circle', x: 5.06, z: 2.50, size: 0.94, yaw: -0.17, start: cue.apps },
  { kind: 'checklist', x: 6.29, z: 2.28, size: 0.94, yaw: -0.23, start: cue.apps }
];
const attemptGeometry = slab(1, 4 / 3, 0.12, 0.09, 0.032);
const attemptOutline = createSilhouetteOutlineMaterial(attemptGeometry, 0.019, opaque);
const exampleInk = createToonMaterial(inkTones);
const exampleIconPlate = slab(0.68, 0.51, 0.038, 0.07, 0.010);
const exampleIconOutline = createSilhouetteOutlineMaterial(exampleIconPlate, 0.018, opaque);

function drawExampleIcon(parent, kind, key) {
  const pale = createToonMaterial(midTones, { key, pool: true });
  const z = 0.101;
  addSlab(parent, exampleIconPlate, pale, exampleIconOutline, 0, 0.05, 0.070);
  if (kind === 'channel') {
    const triangle = new THREE.Shape();
    triangle.moveTo(-0.08, -0.072);
    triangle.lineTo(0.123, 0.05);
    triangle.lineTo(-0.08, 0.172);
    triangle.closePath();
    mark(parent, triangle, exampleInk, 0, 0, z);
  } else if (kind === 'game') {
    stroke(parent, [[-0.22, 0.05], [-0.052, 0.05]], 0.019, exampleInk, z);
    stroke(parent, [[-0.136, -0.034], [-0.136, 0.134]], 0.019, exampleInk, z);
    disk(parent, 0.038, exampleInk, 0.116, 0.101, z);
    disk(parent, 0.038, exampleInk, 0.201, 0.011, z);
  } else if (kind === 'tiles') {
    const tile = roundedShape(0.116, 0.116, 0.025);
    for (const x of [-0.08, 0.08]) {
      mark(parent, tile, exampleInk, x, -0.032, z);
      mark(parent, tile, exampleInk, x, 0.132, z);
    }
  } else if (kind === 'circle') {
    disk(parent, 0.130, exampleInk, 0, 0.05, z);
    disk(parent, 0.078, pale, 0, 0.05, z + 0.010);
  } else {
    for (const y of [-0.027, 0.117]) {
      disk(parent, 0.025, exampleInk, -0.121, y, z);
      stroke(parent, [[-0.049, y], [0.147, y]], 0.016, exampleInk, z);
    }
  }
  stroke(parent, [[-0.25, -0.355], [0.25, -0.355]], 0.012, exampleInk, 0.072);
}

const archive = new THREE.Group();
scene.add(archive);
for (const item of examples) {
  item.key = { value: 0 };
  item.card = new THREE.Group();
  item.card.position.set(item.x, 0.018 + item.size * (2 / 3), item.z);
  item.card.scale.setScalar(item.size);
  const material = createToonMaterial(PAPER_TONES, { key: item.key, pool: true });
  addSlab(item.card, attemptGeometry, material, attemptOutline);
  drawExampleIcon(item.card, item.kind, item.key);
  archive.add(item.card);
  item.shadow = addShadow(item.key, true, 0.28, item.x + 0.19, item.z - 0.36, item.size * 0.79, 0.63);
}

const random = mulberry32(0x71361A);
const positions = [];
let rowZ = 3.05;
for (let row = 0; row < 15; row++) {
  const columns = 21 + 2 * Math.floor(row / 5);
  const spacing = 0.85 + 0.020 * row;
  for (let column = 0; column < columns; column++) {
    const x = (column - (columns - 1) / 2 + (row % 2) * 0.46) * spacing;
    const size = mix(0.61, 0.86, random());
    const z = rowZ + mix(-0.15, 0.15, random());
    const yaw = mix(-0.29, 0.24, random());
    const sideJitter = mix(-0.055, 0.055, random());
    if (examples.some(item => Math.abs(x - item.x) < (size + item.size) * 0.55 &&
        Math.abs(z - item.z) < 1.70)) continue;
    positions.push({ x: x + sideJitter, z, size, yaw });
  }
  rowZ -= 2.92 + 0.13 * row;
}
const fieldPaper = createToonMaterial(PAPER_TONES, { key: { value: 0 }, pool: true });
const field = new THREE.InstancedMesh(attemptGeometry, fieldPaper, positions.length);
const fieldInk = new THREE.InstancedMesh(attemptGeometry, attemptOutline, positions.length);
const fieldShadows = new THREE.InstancedMesh(
  shadowGeometry, createShadowMaterial({ value: 0 }, true, 0.21), positions.length
);
const transform = new THREE.Object3D();
positions.forEach(({ x, z, size, yaw }, index) => {
  transform.position.set(x, 0.018 + size * (2 / 3), z);
  transform.rotation.set(0, yaw, 0);
  transform.scale.setScalar(size);
  transform.updateMatrix();
  field.setMatrixAt(index, transform.matrix);
  fieldInk.setMatrixAt(index, transform.matrix);

  transform.position.set(x + 0.19, 0.008, z - 0.31);
  transform.rotation.set(0, 0, 0);
  transform.scale.set(0.72 * size, 1, 0.58);
  transform.updateMatrix();
  fieldShadows.setMatrixAt(index, transform.matrix);
});
archive.add(field, fieldInk, fieldShadows);

const blankGeometry = slab(2.21, 2.95, 0.16, 0.19, 0.048);
const endingCards = [
  [-2.74, 4.46, 0.09],
  [-0.12, 4.39, -0.02],
  [2.47, 4.29, -0.13],
  [5.16, 4.17, -0.19]
].map(([x, z, yaw]) => {
  const coverage = { value: 0 };
  const intensity = { value: 0 };
  const material = createToonMaterial(PAPER_TONES, { coverage });
  const outline = createSilhouetteOutlineMaterial(blankGeometry, 0.025, coverage);
  const card = addSlab(scene, blankGeometry, material, outline, x, 0, z);
  card.scale.setScalar(0.94);
  const shadow = addShadow(intensity, false, 0.53, x + 0.34, z - 0.49, 1.72, 0.91);
  return { card, shadow, x, z, yaw, coverage, intensity };
});

function setCamera(t) {
  // An advancing arc, then one retreat as the field is taken away.
  const approach = ease(t, 1.6, 16.9);
  const retreat = ease(t, cue.isolate, cue.isolated);
  const drift = t / DURATION;
  const ending = ease(t, cue.paper, 23.35);
  camera.position.set(
    mix(0.73, -0.35, drift) - 0.53 * approach + 0.27 * retreat,
    mix(5.73, 5.33, approach) + 0.33 * retreat,
    15.58 - 0.80 * approach + 1.80 * retreat - 0.08 * drift
  );
  camera.lookAt(mix(0.05, -0.04, drift) - 0.30 * ending, 2.36 - 0.15 * approach, 4.78);
  camera.updateMatrixWorld();
}

function setLight(t) {
  const reveal = ease(t, cue.archive, cue.sweep);
  const scan = ease(t, cue.sweep, cue.sweepEnd);
  const afterScan = ease(t, cue.sweepEnd, cue.channel);
  const retract = ease(t, cue.isolate, cue.isolated);
  const beam = ease(t, cue.sweep, 8.62);
  lamp.uPool.value.set(
    mix(mix(-7.9, 8.30, scan), 0, afterScan) * (1 - retract),
    mix(mix(-3.8, -11.4, scan) + 5.5 * afterScan, 4.55, retract)
  );
  lamp.uRadius.value = mix(mix(6.1, 8.2, afterScan), 1.62, retract);
  lamp.uAmbient.value = reveal * mix(0.116, 0.089, ease(t, cue.examplesOut, cue.dimmed)) * (1 - retract);
  lamp.uStrength.value = beam * mix(0.94, 0.15, afterScan) * (1 - retract);

  paperTurn.value = ease(t, cue.paper, cue.paperFull);
  const u = paperTurn.value;
  scene.background.setRGB(mix(inkRGB.x, paperRGB.x, u), mix(inkRGB.y, paperRGB.y, u),
    mix(inkRGB.z, paperRGB.z, u), THREE.SRGBColorSpace);
  archive.visible = t >= cue.archive && t < cue.isolated;
}

function arrangeCards(t) {
  const slide = ease(t, cue.paper, 23.28);
  const arrival = ease(t, cue.profile, 1.23);
  const stampOn = ease(t, cue.stamp, cue.stamp + 0.23);
  const press = ease(t, cue.stamp, cue.stamp + 0.31);
  heroKey.value = mix(0.84, 1, arrival);
  hero.card.position.set(-5.56 * slide, mix(2.25 + 0.075 * arrival, 1.60, slide), mix(4.95, 4.14, slide));
  hero.card.rotation.set(mix(-0.065, -0.015, slide), mix(-0.23 + 0.12 * t / DURATION, 0.15, slide),
    mix(-0.043 + 0.037 * arrival, 0.024, slide));
  hero.card.scale.setScalar(mix(1, 0.84, slide));
  hero.stamp.visible = t >= cue.stamp;
  hero.stamp.scale.setScalar(mix(0.65, 1.065, stampOn) - 0.065 * press);
  hero.stamp.position.z = mix(0.4, 0.159, press);
  heroShadow.position.x = hero.card.position.x + 0.32;
  heroShadow.position.z = hero.card.position.z - 0.48;
  heroShadow.scale.set(mix(1.97, 1.71, slide), 1, mix(1.15, 0.92, slide));

  screenCoverage.value = ease(t, cue.fan, cue.fan + 0.28) * (1 - ease(t, cue.archive, 7.11));
  screens.forEach(({ body, target: [x, y, z, yaw, roll] }, index) => {
    const start = cue.fan + index * 0.097;
    const u = ease(t, start, start + 0.64);
    const rest = ease(t, start + 0.55, cue.archive + 0.55);
    body.visible = t >= start && screenCoverage.value > 0;
    body.position.set(x * u, mix(2.37, y, u) + 0.24 * Math.sin(Math.PI * u) + 0.075 * rest,
      mix(4.68, z, u) - 0.07 * rest);
    body.rotation.set(-0.07, yaw * u, roll * u);
    body.scale.setScalar(mix(0.38, 1, u));
  });

  const dim = 1 - ease(t, cue.examplesOut, cue.dimmed);
  for (const item of examples) {
    item.key.value = ease(t, item.start, item.start + 0.34) * dim;
    item.card.rotation.y = item.yaw + 0.095 * item.key.value;
    item.shadow.visible = archive.visible;
  }

  endingCards.forEach(({ card, shadow, x, z, yaw, coverage, intensity }, index) => {
    const start = cue.paper + 0.13 + index * 0.064;
    const lift = ease(t, start, 23.36 + index * 0.045);
    coverage.value = ease(t, start, start + 0.38);
    intensity.value = coverage.value * mix(0.35, 1, lift);
    card.visible = shadow.visible = t > start;
    card.position.set(x, mix(0.36, 1.67, lift), z - 0.33 * (1 - lift));
    card.rotation.set(mix(0.12, -0.04, lift), yaw, mix(-0.036, 0.009 - index * 0.008, lift));
  });
}

const projected = new THREE.Vector3();
function project(object, x, y, z) {
  projected.set(x, y, z);
  object.localToWorld(projected);
  projected.project(camera);
  return { x: WIDTH * (0.5 + projected.x / 2), y: HEIGHT * (0.5 - projected.y / 2) };
}
function line(points) {
  pen.beginPath();
  pen.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) pen.lineTo(points[i].x, points[i].y);
  pen.stroke();
}
function labelPlate(text, x, y, fontSize, alpha, isTag = false) {
  if (alpha <= 0) return;
  pen.save();
  pen.globalAlpha = alpha;
  pen.font = `700 ${fontSize}px Etiket`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const width = Math.ceil(pen.measureText(text).width) + (isTag ? 30 : 48);
  const height = isTag ? 49 : 60;
  pen.beginPath();
  pen.roundRect(x - width / 2 + 4, y - height / 2 + 5, width, height, 7);
  pen.fillStyle = INK;
  pen.fill();
  pen.beginPath();
  pen.roundRect(x - width / 2, y - height / 2, width, height, 7);
  pen.fillStyle = PAPER;
  pen.fill();
  pen.strokeStyle = INK;
  pen.lineWidth = 2.5;
  pen.stroke();
  if (!isTag) {
    pen.fillStyle = PURPLE;
    pen.fillRect(x - width / 2 + 9, y - 13, 4, 26);
  }
  pen.fillStyle = INK;
  pen.fillText(text, x + (isTag ? 0 : 4), y + 1);
  pen.restore();
}
function callout(text, targets, north, alpha) {
  if (alpha <= 0) return;
  const spots = targets.map(({ card }) => project(card, 0, north ? 0.68 : -0.68, 0.065));
  const x = spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length;
  const joint = north ? spots[0].y - 16 : Math.max(...spots.map(spot => spot.y)) + 16;
  const side = north ? -1 : 1;
  pen.save();
  pen.globalAlpha = alpha;
  pen.strokeStyle = MID;
  pen.lineWidth = 1.8;
  pen.lineCap = 'round';
  for (const spot of spots) {
    line([{ x: spot.x, y: spot.y + side * 4 }, { x: spot.x, y: joint }]);
  }
  if (spots.length > 1) {
    line([{ x: spots[0].x, y: joint }, { x: spots.at(-1).x, y: joint }]);
  }
  line([{ x, y: joint }, { x, y: joint + side * 12 }]);
  pen.restore();
  labelPlate(text, x, joint + side * 41, 34, alpha);
}

function drawText(t) {
  pen.clearRect(0, 0, WIDTH, HEIGHT);
  const question = ease(t, cue.question, cue.question + 0.26) * (1 - ease(t, 11.48, cue.channel));
  if (question > 0) {
    const spot = project(hero.card, 0, -1.35, 0.083);
    labelPlate('kaçıncı deneme?', spot.x, spot.y + 6 * (1 - question), 36, question, true);
  }
  callout('önceki kanal', [examples[0]], false, examples[0].key.value);
  callout('satmayan ilk oyun', [examples[1]], true, examples[1].key.value);
  callout('indirilmeyen 3 uygulama', examples.slice(2), false, examples[2].key.value);

  const title = ease(t, cue.title, 17.78) * (1 - ease(t, 19.23, 19.76));
  if (title > 0) {
    pen.save();
    pen.globalAlpha = title;
    pen.font = '700 60px Rowan';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = PAPER;
    pen.fillText('hayatta kalma yanılgısı', WIDTH / 2, 130 + 6 * (1 - title));
    pen.restore();
  }
}

window.seek = function seek(time) {
  const t = Number.isFinite(time) ? Math.max(0, Math.min(DURATION, time)) : 0;
  setCamera(t);
  setLight(t);
  arrangeCards(t);
  scene.updateMatrixWorld(true);
  renderer.render(scene, camera);
  drawText(t);
};

await Promise.all([
  document.fonts.load('700 60px Rowan', 'hayatta kalma yanılgısı'),
  document.fonts.load('500 32px Etiket', 'ı İ ş ğ ü ö ç'),
  document.fonts.load('700 36px Etiket', 'kaçıncı deneme? önceki kanal satmayan ilk oyun indirilmeyen 3 uygulama')
]);
window.seek(0);
const tl = gsap.timeline({ paused: true });
tl.to({ v: 0 }, { v: 1, duration: 24.0, ease: 'none', onUpdate() { window.seek(tl.time()); } }, 0);
window.__timelines = { main: tl };
window.__ready = true;

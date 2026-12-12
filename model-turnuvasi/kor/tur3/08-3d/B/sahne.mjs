import * as THREE from './vendor/three.module.min.js';

const WIDTH = 1920;
const HEIGHT = 1080;
const DURATION = 24.0;

// Fixed editorial channel palette (strict: paper, ink, one accent purple)
const COL_PAPER = '#F4E2CF';
const COL_INK = '#181313';
const COL_LIGHT = '#EFE4D6';
const COL_MID = '#CFC2B4';
const COL_SHADE = '#A99C8E';
const COL_PURPLE_LIGHT = '#9C58CE';
const COL_PURPLE = '#6E0DB0';
const COL_PURPLE_SHADE = '#440770';
const COL_PURPLE_DOT = '#1E0234';

// Key light upper-left-front so front faces read bright paper, left bevel mid, right/bottom bevel shade + halftone
const LIGHT_DIR = new THREE.Vector3(-0.42, 0.60, 0.68).normalize();

// ============================================================
// DETERMINISTIC MATH & EASING HELPERS
// ============================================================
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const u = clamp01((x - edge0) / (edge1 - edge0));
  return u * u * (3 - 2 * u);
}

function easeOutCubic(t) {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutCubic(t) {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function easeOutBack(t, s = 1.25) {
  const u = clamp01(t) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

function hexToVec3(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return new THREE.Vector3(
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255
  );
}

// Monotone Cubic Hermite (PCHIP) for smooth, zero-overshoot, zero-yo-yo camera paths
function buildPchip(times, values) {
  const n = times.length;
  const h = new Array(n - 1);
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = times[i + 1] - times[i];
    d[i] = (values[i + 1] - values[i]) / h[i];
  }
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return function evalPchip(t) {
    if (t <= times[0]) return values[0];
    if (t >= times[n - 1]) return values[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= t) lo = mid;
      else hi = mid;
    }
    const dt = h[lo];
    const u = (t - times[lo]) / dt;
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    return h00 * values[lo] + h10 * dt * m[lo] + h01 * values[lo + 1] + h11 * dt * m[lo + 1];
  };
}

// ============================================================
// PROCEDURAL GEOMETRY HELPERS (ROUNDED CARDS + SMOOTH OUTLINES)
// ============================================================
function addSmoothNormals(geo) {
  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const count = posAttr.count;
  const sums = new Map();

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const key = `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;
    let acc = sums.get(key);
    if (!acc) {
      acc = [0, 0, 0];
      sums.set(key, acc);
    }
    acc[0] += normAttr.getX(i);
    acc[1] += normAttr.getY(i);
    acc[2] += normAttr.getZ(i);
  }

  const smooth = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const key = `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;
    const acc = sums.get(key);
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    smooth[i * 3] = acc[0] / len;
    smooth[i * 3 + 1] = acc[1] / len;
    smooth[i * 3 + 2] = acc[2] / len;
  }

  geo.setAttribute('aSmoothNormal', new THREE.Float32BufferAttribute(smooth, 3));
  return geo;
}

// Watertight rounded-corner 3:4 playing/profile card standing on y = 0
function createRoundedCardGeometry(width, height, radius, depth, bevelSize = 0.024, bevelThick = 0.020) {
  const hw = width * 0.5 - bevelSize;
  const y0 = bevelSize;
  const y1 = height - bevelSize;
  const r = Math.max(0.02, radius - bevelSize);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, y0);
  shape.lineTo(hw - r, y0);
  shape.quadraticCurveTo(hw, y0, hw, y0 + r);
  shape.lineTo(hw, y1 - r);
  shape.quadraticCurveTo(hw, y1, hw - r, y1);
  shape.lineTo(-hw + r, y1);
  shape.quadraticCurveTo(-hw, y1, -hw, y1 - r);
  shape.lineTo(-hw, y0 + r);
  shape.quadraticCurveTo(-hw, y0, -hw + r, y0);

  const rawGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelThick,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 7
  });
  rawGeo.translate(0, 0, -depth * 0.5);
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  geo.computeVertexNormals();
  addSmoothNormals(geo);
  return geo;
}

// Flat 2D-in-3D ink stroke builder so pictograms stay bold & crisp in Chromium (where gl.lineWidth = 1)
function mergeFlatQuads(quads) {
  const positions = [];
  for (const q of quads) {
    // q = [x0,y0, x1,y1, x2,y2, x3,y3, z]
    const z = q[8];
    positions.push(
      q[0], q[1], z, q[2], q[3], z, q[4], q[5], z,
      q[0], q[1], z, q[4], q[5], z, q[6], q[7], z
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

function pushSegmentQuad(quads, x1, y1, x2, y2, thickness, z) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return;
  const nx = (-dy / len) * (thickness * 0.5);
  const ny = (dx / len) * (thickness * 0.5);
  quads.push([
    x1 + nx, y1 + ny,
    x2 + nx, y2 + ny,
    x2 - nx, y2 - ny,
    x1 - nx, y1 - ny,
    z
  ]);
}

function pushRectQuad(quads, cx, cy, w, h, z) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  quads.push([
    cx - hw, cy - hh,
    cx + hw, cy - hh,
    cx + hw, cy + hh,
    cx - hw, cy + hh,
    z
  ]);
}

function pushRectStroke(quads, x0, y0, x1, y1, thickness, z) {
  const t = thickness * 0.5;
  pushSegmentQuad(quads, x0 - t, y0, x1 + t, y0, thickness, z);
  pushSegmentQuad(quads, x1, y0 - t, x1, y1 + t, thickness, z);
  pushSegmentQuad(quads, x1 + t, y1, x0 - t, y1, thickness, z);
  pushSegmentQuad(quads, x0, y1 + t, x0, y0 - t, thickness, z);
}

function pushArcQuads(quads, cx, cy, radius, thickness, startAngle, endAngle, segs, z) {
  const rIn = radius - thickness * 0.5;
  const rOut = radius + thickness * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = lerp(startAngle, endAngle, i / segs);
    const a1 = lerp(startAngle, endAngle, (i + 1) / segs);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    quads.push([
      cx + c0 * rIn, cy + s0 * rIn,
      cx + c0 * rOut, cy + s0 * rOut,
      cx + c1 * rOut, cy + s1 * rOut,
      cx + c1 * rIn, cy + s1 * rIn,
      z
    ]);
  }
}

function pushTrianglePositions(tris, p0, p1, p2, z) {
  tris.push(p0[0], p0[1], z, p1[0], p1[1], z, p2[0], p2[1], z);
}

function buildPictogramGeometry(quads, extraTris = []) {
  const pos = [];
  for (const q of quads) {
    const z = q[8];
    pos.push(
      q[0], q[1], z, q[2], q[3], z, q[4], q[5], z,
      q[0], q[1], z, q[4], q[5], z, q[6], q[7], z
    );
  }
  for (let i = 0; i < extraTris.length; i++) {
    pos.push(extraTris[i]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

// Front card profile pictogram (circle head + shoulders, ink lines, small up-arrow)
function createProfileCardPictogramGeo(w, h, frontZ, scaleFactor = 1.0) {
  const quads = [];
  const z = frontZ + 0.006 * scaleFactor;
  const s = scaleFactor;

  // Editorial inset frame
  const mx = w * 0.42;
  const yBot = h * 0.075;
  const yTop = h * 0.925;
  pushRectStroke(quads, -mx, yBot, mx, yTop, 0.026 * s, z);

  // Avatar circular frame (upper-center)
  const avY = h * 0.655;
  const avR = w * 0.235;
  pushArcQuads(quads, 0, avY, avR, 0.036 * s, 0, Math.PI * 2, 32, z);

  // Circle head (crisp ink ring)
  pushArcQuads(quads, 0, avY + avR * 0.30, avR * 0.30, 0.038 * s, 0, Math.PI * 2, 24, z);

  // Shoulders arch (clean curved ink line inside avatar circle)
  pushArcQuads(quads, 0, avY - avR * 0.66, avR * 0.66, 0.042 * s, Math.PI * 0.17, Math.PI * 0.83, 20, z);

  // Bio / feed lines on lower-left
  const lx = -w * 0.34;
  pushRectQuad(quads, lx + w * 0.21, h * 0.355, w * 0.42, 0.046 * s, z);
  pushRectQuad(quads, lx + w * 0.16, h * 0.280, w * 0.32, 0.038 * s, z);
  pushRectQuad(quads, lx + w * 0.11, h * 0.212, w * 0.22, 0.036 * s, z);

  // Small up-arrow on lower-right (shaft + bold chevron head + baseline)
  const ax = w * 0.265;
  const ay0 = h * 0.205;
  const ay1 = h * 0.365;
  const aSpan = w * 0.088;
  pushSegmentQuad(quads, ax, ay0, ax, ay1, 0.046 * s, z);
  pushSegmentQuad(quads, ax - aSpan, ay1 - aSpan * 0.95, ax + 0.01 * s, ay1 + 0.012 * s, 0.046 * s, z);
  pushSegmentQuad(quads, ax + aSpan, ay1 - aSpan * 0.95, ax - 0.01 * s, ay1 + 0.012 * s, 0.046 * s, z);
  pushRectQuad(quads, ax, ay0 - 0.075 * s, aSpan * 2.0, 0.032 * s, z);

  return buildPictogramGeometry(quads);
}

// Background archive card subtle profile pictogram
function createBgCardPictogramGeo(w, h, frontZ) {
  const quads = [];
  const z = frontZ + 0.006;
  const avY = h * 0.66;
  const avR = w * 0.21;
  pushArcQuads(quads, 0, avY, avR, 0.034, 0, Math.PI * 2, 18, z);
  pushArcQuads(quads, 0, avY + avR * 0.26, avR * 0.28, 0.034, 0, Math.PI * 2, 14, z);
  pushArcQuads(quads, 0, avY - avR * 0.64, avR * 0.62, 0.036, Math.PI * 0.20, Math.PI * 0.80, 12, z);
  pushRectQuad(quads, 0, h * 0.34, w * 0.56, 0.046, z);
  pushRectQuad(quads, -w * 0.07, h * 0.24, w * 0.42, 0.040, z);
  return buildPictogramGeometry(quads);
}

// Beat 5a: "önceki kanal" — video player rectangle + play triangle + channel lines
function createChannelPictogramGeo(w, h, frontZ) {
  const quads = [];
  const tris = [];
  const z = frontZ + 0.007;
  const sw = w * 0.36;
  const y0 = h * 0.49;
  const y1 = h * 0.80;
  pushRectStroke(quads, -sw, y0, sw, y1, 0.042, z);
  const cy = (y0 + y1) * 0.5;
  pushTrianglePositions(tris, [-0.14, cy - 0.16], [0.20, cy], [-0.14, cy + 0.16], z);
  pushRectQuad(quads, 0, h * 0.34, w * 0.64, 0.052, z);
  pushRectQuad(quads, -w * 0.09, h * 0.23, w * 0.46, 0.042, z);
  return buildPictogramGeometry(quads, tris);
}

// Beat 5b: "satmayan ilk oyun" — crisp gamepad pictogram
function createGamePictogramGeo(w, h, frontZ) {
  const quads = [];
  const z = frontZ + 0.007;
  const cy = h * 0.64;
  const sc = w * 0.46;
  const poly = [
    [-0.58, 0.32], [0.58, 0.32], [0.84, 0.06], [0.78, -0.44],
    [0.46, -0.48], [0.28, -0.14], [-0.28, -0.14], [-0.46, -0.48],
    [-0.78, -0.44], [-0.84, 0.06]
  ];
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % poly.length];
    pushSegmentQuad(quads, p0[0] * sc, cy + p0[1] * sc, p1[0] * sc, cy + p1[1] * sc, 0.044, z);
  }
  // D-pad on left
  pushSegmentQuad(quads, -0.56 * sc, cy + 0.04 * sc, -0.22 * sc, cy + 0.04 * sc, 0.044, z);
  pushSegmentQuad(quads, -0.39 * sc, cy + 0.21 * sc, -0.39 * sc, cy - 0.13 * sc, 0.044, z);
  // Two buttons on right
  pushRectQuad(quads, 0.32 * sc, cy + 0.11 * sc, 0.095, 0.095, z);
  pushRectQuad(quads, 0.50 * sc, cy - 0.04 * sc, 0.095, 0.095, z);
  // Two bars below
  pushRectQuad(quads, 0, h * 0.30, w * 0.60, 0.050, z);
  pushRectQuad(quads, -w * 0.10, h * 0.20, w * 0.40, 0.040, z);
  return buildPictogramGeometry(quads);
}

// Beat 5c: "indirilmeyen 3 uygulama" — minimalist app-icon tile pictogram (3 variants)
function createAppPictogramGeo(w, h, frontZ, variant) {
  const quads = [];
  const z = frontZ + 0.007;
  const boxH = w * 0.32;
  const cy = h * 0.65;
  pushRectStroke(quads, -boxH, cy - boxH, boxH, cy + boxH, 0.038, z);

  if (variant === 0) {
    // 2x2 tiny app tiles
    const o = boxH * 0.42;
    const sz = boxH * 0.46;
    pushRectQuad(quads, -o, cy + o, sz, sz, z);
    pushRectQuad(quads, o, cy + o, sz, sz, z);
    pushRectQuad(quads, -o, cy - o, sz, sz, z);
    pushRectQuad(quads, o, cy - o, sz, sz, z);
  } else if (variant === 1) {
    // Down-arrow (0 downloads)
    pushSegmentQuad(quads, 0, cy + boxH * 0.55, 0, cy - boxH * 0.45, 0.044, z);
    pushSegmentQuad(quads, -boxH * 0.38, cy - boxH * 0.08, 0, cy - boxH * 0.48, 0.044, z);
    pushSegmentQuad(quads, boxH * 0.38, cy - boxH * 0.08, 0, cy - boxH * 0.48, 0.044, z);
  } else {
    // Minimal list bars inside app icon
    pushRectQuad(quads, 0, cy + boxH * 0.36, boxH * 1.15, 0.042, z);
    pushRectQuad(quads, 0, cy, boxH * 1.15, 0.042, z);
    pushRectQuad(quads, -boxH * 0.16, cy - boxH * 0.36, boxH * 0.82, 0.042, z);
  }

  pushRectQuad(quads, 0, h * 0.32, w * 0.58, 0.044, z);
  pushRectQuad(quads, -w * 0.08, h * 0.22, w * 0.40, 0.036, z);
  return buildPictogramGeometry(quads);
}

// ============================================================
// SHARED LIGHTING STATE & SHADERS (3-TONE TOON + 45° HALFTONE + SOFT POOL)
// ============================================================
const sharedLightUniforms = {
  uDarkCol: { value: hexToVec3(COL_INK) },
  uLightDir: { value: LIGHT_DIR.clone() },
  uAmbientLight: { value: 0.0 },
  uPoolPos: { value: new THREE.Vector3(-12, 1.0, -7) },
  uPoolRadius: { value: 5.2 },
  uPoolStrength: { value: 0.0 },
  uFrontPos: { value: new THREE.Vector3(0, 1.4, 0) },
  uFrontRadius: { value: 2.3 },
  uFrontStrength: { value: 1.0 },
  uSpotPos: {
    value: [
      new THREE.Vector3(-4.65, 1.0, -5.60),
      new THREE.Vector3(0.20, 1.0, -10.80),
      new THREE.Vector3(4.88, 1.0, -6.05)
    ]
  },
  uSpotRadius: { value: [2.8, 3.1, 3.2] },
  uSpotStrength: { value: [0.0, 0.0, 0.0] }
};

const CARD_TOON_FRAG = `
  uniform vec3 uLightCol;
  uniform vec3 uMidCol;
  uniform vec3 uShadeCol;
  uniform vec3 uDotCol;
  uniform vec3 uDarkCol;
  uniform vec3 uLightDir;
  uniform float uDotStrength;
  uniform float uDotScale;

  uniform float uAmbientLight;
  uniform float uMinFloorLight;
  uniform float uUsePools;
  uniform vec3 uPoolPos;
  uniform float uPoolRadius;
  uniform float uPoolStrength;
  uniform vec3 uFrontPos;
  uniform float uFrontRadius;
  uniform float uFrontStrength;
  uniform vec3 uSpotPos[3];
  uniform float uSpotRadius[3];
  uniform float uSpotStrength[3];
  uniform float uClipFloor;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vDepthDim;

  void main() {
    if (uClipFloor > 0.5 && vWorldPos.y < 0.002) {
      discard;
    }

    float ndotl = dot(normalize(vWorldNormal), normalize(uLightDir));
    vec3 baseCol;
    if (ndotl > 0.50) {
      baseCol = uLightCol;
    } else if (ndotl > 0.08) {
      baseCol = uMidCol;
    } else {
      baseCol = uShadeCol;
      float c = 0.70710678;
      vec2 p = vec2(
        gl_FragCoord.x * c - gl_FragCoord.y * c,
        gl_FragCoord.x * c + gl_FragCoord.y * c
      );
      float spacing = 6.0;
      vec2 cell = fract(p / spacing) - 0.5;
      float dist = length(cell);
      float radius = (ndotl < -0.25 ? 0.25 : 0.17) * uDotScale;
      float dotMask = 1.0 - smoothstep(radius - 0.07, radius + 0.07, dist);
      baseCol = mix(baseCol, uDotCol, dotMask * uDotStrength);
    }

    float b = uMinFloorLight;
    if (uUsePools > 0.5) {
      b = max(b, uAmbientLight * vDepthDim);
      if (uPoolStrength > 0.001) {
        vec2 dp = (vWorldPos.xz - uPoolPos.xz) * vec2(0.92, 0.80);
        float distP = length(dp);
        float pf = (1.0 - smoothstep(uPoolRadius * 0.22, uPoolRadius, distP)) * uPoolStrength;
        b = max(b, pf);
      }
      if (uFrontStrength > 0.001) {
        vec2 df = (vWorldPos.xz - uFrontPos.xz) * vec2(1.0, 1.18);
        float distF = length(df);
        float ff = (1.0 - smoothstep(uFrontRadius * 0.35, uFrontRadius, distF)) * uFrontStrength;
        b = max(b, ff);
      }
      for (int i = 0; i < 3; i++) {
        if (uSpotStrength[i] > 0.001) {
          float distS = length(vWorldPos.xz - uSpotPos[i].xz);
          float sf = (1.0 - smoothstep(uSpotRadius[i] * 0.24, uSpotRadius[i], distS)) * uSpotStrength[i];
          b = max(b, sf);
        }
      }
    }
    b = clamp(b, 0.0, 1.0);

    vec3 col = mix(uDarkCol, baseCol, b);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function createCardToonMaterial({
  lightHex = COL_LIGHT,
  midHex = COL_MID,
  shadeHex = COL_SHADE,
  dotHex = COL_INK,
  dotStrength = 0.44,
  dotScale = 1.0,
  usePools = 0.0,
  minFloorLight = 1.0,
  depthDim = 1.0,
  clipFloor = 0.0
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLightCol: { value: hexToVec3(lightHex) },
      uMidCol: { value: hexToVec3(midHex) },
      uShadeCol: { value: hexToVec3(shadeHex) },
      uDotCol: { value: hexToVec3(dotHex) },
      uDotStrength: { value: dotStrength },
      uDotScale: { value: dotScale },
      uMinFloorLight: { value: minFloorLight },
      uDepthDim: { value: depthDim },
      uUsePools: { value: usePools },
      uClipFloor: { value: clipFloor },
      uDarkCol: sharedLightUniforms.uDarkCol,
      uLightDir: sharedLightUniforms.uLightDir,
      uAmbientLight: sharedLightUniforms.uAmbientLight,
      uPoolPos: sharedLightUniforms.uPoolPos,
      uPoolRadius: sharedLightUniforms.uPoolRadius,
      uPoolStrength: sharedLightUniforms.uPoolStrength,
      uFrontPos: sharedLightUniforms.uFrontPos,
      uFrontRadius: sharedLightUniforms.uFrontRadius,
      uFrontStrength: sharedLightUniforms.uFrontStrength,
      uSpotPos: sharedLightUniforms.uSpotPos,
      uSpotRadius: sharedLightUniforms.uSpotRadius,
      uSpotStrength: sharedLightUniforms.uSpotStrength
    },
    vertexShader: `
      uniform float uDepthDim;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vDepthDim;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vDepthDim = uDepthDim;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: CARD_TOON_FRAG,
    polygonOffset: true,
    polygonOffsetFactor: 1.4,
    polygonOffsetUnits: 1.4
  });
}

function createInstancedCardToonMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLightCol: { value: hexToVec3(COL_LIGHT) },
      uMidCol: { value: hexToVec3(COL_MID) },
      uShadeCol: { value: hexToVec3(COL_SHADE) },
      uDotCol: { value: hexToVec3(COL_INK) },
      uDotStrength: { value: 0.44 },
      uDotScale: { value: 1.0 },
      uMinFloorLight: { value: 0.0 },
      uUsePools: { value: 1.0 },
      uClipFloor: { value: 0.0 },
      uDarkCol: sharedLightUniforms.uDarkCol,
      uLightDir: sharedLightUniforms.uLightDir,
      uAmbientLight: sharedLightUniforms.uAmbientLight,
      uPoolPos: sharedLightUniforms.uPoolPos,
      uPoolRadius: sharedLightUniforms.uPoolRadius,
      uPoolStrength: sharedLightUniforms.uPoolStrength,
      uFrontPos: sharedLightUniforms.uFrontPos,
      uFrontRadius: sharedLightUniforms.uFrontRadius,
      uFrontStrength: sharedLightUniforms.uFrontStrength,
      uSpotPos: sharedLightUniforms.uSpotPos,
      uSpotRadius: sharedLightUniforms.uSpotRadius,
      uSpotStrength: sharedLightUniforms.uSpotStrength
    },
    vertexShader: `
      attribute vec3 aOffset;
      attribute vec4 aQuat;
      attribute float aScale;
      attribute float aDepthDim;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vDepthDim;

      vec3 rotateQuat(vec3 v, vec4 q) {
        return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
      }

      void main() {
        vec3 n = rotateQuat(normal, aQuat);
        vWorldNormal = normalize(mat3(modelMatrix) * n);
        vec3 lp = rotateQuat(position * aScale, aQuat) + aOffset;
        vec4 wp = modelMatrix * vec4(lp, 1.0);
        vWorldPos = wp.xyz;
        vDepthDim = aDepthDim;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: CARD_TOON_FRAG,
    polygonOffset: true,
    polygonOffsetFactor: 1.4,
    polygonOffsetUnits: 1.4
  });
}

function createSilhouetteOutlineMaterial(thickness = 0.032, clipFloor = 0.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: hexToVec3(COL_INK) },
      uThickness: { value: thickness },
      uClipFloor: { value: clipFloor }
    },
    vertexShader: `
      attribute vec3 aSmoothNormal;
      uniform float uThickness;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = position + normalize(aSmoothNormal) * uThickness;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uClipFloor;
      varying vec3 vWorldPos;
      void main() {
        if (uClipFloor > 0.5 && vWorldPos.y < 0.002) {
          discard;
        }
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide
  });
}

function createInstancedOutlineMaterial(thickness = 0.030) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: hexToVec3(COL_INK) },
      uThickness: { value: thickness }
    },
    vertexShader: `
      attribute vec3 aSmoothNormal;
      attribute vec3 aOffset;
      attribute vec4 aQuat;
      attribute float aScale;
      uniform float uThickness;

      vec3 rotateQuat(vec3 v, vec4 q) {
        return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
      }

      void main() {
        vec3 inflated = position + normalize(aSmoothNormal) * uThickness;
        vec3 p = rotateQuat(inflated * aScale, aQuat) + aOffset;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide
  });
}

function createFlatGraphicMaterial(colorHex = COL_INK, clipFloor = 0.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: hexToVec3(colorHex) },
      uDarkCol: sharedLightUniforms.uDarkCol,
      uBrightness: { value: 1.0 },
      uClipFloor: { value: clipFloor }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uDarkCol;
      uniform float uBrightness;
      uniform float uClipFloor;
      varying vec3 vWorldPos;
      void main() {
        if (uClipFloor > 0.5 && vWorldPos.y < 0.002) {
          discard;
        }
        vec3 col = mix(uDarkCol, uColor, clamp(uBrightness, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });
}

function createInstancedFlatInkMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: hexToVec3(COL_INK) }
    },
    vertexShader: `
      attribute vec3 aOffset;
      attribute vec4 aQuat;
      attribute float aScale;

      vec3 rotateQuat(vec3 v, vec4 q) {
        return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
      }

      void main() {
        vec3 p = rotateQuat(position * aScale, aQuat) + aOffset;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });
}

// ============================================================
// RENDERER, SCENE, CAMERA
// ============================================================
const webglCanvas = document.getElementById('webgl');
const labelCanvas = document.getElementById('etiket');
const ctx = labelCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({
  canvas: webglCanvas,
  antialias: true,
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x181313, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, WIDTH / HEIGHT, 0.2, 120);

const inkEdgeMat = new THREE.LineBasicMaterial({ color: 0x181313 });
const clippedEdgeMat = new THREE.ShaderMaterial({
  uniforms: {
    uColor: { value: hexToVec3(COL_INK) },
    uClipFloor: { value: 1.0 }
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uClipFloor;
    varying vec3 vWorldPos;
    void main() {
      if (uClipFloor > 0.5 && vWorldPos.y < 0.002) {
        discard;
      }
      gl_FragColor = vec4(uColor, 1.0);
    }
  `
});

// ============================================================
// PAPER FLOOR WITH DOTTED HALFTONE SHADOWS (BEAT 8)
// ============================================================
const floorUniforms = {
  uBgCol: { value: hexToVec3(COL_INK) },
  uShadeCol: { value: hexToVec3(COL_SHADE) },
  uInkCol: { value: hexToVec3(COL_INK) },
  uShadowVis: { value: 0.0 },
  uCardPos: {
    value: [
      new THREE.Vector2(-6.05, 0.25),
      new THREE.Vector2(-2.35, 0.0),
      new THREE.Vector2(0.55, -0.25),
      new THREE.Vector2(3.45, -0.50),
      new THREE.Vector2(6.35, -0.75)
    ]
  },
  uCardAmt: { value: [1.0, 0.0, 0.0, 0.0, 0.0] }
};

const floorMat = new THREE.ShaderMaterial({
  uniforms: floorUniforms,
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uBgCol;
    uniform vec3 uShadeCol;
    uniform vec3 uInkCol;
    uniform float uShadowVis;
    uniform vec2 uCardPos[5];
    uniform float uCardAmt[5];
    varying vec3 vWorldPos;

    float sdRoundedBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    void main() {
      vec3 col = uBgCol;
      if (uShadowVis > 0.002) {
        vec2 xz = vWorldPos.xz;
        float s = 0.0;
        for (int i = 0; i < 5; i++) {
          float amt = uCardAmt[i];
          if (amt > 0.005) {
            float hw = (i == 0) ? 0.98 : 1.12;
            // Cast shadow offset opposite upper-left-front key light
            vec2 center = uCardPos[i] + vec2(0.52 * amt, -0.58 * amt);
            vec2 halfExt = vec2(hw, 0.38 + 0.36 * amt);
            float d = sdRoundedBox(xz - center, halfExt, 0.24);
            float sh = (1.0 - smoothstep(-0.10, 0.74, d)) * 0.74 * amt;
            // Tight grounded contact strip directly beneath the card base
            float dBase = sdRoundedBox(xz - uCardPos[i], vec2(hw + 0.05, 0.14), 0.08);
            float baseSh = (1.0 - smoothstep(-0.02, 0.18, dBase)) * 0.85 * amt;
            s = max(s, max(sh, baseSh));
          }
        }
        s *= uShadowVis;
        if (s > 0.02) {
          float c = 0.70710678;
          vec2 p = vec2(
            gl_FragCoord.x * c - gl_FragCoord.y * c,
            gl_FragCoord.x * c + gl_FragCoord.y * c
          );
          float spacing = 7.0;
          vec2 cell = fract(p / spacing) - 0.5;
          float dist = length(cell);
          float radius = 0.34 * sqrt(clamp(s, 0.0, 1.0));
          float dotMask = 1.0 - smoothstep(radius - 0.07, radius + 0.07, dist);
          vec3 dotCol = mix(uShadeCol, uInkCol, 0.28);
          col = mix(col, uShadeCol, s * 0.14);
          col = mix(col, dotCol, dotMask * 0.74);
        }
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `
});

const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(110, 80), floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.y = 0;
floorMesh.visible = false;
scene.add(floorMesh);

// ============================================================
// HERO FRONT CARD (3:4 ROUNDED CARD + PROFILE + UP-ARROW + PURPLE STAMP)
// ============================================================
const FRONT_W = 2.10;
const FRONT_H = 2.80;
const FRONT_DEPTH = 0.11;
const FRONT_BEVEL_S = 0.026;
const FRONT_BEVEL_T = 0.022;
const FRONT_HALF_Z = FRONT_DEPTH * 0.5 + FRONT_BEVEL_T; // 0.077

const frontCardGeo = createRoundedCardGeometry(FRONT_W, FRONT_H, 0.18, FRONT_DEPTH, FRONT_BEVEL_S, FRONT_BEVEL_T);
const frontCardEdgesGeo = new THREE.EdgesGeometry(frontCardGeo, 32);

const frontCardMat = createCardToonMaterial({
  usePools: 0.0,
  minFloorLight: 1.0
});
const frontOutlineMat = createSilhouetteOutlineMaterial(0.036, 0.0);
const frontInkMat = createFlatGraphicMaterial(COL_INK, 0.0);

const frontCardGroup = new THREE.Group();
scene.add(frontCardGroup);

const frontCardMesh = new THREE.Mesh(frontCardGeo, frontCardMat);
const frontCardOutline = new THREE.Mesh(frontCardGeo, frontOutlineMat);
const frontCardEdges = new THREE.LineSegments(frontCardEdgesGeo, inkEdgeMat);
const frontPictoGeo = createProfileCardPictogramGeo(FRONT_W, FRONT_H, FRONT_HALF_Z, 1.0);
const frontPictoMesh = new THREE.Mesh(frontPictoGeo, frontInkMat);
frontCardGroup.add(frontCardMesh, frontCardOutline, frontCardEdges, frontPictoMesh);

// Purple tick stamp (Beat 1b at 2.46s "tutmuş")
const stampGroup = new THREE.Group();
stampGroup.position.set(FRONT_W * 0.37, FRONT_H * 0.875, FRONT_HALF_Z + 0.042);
stampGroup.rotation.z = -0.10;
frontCardGroup.add(stampGroup);

const stampDiscGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.072, 28);
stampDiscGeo.rotateX(Math.PI / 2);
const stampDiscNonIdx = stampDiscGeo.toNonIndexed();
stampDiscNonIdx.computeVertexNormals();
addSmoothNormals(stampDiscNonIdx);

const stampMat = createCardToonMaterial({
  lightHex: COL_PURPLE_LIGHT,
  midHex: COL_PURPLE,
  shadeHex: COL_PURPLE_SHADE,
  dotHex: COL_PURPLE_DOT,
  dotStrength: 0.92,
  dotScale: 1.35,
  usePools: 0.0,
  minFloorLight: 1.0
});
const stampOutlineMat = createSilhouetteOutlineMaterial(0.030, 0.0);
const stampMesh = new THREE.Mesh(stampDiscNonIdx, stampMat);
const stampOutline = new THREE.Mesh(stampDiscNonIdx, stampOutlineMat);

// Crisp paper-light checkmark on front of purple stamp
const tickQuads = [];
pushSegmentQuad(tickQuads, -0.16, -0.01, -0.04, -0.13, 0.068, 0.042);
pushSegmentQuad(tickQuads, -0.06, -0.12, 0.17, 0.12, 0.068, 0.042);
const tickGeo = buildPictogramGeometry(tickQuads);
const tickMat = createFlatGraphicMaterial(COL_LIGHT, 0.0);
const tickMesh = new THREE.Mesh(tickGeo, tickMat);

stampGroup.add(stampMesh, stampOutline, tickMesh);

// ============================================================
// BEAT 2: 8 SMALL SCREEN RECTANGLES FANNING OUT (MINI COPIES)
// ============================================================
const MINI_W = 1.00;
const MINI_H = 1.40;
const MINI_DEPTH = 0.058;
const MINI_BEVEL_S = 0.016;
const MINI_BEVEL_T = 0.014;
const MINI_HALF_Z = MINI_DEPTH * 0.5 + MINI_BEVEL_T;

const miniCardGeo = createRoundedCardGeometry(MINI_W, MINI_H, 0.11, MINI_DEPTH, MINI_BEVEL_S, MINI_BEVEL_T);
const miniCardEdgesGeo = new THREE.EdgesGeometry(miniCardGeo, 34);
const miniPictoGeo = createProfileCardPictogramGeo(MINI_W, MINI_H, MINI_HALF_Z, 0.50);

// Screen bezel bars (top phone header + bottom pill indicator)
const miniScreenExtraQuads = [];
pushRectQuad(miniScreenExtraQuads, 0, MINI_H - 0.055, MINI_W * 0.28, 0.020, MINI_HALF_Z + 0.004);
pushRectQuad(miniScreenExtraQuads, 0, 0.052, MINI_W * 0.34, 0.018, MINI_HALF_Z + 0.004);
const miniBezelGeo = buildPictogramGeometry(miniScreenExtraQuads);

const miniStampGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.038, 20);
miniStampGeo.rotateX(Math.PI / 2);
const miniStampNonIdx = miniStampGeo.toNonIndexed();
miniStampNonIdx.computeVertexNormals();
addSmoothNormals(miniStampNonIdx);

const miniTickQuads = [];
pushSegmentQuad(miniTickQuads, -0.072, -0.005, -0.018, -0.060, 0.034, 0.024);
pushSegmentQuad(miniTickQuads, -0.026, -0.055, 0.078, 0.055, 0.034, 0.024);
const miniTickGeo = buildPictogramGeometry(miniTickQuads);

const miniCardMat = createCardToonMaterial({ usePools: 0.0, minFloorLight: 1.0 });
const miniStampMat = createCardToonMaterial({
  lightHex: COL_PURPLE_LIGHT,
  midHex: COL_PURPLE,
  shadeHex: COL_PURPLE_SHADE,
  dotHex: COL_PURPLE_DOT,
  dotStrength: 0.88,
  dotScale: 1.25,
  usePools: 0.0,
  minFloorLight: 1.0
});
const miniTickMat = createFlatGraphicMaterial(COL_LIGHT, 0.0);
const miniOutlineMat = createSilhouetteOutlineMaterial(0.022, 0.0);

const MINI_SCREENS_DATA = [
  // Pair 1: 3.62s ("Algoritma")
  { x: -2.18, y: 1.56, z: -0.35, rotY: 0.14, rotZ: 0.03, startAt: 3.62 },
  { x: 2.18, y: 1.56, z: -0.35, rotY: -0.14, rotZ: -0.03, startAt: 3.62 },
  // Pair 2: 4.26s ("ilgi görmüş")
  { x: -2.28, y: 0.05, z: -0.46, rotY: 0.12, rotZ: -0.02, startAt: 4.26 },
  { x: 2.28, y: 0.05, z: -0.46, rotY: -0.12, rotZ: 0.02, startAt: 4.26 },
  // Pair 3: 5.12s ("daha çok")
  { x: -3.55, y: 1.72, z: -0.88, rotY: 0.24, rotZ: 0.04, startAt: 5.12 },
  { x: 3.55, y: 1.72, z: -0.88, rotY: -0.24, rotZ: -0.04, startAt: 5.12 },
  // Pair 4: 5.50s ("kişiye gösteriyor")
  { x: -3.65, y: 0.14, z: -0.98, rotY: 0.22, rotZ: -0.03, startAt: 5.50 },
  { x: 3.65, y: 0.14, z: -0.98, rotY: -0.22, rotZ: 0.03, startAt: 5.50 }
];

const miniScreens = [];
for (const md of MINI_SCREENS_DATA) {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(miniCardGeo, miniCardMat),
    new THREE.Mesh(miniCardGeo, miniOutlineMat),
    new THREE.LineSegments(miniCardEdgesGeo, inkEdgeMat),
    new THREE.Mesh(miniPictoGeo, frontInkMat),
    new THREE.Mesh(miniBezelGeo, frontInkMat)
  );
  const st = new THREE.Group();
  st.position.set(MINI_W * 0.36, MINI_H * 0.855, MINI_HALF_Z + 0.022);
  st.rotation.z = -0.10;
  st.add(
    new THREE.Mesh(miniStampNonIdx, miniStampMat),
    new THREE.Mesh(miniStampNonIdx, miniOutlineMat),
    new THREE.Mesh(miniTickGeo, miniTickMat)
  );
  g.add(st);
  g.visible = false;
  scene.add(g);
  miniScreens.push({ group: g, data: md });
}

// ============================================================
// BEAT 5 SPECIAL HIGHLIGHT CARDS (EMBEDDED IN THE FIELD)
// ============================================================
const BG_W = 1.50;
const BG_H = 2.00;
const BG_DEPTH = 0.082;
const BG_BEVEL_S = 0.020;
const BG_BEVEL_T = 0.016;
const BG_HALF_Z = BG_DEPTH * 0.5 + BG_BEVEL_T;

const bgCardGeo = createRoundedCardGeometry(BG_W, BG_H, 0.13, BG_DEPTH, BG_BEVEL_S, BG_BEVEL_T);
const bgCardEdgesGeo = new THREE.EdgesGeometry(bgCardGeo, 34);
const bgOutlineMat = createSilhouetteOutlineMaterial(0.028, 0.0);

const SPECIAL_CARDS_SPEC = [
  {
    id: 'kanal',
    x: -4.65,
    z: -5.60,
    yaw: 0.14,
    scale: 1.04,
    depthDim: 0.90,
    startAt: 11.76,
    spotIdx: 0,
    picto: 'channel'
  },
  {
    id: 'oyun',
    x: 0.20,
    z: -10.80,
    yaw: -0.06,
    scale: 1.10,
    depthDim: 0.78,
    startAt: 12.60,
    spotIdx: 1,
    picto: 'game'
  },
  {
    id: 'app1',
    x: 4.30,
    z: -5.45,
    yaw: -0.14,
    scale: 0.74,
    depthDim: 0.90,
    startAt: 13.86,
    spotIdx: 2,
    picto: 'app0'
  },
  {
    id: 'app2',
    x: 5.45,
    z: -5.85,
    yaw: -0.22,
    scale: 0.74,
    depthDim: 0.88,
    startAt: 13.94,
    spotIdx: 2,
    picto: 'app1'
  },
  {
    id: 'app3',
    x: 4.88,
    z: -6.95,
    yaw: -0.10,
    scale: 0.74,
    depthDim: 0.85,
    startAt: 14.02,
    spotIdx: 2,
    picto: 'app2'
  }
];

const specialCards = [];
for (const sp of SPECIAL_CARDS_SPEC) {
  const mat = createCardToonMaterial({
    usePools: 1.0,
    minFloorLight: 0.0,
    depthDim: sp.depthDim
  });
  const g = new THREE.Group();
  g.position.set(sp.x, 0, sp.z);
  g.rotation.y = sp.yaw;
  g.scale.setScalar(sp.scale);

  let pGeo;
  if (sp.picto === 'channel') pGeo = createChannelPictogramGeo(BG_W, BG_H, BG_HALF_Z);
  else if (sp.picto === 'game') pGeo = createGamePictogramGeo(BG_W, BG_H, BG_HALF_Z);
  else if (sp.picto === 'app0') pGeo = createAppPictogramGeo(BG_W, BG_H, BG_HALF_Z, 0);
  else if (sp.picto === 'app1') pGeo = createAppPictogramGeo(BG_W, BG_H, BG_HALF_Z, 1);
  else pGeo = createAppPictogramGeo(BG_W, BG_H, BG_HALF_Z, 2);

  g.add(
    new THREE.Mesh(bgCardGeo, mat),
    new THREE.Mesh(bgCardGeo, bgOutlineMat),
    new THREE.LineSegments(bgCardEdgesGeo, inkEdgeMat),
    new THREE.Mesh(pGeo, frontInkMat)
  );
  g.visible = false;
  scene.add(g);
  specialCards.push({ group: g, mat, spec: sp });
}

// ============================================================
// HUNDREDS OF BACKGROUND ATTEMPT CARDS (INSTANCED ROWS IN DEPTH)
// ============================================================
const fieldRng = mulberry32(42071);
const fieldItems = [];
const ROWS = 14;
const COLS = 21;
const ROW_STEP_Z = 1.48;
const COL_STEP_X = 1.82;
const qTmp = new THREE.Quaternion();
const eTmp = new THREE.Euler();

for (let r = 0; r < ROWS; r++) {
  const baseZ = -2.85 - r * ROW_STEP_Z;
  const rowStagger = (r % 2) * (COL_STEP_X * 0.5);
  for (let c = -10; c <= 10; c++) {
    const x = c * COL_STEP_X + rowStagger + (fieldRng() - 0.5) * 0.30;
    const z = baseZ + (fieldRng() - 0.5) * 0.24;

    // Keep clear of Beat-5 special cards so there is zero overlap
    let tooClose = false;
    for (const sp of SPECIAL_CARDS_SPEC) {
      if (Math.hypot(x - sp.x, z - sp.z) < 1.55) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const yaw = (fieldRng() - 0.5) * 0.48;
    const tiltZ = (fieldRng() - 0.5) * 0.08;
    const tiltX = (fieldRng() - 0.5) * 0.06;
    const scale = 0.90 + fieldRng() * 0.16;
    const depthDim = lerp(1.0, 0.52, r / (ROWS - 1));

    eTmp.set(tiltX, yaw, tiltZ);
    qTmp.setFromEuler(eTmp);

    fieldItems.push({
      x,
      y: 0,
      z,
      qx: qTmp.x,
      qy: qTmp.y,
      qz: qTmp.z,
      qw: qTmp.w,
      scale,
      depthDim
    });
  }
}

const fieldCount = fieldItems.length;
const fOffsets = new Float32Array(fieldCount * 3);
const fQuats = new Float32Array(fieldCount * 4);
const fScales = new Float32Array(fieldCount);
const fDepthDims = new Float32Array(fieldCount);

for (let i = 0; i < fieldCount; i++) {
  const it = fieldItems[i];
  fOffsets[i * 3] = it.x;
  fOffsets[i * 3 + 1] = it.y;
  fOffsets[i * 3 + 2] = it.z;
  fQuats[i * 4] = it.qx;
  fQuats[i * 4 + 1] = it.qy;
  fQuats[i * 4 + 2] = it.qz;
  fQuats[i * 4 + 3] = it.qw;
  fScales[i] = it.scale;
  fDepthDims[i] = it.depthDim;
}

const fOffsetAttr = new THREE.InstancedBufferAttribute(fOffsets, 3);
const fQuatAttr = new THREE.InstancedBufferAttribute(fQuats, 4);
const fScaleAttr = new THREE.InstancedBufferAttribute(fScales, 1);
const fDepthDimAttr = new THREE.InstancedBufferAttribute(fDepthDims, 1);

const fieldSolidGeo = new THREE.InstancedBufferGeometry();
fieldSolidGeo.setAttribute('position', bgCardGeo.getAttribute('position'));
fieldSolidGeo.setAttribute('normal', bgCardGeo.getAttribute('normal'));
fieldSolidGeo.setAttribute('aOffset', fOffsetAttr);
fieldSolidGeo.setAttribute('aQuat', fQuatAttr);
fieldSolidGeo.setAttribute('aScale', fScaleAttr);
fieldSolidGeo.setAttribute('aDepthDim', fDepthDimAttr);
fieldSolidGeo.instanceCount = fieldCount;

const fieldOutlineGeo = new THREE.InstancedBufferGeometry();
fieldOutlineGeo.setAttribute('position', bgCardGeo.getAttribute('position'));
fieldOutlineGeo.setAttribute('aSmoothNormal', bgCardGeo.getAttribute('aSmoothNormal'));
fieldOutlineGeo.setAttribute('aOffset', fOffsetAttr);
fieldOutlineGeo.setAttribute('aQuat', fQuatAttr);
fieldOutlineGeo.setAttribute('aScale', fScaleAttr);
fieldOutlineGeo.instanceCount = fieldCount;

const bgPictoBaseGeo = createBgCardPictogramGeo(BG_W, BG_H, BG_HALF_Z);
const fieldPictoGeo = new THREE.InstancedBufferGeometry();
fieldPictoGeo.setAttribute('position', bgPictoBaseGeo.getAttribute('position'));
fieldPictoGeo.setAttribute('aOffset', fOffsetAttr);
fieldPictoGeo.setAttribute('aQuat', fQuatAttr);
fieldPictoGeo.setAttribute('aScale', fScaleAttr);
fieldPictoGeo.instanceCount = fieldCount;

const fieldGroup = new THREE.Group();
const fieldSolidMesh = new THREE.Mesh(fieldSolidGeo, createInstancedCardToonMaterial());
const fieldOutlineMesh = new THREE.Mesh(fieldOutlineGeo, createInstancedOutlineMaterial(0.028));
const fieldPictoMesh = new THREE.Mesh(fieldPictoGeo, createInstancedFlatInkMaterial());
fieldSolidMesh.frustumCulled = false;
fieldOutlineMesh.frustumCulled = false;
fieldPictoMesh.frustumCulled = false;
fieldGroup.add(fieldSolidMesh, fieldOutlineMesh, fieldPictoMesh);
fieldGroup.visible = false;
scene.add(fieldGroup);

// ============================================================
// BEAT 8: 4 LARGE BLANK ATTEMPT CARDS RISING ON PAPER FLOOR
// ============================================================
const RISE_W = 2.38;
const RISE_H = 3.18;
const riseCardGeo = createRoundedCardGeometry(RISE_W, RISE_H, 0.20, FRONT_DEPTH + 0.02, FRONT_BEVEL_S, FRONT_BEVEL_T);
const riseCardEdgesGeo = new THREE.EdgesGeometry(riseCardGeo, 32);

const riseCardMat = createCardToonMaterial({
  usePools: 0.0,
  minFloorLight: 1.0,
  clipFloor: 1.0
});
const riseOutlineMat = createSilhouetteOutlineMaterial(0.040, 1.0);

const RISING_CARDS_SPEC = [
  { x: -2.35, z: 0.00, rotY: -0.08, startAt: 22.36 },
  { x: 0.55, z: -0.25, rotY: -0.10, startAt: 22.58 },
  { x: 3.45, z: -0.50, rotY: -0.12, startAt: 22.80 },
  { x: 6.35, z: -0.75, rotY: -0.14, startAt: 23.02 }
];

const risingCards = [];
for (const rc of RISING_CARDS_SPEC) {
  const g = new THREE.Group();
  g.position.set(rc.x, -RISE_H - 0.1, rc.z);
  g.rotation.y = rc.rotY;
  g.add(
    new THREE.Mesh(riseCardGeo, riseCardMat),
    new THREE.Mesh(riseCardGeo, riseOutlineMat),
    new THREE.LineSegments(riseCardEdgesGeo, clippedEdgeMat)
  );
  g.visible = false;
  scene.add(g);
  risingCards.push({ group: g, spec: rc });
}

// ============================================================
// CAMERA CHOREOGRAPHY (MONOTONE PCHIP — SLOW, CALM, NO YO-YO)
// ============================================================
// Z monotonically pulls back: 10.4 -> 11.4 -> 13.8 -> 14.8 -> 16.9 -> 17.4 (zero push-in, zero yo-yo)
const CAM_T = [0.0, 6.2, 11.8, 19.2, 22.25, 24.0];
const camPosX = buildPchip(CAM_T, [-0.22, 0.34, 1.50, -0.28, 0.0, 0.14]);
const camPosY = buildPchip(CAM_T, [2.35, 2.58, 5.75, 5.95, 3.65, 3.45]);
const camPosZ = buildPchip(CAM_T, [10.40, 11.40, 13.80, 14.80, 16.90, 17.40]);

const camTgtX = buildPchip(CAM_T, [0.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
const camTgtY = buildPchip(CAM_T, [1.46, 1.56, 1.78, 1.98, 1.62, 1.60]);
const camTgtZ = buildPchip(CAM_T, [0.0, -0.30, -5.00, -5.40, -0.30, -0.25]);

// Beat 4 sweeping light pool path across the hundreds of dim cards (8.12s -> 11.65s)
const POOL_T = [8.12, 9.20, 10.35, 11.60];
const poolPathX = buildPchip(POOL_T, [-9.8, -2.2, 5.8, 10.4]);
const poolPathZ = buildPchip(POOL_T, [-6.0, -10.8, -8.4, -4.8]);

// ============================================================
// 2D EDITORIAL TEXT OVERLAY (#etiket CANVAS)
// ============================================================
const projV = new THREE.Vector3();

function project3D(x, y, z) {
  projV.set(x, y, z).project(camera);
  return {
    x: (projV.x * 0.5 + 0.5) * WIDTH,
    y: (-projV.y * 0.5 + 0.5) * HEIGHT,
    z: projV.z
  };
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawEditorialTag(text, cx, cy, alpha, fontSpec, anchorPt = null) {
  if (alpha < 0.004) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = fontSpec;
  const tw = ctx.measureText(text).width;
  const padX = 22;
  const bw = tw + padX * 2;
  const bh = 54;
  const clampedX = clamp(cx, bw * 0.5 + 36, WIDTH - bw * 0.5 - 36);
  const clampedY = clamp(cy, bh * 0.5 + 36, HEIGHT - bh * 0.5 - 36);

  // Clean leader line from tag bottom to target card top
  if (anchorPt) {
    ctx.beginPath();
    ctx.moveTo(clampedX, clampedY + bh * 0.5 + 2);
    ctx.lineTo(anchorPt.x, anchorPt.y);
    ctx.strokeStyle = COL_PAPER;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(anchorPt.x, anchorPt.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = COL_PAPER;
    ctx.fill();
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const left = clampedX - bw * 0.5;
  const top = clampedY - bh * 0.5;

  // Flat offset editorial shadow
  ctx.fillStyle = COL_INK;
  drawRoundedRect(left + 4, top + 4, bw, bh, 8);
  ctx.fill();

  // Warm paper pill + crisp ink border
  ctx.fillStyle = COL_PAPER;
  drawRoundedRect(left, top, bw, bh, 8);
  ctx.fill();
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = COL_INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, clampedX, clampedY + 1);
  ctx.restore();
}

function draw2D(t, frontX, frontZ, beat5Lifts) {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  // 1. Beat 4 tag on front card: "kaçıncı deneme?" (Etiket 700, 36 px) at 10.06s
  if (t >= 10.06 && t < 16.35) {
    const aIn = easeOutCubic(clamp01((t - 10.06) / 0.28));
    const aOut = t > 15.58 ? 1 - easeInOutCubic(clamp01((t - 15.58) / 0.65)) : 1;
    const alpha = aIn * aOut;
    if (alpha > 0.004) {
      const sp = project3D(frontX, 0.34, frontZ + FRONT_HALF_Z + 0.05);
      const lift = (1 - aIn) * 14;
      drawEditorialTag(
        'kaçıncı deneme?',
        sp.x,
        sp.y + 18 + lift,
        alpha,
        '700 36px "Etiket", sans-serif',
        null
      );
    }
  }

  // 2. Beat 5 labels: "önceki kanal" (11.76), "satmayan ilk oyun" (12.60), "indirilmeyen 3 uygulama" (13.86)
  // All three stay cleanly readable until 15.58, then fade out smoothly 15.58 -> 16.50
  const b5FadeOut = t > 15.58 ? 1 - easeInOutCubic(clamp01((t - 15.58) / 0.85)) : 1;
  if (b5FadeOut > 0.004) {
    // 5a. "önceki kanal"
    if (t >= 11.76) {
      const aIn = easeOutCubic(clamp01((t - 11.76) / 0.30));
      const sp = project3D(-4.65, BG_H * 1.04 + beat5Lifts[0] + 0.08, -5.60);
      drawEditorialTag(
        'önceki kanal',
        sp.x - 16,
        sp.y - 78 + (1 - aIn) * 14,
        aIn * b5FadeOut,
        '700 36px "Etiket", sans-serif',
        { x: sp.x, y: sp.y - 6 }
      );
    }

    // 5b. "satmayan ilk oyun"
    if (t >= 12.60) {
      const aIn = easeOutCubic(clamp01((t - 12.60) / 0.30));
      const sp = project3D(0.20, BG_H * 1.10 + beat5Lifts[1] + 0.08, -10.80);
      drawEditorialTag(
        'satmayan ilk oyun',
        sp.x,
        sp.y - 74 + (1 - aIn) * 14,
        aIn * b5FadeOut,
        '700 36px "Etiket", sans-serif',
        { x: sp.x, y: sp.y - 6 }
      );
    }

    // 5c. "indirilmeyen 3 uygulama"
    if (t >= 13.86) {
      const aIn = easeOutCubic(clamp01((t - 13.86) / 0.30));
      const trioTop = BG_H * 0.74 + beat5Lifts[2] + 0.08;
      const sp = project3D(4.88, trioTop, -6.05);
      drawEditorialTag(
        'indirilmeyen 3 uygulama',
        sp.x + 18,
        sp.y - 84 + (1 - aIn) * 14,
        aIn * b5FadeOut,
        '700 36px "Etiket", sans-serif',
        { x: sp.x, y: sp.y - 6 }
      );
    }
  }

  // 3. Beat 6 top centre title: "hayatta kalma yanılgısı" (Rowan 700, 60 px, paper colour on dark)
  // Appears at 17.30, visible cleanly until at least 19.2 (holds full alpha through 19.30, fades 19.30 -> 19.90)
  if (t >= 17.30 && t < 19.95) {
    const aIn = easeOutCubic(clamp01((t - 17.30) / 0.36));
    const aOut = t > 19.30 ? 1 - easeInOutCubic(clamp01((t - 19.30) / 0.60)) : 1;
    const alpha = aIn * aOut;
    if (alpha > 0.004) {
      const titleY = 128 + (1 - aIn) * 14;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 60px "Rowan", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 10;
      ctx.strokeStyle = COL_INK;
      ctx.strokeText('hayatta kalma yanılgısı', WIDTH * 0.5, titleY);
      ctx.fillStyle = COL_PAPER;
      ctx.fillText('hayatta kalma yanılgısı', WIDTH * 0.5, titleY);

      // Subtle purple editorial accent bar beneath the title
      const ruleU = easeOutCubic(clamp01((t - 17.58) / 0.55));
      const ruleW = 280 * ruleU;
      if (ruleW > 2) {
        ctx.fillStyle = COL_PURPLE;
        ctx.fillRect(WIDTH * 0.5 - ruleW * 0.5, titleY + 42, ruleW, 4);
      }
      ctx.restore();
    }
  }
}

// ============================================================
// DETERMINISTIC SINGLE-FUNCTION FRAME EVALUATOR
// ============================================================
const bgColInk = new THREE.Color(COL_INK);
const bgColPaper = new THREE.Color(COL_PAPER);
const bgColCurr = new THREE.Color();

window.seek = function seek(rawT) {
  const t = clamp(Number(rawT) || 0, 0, DURATION);

  // 1. Background colour: #181313 (0 - 22.25s), smoothly turns paper #F4E2CF (22.25 - 23.20s), holds to 24.0s
  const paperBgMix = easeInOutCubic(clamp01((t - 22.25) / 0.95));
  bgColCurr.copy(bgColInk).lerp(bgColPaper, paperBgMix);
  renderer.setClearColor(bgColCurr, 1);

  floorMesh.visible = paperBgMix > 0.002;
  floorUniforms.uBgCol.value.set(bgColCurr.r, bgColCurr.g, bgColCurr.b);
  floorUniforms.uShadowVis.value = smoothstep(0.18, 0.92, paperBgMix);

  // 2. Front card transform & brightness
  // Beat 1 (0.0 -> 0.40s): rises gently and brightens onto "Sosyal medyada gördüğün hesap"
  const frontEnter = easeOutCubic(clamp01(t / 0.48));
  const frontSlide = easeInOutCubic(clamp01((t - 22.25) / 0.95));
  const frontX = lerp(0.0, -6.05, frontSlide);
  const frontZ = lerp(0.0, 0.25, frontSlide);
  const frontY = lerp(-0.18, 0.0, frontEnter);

  // Subtle recoil tilt when purple tick stamps at 2.46s
  let stampRecoilZ = 0;
  let stampRecoilX = 0;
  if (t >= 2.46 && t < 3.05) {
    const dt = t - 2.46;
    const damp = Math.exp(-dt * 9.5) * Math.sin(dt * 18.0);
    stampRecoilZ = -0.032 * damp;
    stampRecoilX = -0.045 * damp;
  }

  const frontRotY = lerp(-0.08, 0.14, frontSlide) + Math.sin(t * 0.45) * 0.025 * (1 - frontSlide);
  frontCardGroup.position.set(frontX, frontY, frontZ);
  frontCardGroup.rotation.set(stampRecoilX, frontRotY, stampRecoilZ);

  const frontBright = lerp(0.62, 1.0, easeOutCubic(clamp01(t / 0.55)));
  frontCardMat.uniforms.uMinFloorLight.value = frontBright;

  // Purple tick stamp (Beat 1b at 2.46s "tutmuş")
  if (t < 2.46) {
    stampGroup.visible = false;
  } else {
    stampGroup.visible = true;
    const su = clamp01((t - 2.46) / 0.30);
    const sScale = lerp(1.55, 1.0, easeOutBack(su, 1.1));
    const sLift = lerp(0.45, 0.0, easeOutCubic(su));
    stampGroup.scale.setScalar(sScale);
    stampGroup.position.set(FRONT_W * 0.37, FRONT_H * 0.875, FRONT_HALF_Z + 0.042 + sLift);
    stampMat.uniforms.uMinFloorLight.value = easeOutCubic(clamp01(su * 2.2));
    tickMat.uniforms.uBrightness.value = easeOutCubic(clamp01(su * 2.2));
  }

  // 3. Beat 2: 8 mini screens fanning out (3.62 -> 6.24s) and fading into dark (6.36 -> 7.15s)
  const miniFade = 1.0 - easeInOutCubic(clamp01((t - 6.36) / 0.78));
  miniCardMat.uniforms.uMinFloorLight.value = miniFade;
  miniStampMat.uniforms.uMinFloorLight.value = miniFade;
  miniTickMat.uniforms.uBrightness.value = miniFade;

  for (let i = 0; i < miniScreens.length; i++) {
    const ms = miniScreens[i];
    const md = ms.data;
    if (t < md.startAt || miniFade <= 0.004) {
      ms.group.visible = false;
    } else {
      ms.group.visible = true;
      const u = clamp01((t - md.startAt) / 0.54);
      const e = easeOutBack(u, 0.75);
      const retract = easeInOutCubic(clamp01((t - 6.36) / 0.78));
      const x = lerp(0.0, md.x, e) * lerp(1.0, 1.08, retract);
      const y = lerp(0.70, md.y, easeOutCubic(u)) - retract * 0.15;
      const z = lerp(-0.22, md.z, easeOutCubic(u)) - retract * 0.45;
      const sc = lerp(0.55, 1.0, easeOutCubic(u)) * lerp(1.0, 0.90, retract);
      ms.group.position.set(x, y, z);
      ms.group.rotation.set(0, md.rotY * easeOutCubic(u), md.rotZ * easeOutCubic(u));
      ms.group.scale.setScalar(sc);
    }
  }

  // 4. Beat 3-7: Hundreds of dim cards in rows behind front card + soft moving light pool
  // Emerges at 6.36s ("Tutmayanlar"), returns to darkness 19.22 -> 21.38s ("Yalnız başaranlara...")
  const fieldAppear = easeInOutCubic(clamp01((t - 6.36) / 1.35));
  const fieldVanish = 1.0 - easeInOutCubic(clamp01((t - 19.22) / 2.05));
  const fieldVis = fieldAppear * fieldVanish;

  const showField = t >= 6.35 && t < 22.15 && fieldVis > 0.002;
  fieldGroup.visible = showField;

  // Faint ambient visibility of the dim rows (0.18 near front -> 0.095 deep back)
  sharedLightUniforms.uAmbientLight.value = 0.185 * fieldVis;

  // Front card soft pool (tightens onto front card alone during Beat 7)
  const closeTight = easeInOutCubic(clamp01((t - 19.22) / 1.90));
  sharedLightUniforms.uFrontPos.value.set(frontX, 1.4, frontZ);
  sharedLightUniforms.uFrontRadius.value = lerp(2.20, 1.50, closeTight);
  sharedLightUniforms.uFrontStrength.value = 1.0 - paperBgMix;

  // Sweeping light pool: Beat 4 main sweep (8.12 -> 11.65s) + gentle slow Beat 6 breath (17.30 -> 19.22s)
  let poolStr = 0.0;
  let poolX = -9.8;
  let poolZ = -6.0;
  let poolRad = 5.2;

  if (t >= 8.12 && t < 11.95) {
    const pIn = easeOutCubic(clamp01((t - 8.12) / 0.55));
    const pOut = 1.0 - easeInOutCubic(clamp01((t - 11.20) / 0.65));
    poolStr = pIn * pOut * 0.94;
    const pt = clamp(t, POOL_T[0], POOL_T[POOL_T.length - 1]);
    poolX = poolPathX(pt);
    poolZ = poolPathZ(pt);
    poolRad = 5.3;
  } else if (t >= 16.95 && t < 20.60) {
    // Calm slow drift across far cards during Beat 6 title, then closes away on Beat 7
    const b6In = easeInOutCubic(clamp01((t - 17.00) / 0.65));
    const b6Out = 1.0 - easeInOutCubic(clamp01((t - 19.15) / 1.15));
    poolStr = b6In * b6Out * 0.44;
    const u6 = clamp01((t - 17.00) / 3.0);
    poolX = lerp(-4.5, 4.5, u6);
    poolZ = -11.5;
    poolRad = 6.2;
  }
  sharedLightUniforms.uPoolPos.value.set(poolX, 1.0, poolZ);
  sharedLightUniforms.uPoolRadius.value = poolRad;
  sharedLightUniforms.uPoolStrength.value = poolStr * fieldVis;

  // 5. Beat 5: Three specific highlighted groups (11.76, 12.60, 13.86; dim back 15.58 -> 16.84)
  const b5DimBack = 1.0 - easeInOutCubic(clamp01((t - 15.58) / 1.24));
  const spotA = easeOutCubic(clamp01((t - 11.76) / 0.42)) * b5DimBack;
  const spotB = easeOutCubic(clamp01((t - 12.60) / 0.42)) * b5DimBack;
  const spotC = easeOutCubic(clamp01((t - 13.86) / 0.42)) * b5DimBack;

  sharedLightUniforms.uSpotStrength.value[0] = spotA * 0.98 * fieldVis;
  sharedLightUniforms.uSpotStrength.value[1] = spotB * 0.98 * fieldVis;
  sharedLightUniforms.uSpotStrength.value[2] = spotC * 0.98 * fieldVis;

  const beat5Lifts = [spotA * 0.44, spotB * 0.78, spotC * 0.42];
  for (let i = 0; i < specialCards.length; i++) {
    const sc = specialCards[i];
    sc.group.visible = showField;
    if (showField) {
      const sp = sc.spec;
      const localOn = easeOutCubic(clamp01((t - sp.startAt) / 0.40)) * b5DimBack;
      const liftY = sp.spotIdx === 1 ? localOn * 0.78 : sp.spotIdx === 0 ? localOn * 0.44 : localOn * 0.42;
      sc.group.position.set(sp.x, liftY, sp.z);
      sc.mat.uniforms.uMinFloorLight.value = localOn * 0.96 * fieldVis;
    }
  }

  // 6. Beat 8: 4 large blank attempt cards rising out of the paper floor (22.36 -> 23.75s, hold to 24.0s)
  floorUniforms.uCardPos.value[0].set(frontX, frontZ);
  floorUniforms.uCardAmt.value[0] = 1.0;

  for (let i = 0; i < risingCards.length; i++) {
    const rc = risingCards[i];
    const u = clamp01((t - rc.spec.startAt) / 0.68);
    const e = easeOutCubic(u);
    if (u <= 0.001) {
      rc.group.visible = false;
      floorUniforms.uCardAmt.value[i + 1] = 0.0;
    } else {
      rc.group.visible = true;
      rc.group.position.set(rc.spec.x, lerp(-RISE_H - 0.04, 0.0, e), rc.spec.z);
      floorUniforms.uCardPos.value[i + 1].set(rc.spec.x, rc.spec.z);
      floorUniforms.uCardAmt.value[i + 1] = e;
    }
  }

  // 7. Continuous slow monotone camera motion
  const driftX = Math.sin(t * 0.42) * 0.09;
  const driftY = Math.cos(t * 0.34) * 0.045;
  camera.position.set(camPosX(t) + driftX, camPosY(t) + driftY, camPosZ(t));
  camera.lookAt(camTgtX(t), camTgtY(t), camTgtZ(t));
  camera.updateMatrixWorld();

  // 8. Render WebGL + 2D text overlay
  renderer.render(scene, camera);
  draw2D(t, frontX, frontZ, beat5Lifts);
};

// ============================================================
// FONT LOADING & TIMELINE REGISTRATION
// ============================================================
async function init() {
  try {
    await Promise.all([
      document.fonts.load('700 60px "Rowan"'),
      document.fonts.load('500 36px "Etiket"'),
      document.fonts.load('700 36px "Etiket"'),
      document.fonts.ready
    ]);
  } catch (_) {
    // Proceed cleanly if font check throws
  }

  window.seek(0);

  const tl = gsap.timeline({ paused: true });
  tl.to(
    { v: 0 },
    {
      v: 1,
      duration: DURATION,
      ease: 'none',
      onUpdate() {
        window.seek(tl.time());
      }
    },
    0
  );
  window.__timelines = { main: tl };
  window.__ready = true;
}

init();

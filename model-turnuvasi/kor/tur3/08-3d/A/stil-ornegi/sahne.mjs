import * as THREE from './vendor/three.module.min.js';

const WIDTH = 1920;
const HEIGHT = 1080;
const DURATION = 56.10;

// Fixed editorial palette
const COL_PAPER = '#F4E2CF';
const COL_INK = '#181313';
const COL_LIGHT = '#EFE4D6';
const COL_MID = '#CFC2B4';
const COL_SHADE = '#A99C8E';
const COL_PURPLE = '#6E0DB0';
const COL_PURPLE_LIGHT = '#9C58CE';
const COL_PURPLE_SHADE = '#440770';
const COL_PURPLE_DOT = '#1E0234'; // dark-purple halftone dots in the purple shade face

const LIGHT_DIR = new THREE.Vector3(-0.55, 0.78, 0.30).normalize();

// Deterministic PRNG (mulberry32)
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

function easeOutCubic(t) {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutCubic(t) {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function easeOutBack(t, s = 1.35) {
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

// Monotone Cubic Hermite (PCHIP) for smooth, zero-overshoot camera paths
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

// Procedural watertight chamfered/rounded app-icon cube geometry
function createChamferedCubeGeometry(halfSize, chamfer) {
  const h = halfSize;
  const a = halfSize - chamfer;
  const positions = [];
  const normals = [];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const cr = new THREE.Vector3();
  const nHint = new THREE.Vector3();

  function addTri(p0, p1, p2, nh) {
    vA.set(p0[0], p0[1], p0[2]);
    vB.set(p1[0], p1[1], p1[2]);
    vC.set(p2[0], p2[1], p2[2]);
    ab.subVectors(vB, vA);
    ac.subVectors(vC, vA);
    cr.crossVectors(ab, ac);
    nHint.set(nh[0], nh[1], nh[2]).normalize();
    if (cr.dot(nHint) < 0) {
      positions.push(p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p1[0], p1[1], p1[2]);
    } else {
      positions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    }
    for (let k = 0; k < 3; k++) {
      normals.push(nHint.x, nHint.y, nHint.z);
    }
  }

  function addQuad(p0, p1, p2, p3, nh) {
    addTri(p0, p1, p2, nh);
    addTri(p0, p2, p3, nh);
  }

  // 6 flat faces
  for (let axis = 0; axis < 3; axis++) {
    const uAx = (axis + 1) % 3;
    const vAx = (axis + 2) % 3;
    for (const s of [-1, 1]) {
      const pts = [
        [-a, -a],
        [a, -a],
        [a, a],
        [-a, a]
      ].map(([u, v]) => {
        const p = [0, 0, 0];
        p[axis] = s * h;
        p[uAx] = u;
        p[vAx] = v;
        return p;
      });
      const nh = [0, 0, 0];
      nh[axis] = s;
      addQuad(pts[0], pts[1], pts[2], pts[3], nh);
    }
  }

  // 12 edge bevel strips
  const pairs = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 2, 0]
  ];
  for (const [ax1, ax2, ax3] of pairs) {
    for (const s1 of [-1, 1]) {
      for (const s2 of [-1, 1]) {
        const mk = (c1, c2, c3) => {
          const p = [0, 0, 0];
          p[ax1] = c1;
          p[ax2] = c2;
          p[ax3] = c3;
          return p;
        };
        const p0 = mk(s1 * h, s2 * a, -a);
        const p1 = mk(s1 * h, s2 * a, a);
        const p2 = mk(s1 * a, s2 * h, a);
        const p3 = mk(s1 * a, s2 * h, -a);
        const nh = [0, 0, 0];
        nh[ax1] = s1;
        nh[ax2] = s2;
        addQuad(p0, p1, p2, p3, nh);
      }
    }
  }

  // 8 corner triangles
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const vx = [sx * h, sy * a, sz * a];
        const vy = [sx * a, sy * h, sz * a];
        const vz = [sx * a, sy * a, sz * h];
        addTri(vx, vy, vz, [sx, sy, sz]);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

// Gamepad pictogram (ink lines only) placed on +Z, +Y, +X faces of a box
function createGamepadLinesGeometry(halfSize) {
  const segs2D = [
    // Controller outer silhouette
    [-0.044, 0.032, 0.044, 0.032],
    [0.044, 0.032, 0.068, 0.006],
    [0.068, 0.006, 0.064, -0.042],
    [0.064, -0.042, 0.038, -0.045],
    [0.038, -0.045, 0.022, -0.015],
    [0.022, -0.015, -0.022, -0.015],
    [-0.022, -0.015, -0.038, -0.045],
    [-0.038, -0.045, -0.064, -0.042],
    [-0.064, -0.042, -0.068, 0.006],
    [-0.068, 0.006, -0.044, 0.032],
    // D-pad cross on left
    [-0.050, 0.006, -0.022, 0.006],
    [-0.036, 0.020, -0.036, -0.008],
    // Two tiny button marks on right
    [0.024, 0.015, 0.036, 0.015],
    [0.030, 0.021, 0.030, 0.009],
    [0.040, 0.001, 0.052, 0.001],
    [0.046, 0.007, 0.046, -0.005]
  ];
  const d = halfSize + 0.0025;
  const pts = [];
  // ~50% larger pictogram (x scaled a little less so it stays on the flat face, half-width 0.095)
  const GSX = 1.37;
  const GSY = 1.5;
  for (const [ax1, ay1, ax2, ay2] of segs2D) {
    const x1 = ax1 * GSX;
    const y1 = ay1 * GSY;
    const x2 = ax2 * GSX;
    const y2 = ay2 * GSY;
    // Front (+Z)
    pts.push(x1, y1, d, x2, y2, d);
    // Top (+Y)
    pts.push(x1, d, -y1, x2, d, -y2);
    // Right (+X)
    pts.push(d, y1, -x1, d, y2, -x2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

// 3-tone flat toon + screen-space 45deg halftone fragment shader
const TOON_FRAG = `
  uniform vec3 uLightCol;
  uniform vec3 uMidCol;
  uniform vec3 uShadeCol;
  uniform vec3 uInkCol;
  uniform vec3 uDotCol;
  uniform float uDotScale;
  uniform vec3 uLightDir;
  uniform float uDotStrength;
  varying vec3 vWorldNormal;

  void main() {
    float ndotl = dot(normalize(vWorldNormal), normalize(uLightDir));
    vec3 col;
    if (ndotl > 0.50) {
      col = uLightCol;
    } else if (ndotl > 0.08) {
      col = uMidCol;
    } else {
      col = uShadeCol;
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
      col = mix(col, uDotCol, dotMask * uDotStrength);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

function createToonMaterial(lightHex, midHex, shadeHex, dotStrength = 0.42, dotHex = COL_INK, dotScale = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLightCol: { value: hexToVec3(lightHex) },
      uMidCol: { value: hexToVec3(midHex) },
      uShadeCol: { value: hexToVec3(shadeHex) },
      uInkCol: { value: hexToVec3(COL_INK) },
      uDotCol: { value: hexToVec3(dotHex) },
      uDotScale: { value: dotScale },
      uLightDir: { value: LIGHT_DIR.clone() },
      uDotStrength: { value: dotStrength }
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: TOON_FRAG,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 1.5
  });
}

function createInstancedToonMaterial(lightHex, midHex, shadeHex, dotStrength = 0.42, dotHex = COL_INK, dotScale = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLightCol: { value: hexToVec3(lightHex) },
      uMidCol: { value: hexToVec3(midHex) },
      uShadeCol: { value: hexToVec3(shadeHex) },
      uInkCol: { value: hexToVec3(COL_INK) },
      uDotCol: { value: hexToVec3(dotHex) },
      uDotScale: { value: dotScale },
      uLightDir: { value: LIGHT_DIR.clone() },
      uDotStrength: { value: dotStrength }
    },
    vertexShader: `
      attribute vec3 aOffset;
      attribute vec4 aQuat;
      attribute float aScale;
      varying vec3 vWorldNormal;

      vec3 rotateQuat(vec3 v, vec4 q) {
        return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
      }

      void main() {
        vec3 n = rotateQuat(normal, aQuat);
        vWorldNormal = normalize(mat3(modelMatrix) * n);
        vec3 p = rotateQuat(position * aScale, aQuat) + aOffset;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: TOON_FRAG,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 1.5
  });
}

function createInstancedInkLineMaterial() {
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
    `
  });
}

function createSilhouetteOutlineMaterial(thickness = 0.022) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: hexToVec3(COL_INK) },
      uThickness: { value: thickness }
    },
    vertexShader: `
      uniform float uThickness;
      void main() {
        vec3 p = position + normalize(normal) * uThickness;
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

// Renderer & Scene Setup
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
renderer.setClearColor(0xF4E2CF, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, WIDTH / HEIGHT, 0.2, 120);

const inkLineMat = new THREE.LineBasicMaterial({ color: 0x181313 });
const neutralToonMat = createToonMaterial(COL_LIGHT, COL_MID, COL_SHADE, 0.42);
const personOutlineMat = createSilhouetteOutlineMaterial(0.022);

function makeOutlinedMesh(geometry, material, edgeThreshold = 18) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, material);
  const edges = new THREE.EdgesGeometry(geometry, edgeThreshold);
  const lines = new THREE.LineSegments(edges, inkLineMat);
  group.add(mesh, lines);
  return group;
}

// ============================================================
// FLOOR WITH SOFT DOTTED PAPER SHADOW
// ============================================================
const FLOOR_LEG_XS = [-10.4, -5.2, 0.6, 6.4, 11.8];
const PEOPLE_XS = [];
const peopleRng = mulberry32(99123);
const peopleData = [];
for (let i = 0; i < 12; i++) {
  const px = -5.5 + i * 1.0 + (peopleRng() - 0.5) * 0.14;
  const pz = 5.55 + (peopleRng() - 0.5) * 0.18;
  const hScale = 0.94 + peopleRng() * 0.12;
  const yaw = Math.PI + (peopleRng() - 0.5) * 0.36;
  PEOPLE_XS.push(new THREE.Vector2(px, pz));
  peopleData.push({ x: px, z: pz, hScale, yaw, appearAt: 54.44 + i * 0.03 });
}

const floorUniforms = {
  uPaperCol: { value: hexToVec3(COL_PAPER) },
  uShadeCol: { value: hexToVec3(COL_SHADE) },
  uInkCol: { value: hexToVec3(COL_INK) },
  uShelfRevealX: { value: -12.0 },
  uOverflowShadow: { value: 0.0 },
  uPeopleShadow: { value: 0.0 },
  uPeoplePos: { value: PEOPLE_XS }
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
    uniform vec3 uPaperCol;
    uniform vec3 uShadeCol;
    uniform vec3 uInkCol;
    uniform float uShelfRevealX;
    uniform float uOverflowShadow;
    uniform float uPeopleShadow;
    uniform vec2 uPeoplePos[12];
    varying vec3 vWorldPos;

    float sdRoundedBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    void main() {
      vec2 xz = vWorldPos.xz;
      float s = 0.0;

      // Soft cast shadow of the long shelf (shifted opposite key light)
      float revealMask = 1.0 - smoothstep(uShelfRevealX - 0.8, uShelfRevealX + 0.4, xz.x);
      float dShelf = sdRoundedBox(xz - vec2(1.45, -0.35), vec2(12.35, 1.25), 0.35);
      float shelfSh = (1.0 - smoothstep(-0.15, 0.95, dShelf)) * 0.62 * revealMask;
      s = max(s, shelfSh);

      // Subtle shelf leg contact shadows
      float legXs[5];
      legXs[0] = -10.4;
      legXs[1] = -5.2;
      legXs[2] = 0.6;
      legXs[3] = 6.4;
      legXs[4] = 11.8;
      for (int i = 0; i < 5; i++) {
        float lx = legXs[i];
        float lm = 1.0 - smoothstep(uShelfRevealX - 0.3, uShelfRevealX + 0.3, lx);
        float d1 = length((xz - vec2(lx + 0.16, 0.72)) * vec2(1.0, 1.35));
        float d2 = length((xz - vec2(lx + 0.16, -0.92)) * vec2(1.0, 1.35));
        s = max(s, (1.0 - smoothstep(0.15, 0.55, min(d1, d2))) * 0.78 * lm);
      }

      // Overflow box pile shadow on the floor (right side & front-right)
      if (uOverflowShadow > 0.001) {
        float dPileA = sdRoundedBox(xz - vec2(11.1, 1.65), vec2(3.45, 0.95), 0.55);
        float dPileB = sdRoundedBox(xz - vec2(13.85, 0.45), vec2(1.15, 1.45), 0.50);
        float dPile = min(dPileA, dPileB);
        float pileSh = (1.0 - smoothstep(-0.1, 0.85, dPile)) * 0.68 * uOverflowShadow;
        s = max(s, pileSh);
      }

      // 12 motionless people figures soft dotted cast shadows
      if (uPeopleShadow > 0.001) {
        for (int i = 0; i < 12; i++) {
          vec2 c = uPeoplePos[i] + vec2(0.28, -0.14);
          vec2 d = xz - c;
          float distP = length(vec2(d.x * 0.78 + d.y * 0.35, d.y * 1.45 - d.x * 0.35));
          float pSh = (1.0 - smoothstep(0.10, 0.42, distP)) * 0.72 * uPeopleShadow;
          s = max(s, pSh);
        }
      }

      vec3 col = uPaperCol;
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
        col = mix(col, dotCol, dotMask * 0.72);
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `
});

const floorGeo = new THREE.PlaneGeometry(90, 65);
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.y = 0;
scene.add(floorMesh);

// ============================================================
// WOODEN-ISH STORE SHELF (TOON + INK OUTLINES + WOOD GRAIN)
// ============================================================
const SHELF_X_MIN = -11.4;
const SHELF_X_MAX = 13.0;
const SHELF_LEN = SHELF_X_MAX - SHELF_X_MIN; // 24.4
const SHELF_TOP_Y = 1.60;
const SHELF_THICK = 0.44;
const SHELF_DEPTH = 2.10;
const LEG_H = SHELF_TOP_Y - SHELF_THICK; // 1.16

const shelfGroup = new THREE.Group();
scene.add(shelfGroup);

// Main plank (anchored at left edge x = SHELF_X_MIN so scale.x draws left-to-right)
const plankAnchor = new THREE.Group();
plankAnchor.position.set(SHELF_X_MIN, 0, 0);
shelfGroup.add(plankAnchor);

const mainPlankGeo = new THREE.BoxGeometry(SHELF_LEN, SHELF_THICK, SHELF_DEPTH);
mainPlankGeo.translate(SHELF_LEN / 2, SHELF_TOP_Y - SHELF_THICK / 2, 0);
plankAnchor.add(makeOutlinedMesh(mainPlankGeo, neutralToonMat, 15));

// Subtle under-lip moulding strip along front
const lipGeo = new THREE.BoxGeometry(SHELF_LEN - 0.24, 0.12, 0.16);
lipGeo.translate(SHELF_LEN / 2, SHELF_TOP_Y - SHELF_THICK - 0.06, SHELF_DEPTH / 2 - 0.12);
plankAnchor.add(makeOutlinedMesh(lipGeo, neutralToonMat, 15));

// Back-rail ledge along top-back of shelf
const backRailGeo = new THREE.BoxGeometry(SHELF_LEN, 0.28, 0.14);
backRailGeo.translate(SHELF_LEN / 2, SHELF_TOP_Y + 0.14, -SHELF_DEPTH / 2 + 0.07);
plankAnchor.add(makeOutlinedMesh(backRailGeo, neutralToonMat, 15));

// Sparse hand-drawn ink wood-grain accent lines on front edge & top plank
const woodLinesPts = [
  // Front face horizontal broken grain lines
  [0.6, 1.46, 1.054, 4.9, 1.46, 1.054],
  [5.8, 1.32, 1.054, 10.6, 1.32, 1.054],
  [12.0, 1.45, 1.054, 16.5, 1.45, 1.054],
  [18.2, 1.30, 1.054, 23.4, 1.30, 1.054],
  [1.8, 1.25, 1.054, 4.0, 1.25, 1.054],
  [14.1, 1.26, 1.054, 17.4, 1.26, 1.054],
  // Top plank subtle long plank seam & grain
  [0.3, 1.604, 0.08, 24.1, 1.604, 0.08],
  [1.2, 1.604, 0.62, 6.8, 1.604, 0.62],
  [9.4, 1.604, -0.45, 15.8, 1.604, -0.45],
  [17.0, 1.604, 0.56, 22.8, 1.604, 0.56]
];
const woodFlat = [];
for (const seg of woodLinesPts) woodFlat.push(...seg);
const woodGeo = new THREE.BufferGeometry();
woodGeo.setAttribute('position', new THREE.Float32BufferAttribute(woodFlat, 3));
plankAnchor.add(new THREE.LineSegments(woodGeo, inkLineMat));

// Horizontal stretcher bar connecting legs along back
const stretcherAnchor = new THREE.Group();
stretcherAnchor.position.set(FLOOR_LEG_XS[0], 0.36, -0.68);
shelfGroup.add(stretcherAnchor);
const stretchLen = FLOOR_LEG_XS[FLOOR_LEG_XS.length - 1] - FLOOR_LEG_XS[0];
const stretchGeo = new THREE.BoxGeometry(stretchLen, 0.14, 0.14);
stretchGeo.translate(stretchLen / 2, 0, 0);
stretcherAnchor.add(makeOutlinedMesh(stretchGeo, neutralToonMat, 15));

// 5 pairs of legs + side cross-braces
const legPairs = [];
for (let i = 0; i < FLOOR_LEG_XS.length; i++) {
  const lx = FLOOR_LEG_XS[i];
  const pairGroup = new THREE.Group();
  pairGroup.position.set(lx, 0, 0);

  for (const lz of [-0.78, 0.78]) {
    const legGeo = new THREE.BoxGeometry(0.24, LEG_H, 0.24);
    legGeo.translate(0, LEG_H / 2, lz);
    pairGroup.add(makeOutlinedMesh(legGeo, neutralToonMat, 15));
  }
  const braceGeo = new THREE.BoxGeometry(0.14, 0.14, 1.32);
  braceGeo.translate(0, 0.36, 0);
  pairGroup.add(makeOutlinedMesh(braceGeo, neutralToonMat, 15));

  shelfGroup.add(pairGroup);
  legPairs.push({ group: pairGroup, startAt: 0.40 + i * 0.18 });
}

// ============================================================
// YEAR COLUMNS & DETERMINISTIC RAIN / FLOOR OVERFLOW BOXES
// ============================================================
// Scale: 1,000,000 = 6.00 world units.
// 4x4 grid of identical 0.24-tall cubes => 25 layers = 6.00 units = 400 boxes (2,500 apps/box)
const BOX_HALF = 0.115;
const BOX_CHAMFER = 0.020;
const LAYER_STEP = 0.24;
const GRID_STEP = 0.248;

const COLUMNS = [
  {
    year: '2016',
    x: -9.0,
    boxes: 400, // 25.00 layers => 6.000 units
    exactHeight: 6.00,
    purple: false,
    yearAt: 4.10,
    buildStart: 4.68,
    buildDur: 1.22,
    numAt: 6.40,
    numText: '~1 milyon',
    caption: null
  },
  {
    year: '2023',
    x: -1.2,
    boxes: 170, // 10.625 layers => ~2.544 units
    exactHeight: 2.544,
    purple: false,
    yearAt: 9.45,
    buildStart: 9.68,
    buildDur: 0.65,
    numAt: 10.28,
    numText: '424 bin',
    caption: null
  },
  {
    year: '2024',
    x: 1.7,
    boxes: 179, // 11.1875 layers => ~2.688 units
    exactHeight: 2.688,
    purple: false,
    yearAt: 12.05,
    buildStart: 12.26,
    buildDur: 0.68,
    numAt: 12.86,
    numText: '448 bin',
    caption: null
  },
  {
    year: '2025',
    x: 4.6,
    boxes: 223, // 13.9375 layers => ~3.342 units
    exactHeight: 3.342,
    purple: false,
    yearAt: 14.18,
    buildStart: 14.40,
    buildDur: 1.05,
    numAt: 15.92,
    numText: '557 bin',
    caption: null
  },
  {
    year: '2026',
    x: 8.2,
    boxes: 224, // 14.000 layers => 3.360 units
    exactHeight: 3.360,
    purple: true,
    yearAt: 30.80,
    buildStart: 31.06,
    buildDur: 2.30,
    numAt: 34.58,
    numText: '~560 bin',
    caption: 'ilk 6 ay'
  }
];

// Deterministic slot order inside each 4x4 layer (front-loaded so partial top layers read cleanly)
const LAYER_SLOTS = [];
for (let rz = 0; rz < 4; rz++) {
  for (let rx = 0; rx < 4; rx++) {
    LAYER_SLOTS.push([rx - 1.5, 1.5 - rz]);
  }
}

const colRng = mulberry32(20162026);
const neutralBoxItems = [];
const purpleBoxItems = [];
const qTmp = new THREE.Quaternion();
const eTmp = new THREE.Euler();

for (const col of COLUMNS) {
  const totalLayers = Math.ceil(col.boxes / 16);
  const targetArr = col.purple ? purpleBoxItems : neutralBoxItems;
  for (let idx = 0; idx < col.boxes; idx++) {
    const layer = Math.floor(idx / 16);
    const slotIdx = idx % 16;
    const [sx, sz] = LAYER_SLOTS[slotIdx];
    const jitterX = (colRng() - 0.5) * 0.008;
    const jitterZ = (colRng() - 0.5) * 0.008;
    const yaw = (colRng() - 0.5) * 0.06;
    eTmp.set(0, yaw, 0);
    qTmp.setFromEuler(eTmp);

    const x = col.x + sx * GRID_STEP + jitterX;
    const y = SHELF_TOP_Y + BOX_HALF + layer * LAYER_STEP;
    const z = sz * GRID_STEP + jitterZ;

    const layerFrac = totalLayers > 1 ? layer / (totalLayers - 1) : 0;
    const slotFrac = slotIdx / 16;
    const appearAt = col.buildStart + layerFrac * (col.buildDur * 0.86) + slotFrac * (col.buildDur * 0.14);

    targetArr.push({
      type: 'column',
      x,
      y,
      z,
      qx: qTmp.x,
      qy: qTmp.y,
      qz: qTmp.z,
      qw: qTmp.w,
      appearAt,
      dropDur: 0.19
    });
  }
}

// Deterministic rain & floor overflow boxes (Phase 1: 22.14-44.96 on shelf; Phase 2: 44.96-55.70 shelf overflow + floor pile)
const rainRng = mulberry32(20260418);
const gameBoxIndices = [];

// Heightmap helper for organic non-overlapping piles
function createHeightMap(xMin, xMax, zMin, zMax, cell, baseY) {
  const nx = Math.max(1, Math.ceil((xMax - xMin) / cell));
  const nz = Math.max(1, Math.ceil((zMax - zMin) / cell));
  const grid = new Float32Array(nx * nz);
  grid.fill(baseY);
  return {
    sampleAndPlace(x, z, boxH) {
      const ix = clamp(Math.floor((x - xMin) / cell), 0, nx - 1);
      const iz = clamp(Math.floor((z - zMin) / cell), 0, nz - 1);
      let maxH = baseY;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const jx = ix + dx;
          const jz = iz + dz;
          if (jx >= 0 && jx < nx && jz >= 0 && jz < nz) {
            const w = dx === 0 && dz === 0 ? 1.0 : 0.72;
            const hVal = grid[jz * nx + jx];
            if (dx === 0 && dz === 0) {
              maxH = Math.max(maxH, hVal);
            } else if (hVal > baseY + 0.01) {
              maxH = Math.max(maxH, baseY + (hVal - baseY) * w);
            }
          }
        }
      }
      const centerY = maxH + boxH * 0.5;
      grid[iz * nx + ix] = maxH + boxH;
      return centerY;
    }
  };
}

const shelfPileMap = createHeightMap(9.35, 12.70, -0.78, 0.80, 0.25, SHELF_TOP_Y);
const floorFrontMap = createHeightMap(7.10, 14.30, 1.18, 2.55, 0.26, 0.0);
const floorRightMap = createHeightMap(13.05, 14.60, -0.85, 1.95, 0.26, 0.0);

function addRainBox(tSpawn, zone, isGame) {
  let xLand, zLand, yLand;
  if (zone === 'shelf') {
    xLand = 9.45 + rainRng() * 3.15;
    zLand = -0.72 + rainRng() * 1.44;
    yLand = shelfPileMap.sampleAndPlace(xLand, zLand, LAYER_STEP * 0.96);
  } else if (zone === 'floorFront') {
    // Biased heavier toward the right side of the shelf front
    const bias = Math.pow(rainRng(), 0.72);
    xLand = 7.25 + bias * 6.90;
    zLand = 1.24 + rainRng() * 1.22;
    yLand = floorFrontMap.sampleAndPlace(xLand, zLand, LAYER_STEP * 0.96);
  } else {
    xLand = 13.15 + rainRng() * 1.35;
    zLand = -0.78 + rainRng() * 2.55;
    yLand = floorRightMap.sampleAndPlace(xLand, zLand, LAYER_STEP * 0.96);
  }

  const rx = (rainRng() - 0.5) * 0.24;
  const ry = rainRng() * Math.PI * 2;
  const rz = (rainRng() - 0.5) * 0.24;
  eTmp.set(rx, ry, rz);
  qTmp.setFromEuler(eTmp);

  const fallDur = 0.72 + rainRng() * 0.26;
  const yStart = 12.4 + rainRng() * 2.2;
  const dx0 = (rainRng() - 0.5) * 0.95;
  const dz0 = (rainRng() - 0.5) * 0.65;
  const spinAxis = new THREE.Vector3(rainRng() - 0.5, rainRng() - 0.5, rainRng() - 0.5).normalize();
  const spinTotal = (2.2 + rainRng() * 4.5) * (rainRng() < 0.5 ? -1 : 1);

  const boxIdx = neutralBoxItems.length;
  neutralBoxItems.push({
    type: 'rain',
    tSpawn,
    fallDur,
    xLand,
    yLand,
    zLand,
    yStart,
    dx0,
    dz0,
    qx: qTmp.x,
    qy: qTmp.y,
    qz: qTmp.z,
    qw: qTmp.w,
    ax: spinAxis.x,
    ay: spinAxis.y,
    az: spinAxis.z,
    spinTotal,
    isGame
  });
  if (isGame) {
    gameBoxIndices.push(boxIdx);
  }
}

// Phase 1: moderate steady rain onto right end of shelf (22.14s to 44.90s)
const PHASE1_COUNT = 68;
for (let i = 0; i < PHASE1_COUNT; i++) {
  const u = i / PHASE1_COUNT;
  const tSpawn = 22.14 + u * 22.70 + (rainRng() - 0.5) * 0.16;
  const zone = i > 52 && rainRng() < 0.35 ? 'floorRight' : 'shelf';
  addRainBox(tSpawn, zone, false);
}

// Phase 2: intensified rain + games + shelf overflow onto floor (44.96s to 55.75s)
const PHASE2_COUNT = 195;
for (let i = 0; i < PHASE2_COUNT; i++) {
  const u = i / PHASE2_COUNT;
  const tSpawn = 44.96 + u * 10.75 + (rainRng() - 0.5) * 0.05;
  const r = rainRng();
  let zone;
  if (i < 35) {
    zone = r < 0.45 ? 'shelf' : r < 0.78 ? 'floorRight' : 'floorFront';
  } else {
    zone = r < 0.16 ? 'shelf' : r < 0.44 ? 'floorRight' : 'floorFront';
  }
  const isGame = rainRng() < 0.46;
  addRainBox(tSpawn, zone, isGame);
}

// Build shared instanced solid + ink-line batches
const baseCubeGeo = createChamferedCubeGeometry(BOX_HALF, BOX_CHAMFER);
const baseCubeEdgesGeo = new THREE.EdgesGeometry(baseCubeGeo, 38);
const baseGamepadGeo = createGamepadLinesGeometry(BOX_HALF);

function createBoxBatch(count, toonMat) {
  const offsets = new Float32Array(count * 3);
  const quats = new Float32Array(count * 4);
  const scales = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    offsets[i * 3 + 1] = -999;
    quats[i * 4 + 3] = 1;
    scales[i] = 0;
  }
  const offsetAttr = new THREE.InstancedBufferAttribute(offsets, 3);
  const quatAttr = new THREE.InstancedBufferAttribute(quats, 4);
  const scaleAttr = new THREE.InstancedBufferAttribute(scales, 1);

  const solidGeo = new THREE.InstancedBufferGeometry();
  solidGeo.setAttribute('position', baseCubeGeo.getAttribute('position'));
  solidGeo.setAttribute('normal', baseCubeGeo.getAttribute('normal'));
  solidGeo.setAttribute('aOffset', offsetAttr);
  solidGeo.setAttribute('aQuat', quatAttr);
  solidGeo.setAttribute('aScale', scaleAttr);
  solidGeo.instanceCount = count;

  const solidMesh = new THREE.Mesh(solidGeo, toonMat);
  solidMesh.frustumCulled = false;

  const lineGeo = new THREE.InstancedBufferGeometry();
  lineGeo.setAttribute('position', baseCubeEdgesGeo.getAttribute('position'));
  lineGeo.setAttribute('aOffset', offsetAttr);
  lineGeo.setAttribute('aQuat', quatAttr);
  lineGeo.setAttribute('aScale', scaleAttr);
  lineGeo.instanceCount = count;

  const lineMat = createInstancedInkLineMaterial();
  const lineMesh = new THREE.LineSegments(lineGeo, lineMat);
  lineMesh.frustumCulled = false;

  scene.add(solidMesh, lineMesh);
  return { offsets, quats, scales, offsetAttr, quatAttr, scaleAttr };
}

const neutralBatch = createBoxBatch(
  neutralBoxItems.length,
  createInstancedToonMaterial(COL_LIGHT, COL_MID, COL_SHADE, 0.42)
);
const purpleBatch = createBoxBatch(
  purpleBoxItems.length,
  createInstancedToonMaterial(COL_PURPLE_LIGHT, COL_PURPLE, COL_PURPLE_SHADE, 0.95, COL_PURPLE_DOT, 1.45)
);

// Instanced ink gamepad pictograms on marked falling boxes
const gameCount = gameBoxIndices.length;
const gameOffsets = new Float32Array(gameCount * 3);
const gameQuats = new Float32Array(gameCount * 4);
const gameScales = new Float32Array(gameCount);
for (let i = 0; i < gameCount; i++) {
  gameOffsets[i * 3 + 1] = -999;
  gameQuats[i * 4 + 3] = 1;
  gameScales[i] = 0;
}
const gameOffsetAttr = new THREE.InstancedBufferAttribute(gameOffsets, 3);
const gameQuatAttr = new THREE.InstancedBufferAttribute(gameQuats, 4);
const gameScaleAttr = new THREE.InstancedBufferAttribute(gameScales, 1);

const gameLineGeo = new THREE.InstancedBufferGeometry();
gameLineGeo.setAttribute('position', baseGamepadGeo.getAttribute('position'));
gameLineGeo.setAttribute('aOffset', gameOffsetAttr);
gameLineGeo.setAttribute('aQuat', gameQuatAttr);
gameLineGeo.setAttribute('aScale', gameScaleAttr);
gameLineGeo.instanceCount = gameCount;

const gameLinesMesh = new THREE.LineSegments(gameLineGeo, createInstancedInkLineMaterial());
gameLinesMesh.frustumCulled = false;
scene.add(gameLinesMesh);

// ============================================================
// 12 SIMPLE PAPER-TONED INK-OUTLINED PERSON FIGURES (NO FACES)
// ============================================================
const personLegGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.40, 12);
const personBodyGeo = new THREE.CylinderGeometry(0.115, 0.195, 0.68, 16);
const personShoulderGeo = new THREE.SphereGeometry(0.135, 14, 10);
personShoulderGeo.scale(1.18, 0.56, 0.85);
const personHeadGeo = new THREE.SphereGeometry(0.145, 16, 12);

const personMeshes = [];
const peopleGroup = new THREE.Group();
scene.add(peopleGroup);

function addOutlinedPersonPart(parent, geo, x, y, z) {
  const m = new THREE.Mesh(geo, neutralToonMat);
  m.position.set(x, y, z);
  const o = new THREE.Mesh(geo, personOutlineMat);
  o.position.set(x, y, z);
  parent.add(m, o);
}

for (let i = 0; i < peopleData.length; i++) {
  const pd = peopleData[i];
  const fig = new THREE.Group();
  fig.position.set(pd.x, 0, pd.z);
  fig.rotation.y = pd.yaw;

  addOutlinedPersonPart(fig, personLegGeo, -0.078, 0.20, 0);
  addOutlinedPersonPart(fig, personLegGeo, 0.078, 0.20, 0);
  addOutlinedPersonPart(fig, personBodyGeo, 0, 0.70, 0);
  addOutlinedPersonPart(fig, personShoulderGeo, 0, 1.03, 0);
  addOutlinedPersonPart(fig, personHeadGeo, 0, 1.27, 0);

  peopleGroup.add(fig);
  personMeshes.push({ group: fig, data: pd });
}

// ============================================================
// CAMERA CHOREOGRAPHY (PCHIP SMOOTH CONTINUOUS DOLLY)
// ============================================================
// Tempo pass 2: the camera holds a framing, then cuts fast (0.34 s ease-out) to the next one on the spoken word.
// sx = horizontal screen shift of the subject (px, via camera view offset) so a big card can take the free half.
function frame(cx, cy, d, sx = 0, push = 0.22) {
  return { pos: [cx + 0.15 * d, cy + 0.06 * d, d], tgt: [cx, cy, 0], sx, push };
}
function shot(t, f, dur = 0.34) {
  return Object.assign({ t, dur }, f);
}
// All times are the scene's own clock (kelimeler-s4.json); start ≈ word start − 0.1 s.
const SHOTS = [
  shot(0.0, { pos: [-6.8, 3.6, 11.8], tgt: [-8.8, 2.5, 0.0], sx: 0, push: -0.18 }), // first frame unchanged
  shot(1.66, frame(-8.2, 2.9, 12.8, -300)),   // AppFigures: shelf slides left, card takes the right half
  shot(2.56, frame(-7.6, 2.5, 10.2, -300)),   // göre: push in on the empty shelf
  shot(4.58, frame(-8.6, 4.5, 15.5, 0)),      // 2016: column builds, centred
  shot(5.78, frame(-9.0, 6.3, 9.6, -300)),    // yaklaşık: push into the column top
  shot(7.86, frame(-5.0, 4.6, 19.5, 0)),      // Sonra: pull out, the long fall
  shot(8.80, frame(-3.6, 4.9, 16.0, 0)),      // düştü: follow the slope down
  shot(9.58, frame(-1.2, 3.1, 9.0, -280)),    // 2023
  shot(11.16, frame(-4.8, 4.6, 19.0, 0)),     // kadar indi: 2016 vs 2023
  shot(12.16, frame(0.3, 3.2, 9.8, -260)),    // 2024
  shot(14.30, frame(3.0, 3.4, 12.5, 0)),      // 2025 builds
  shot(14.90, frame(3.1, 3.9, 9.6, 0)),       // eğri döndü
  shot(15.82, frame(4.4, 3.6, 10.5, -300)),   // 557
  shot(16.66, frame(4.6, 4.7, 7.6, -300)),    // yeni uygulama: column top
  shot(19.72, frame(-2.2, 4.6, 21.5, 0)),     // 2016'dan beri: whole history
  shot(22.38, frame(8.6, 3.3, 12.5, 300)),    // tempo: empty 2026 slot, rain
  shot(25.34, frame(9.4, 2.9, 9.0, 300)),     // App Store
  shot(27.08, frame(8.4, 3.6, 11.8, 300)),    // uygulama sayısı
  shot(30.96, frame(8.2, 3.4, 12.0, -280)),   // Sensor Tower: 2026 column builds
  shot(33.44, frame(8.2, 4.4, 9.2, -280)),    // App Store'a: up the purple column
  shot(35.28, frame(6.4, 3.6, 13.5, 0)),      // geldi: 2025 and 2026 side by side
  shot(36.36, frame(6.4, 4.8, 9.6, 0)),       // Yani: the two tops
  shot(37.38, frame(6.6, 4.4, 10.5, 400)),    // ilk yarısı: card left
  shot(39.50, frame(11.0, 3.6, 11.0, -300)),   // Sebebin: the rain, card on the right
  shot(41.50, frame(10.8, 4.6, 8.0, -300)),    // düşünülüyor: push to the "?", card on the right
  shot(44.86, frame(11.0, 2.6, 15.0, 0)),     // Oyun: overflow
  shot(45.74, frame(11.8, 1.2, 9.0, 0)),      // kalabalık: into the floor pile
  shot(46.44, frame(12.4, 2.4, 11.5, -300)),  // ATT
  shot(47.44, frame(12.0, 1.8, 9.5, -300)),   // sayımına
  shot(49.04, frame(11.4, 2.0, 13.5, -300)),  // 6 ayda
  shot(51.50, frame(10.6, 2.6, 16.0, -300)),  // mobil oyun
  shot(52.44, frame(6.5, 4.0, 21.0, 0)),      // Peki: pulling back
  shot(53.18, { pos: [3.6, 8.0, 27.2], tgt: [2.0, 5.1, 0.2], sx: 0, push: -0.27 }, 0.4) // final wide (last frame ≈ old)
];

function shotPose(i, t) {
  const s = SHOTS[i];
  const dir = [s.tgt[0] - s.pos[0], s.tgt[1] - s.pos[1], s.tgt[2] - s.pos[2]];
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const k = (s.push * Math.max(0, t - s.t)) / len;
  return {
    pos: [s.pos[0] + dir[0] * k, s.pos[1] + dir[1] * k, s.pos[2] + dir[2] * k],
    tgt: s.tgt.slice(),
    sx: s.sx
  };
}

function cameraPose(t) {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].t) i++;
  const cur = shotPose(i, t);
  if (i === 0) return cur;
  const s = SHOTS[i];
  const u = clamp01((t - s.t) / s.dur);
  if (u >= 1) return cur;
  const prev = shotPose(i - 1, s.t);
  const e = easeOutCubic(u);
  const mix = (a, b) => [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
  return { pos: mix(prev.pos, cur.pos), tgt: mix(prev.tgt, cur.tgt), sx: lerp(prev.sx, cur.sx, e) };
}

// ============================================================
// UPDATE HELPERS (PURE FUNCTIONS OF t)
// ============================================================
const spinQ = new THREE.Quaternion();
const restQ = new THREE.Quaternion();
const axisV = new THREE.Vector3();

function updateBoxBatch(items, batch, t) {
  const { offsets, quats, scales, offsetAttr, quatAttr, scaleAttr } = batch;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const i3 = i * 3;
    const i4 = i * 4;
    if (it.type === 'column') {
      if (t < it.appearAt) {
        offsets[i3] = 0;
        offsets[i3 + 1] = -999;
        offsets[i3 + 2] = 0;
        scales[i] = 0;
      } else {
        const u = clamp01((t - it.appearAt) / it.dropDur);
        const e = easeOutCubic(u);
        offsets[i3] = it.x;
        offsets[i3 + 1] = it.y + (1 - e) * 0.42;
        offsets[i3 + 2] = it.z;
        quats[i4] = it.qx;
        quats[i4 + 1] = it.qy;
        quats[i4 + 2] = it.qz;
        quats[i4 + 3] = it.qw;
        scales[i] = lerp(0.72, 1.0, easeOutBack(u, 0.9));
      }
    } else {
      // Rain / floor overflow box
      if (t < it.tSpawn) {
        offsets[i3] = 0;
        offsets[i3 + 1] = -999;
        offsets[i3 + 2] = 0;
        scales[i] = 0;
      } else {
        const dt = t - it.tSpawn;
        if (dt < it.fallDur) {
          const u = dt / it.fallDur;
          const x = it.xLand + it.dx0 * (1 - u);
          const z = it.zLand + it.dz0 * (1 - u);
          const y = it.yStart + (it.yLand - it.yStart) * u * u;
          offsets[i3] = x;
          offsets[i3 + 1] = y;
          offsets[i3 + 2] = z;

          axisV.set(it.ax, it.ay, it.az);
          spinQ.setFromAxisAngle(axisV, it.spinTotal * (1 - u));
          restQ.set(it.qx, it.qy, it.qz, it.qw);
          restQ.premultiply(spinQ);
          quats[i4] = restQ.x;
          quats[i4 + 1] = restQ.y;
          quats[i4 + 2] = restQ.z;
          quats[i4 + 3] = restQ.w;
          scales[i] = 1.0;
        } else {
          const after = dt - it.fallDur;
          let bounce = 0;
          if (after < 0.28) {
            bounce = Math.abs(Math.sin((after / 0.28) * Math.PI * 1.5)) * Math.exp(-after * 11.0) * 0.14;
          }
          offsets[i3] = it.xLand;
          offsets[i3 + 1] = it.yLand + bounce;
          offsets[i3 + 2] = it.zLand;
          quats[i4] = it.qx;
          quats[i4 + 1] = it.qy;
          quats[i4 + 2] = it.qz;
          quats[i4 + 3] = it.qw;
          scales[i] = 1.0;
        }
      }
    }
  }
  offsetAttr.needsUpdate = true;
  quatAttr.needsUpdate = true;
  scaleAttr.needsUpdate = true;
}

function syncGameIcons() {
  const { offsets, quats, scales } = neutralBatch;
  for (let k = 0; k < gameCount; k++) {
    const idx = gameBoxIndices[k];
    const k3 = k * 3;
    const k4 = k * 4;
    const i3 = idx * 3;
    const i4 = idx * 4;
    gameOffsets[k3] = offsets[i3];
    gameOffsets[k3 + 1] = offsets[i3 + 1];
    gameOffsets[k3 + 2] = offsets[i3 + 2];
    gameQuats[k4] = quats[i4];
    gameQuats[k4 + 1] = quats[i4 + 1];
    gameQuats[k4 + 2] = quats[i4 + 2];
    gameQuats[k4 + 3] = quats[i4 + 3];
    gameScales[k] = scales[idx];
  }
  gameOffsetAttr.needsUpdate = true;
  gameQuatAttr.needsUpdate = true;
  gameScaleAttr.needsUpdate = true;
}

// ============================================================
// 2D EDITORIAL OVERLAY RENDERER
// ============================================================
const projV = new THREE.Vector3();
const projV2 = new THREE.Vector3();

function project3D(x, y, z) {
  projV.set(x, y, z).project(camera);
  return {
    x: (projV.x * 0.5 + 0.5) * WIDTH,
    y: (-projV.y * 0.5 + 0.5) * HEIGHT,
    z: projV.z
  };
}

function pxPerWorldUnit(x, y, z) {
  projV.set(x, y, z).project(camera);
  projV2.set(x, y + 1, z).project(camera);
  return Math.abs((projV.y - projV2.y) * 0.5 * HEIGHT);
}

function quadBezier3D(p0, p1, p2, u) {
  const inv = 1 - u;
  return [
    inv * inv * p0[0] + 2 * inv * u * p1[0] + u * u * p2[0],
    inv * inv * p0[1] + 2 * inv * u * p1[1] + u * u * p2[1],
    inv * inv * p0[2] + 2 * inv * u * p1[2] + u * u * p2[2]
  ];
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

function drawEditorialCard(x, y, w, h, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  // Crisp flat offset ink shadow (no blur/glow)
  ctx.fillStyle = COL_INK;
  drawRoundedRect(x + 5, y + 5, w, h, 8);
  ctx.fill();
  // Warm paper card fill + ink outline
  ctx.fillStyle = 'rgba(244, 226, 207, 0.96)';
  drawRoundedRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawArrowHead(tipX, tipY, angle, size, color) {
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-size, -size * 0.56);
  ctx.lineTo(0, 0);
  ctx.lineTo(-size, size * 0.56);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

// ---- Label layout helpers (all pure functions of t via the camera) ----
function smooth01(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

// Soft fade for any label closer than 60 px to the frame edge (fully hidden at 30 px), so text is never cut.
function edgeFade(l, r, tp, b) {
  let f = smooth01((l - 30) / 30) * smooth01((WIDTH - 30 - r) / 30);
  if (tp !== undefined) {
    f *= smooth01((tp - 24) / 24) * smooth01((HEIGHT - 24 - b) / 24);
  }
  return f;
}

// True on-screen top of a column (partial top row included), in px.
function columnTopPx(col, t) {
  const totalLayers = Math.ceil(col.boxes / 16);
  const nTop = col.boxes - (totalLayers - 1) * 16;
  // Highest drop-in offset among the (still dropping) top-row boxes
  let lift = 0;
  for (let s = 0; s < nTop; s++) {
    const layerFrac = totalLayers > 1 ? 1 : 0;
    const appearAt = col.buildStart + layerFrac * (col.buildDur * 0.86) + (s / 16) * (col.buildDur * 0.14);
    if (t >= appearAt) {
      const e = easeOutCubic(clamp01((t - appearAt) / 0.19));
      lift = Math.max(lift, (1 - e) * 0.42);
    }
  }
  let minY = Infinity;
  for (let layer = Math.max(0, totalLayers - 2); layer < totalLayers; layer++) {
    const n = layer === totalLayers - 1 ? nTop : 16;
    const yTop = SHELF_TOP_Y + 2 * BOX_HALF + layer * LAYER_STEP + (layer === totalLayers - 1 ? lift : 0);
    for (let s = 0; s < n; s++) {
      const slot = LAYER_SLOTS[s];
      for (const ex of [-1, 1]) {
        for (const ez of [-1, 1]) {
          const p = project3D(col.x + slot[0] * GRID_STEP + ex * BOX_HALF, yTop, slot[1] * GRID_STEP + ez * BOX_HALF);
          if (p.y < minY) minY = p.y;
        }
      }
    }
  }
  return minY;
}

const NUM_GAP = 36; // px between number baseline and real column top (>= 24 required)

// Layout of the number label (and caption / tag) above a column.
function numLayout(col, t) {
  const topWorld = SHELF_TOP_Y + col.exactHeight;
  const ppu = pxPerWorldUnit(col.x, topWorld, 0.0);
  const size = Math.round(clamp(ppu * 0.44, 36, 48));
  const csp = project3D(col.x, topWorld, 0.0);
  const topPx = columnTopPx(col, t);
  const base = topPx - NUM_GAP;
  ctx.save();
  ctx.font = `700 ${size}px "Rowan", serif`;
  const numW = ctx.measureText(col.numText).width;
  ctx.restore();
  const out = { cx: csp.x, z: csp.z, size, numW, topPx, numY: base, capY: 0, tagCy: 0, tagH: 0 };
  let wMax = numW;
  let top = 0;
  if (col.year === '2026') {
    out.capY = base;
    out.numY = base - 40;
    ctx.save();
    ctx.font = '500 32px "Etiket", sans-serif';
    wMax = Math.max(wMax, ctx.measureText(col.caption).width);
    ctx.restore();
    top = out.numY - size * 0.80;
  } else if (col.year === '2025') {
    out.tagH = 44;
    out.tagCy = out.numY - size * 0.72 - 14 - out.tagH / 2;
    top = out.tagCy - out.tagH / 2;
  } else {
    top = out.numY - size * 0.80;
  }
  out.left = csp.x - wMax / 2 - 6;
  out.right = csp.x + wMax / 2 + 6;
  out.top = top;
  out.bottom = (col.year === '2026' ? out.capY : out.numY) + 12;
  out.midY = out.numY - size * 0.30;
  return out;
}

// Tempo pass 2: big cream cards (Rowan numbers / short phrases) that take the free half of the frame.
// Each row arrives on its spoken word (scene clock); rows with `until` leave and are replaced in the same slot.
const COL_CARD = '#FBF4EA';
const COL_RED = '#C8261E';
const CARDS = [
  { in: 1.66, out: 4.58, side: 'R', y: 330, w: 760, h: 250, rows: [
    { at: 1.66, until: 3.48, y: 120, f: '700 96px "Rowan"', text: 'Appfigures' },
    { at: 2.56, until: 3.48, y: 186, f: '500 42px "Etiket"', text: 'sayımına göre' },
    { at: 3.48, y: 120, f: '700 84px "Rowan"', text: 'En kalabalık yıl' },
    { at: 3.48, y: 186, f: '500 42px "Etiket"', text: 'App Store' }
  ] },
  { in: 6.30, out: 7.86, side: 'R', y: 320, w: 680, h: 270, rows: [
    { at: 6.30, y: 150, f: '700 120px "Rowan"', text: '~1 milyon', pop: true },
    { at: 6.30, y: 224, f: '500 42px "Etiket"', text: 'yeni uygulama · 2016' }
  ] },
  { in: 10.18, out: 11.16, side: 'R', y: 320, w: 620, h: 270, rows: [
    { at: 10.18, y: 150, f: '700 120px "Rowan"', text: '424 bin', pop: true },
    { at: 10.18, y: 224, f: '500 42px "Etiket"', text: '2023' }
  ] },
  { in: 12.76, out: 14.30, side: 'R', y: 320, w: 620, h: 270, rows: [
    { at: 12.76, y: 150, f: '700 120px "Rowan"', text: '448 bin', pop: true },
    { at: 12.76, y: 224, f: '500 42px "Etiket"', text: '2024' }
  ] },
  { in: 15.82, out: 19.72, side: 'R', y: 250, w: 680, h: 420, rows: [
    { at: 15.82, until: 17.44, y: 150, f: '700 120px "Rowan"', text: '557 bin', pop: true },
    { at: 15.82, until: 17.44, y: 224, f: '500 42px "Etiket"', text: '2025' },
    { at: 17.44, y: 120, f: '700 80px "Rowan"', text: '2024 → 2025' },
    { at: 18.22, y: 300, f: '700 140px "Rowan"', text: '+%24', col: COL_PURPLE, pop: true }
  ] },
  { in: 20.78, out: 22.38, side: 'R', y: 110, w: 720, h: 210, rows: [
    { at: 20.78, y: 112, f: '700 84px "Rowan"', text: 'İlk ciddi artış' },
    { at: 20.78, y: 172, f: '500 42px "Etiket"', text: '2016’dan beri' }
  ] },
  { in: 23.86, out: 30.96, side: 'L', y: 170, w: 720, h: 560, grow: [[23.86, 270], [25.98, 360], [27.92, 560]], rows: [
    { at: 23.86, y: 150, f: '700 130px "Rowan"', text: '2026', pop: true },
    { at: 24.70, y: 225, f: '500 46px "Etiket"', text: 'ilk 3 ay' },
    { at: 25.98, until: 29.16, y: 318, f: '700 46px "Etiket"', text: 'App Store + Google Play' },
    { at: 29.16, y: 318, f: '700 46px "Etiket"', text: 'Yalnız iOS' },
    { at: 27.92, until: 30.02, y: 480, f: '700 140px "Rowan"', text: '+%60', col: COL_PURPLE, pop: true },
    { at: 30.02, y: 480, f: '700 140px "Rowan"', text: '+%80', col: COL_PURPLE, pop: true }
  ] },
  { in: 30.96, out: 35.28, side: 'R', y: 170, w: 680, h: 560, grow: [[30.96, 230], [32.72, 350], [34.48, 560]], rows: [
    { at: 30.96, y: 120, f: '700 76px "Rowan"', text: 'Sensor Tower' },
    { at: 31.56, y: 186, f: '500 46px "Etiket"', text: 'tahmini' },
    { at: 32.72, y: 300, f: '700 76px "Rowan"', text: 'ilk 6 ay' },
    { at: 34.48, y: 470, f: '700 130px "Rowan"', text: '~560 bin', col: COL_PURPLE, pop: true }
  ] },
  { in: 37.38, out: 39.50, side: 'L', y: 300, w: 640, h: 300, rows: [
    { at: 37.38, y: 120, f: '700 80px "Rowan"', text: '2026 ilk yarı' },
    { at: 38.54, y: 240, f: '700 80px "Rowan"', text: '= 2025 tamamı', col: COL_PURPLE }
  ] },
  { in: 40.22, out: 44.86, side: 'R', y: 300, w: 720, h: 270, rows: [
    { at: 40.22, until: 42.56, y: 130, f: '700 100px "Rowan"', text: 'Yapay zekâ' },
    { at: 40.84, until: 42.56, y: 204, f: '500 46px "Etiket"', text: 'kodlama araçları' },
    { at: 42.56, y: 130, f: '700 100px "Rowan"', text: 'Bir tahmin' },
    { at: 42.56, y: 210, f: '700 54px "Rowan"', text: 'kesin kanıt', strike: 43.78 }
  ] },
  { in: 48.34, out: 52.44, side: 'R', y: 170, w: 700, h: 560, grow: [[48.34, 230], [50.46, 430], [51.50, 560]], rows: [
    { at: 48.34, y: 110, f: '700 76px "Rowan"', text: 'Mayıs’a kadar' },
    { at: 49.74, y: 180, f: '500 46px "Etiket"', text: '6 ay · 2 mağaza' },
    { at: 50.46, y: 380, f: '700 150px "Rowan"', text: '181 bin', count: 181, pop: true },
    { at: 51.50, y: 480, f: '700 76px "Rowan"', text: 'mobil oyun' }
  ] },
  { in: 55.10, out: 99, side: 'C', y: 96, w: 900, h: 170, rows: [
    { at: 55.10, y: 116, f: '700 88px "Rowan"', text: 'Kullanıcı geldi mi?' }
  ] }
];

// Current card height: cards with `grow` open downward in steps as their rows arrive.
function cardHeight(c, t) {
  if (!c.grow) return c.h;
  let h = c.grow[0][1];
  for (let i = 1; i < c.grow.length; i++) {
    const [at, hh] = c.grow[i];
    h = lerp(h, hh, easeOutCubic(clamp01((t - at) / 0.3)));
  }
  return h;
}

// Screen rect + alpha of every card on screen (used to hide chart labels that would peek out from under a card).
function cardRects(t) {
  const out = [];
  for (const c of CARDS) {
    if (t < c.in || t > c.out + 0.32) continue;
    const e = easeOutCubic(clamp01((t - c.in) / 0.32));
    const x = easeInOutCubic(clamp01((t - c.out) / 0.3));
    const a = e * (1 - x);
    if (a < 0.003) continue;
    const l = c.side === 'L' ? 120 : c.side === 'R' ? WIDTH - 120 - c.w : (WIDTH - c.w) / 2;
    out.push({ l, r: l + c.w, tp: c.y, b: c.y + cardHeight(c, t), a });
  }
  return out;
}

// 1 = free, 0 = a label box overlaps (or sits within 40 px of) a fully visible card.
function cardClear(l, r, tp, b, t) {
  let f = 1;
  for (const k of cardRects(t)) {
    const m = 40;
    if (r > k.l - m && l < k.r + m && b > k.tp - m && tp < k.b + m) f = Math.min(f, 1 - k.a);
  }
  return f;
}

function drawCards(t) {
  for (const c of CARDS) {
    if (t < c.in || t > c.out + 0.32) continue;
    const e = easeOutCubic(clamp01((t - c.in) / 0.32));
    const x = easeInOutCubic(clamp01((t - c.out) / 0.3));
    const alpha = e * (1 - x);
    if (alpha < 0.003) continue;
    const dir = c.side === 'L' ? -1 : 1;
    let cx = c.side === 'L' ? 120 : c.side === 'R' ? WIDTH - 120 - c.w : (WIDTH - c.w) / 2;
    let cy = c.y;
    if (c.side === 'C') cy += (1 - e) * 60 - x * 60;
    else cx += dir * ((1 - e) * 140 + x * 160);
    const sc = lerp(0.94, 1, e);

    ctx.save();
    ctx.globalAlpha = alpha;
    const ch = cardHeight(c, t);
    ctx.translate(cx + c.w / 2, cy + ch / 2);
    ctx.scale(sc, sc);
    ctx.translate(-c.w / 2, -ch / 2);
    ctx.save();
    ctx.shadowColor = 'rgba(24, 19, 19, 0.16)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = COL_CARD;
    drawRoundedRect(0, 0, c.w, ch, 22);
    ctx.fill();
    ctx.restore();

    for (const r of c.rows) {
      if (t < r.at || r.y > cardHeight(c, t) + 10) continue;
      const re = easeOutCubic(clamp01((t - r.at) / 0.3));
      const rx = r.until !== undefined ? easeInOutCubic(clamp01((t - r.until) / 0.25)) : 0;
      const ra = re * (1 - rx);
      if (ra < 0.003) continue;
      let text = r.text;
      if (r.count) {
        const v = Math.round(r.count * easeOutCubic(clamp01((t - r.at) / 0.7)));
        text = `${v} bin`;
      }
      ctx.save();
      ctx.globalAlpha = alpha * ra;
      ctx.font = r.f;
      ctx.textAlign = c.side === 'C' ? 'center' : 'left';
      ctx.textBaseline = 'alphabetic';
      const px = c.side === 'C' ? c.w / 2 : 56;
      const py = r.y + (1 - re) * 26 - rx * 30;
      ctx.translate(px, py);
      const avail = c.w - 112;
      const tw = ctx.measureText(r.count ? `${r.count} bin` : text).width;
      let ps = tw > avail ? avail / tw : 1; // never wider than the card
      if (r.pop) ps *= lerp(0.8, 1, easeOutBack(re, 1.2));
      if (ps !== 1) ctx.scale(ps, ps);
      ctx.fillStyle = r.col || COL_INK;
      ctx.fillText(text, 0, 0);
      if (r.strike !== undefined && t >= r.strike) {
        const su = easeOutCubic(clamp01((t - r.strike) / 0.3));
        const w = ctx.measureText(r.text).width;
        ctx.beginPath();
        ctx.moveTo(-10, -14);
        ctx.lineTo(-10 + (w + 20) * su, -22 - 6 * su);
        ctx.strokeStyle = COL_RED;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

function draw2D(t) {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  // 1. Dashed sloping ink line + "yıllarca düştü" across the 2016–2023 gap
  if (t >= 7.96) {
    const drawProg = easeOutCubic(clamp01((t - 7.96) / 1.25));
    const p0 = [-7.95, 7.25, 0.35];
    const p1 = [-5.15, 5.05, 0.35];
    const p2 = [-2.20, 4.30, 0.35];
    const steps = 44;

    ctx.save();
    ctx.beginPath();
    let lastPt = null;
    let prevPt = null;
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * drawProg;
      const wp = quadBezier3D(p0, p1, p2, u);
      const sp = project3D(wp[0], wp[1], wp[2]);
      if (i === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
      prevPt = lastPt;
      lastPt = sp;
    }
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.setLineDash([14, 11]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (drawProg > 0.85 && lastPt && prevPt) {
      const headAlpha = clamp01((drawProg - 0.85) / 0.15);
      ctx.globalAlpha = headAlpha;
      const ang = Math.atan2(lastPt.y - prevPt.y, lastPt.x - prevPt.x);
      drawArrowHead(lastPt.x, lastPt.y, ang, 13, COL_INK);
    }
    ctx.restore();

    // Handwritten-style label "yıllarca düştü"
    if (t >= 8.38) {
      const la = easeOutCubic(clamp01((t - 8.38) / 0.45));
      const midA = quadBezier3D(p0, p1, p2, 0.44);
      const midB = quadBezier3D(p0, p1, p2, 0.56);
      const spA = project3D(midA[0], midA[1], midA[2]);
      const spB = project3D(midB[0], midB[1], midB[2]);
      // Label sits parallel to the dashed line (true slope), offset 56 px perpendicular
      // on the outer (lower-left) side so the line never crosses the letters (30-40 px clear gap).
      const tx = spB.x - spA.x;
      const ty = spB.y - spA.y;
      const tl = Math.max(1e-6, Math.hypot(tx, ty));
      const nx = -ty / tl;
      const ny = tx / tl;
      const cx = (spA.x + spB.x) * 0.5 + nx * 56;
      const cy = (spA.y + spB.y) * 0.5 + ny * 56;
      const ang = Math.atan2(ty, tx);
      const lblFade = edgeFade(cx - 110, cx + 110, cy - 75, cy + 75);

      if (lblFade > 0.003) {
        ctx.save();
        ctx.globalAlpha = la * lblFade;
        ctx.translate(cx, cy - (1 - la) * 10);
        ctx.rotate(ang);
        ctx.transform(1, 0, -0.14, 1, 0, 0); // editorial handwritten slant
        ctx.font = '500 34px "Etiket", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = COL_PAPER;
        ctx.strokeText('yıllarca düştü', 0, 0);
        ctx.fillStyle = COL_INK;
        ctx.fillText('yıllarca düştü', 0, 0);
        ctx.restore();
      }
    }
  }

  // 2. Short ink arrow curving up for 2025 ("2025'te eğri döndü")
  // Starts 20 px outside the "448 bin" label and ends 22 px before the "557 bin" label (screen space).
  if (t >= 15.00) {
    const aProg = easeOutCubic(clamp01((t - 15.00) / 0.72));
    const L448 = numLayout(COLUMNS[2], t);
    const L557 = numLayout(COLUMNS[3], t);
    const S0 = { x: L448.right + 14, y: L448.midY };
    const S2 = { x: L557.left - 22, y: L557.midY };
    const S1 = { x: lerp(S0.x, S2.x, 0.55), y: S0.y };
    const arrowFade = Math.min(
      edgeFade(Math.min(S0.x, S2.x) - 10, Math.max(S0.x, S2.x) + 10),
      edgeFade(L448.left, L448.right, L448.top, L448.bottom),
      edgeFade(L557.left, L557.right, L557.top, L557.bottom),
      cardClear(L448.left, L448.right, L448.top, L448.bottom, t),
      cardClear(L557.left, L557.right, L557.top, L557.bottom, t)
    );
    if (L448.z < 1 && L557.z < 1 && arrowFade > 0.003) {
      const steps = 28;
      ctx.save();
      ctx.globalAlpha = arrowFade;
      ctx.beginPath();
      let prev = null;
      let last = null;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * aProg;
        const inv = 1 - u;
        const sp = {
          x: inv * inv * S0.x + 2 * inv * u * S1.x + u * u * S2.x,
          y: inv * inv * S0.y + 2 * inv * u * S1.y + u * u * S2.y
        };
        if (i === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
        prev = last;
        last = sp;
      }
      ctx.strokeStyle = COL_INK;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.stroke();
      if (aProg > 0.75 && prev && last) {
        ctx.globalAlpha = arrowFade * clamp01((aProg - 0.75) / 0.25);
        const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
        drawArrowHead(last.x, last.y, ang, 12, COL_INK);
      }
      ctx.restore();
    }
  }

  // 3. Thin purple horizontal comparison line / underline (2025 top -> 2026 top)
  if (t >= 36.46) {
    const pProg = easeInOutCubic(clamp01((t - 36.46) / 0.90));
    const x0 = 4.02;
    const x1 = 8.78;
    const yLine = SHELF_TOP_Y + 3.39; // shared skyline height
    const zLine = 0.56;
    const steps = 24;

    ctx.save();
    ctx.beginPath();
    let startSp = null;
    let endSp = null;
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * pProg;
      const sp = project3D(lerp(x0, x1, u), yLine, zLine);
      if (i === 0) {
        ctx.moveTo(sp.x, sp.y);
        startSp = sp;
      } else {
        ctx.lineTo(sp.x, sp.y);
      }
      endSp = sp;
    }
    ctx.strokeStyle = COL_PURPLE;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Small crisp end-ticks for editorial precision
    if (startSp) {
      ctx.beginPath();
      ctx.moveTo(startSp.x, startSp.y - 7);
      ctx.lineTo(startSp.x, startSp.y + 7);
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    if (endSp && pProg > 0.92) {
      ctx.globalAlpha = clamp01((pProg - 0.92) / 0.08);
      ctx.beginPath();
      ctx.moveTo(endSp.x, endSp.y - 7);
      ctx.lineTo(endSp.x, endSp.y + 7);
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Year labels on shelf edge (store-shelf plaques)
  for (const col of COLUMNS) {
    if (t < col.yearAt) continue;
    const u = clamp01((t - col.yearAt) / 0.35);
    const sp = project3D(col.x, SHELF_TOP_Y - SHELF_THICK * 0.5, SHELF_DEPTH * 0.5 + 0.04);
    if (sp.z > 1 || sp.x < -120 || sp.x > WIDTH + 120) continue;

    const ppu = pxPerWorldUnit(col.x, SHELF_TOP_Y - 0.22, SHELF_DEPTH * 0.5);
    const fontSize = Math.round(clamp(ppu * 0.34, 32, 38));
    const popScale = lerp(0.82, 1.0, easeOutBack(u, 1.1));

    ctx.save();
    ctx.font = `700 ${fontSize}px "Etiket", sans-serif`;
    const tw = ctx.measureText(col.year).width;
    const bw = tw + 24;
    const bh = fontSize + 14;
    const yFade =
      edgeFade(sp.x - bw / 2, sp.x + bw / 2, sp.y - bh / 2, sp.y + bh / 2) *
      cardClear(sp.x - bw / 2, sp.x + bw / 2, sp.y - bh / 2, sp.y + bh / 2, t);
    if (yFade <= 0.003) {
      ctx.restore();
      continue;
    }
    ctx.globalAlpha = easeOutCubic(u) * yFade;
    ctx.translate(sp.x, sp.y + 7); // plaket sütunun alt sırasına değmesin (denetçi tur 2, not d)
    ctx.scale(popScale, popScale);

    ctx.fillStyle = COL_LIGHT;
    drawRoundedRect(-bw / 2, -bh / 2, bw, bh, 5);
    ctx.fill();
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = COL_INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(col.year, 0, 1);
    ctx.restore();
  }

  // 5. Column number labels above each column (base always >= 36 px above the real column top)

  for (const col of COLUMNS) {
    if (t < col.numAt) continue;
    const u = clamp01((t - col.numAt) / 0.34);
    const L = numLayout(col, t);
    if (L.z > 1 || L.cx < -180 || L.cx > WIDTH + 180) continue;
    const fade = edgeFade(L.left, L.right, L.top, L.bottom) * cardClear(L.left, L.right, L.top, L.bottom, t);
    if (fade <= 0.003) continue;

    const numSize = L.size;
    const popScale = lerp(0.70, 1.0, easeOutBack(u, 1.25));
    const liftY = (1 - easeOutCubic(u)) * 14;
    const a0 = easeOutCubic(u) * fade;

    if (col.year === '2026') {
      // "~560 bin" + "ilk 6 ay" cleanly stacked above purple column
      ctx.save();
      ctx.globalAlpha = a0;
      ctx.translate(L.cx, L.numY + liftY);
      ctx.scale(popScale, popScale);
      ctx.font = `700 ${numSize}px "Rowan", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = COL_PAPER;
      ctx.strokeText(col.numText, 0, 0);
      ctx.fillStyle = COL_INK;
      ctx.fillText(col.numText, 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = a0 * 0.85;
      ctx.translate(L.cx, L.capY + liftY);
      ctx.font = '500 32px "Etiket", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = COL_PAPER;
      ctx.strokeText(col.caption, 0, 0);
      ctx.fillStyle = COL_INK;
      ctx.fillText(col.caption, 0, 0);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = a0;
      ctx.translate(L.cx, L.numY + liftY);
      ctx.scale(popScale, popScale);
      ctx.font = `700 ${numSize}px "Rowan", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = COL_PAPER;
      ctx.strokeText(col.numText, 0, 0);
      ctx.fillStyle = COL_INK;
      ctx.fillText(col.numText, 0, 0);
      ctx.restore();

      if (col.year === '2025' && t >= 18.32) {
        // "+%24" tag sits ABOVE the "557 bin" number (never squeezed next to other labels)
        const tagU = clamp01((t - 18.32) / 0.34);
        const tagScale = lerp(0.65, 1.0, easeOutBack(tagU, 1.35));
        const tagFont = 32;
        ctx.save();
        ctx.font = `700 ${tagFont}px "Etiket", sans-serif`;
        const tw = ctx.measureText('+%24').width;
        const bw = tw + 22;
        const bh = L.tagH;
        ctx.globalAlpha = easeOutCubic(tagU) * fade;
        ctx.translate(L.cx, L.tagCy + liftY * 0);
        ctx.scale(tagScale, tagScale);
        ctx.fillStyle = COL_PAPER;
        drawRoundedRect(-bw / 2, -bh / 2, bw, bh, 6);
        ctx.fill();
        ctx.strokeStyle = COL_INK;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.fillStyle = COL_INK;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+%24', 0, 1);
        ctx.restore();
      }
    }
  }

  // 7. Wobbling ink "?" above raining boxes (39.60s - 44.50s)
  if (t >= 39.60 && t < 44.55) {
    const uIn = clamp01((t - 39.60) / 0.35);
    const uOut = t > 43.95 ? 1 - clamp01((t - 43.95) / 0.55) : 1;
    const alpha = easeOutCubic(uIn) * easeInOutCubic(uOut);
    const sp = project3D(11.1, 5.75, 0.25);
    const dt = t - 39.60;
    const rot = Math.sin(dt * 3.8) * 0.17;
    const bob = Math.sin(dt * 2.5) * 9;
    const sc = lerp(0.55, 1.0, easeOutBack(uIn, 1.4));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(clamp(sp.x, 120, WIDTH - 120), clamp(sp.y + bob, 110, HEIGHT - 160));
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.font = '700 64px "Rowan", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = COL_PAPER;
    ctx.strokeText('?', 0, 0);
    ctx.fillStyle = COL_INK;
    ctx.fillText('?', 0, 0);
    ctx.restore();
  }

  // 9. Persistent bottom-left source line
  const srcAlpha = easeOutCubic(clamp01((t - 0.40) / 0.60)) * 0.60;
  if (srcAlpha > 0.001) {
    const srcText = 'Kaynak: Appfigures · 2026 ilk yarı: Sensor Tower';
    ctx.save();
    ctx.font = '500 32px "Etiket", sans-serif';
    const srcW = ctx.measureText(srcText).width;
    // 80% paper-colour strip behind the source line (feet / dots must not disturb reading)
    ctx.globalAlpha = (srcAlpha / 0.60) * 0.80;
    ctx.fillStyle = COL_PAPER;
    ctx.fillRect(0, 990, 56 + srcW + 32, 66);
    ctx.globalAlpha = srcAlpha;
    ctx.fillStyle = COL_INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(srcText, 56, 1034);
    ctx.restore();
  }
}

// ============================================================
// DETERMINISTIC SINGLE-FUNCTION FRAME EVALUATOR
// ============================================================
window.seek = function seek(rawT) {
  const t = clamp(Number(rawT) || 0, 0, DURATION);

  // 1. Shelf draw-in (0.40s to 2.00s)
  const plankProg = easeOutCubic(clamp01((t - 0.52) / 1.35));
  plankAnchor.visible = plankProg > 0.001;
  plankAnchor.scale.set(Math.max(0.001, plankProg), 1, 1);

  const stretchProg = easeOutCubic(clamp01((t - 0.88) / 0.85));
  stretcherAnchor.visible = stretchProg > 0.001;
  stretcherAnchor.scale.set(Math.max(0.001, stretchProg), 1, 1);

  for (let i = 0; i < legPairs.length; i++) {
    const lp = legPairs[i];
    const u = easeOutBack(clamp01((t - lp.startAt) / 0.42), 0.7);
    lp.group.visible = t >= lp.startAt;
    lp.group.scale.set(1, Math.max(0.001, u), 1);
  }

  // 2. Floor shadow uniforms
  floorUniforms.uShelfRevealX.value = lerp(SHELF_X_MIN - 0.8, SHELF_X_MAX + 1.5, plankProg);
  floorUniforms.uOverflowShadow.value = easeInOutCubic(clamp01((t - 45.2) / 7.8));
  floorUniforms.uPeopleShadow.value = easeOutCubic(clamp01((t - 54.44) / 0.6));

  // 3. Column & rain / floor-overflow boxes + gamepad pictograms
  updateBoxBatch(neutralBoxItems, neutralBatch, t);
  updateBoxBatch(purpleBoxItems, purpleBatch, t);
  syncGameIcons();

  // 4. 12 motionless person figures (appear cleanly as final wide pull-back begins)
  for (let i = 0; i < personMeshes.length; i++) {
    const pm = personMeshes[i];
    const u = clamp01((t - pm.data.appearAt) / 0.42);
    if (u <= 0.001) {
      pm.group.visible = false;
    } else {
      pm.group.visible = true;
      const sc = easeOutBack(u, 0.85);
      pm.group.scale.set(sc, sc * pm.data.hScale, sc);
    }
  }

  // 5. Continuous slow camera dolly
  // (tempo pass 2: held framings with fast cuts on the spoken words, plus a slight drift)
  const pose = cameraPose(t);
  const driftX = Math.sin(t * 0.42) * 0.09;
  const driftY = Math.cos(t * 0.35) * 0.05;
  camera.position.set(pose.pos[0] + driftX, pose.pos[1] + driftY, pose.pos[2]);
  camera.setViewOffset(WIDTH, HEIGHT, -pose.sx, 0, WIDTH, HEIGHT);
  camera.lookAt(pose.tgt[0], pose.tgt[1], pose.tgt[2]);
  camera.updateMatrixWorld();

  // 6. Render WebGL + 2D overlay
  renderer.render(scene, camera);
  draw2D(t);
  drawCards(t);
};

// ============================================================
// FONT LOADING & HYPERFRAMES TIMELINE REGISTRATION
// ============================================================
async function init() {
  try {
    await Promise.all([
      document.fonts.load('700 48px "Rowan"'),
      document.fonts.load('500 32px "Etiket"'),
      document.fonts.load('700 40px "Etiket"'),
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

import * as THREE from './vendor/three.module.min.js';

const WIDTH = 1920;
const HEIGHT = 1080;
const DURATION = 87.90;
const PAPER = '#F4E2CF';
const INK = '#181313';
const PURPLE = '#6E0DB0';
const NEUTRAL_TONES = ['#EFE4D6', '#CFC2B4', '#A99C8E', INK];
const PURPLE_TONES = ['#9C58CE', PURPLE, '#440770', '#1E0234'];
const canvas = document.getElementById('webgl');
const ctx = document.getElementById('etiket').getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-9.6, 9.6, 5.4, -5.4, 0.1, 100);
const inkColor = new THREE.Color(INK);
const paperColor = new THREE.Color(PAPER);
const clearColor = new THREE.Color();
const lightPoint = new THREE.Vector2();
const fieldGain = { value: 0 };
const fieldSweep = { value: 0 };
const lightDir = new THREE.Vector3(-0.55, 0.78, 0.40).normalize();

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const mix = THREE.MathUtils.lerp;
const TAU = Math.PI * 2;

function ease(t, start, end) {
  const p = clamp((t - start) / (end - start));
  return p * p * (3 - 2 * p);
}

function enter(t, start, duration = 0.45) {
  return ease(t, start, start + duration);
}

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6D2B79F5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shaderColor(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return new THREE.Vector3((value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

// The hf-s4 three-tone shader, with a 45° screen-space dot grid and a world-space spotlight for the rows.
const TOON_FRAG = `
  uniform vec3 lightColor, midColor, shadeColor, dotColor, inkColor, lightDirection;
  uniform float brightness, opacity, field, fieldGain, fieldSweep;
  uniform vec2 lightPoint;
  varying vec3 worldNormal, worldPosition;
  void main() {
    float ndotl = dot(normalize(worldNormal), lightDirection);
    vec3 color = lightColor;
    if (ndotl <= 0.50) color = midColor;
    if (ndotl <= 0.08) {
      const float c = 0.70710678;
      vec2 grid = vec2(gl_FragCoord.x*c - gl_FragCoord.y*c, gl_FragCoord.x*c + gl_FragCoord.y*c);
      float distanceToDot = length(fract(grid / 6.0) - 0.5);
      float radius = ndotl < -0.25 ? 0.25 : 0.17;
      float dotMask = 1.0 - smoothstep(radius - 0.07, radius + 0.07, distanceToDot);
      color = mix(shadeColor, dotColor, dotMask * 0.55);
    }
    float illumination = brightness;
    if (field > 0.5) {
      vec2 delta = worldPosition.xz - lightPoint;
      float pool = 1.0 - smoothstep(1.0, 5.4, length(delta * vec2(1.0, 0.68)));
      illumination *= fieldGain * (0.125 + 0.84 * fieldSweep * pool);
    }
    gl_FragColor = vec4(mix(inkColor, color, illumination), opacity);
  }
`;

function createToonMaterial(tones, { field = false, transparent = false } = {}) {
  const [lightColor, midColor, shadeColor, dotColor] = tones.map(shaderColor);
  return new THREE.ShaderMaterial({
    uniforms: {
      lightColor: { value: lightColor }, midColor: { value: midColor },
      shadeColor: { value: shadeColor }, dotColor: { value: dotColor },
      inkColor: { value: shaderColor(INK) }, lightDirection: { value: lightDir },
      brightness: { value: 1 }, opacity: { value: 1 }, field: { value: Number(field) },
      fieldGain, fieldSweep, lightPoint: { value: lightPoint }
    },
    vertexShader: `
      varying vec3 worldNormal, worldPosition;
      void main() {
        mat4 model = modelMatrix;
        #ifdef USE_INSTANCING
          model = modelMatrix * instanceMatrix;
        #endif
        worldNormal = normalize(mat3(model) * normal);
        vec4 world = model * vec4(position, 1.0);
        worldPosition = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: TOON_FRAG,
    transparent,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  });
}

// Inflated back faces follow the hf-s4 silhouette method. The xy rim keeps paper edges thin.
function createSilhouetteOutlineMaterial(thickness, rim = false, transparent = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: shaderColor(INK) }, thickness: { value: thickness }, opacity: { value: 1 }
    },
    vertexShader: `
      uniform float thickness;
      void main() {
        vec3 direction = ${rim ? 'normalize(vec3(position.xy, 0.0))' : 'normalize(normal)'};
        vec4 point = vec4(position + direction * thickness, 1.0);
        #ifdef USE_INSTANCING
          point = instanceMatrix * point;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * point;
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform float opacity;
      void main() { gl_FragColor = vec4(color, opacity); }
    `,
    side: THREE.BackSide,
    transparent
  });
}

const neutral = createToonMaterial(NEUTRAL_TONES);
const purple = createToonMaterial(PURPLE_TONES);
const cardRim = createSilhouetteOutlineMaterial(0.021, true);
const figureRim = createSilhouetteOutlineMaterial(0.014);
const inkMarks = new THREE.MeshBasicMaterial({ color: INK });
const purpleMarks = new THREE.MeshBasicMaterial({ color: PURPLE });
const paperMarks = new THREE.MeshBasicMaterial({ color: PAPER });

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

function boardGeometry(width, height, depth, radius, bevel = 0.025) {
  const geometry = new THREE.ExtrudeGeometry(roundedShape(width, height, radius), {
    depth, curveSegments: 5, bevelEnabled: true, bevelSegments: 1, bevelSize: bevel, bevelThickness: bevel
  });
  return geometry.translate(0, 0, -depth / 2);
}

const cardGeometry = boardGeometry(2.4, 3.2, 0.075, 0.15);
const cardFaceZ = 0.077;
const shadowPlane = new THREE.PlaneGeometry(2, 2);
const shadowMaterial = new THREE.ShaderMaterial({
  uniforms: { ink: { value: shaderColor(INK) } },
  vertexShader: `
    varying vec2 localPoint;
    void main() {
      localPoint = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 ink;
    varying vec2 localPoint;
    void main() {
      float edge = length(localPoint);
      const float c = 0.70710678;
      vec2 grid = vec2(gl_FragCoord.x*c - gl_FragCoord.y*c, gl_FragCoord.x*c + gl_FragCoord.y*c);
      float radius = mix(0.32, 0.09, smoothstep(0.2, 1.0, edge));
      float dotMask = 1.0 - smoothstep(radius - 0.05, radius + 0.05, length(fract(grid/6.0)-0.5));
      gl_FragColor = vec4(ink, dotMask * (1.0-smoothstep(0.82, 1.0, edge)) * 0.60);
    }
  `,
  transparent: true,
  depthWrite: false
});

function chapter() {
  const group = new THREE.Group();
  scene.add(group);
  return group;
}

function outlined(parent, geometry, material = neutral, outline = cardRim) {
  const body = new THREE.Mesh(geometry, material);
  parent.add(body, new THREE.Mesh(geometry, outline));
  return body;
}

function shadow(parent) {
  const item = new THREE.Mesh(shadowPlane, shadowMaterial);
  item.rotation.x = -Math.PI / 2;
  parent.add(item);
  return item;
}

function layShadow(item, x, z, width, depth) {
  item.position.set(x + 0.24, 0.012, z - 0.22);
  item.scale.set(width, depth, 1);
}

function card(parent, material = neutral, geometry = cardGeometry, rim = cardRim) {
  const item = new THREE.Group();
  outlined(item, geometry, material, rim);
  const face = new THREE.Group();
  face.position.z = cardFaceZ;
  item.add(face);
  parent.add(item);
  return { item, face };
}

function place(group, x, y, z, size = 1, tiltX = 0, tiltY = 0, tiltZ = 0) {
  group.position.set(x, y, z);
  group.rotation.set(tiltX, tiltY, tiltZ);
  group.scale.setScalar(size);
}

const strokeNode = new THREE.SphereGeometry(1, 8, 5);
const strokeSegment = new THREE.CylinderGeometry(1, 1, 1, 8);
const up = new THREE.Vector3(0, 1, 0);

function stroke(parent, points, material = inkMarks, radius = 0.026, z = 0.006) {
  let previous;
  for (const [x, y] of points) {
    const point = new THREE.Vector3(x, y, z);
    const dot = new THREE.Mesh(strokeNode, material);
    dot.position.copy(point);
    dot.scale.setScalar(radius);
    parent.add(dot);
    if (previous) {
      const vector = point.clone().sub(previous);
      const line = new THREE.Mesh(strokeSegment, material);
      line.position.copy(point).lerp(previous, 0.5);
      line.quaternion.setFromUnitVectors(up, vector.clone().normalize());
      line.scale.set(radius, vector.length(), radius);
      parent.add(line);
    }
    previous = point;
  }
}

function ring(parent, x, y, radius, material = inkMarks, thickness = 0.025) {
  const item = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness, 8, 30), material);
  item.position.set(x, y, 0.009);
  parent.add(item);
}

function profile(face, material = inkMarks) {
  ring(face, 0, 0.43, 0.25, material, 0.032);
  const shoulders = Array.from({ length: 17 }, (_, k) => {
    const a = -Math.PI / 2 + k / 16 * Math.PI;
    return [0.56 * Math.sin(a), -0.40 + 0.38 * Math.cos(a)];
  });
  stroke(face, shoulders, material, 0.032);
  stroke(face, [[-0.62,-0.77],[0.40,-0.77]], material, 0.018);
  stroke(face, [[-0.62,-0.97],[0.16,-0.97]], material, 0.018);
  stroke(face, [[0.70,0.76],[0.70,1.15]], material, 0.023);
  stroke(face, [[0.55,1.00],[0.70,1.15],[0.85,1.00]], material, 0.023);
}

function tick(parent, material = purpleMarks) {
  stroke(parent, [[-0.18,0.00],[-0.045,-0.14],[0.22,0.18]], material, 0.041, 0.019);
}

function icon(parent, type, material = inkMarks) {
  const draw = (points, radius) => stroke(parent, points, material, radius);
  switch (type) {
    case 'controller':
      draw([[-0.31,0.21],[0.31,0.21],[0.48,-0.11],[0.43,-0.27],[0.31,-0.28],[0.16,-0.11],[-0.16,-0.11],[-0.31,-0.28],[-0.43,-0.27],[-0.48,-0.11],[-0.31,0.21]]);
      draw([[-0.33,0.04],[-0.12,0.04]]);
      draw([[-0.225,-0.065],[-0.225,0.145]]);
      ring(parent, 0.25, 0.052, 0.055, material, 0.02);
      break;
    case 'code':
      draw([[-0.24,0.22],[-0.47,0],[-0.24,-0.22]]);
      draw([[0.24,0.22],[0.47,0],[0.24,-0.22]]);
      draw([[0.13,0.32],[-0.13,-0.32]]);
      break;
    case 'pencil':
      draw([[-0.40,-0.37],[-0.34,-0.12],[0.20,0.38],[0.37,0.21],[-0.16,-0.30],[-0.40,-0.37]]);
      draw([[-0.34,-0.12],[-0.16,-0.30]]);
      break;
    case 'film':
      draw([[-0.44,-0.30],[-0.44,0.30],[0.44,0.30],[0.44,-0.30],[-0.44,-0.30]]);
      draw([[-0.44,0.15],[0.44,0.15]]);
      draw([[-0.44,-0.15],[0.44,-0.15]]);
      draw([[-0.09,0.09],[0.10,0],[-0.09,-0.09],[-0.09,0]], 0.016);
      break;
    case 'terrain':
      draw([[-0.53,-0.24],[-0.15,0.32],[0.06,0.01],[0.23,0.25],[0.53,-0.24],[-0.53,-0.24]]);
      break;
    case 'planes':
      draw([[0,0.45],[0.46,0.19],[0,-0.07],[-0.46,0.19],[0,0.45]]);
      draw([[-0.46,0.001],[0,-0.26],[0.46,0.001]]);
      draw([[-0.46,-0.18],[0,-0.44],[0.46,-0.18]]);
      break;
    case 'focus':
      ring(parent, 0, 0, 0.38, material);
      ring(parent, 0, 0, 0.20, material);
      draw([[0,0],[0.44,0.43]]);
      break;
    case 'clock':
      ring(parent, 0, 0, 0.38, material);
      draw([[0,0],[0,0.24]]);
      draw([[0,0],[0.18,-0.07]]);
      draw([[0,0.46],[0,0.38]], 0.018);
      break;
    case 'chip':
      draw([[-0.28,0.28],[0.28,0.28],[0.28,-0.28],[-0.28,-0.28],[-0.28,0.28]]);
      draw([[-0.12,0.12],[0.12,0.12],[0.12,-0.12],[-0.12,-0.12],[-0.12,0.12]], 0.018);
      for (const k of [-0.14, 0.14]) {
        draw([[-0.28,k],[-0.42,k]], 0.02);
        draw([[0.28,k],[0.42,k]], 0.02);
        draw([[k,0.28],[k,0.42]], 0.02);
        draw([[k,-0.28],[k,-0.42]], 0.02);
      }
      break;
    case 'trend':
      draw([[-0.46,-0.28],[-0.14,0.02],[0.06,-0.12],[0.42,0.30]]);
      draw([[0.18,0.31],[0.42,0.30],[0.41,0.06]]);
      break;
    case 'comment':
      draw([[-0.44,-0.18],[-0.44,0.23],[0.44,0.23],[0.44,-0.18],[0,-0.18],[-0.24,-0.36],[-0.22,-0.18],[-0.44,-0.18]]);
      draw([[-0.26,0.07],[0.26,0.07]], 0.018);
      break;
  }
}

const legGeometry = new THREE.CylinderGeometry(0.052, 0.063, 0.42, 12);
const bodyGeometry = new THREE.CylinderGeometry(0.128, 0.195, 0.59, 16);
const headGeometry = new THREE.SphereGeometry(0.145, 16, 12);
const shoulderGeometry = new THREE.SphereGeometry(0.135, 14, 10).scale(1.18, 0.56, 0.85);

function person(parent, material = neutral) {
  const figure = new THREE.Group();
  const legs = [-0.081, 0.081].map(x => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.43, 0);
    const shin = new THREE.Group();
    shin.position.y = -0.21;
    outlined(shin, legGeometry, material, figureRim);
    hip.add(shin);
    figure.add(hip);
    return hip;
  });
  for (const [geometry, y] of [[bodyGeometry,0.68],[shoulderGeometry,0.97],[headGeometry,1.21]]) {
    const part = new THREE.Group();
    part.position.y = y;
    outlined(part, geometry, material, figureRim);
    figure.add(part);
  }
  parent.add(figure);
  return { figure, legs };
}

const point = new THREE.Vector3();

function screenPoint(node, x = 0, y = 0, z = 0) {
  point.set(x, y, z);
  node.localToWorld(point);
  point.project(camera);
  return [(point.x + 1) * WIDTH / 2, (1 - point.y) * HEIGHT / 2];
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

// A thin vertical bar replaces the heavy middle dot in two-part titles.
function text(value, x, y, options = {}) {
  const { size = 36, font = 'Etiket', weight = 700, color = INK, fade = 1, tag = false } = options;
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px "${font}"`;
  const parts = value.split(' · ');
  const widths = parts.map(part => ctx.measureText(part).width);
  const barGap = parts.length > 1 ? size * 0.74 : 0;
  const total = widths.reduce((sum, width) => sum + width, 0) + barGap * (parts.length - 1);
  if (tag) {
    const width = total + 38;
    roundedRect(x - width / 2, y - size * 0.71, width, size * 1.42, 9);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = color;
  }
  let cursor = x - total / 2;
  for (const [i, part] of parts.entries()) {
    ctx.fillText(part, cursor, y + 1);
    cursor += widths[i];
    if (i < parts.length - 1) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, size * 0.055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cursor + barGap / 2, y - size * 0.24);
      ctx.lineTo(cursor + barGap / 2, y + size * 0.26);
      ctx.stroke();
      cursor += barGap;
    }
  }
  ctx.restore();
}

// Caption below a standing card: fixed screen size, 24 px under the card edge and clear of the shadow dots.
function bottomOf(node) {
  const [lx, ly] = screenPoint(node, -1.2, -1.6, cardFaceZ);
  const [rx, ry] = screenPoint(node, 1.2, -1.6, cardFaceZ);
  return { x: (lx + rx) / 2, y: Math.max(ly, ry) };
}

function shadowFront(shade) {
  return screenPoint(scene, shade.position.x, shade.position.y, shade.position.z + 0.92 * shade.scale.y)[1];
}

function captionBelow(node, shade, lines, fade, shadowGap = 10) {
  const base = bottomOf(node);
  const top = Math.max(base.y + 24, shadowFront(shade) + shadowGap);
  for (const [i, line] of lines.entries()) text(line, base.x, top + 18 + i * 42, { size: 36, weight: 700, fade });
}

function label(node, value, y, options = {}, x = 0, z = cardFaceZ) {
  const [sx, sy] = screenPoint(node, x, y, z);
  text(value, sx, sy, options);
}

function leader(node, value, x, y, fade, size = 34) {
  if (fade <= 0) return;
  const [sx, sy] = screenPoint(node);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx, y);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.restore();
  text(value, x, y, { fade, size, tag: true });
}
// 01–07. A visible success in front of the unseen attempts.
const opening = chapter();
const openingHeroMaterial = createToonMaterial(NEUTRAL_TONES);
const firstCard = card(opening, openingHeroMaterial);
profile(firstCard.face);
const stamp = new THREE.Group();
stamp.position.set(0.66, -0.57, 0.02);
ring(stamp, 0, 0, 0.34, purpleMarks, 0.022);
tick(stamp);
firstCard.face.add(stamp);

const miniMaterial = createToonMaterial(['#EFE4D6', '#EFE4D6', '#CFC2B4', '#8D8175'], { transparent: true });
const miniOutline = createSilhouetteOutlineMaterial(0.024, true, true);
const miniInk = inkMarks.clone();
const miniPurple = purpleMarks.clone();
for (const material of [miniInk, miniPurple]) {
  material.transparent = true;
  material.depthWrite = false;
}
const screenGeometry = boardGeometry(3.18, 2.12, 0.095, 0.16);
const minis = Array.from({ length: 8 }, (_, i) => {
  const mini = card(opening, miniMaterial, screenGeometry, miniOutline);
  const profileCard = new THREE.Group();
  profileCard.scale.setScalar(0.48);
  profileCard.position.z = 0.028;
  mini.face.add(profileCard);
  stroke(profileCard, [[-1.08,-1.43],[1.08,-1.43],[1.08,1.43],[-1.08,1.43],[-1.08,-1.43]], miniInk, 0.024);
  profile(profileCard, miniInk);
  const check = new THREE.Group();
  check.position.set(0.68,-0.54,0.015);
  tick(check, miniPurple);
  profileCard.add(check);
  return { ...mini, side: i < 4 ? -1 : 1, slot: i % 4 };
});

const rng = mulberry32(18410);
const rowMaterial = createToonMaterial(NEUTRAL_TONES, { field: true });
const rowCards = new THREE.InstancedMesh(cardGeometry, rowMaterial, 272);
const rowRims = new THREE.InstancedMesh(cardGeometry, cardRim, 272);
const transform = new THREE.Object3D();
let instance = 0;
for (let row = 0; row < 16; row++) {
  for (let col = -8; col <= 8; col++) {
    const size = 0.44 - row * 0.014;
    place(transform, col * (0.96 + row * 0.004) + (row % 2) * 0.43 + (rng() - 0.5) * 0.19,
      1.60 * size, -2.1 - row * 1.18, size,
      (rng() - 0.5) * 0.24, (rng() - 0.5) * 0.70, (rng() - 0.5) * 0.24);
    transform.updateMatrix();
    rowCards.setMatrixAt(instance, transform.matrix);
    rowRims.setMatrixAt(instance++, transform.matrix);
  }
}
opening.add(rowCards, rowRims);

const examples = [
  { x: -5.6, y: 1.35, z: -1.0, size: 0.72, start: 11.76 },
  { x: 5.6, y: 1.35, z: -1.0, size: 0.72, start: 12.60 },
  { x: -1.50, y: 1.17, z: -23.9, size: 0.52, start: 13.86 },
  { x: 0, y: 1.17, z: -24.2, size: 0.56, start: 13.86 },
  { x: 1.50, y: 1.17, z: -23.9, size: 0.52, start: 13.86 }
].map((spec, i) => {
  const material = createToonMaterial(NEUTRAL_TONES);
  const item = card(opening, material).item;
  place(item, spec.x, spec.y, spec.z, spec.size, -0.03, (i - 2) * 0.08, (2 - i) * 0.06);
  return { ...spec, material, item };
});

function updateOpening(t) {
  const handoff = ease(t, 22.25, 23.2);
  place(firstCard.item, -8.3 * handoff, 2.78 + handoff * 0.7, 0.38, 1.29 - 0.62 * handoff,
    -0.12, -0.16 + 0.055 * Math.sin(t * 0.38), 0.025 + 0.11 * handoff);
  const arrival = enter(t, 0.40, 0.28);
  firstCard.item.visible = arrival > 0 && handoff < 1;
  openingHeroMaterial.uniforms.brightness.value = arrival;
  stamp.visible = t >= 2.46;
  stamp.scale.setScalar(mix(0.72, 1, enter(t, 2.46, 0.28)));

  const miniFade = 1 - ease(t, 6.36, 7.08);
  miniMaterial.uniforms.opacity.value = miniFade;
  miniOutline.uniforms.opacity.value = miniFade;
  miniInk.opacity = miniPurple.opacity = miniFade;
  for (const { item, side, slot } of minis) {
    const spread = enter(t, 3.62 + slot * 0.10, 0.68);
    item.visible = spread > 0 && miniFade > 0;
    const outer = slot % 2;
    const upper = slot < 2;
    place(item, side * mix(0.8, outer ? 6.6 : 3.9, spread),
      mix(2.75, upper ? 4.55 - outer * 0.50 : 1.77 + outer * 0.36, spread),
      -0.15 - outer * 0.20, mix(0.20, 0.74, spread),
      -0.08, side * (outer ? 0.23 : 0.16), side * (upper ? -0.09 : 0.11));
  }

  const close = ease(t, 19.22, 21.38);
  fieldGain.value = enter(t, 6.36, 0.78) * (1 - close);
  fieldSweep.value = enter(t, 8.12, 0.35) * (1 - ease(t, 11.06, 11.76));
  lightPoint.set(mix(-7.8, 7.8, ease(t, 8.12, 11.06)), mix(-5, -10, ease(t, 8.12, 11.06)));
  rowCards.visible = rowRims.visible = fieldGain.value > 0;
  for (const { item, start, material } of examples) {
    const brightness = enter(t, start, 0.32) * (1 - ease(t, 15.58, 16.84));
    item.visible = brightness > 0;
    material.uniforms.brightness.value = brightness;
  }
}

function drawOpening(t) {
  const tagFade = enter(t, 10.06, 0.27) * (1 - ease(t, 11.43, 11.76));
  if (tagFade > 0) label(firstCard.item, 'kaçıncı deneme?', -1.26, { tag: true, fade: tagFade, size: 36 }, 0, 0.17);
  const fade = 1 - ease(t, 15.58, 16.84);
  leader(examples[0].item, 'önceki kanal', 385, 834, fade * enter(t, 11.76, 0.32));
  leader(examples[1].item, 'satmayan ilk oyun', 1535, 834, fade * enter(t, 12.60, 0.32));
  leader(examples[3].item, 'indirilmeyen 3 uygulama', 960, 162, fade * enter(t, 13.86, 0.32));
  text('hayatta kalma yanılgısı', 960, 154, { font: 'Rowan', size: 60, color: PAPER,
    fade: enter(t, 17.30, 0.32) * (1 - ease(t, 18.22, 18.40)) });
}

// 08–10. The creator's attempts, the heap, and the retired Roblox card.
const pathChapter = chapter();
const path = [
  { title: 'Norveç · oyun sektörü', icon: 'terrain', at: 24.61 },
  { title: 'Roblox · Lua', icon: 'code', at: 26.63 },
  { title: 'Unreal Engine', icon: 'planes', at: 28.99 },
  { title: 'Godot · şimdi', icon: 'controller', at: 30.99 }
].map((spec, i) => {
  const material = createToonMaterial(i === 3 ? PURPLE_TONES : NEUTRAL_TONES);
  const model = card(pathChapter, material);
  const symbol = new THREE.Group();
  symbol.position.y = 0.26;
  symbol.scale.setScalar(1.27);
  icon(symbol, spec.icon, i === 3 ? paperMarks : inkMarks);
  model.face.add(symbol);
  return { ...spec, ...model, symbol, material, shade: shadow(pathChapter) };
});

const witnesses = [person(pathChapter), person(pathChapter)];
const witnessShadows = witnesses.map(() => shadow(pathChapter));
const heapMaterial = createToonMaterial(['#CFC2B4', '#A99C8E', '#A99C8E', '#4F463D']);
const crumpledGeometry = cardGeometry.clone();
const crumpledPositions = crumpledGeometry.getAttribute('position');
for (let i = 0; i < crumpledPositions.count; i++) {
  const x = crumpledPositions.getX(i);
  const y = crumpledPositions.getY(i);
  const crease = Math.max(0, x + 0.32 * y - 0.30) * 0.42;
  const corner = Math.max(0, 0.7 * x + 0.7 * y - 1.05) * 0.70;
  const fold = 0.14 * Math.sin(y * 3.1 + x * 2.3) + 0.09 * Math.sin(x * 5.2 - y * 2.1);
  crumpledPositions.setZ(i, crumpledPositions.getZ(i) + crease + corner + fold);
}
crumpledGeometry.computeVertexNormals();
const heap = Array.from({ length: 14 }, (_, i) => {
  const item = card(pathChapter, heapMaterial, crumpledGeometry).item;
  const x = 6.30 + (i % 5 - 2) * 0.34 + (rng() - 0.5) * 0.30;
  return { item, x, y: 0.2 + i * 0.080, z: 0.30 + (rng() - 0.5) * 1.3,
    rx: -0.55 - rng() * 0.85, ry: (rng() - 0.5) * 1.6, rz: (rng() - 0.5) * 1.9 };
});
const heapShadow = shadow(pathChapter);
const clean = Array.from({ length: 3 }, () => card(pathChapter));
const cleanShadows = clean.map(() => shadow(pathChapter));

function updatePath(t) {
  const focus = enter(t, 40.31, 0.81);
  const rise = enter(t, 22.53, 1.16);
  const heapPhase = enter(t, 34.83, 0.74) * (1 - enter(t, 40.31, 0.65));
  const fall = enter(t, 45.29, 0.77);
  const exit = enter(t, 45.93, 0.30);
  for (const [i, item] of path.entries()) {
    const roblox = i === 1;
    const blend = roblox ? focus : 0;
    const heapX = [-6.65, -3.53, -0.41, 2.71][i];
    const x = mix(mix((i - 1.5) * 4.1, heapX, heapPhase), -1.37, blend);
    const exitOthers = roblox ? 1 : 1 - focus;
    const size = mix(mix(1.32, 1.14, heapPhase), 1.33, blend) * mix(0.56, 1, rise) * exitOthers * (1 - exit);
    const tilt = roblox ? fall * Math.PI / 2 : -0.08;
    // The Roblox card rotates about its bottom edge. Its back faces the viewer on the ground.
    const y = roblox ? 1.60 * size * Math.cos(tilt) + 0.09 : 1.62 * size + 0.08;
    const z = roblox ? 1.6 * size * Math.sin(tilt) : 0;
    const lit = enter(t, item.at, 0.43);
    item.item.visible = item.shade.visible = rise > 0 && size > 0.04;
    item.symbol.visible = lit > 0;
    item.symbol.scale.setScalar(1.27 * mix(0.84, 1, lit));
    item.material.uniforms.brightness.value = mix(0.80, 1, lit);
    place(item.item, x, y, z, size, tilt, mix((1.5 - i) * 0.14, -0.08, blend) * (1 - fall), (1.5 - i) * 0.037 * exitOthers);
    layShadow(item.shade, x, z, 1.45 * size, (0.87 + fall) * size);
  }

  const witnessShow = enter(t, 31.65, 0.52) * (1 - enter(t, 34.57, 0.26));
  for (const [i, item] of witnesses.entries()) {
    const x = -2.35 + i * 0.60;
    const z = 8.80 + i * 0.10;
    item.figure.visible = witnessShadows[i].visible = witnessShow > 0;
    place(item.figure, x, 0, z, 0.83 * witnessShow, 0, 0.15);
    layShadow(witnessShadows[i], x, z, 0.33, 0.34);
  }

  for (const [i, item] of heap.entries()) {
    item.item.visible = heapPhase > 0;
    place(item.item, item.x + 9.6 * (1 - heapPhase), item.y, item.z,
      (0.45 + (i % 4) * 0.045) * heapPhase, item.rx, item.ry, item.rz);
  }
  heapShadow.visible = heapPhase > 0.18;
  layShadow(heapShadow, 6.30 + 9.6 * (1 - heapPhase), 0.25, 1.80 * heapPhase, 1.3);
  for (const [i, item] of clean.entries()) {
    const stood = enter(t, 38.19 + i * 0.12, 0.53) * heapPhase;
    const x = 5.05 + i * 1.17;
    const z = -2.40 - i * 0.10;
    item.item.visible = cleanShadows[i].visible = stood > 0;
    place(item.item, x, mix(0.70, 1.62 + i * 0.05, stood), z, 0.46 * stood, -0.10, -0.19 + i * 0.015, (1 - i) * 0.03);
    layShadow(cleanShadows[i], x, z, 0.67 * stood, 0.40 * stood);
  }
}

function drawPath(t) {
  const heapPhase = enter(t, 34.83, 0.74) * (1 - enter(t, 40.31, 0.65));
  const fall = enter(t, 45.29, 0.55);
  for (const [i, item] of path.entries()) {
    const fade = enter(t, item.at, 0.30) * (i === 1 ? 1 - fall : 1 - ease(t, 40.31, 40.51));
    if (fade <= 0 || !item.item.visible) continue;
    const lines = i === 0 && heapPhase > 0.42 ? ['Norveç · oyun', 'sektörü'] : [item.title];
    captionBelow(item.item, item.shade, lines, fade);
  }
  const witnessFade = enter(t, 31.65, 0.4) * (1 - enter(t, 34.57, 0.26));
  if (witnessFade > 0) {
    const [pairX, pairY] = screenPoint(witnesses[0].figure, 0.30, 0, 0);
    text('1-2 kişi biliyor', pairX, pairY + 40, { size: 34, weight: 500, fade: witnessFade });
  }
}

// 11–12. Adaptation and the decision to keep going.
const advice = chapter();
const adaptation = ['döneme','teknolojiye','trende'].map((title, i) => {
  const model = card(advice, i === 2 ? purple : neutral);
  const mark = new THREE.Group();
  mark.position.y = 0.30;
  icon(mark, ['clock','chip','trend'][i], i === 2 ? paperMarks : inkMarks);
  model.face.add(mark);
  return { ...model, title, shade: shadow(advice), at: [46.23, 46.91, 47.65][i] };
});
const practical = chapter();
const practice = ['video tutmadı','oyun ilgi görmedi','bırakma'].map((title, i) => {
  const model = card(practical, i === 2 ? purple : neutral);
  const mark = new THREE.Group();
  mark.position.y = 0.38;
  icon(mark, ['film','controller','focus'][i], i === 2 ? paperMarks : inkMarks);
  model.face.add(mark);
  return { ...model, title, at: [52.23,53.73,54.39][i] };
});
const practiceShadows = practice.map(() => shadow(practical));

function updateAdvice(t) {
  const exit = 1 - enter(t, 50.55, 0.36);
  for (const [i, item] of adaptation.entries()) {
    const step = enter(t, item.at, 0.49);
    const x = (i - 1) * 4.1;
    const z = mix(-2.6, 0.54 + i * 0.27, step);
    const size = mix(0.58, 1.42, step) * exit;
    item.item.visible = item.shade.visible = step > 0 && exit > 0;
    place(item.item, x, 1.64 * size + 0.09, z, size, -0.09, (1 - i) * 0.16, (1 - i) * 0.055);
    layShadow(item.shade, x, z, 1.38 * size, 0.95 * size);
    if (item.item.visible) label(item.item, item.title, -0.70, { fade: step * exit, size: 42,
      color: i === 2 ? PAPER : INK });
  }
  text('Eski kafada kalma.', 960, 200, { font: 'Rowan', size: 64, fade: enter(t, 49.21, 0.34) * exit });
}

function updatePractical(t) {
  const stacked = enter(t, 54.39, 0.44);
  const exit = 1 - enter(t, 55.00, 0.18);
  for (const [i, item] of practice.entries()) {
    const show = enter(t, item.at, i === 2 ? 0.32 : 0.45);
    const slot = i === 0 ? mix(-1.9, -2.6, enter(t, 53.73, 0.5)) : 2.6;
    const x = i === 2 ? mix(1.65, 0, show) : mix(slot, i === 0 ? -0.6 : 0.6, stacked);
    const z = i === 2 ? 0.82 : -0.7 + i * 0.60;
    const tiltZ = i === 2 ? -0.025 : mix(i === 0 ? 0.06 : -0.045, i === 0 ? 0.24 : -0.22, stacked);
    const size = 1.5 * show * exit;
    const rest = size * (1.6 * Math.cos(tiltZ) + 1.2 * Math.abs(Math.sin(tiltZ))) + 0.07;
    const y = i === 2 ? mix(rest + 1.4, rest, show) : rest;
    item.item.visible = practiceShadows[i].visible = show > 0 && exit > 0;
    place(item.item, x, y, z, size, -0.12, -0.11, tiltZ);
    layShadow(practiceShadows[i], x, z, 1.45 * size, 0.87 * size);
    const labelFade = i === 2 ? enter(t, 54.52, 0.17) : 1 - enter(t, 54.39, 0.12);
    const fade = show * exit * labelFade;
    if (fade > 0) label(item.item, item.title, -0.69, { fade, size: 40, color: i === 2 ? PAPER : INK });
  }
}
// 13–15. A visible count of video attempts, the caveat, and an early stop.
const study = chapter();
const stackGeometry = boardGeometry(2.30, 2.96, 0.038, 0.13, 0.007);
const stackRim = createSilhouetteOutlineMaterial(0.015, true);

function makeStack() {
  const group = new THREE.Group();
  const sheets = new THREE.InstancedMesh(stackGeometry, neutral, 52);
  const rims = new THREE.InstancedMesh(stackGeometry, stackRim, 52);
  for (let i = 0; i < 52; i++) {
    place(transform, Math.sin(i * 2.13) * 0.058, 0.065 + i * 0.069,
      Math.cos(i * 1.7) * 0.045, 1, -Math.PI / 2, 0, Math.sin(i * 1.51) * 0.035);
    transform.updateMatrix();
    sheets.setMatrixAt(i, transform.matrix);
    rims.setMatrixAt(i, transform.matrix);
  }
  // The populated bounds remain valid when a frame seeks to a smaller count and back.
  sheets.computeBoundingSphere();
  rims.computeBoundingSphere();
  group.add(sheets, rims);
  study.add(group);
  return { group, sheets, rims, shade: shadow(study) };
}

const stacks = Array.from({ length: 4 }, makeStack);
const flag = new THREE.Group();
const flagGeometry = boardGeometry(2.56, 0.67, 0.060, 0.10);
const flagBoard = new THREE.Group();
outlined(flagBoard, flagGeometry, purple);
flagBoard.position.set(1.15, 1.02, 0);
flag.add(flagBoard);
const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.45, 10), inkMarks);
flagPole.position.y = 0.69;
flag.add(flagPole);
stacks[0].group.add(flag);

function updateStudy(t) {
  const count = clamp(1 + Math.floor((t - 55.11) / 3.5 * 52), 0, 52);
  const spread = enter(t, 59.55, 0.67);
  const comparison = enter(t, 64.51, 0.42);
  const exit = 1 - enter(t, 67.05, 0.30);
  for (const [i, stack] of stacks.entries()) {
    const size = (i === 0 ? 1 : i === 3 ? comparison : spread) * exit;
    const x = i === 0 ? mix(0, mix(-3.35, -4.80, comparison), spread) :
      i === 1 ? mix(0, -1.55, comparison) : i === 2 ? mix(3.35, 1.70, comparison) : 5.10;
    const z = i === 3 ? 0.67 : 0;
    const sheets = i === 0 ? count : i === 3 ? clamp(1 + Math.floor((t - 64.51) / 0.19), 0, 3) : 52;
    stack.group.visible = stack.shade.visible = size > 0 && sheets > 0;
    stack.sheets.count = stack.rims.count = sheets;
    place(stack.group, x, 0, z, size, 0, -0.13);
    layShadow(stack.shade, x, z, 1.72 * size, 1.93 * size);
  }
  const flagShow = enter(t, 60.97, 0.35);
  flag.visible = flagShow > 0;
  place(flag, -0.92, 3.61, 0.42, flagShow, 0, 0.08);

  // The header steps aside while the camera pushes into the early-stop stack (scene clock 64.43-66.31).
  const pushAside = enter(t, 65.01, 0.25) * (1 - enter(t, 66.89, 0.25));
  text('vidIQ · küçük kanallar', 960, 152, { size: 38, fade: enter(t, 55.11, 0.25) * exit * (1 - pushAside) });
  const [countX, countY] = screenPoint(stacks[0].group, 0.05, -0.40, 1.52);
  const [earlyX, earlyY] = screenPoint(stacks[3].group, 0, -0.40, 1.49);
  const baseline = Math.max(countY, earlyY);
  text(count === 52 ? '52+ video' : count + ' video', countX, baseline, { size: 38, fade: exit * Number(count > 0) });
  if (flagShow > 0) label(flagBoard, '1.000 abone', 0, { size: 36, color: PAPER, fade: flagShow * exit });
  text('erken bırakan', earlyX, baseline, { size: 36, fade: comparison * exit });
  const sourceFade = enter(t, 55.11, 0.25) * exit;
  ctx.save();
  ctx.globalAlpha = sourceFade * 0.80;
  ctx.fillStyle = PAPER;
  ctx.fillRect(90, 975, 663, 60);
  ctx.restore();
  text('Kaynak: vidIQ Research, Eylül 2026', 386, 1004,
    { size: 32, weight: 500, color: 'rgba(24,19,19,0.60)', fade: sourceFade });
}

// 16–18. The back of the success card and the people who continue.
const effort = chapter();
const reveal = card(effort);
profile(reveal.face);
const revealStamp = new THREE.Group();
revealStamp.position.set(0.66, -0.57, 0.02);
ring(revealStamp, 0, 0, 0.34, purpleMarks, 0.022);
tick(revealStamp);
reveal.face.add(revealStamp);
const back = new THREE.Group();
place(back, 0, 0, -cardFaceZ, 1, 0, Math.PI);
reveal.item.add(back);
const sketch = new THREE.Group();
sketch.position.set(-0.50, 0.55, 0.01);
sketch.scale.setScalar(0.62);
icon(sketch, 'terrain');
back.add(sketch);
for (let i = 0; i < 4; i++) {
  const y = 0.99 - i * 0.20;
  stroke(back, [[0.03,y],[0.83 - (i % 2) * 0.22,y]], inkMarks, 0.014);
}
stroke(back, [[-0.88,0.18],[0.89,0.18]], inkMarks, 0.014);
for (let i = 0; i < 3; i++) {
  const y = -0.14 - i * 0.32;
  stroke(back, [[-0.82,y-0.10],[-0.62,y-0.10],[-0.62,y+0.10],[-0.82,y+0.10],[-0.82,y-0.10]], inkMarks, 0.013);
  stroke(back, [[-0.78,y],[-0.73,y-0.04],[-0.64,y+0.05]], purpleMarks, 0.019);
  stroke(back, [[-0.48,y],[0.83-i*0.11,y]], inkMarks, 0.016);
}
stroke(back, [[-0.85,-1.12],[-0.17,-1.12]], inkMarks, 0.014);
const revealShadow = shadow(effort);

const walkers = Array.from({ length: 10 }, (_, i) => ({
  ...person(effort, i === 4 || i === 5 ? purple : neutral),
  shade: shadow(effort),
  continues: i === 4 || i === 5
}));

function updateEffort(t) {
  const backEntrance = enter(t, 67.35, 0.38);
  const flip = ease(t, 67.74, 68.53);
  const walkersIn = enter(t, 69.95, 0.34);
  const titleMove = enter(t, 72.95, 0.62);
  const exit = 1 - enter(t, 76.50, 0.38);
  const revealSize = 1.42 * backEntrance * (1 - walkersIn);
  reveal.item.visible = revealShadow.visible = revealSize > 0;
  place(reveal.item, -2.0 * walkersIn, 2.52, -0.3, revealSize, -0.12, -0.19 + flip * (Math.PI + 0.03), 0.035);
  layShadow(revealShadow, reveal.item.position.x, -0.3, 1.65 * revealSize, 0.87 * revealSize);

  for (const [i, item] of walkers.entries()) {
    const start = 69.95 + i * 0.031;
    const step = enter(t, start, 0.68);
    const extra = item.continues ? ease(t, start + 0.61, 72.41) : 0;
    const travel = step * 0.61 + extra * 3.0;
    const size = (item.continues ? 2.25 : 2.05) * walkersIn * exit * (1 - titleMove * 0.12);
    const x = (i - 4.5) * 1.50;
    const z = -0.98 + travel + titleMove * 0.28;
    const walkCycle = Math.sin(step * TAU) * 0.38 + Math.sin(extra * TAU * 2) * 0.43;
    item.figure.visible = item.shade.visible = size > 0;
    place(item.figure, x, Math.abs(walkCycle) * 0.042, z, size, 0, -0.14 + i * 0.029);
    item.legs[0].rotation.x = walkCycle;
    item.legs[1].rotation.x = -walkCycle;
    layShadow(item.shade, x, z, 0.44 * size, 0.45 * size);
  }
}

// 19–21. Advice cards lead into a feed that loops back to itself.
const ending = chapter();
const commentCard = card(ending);
const focusCard = card(ending, purple);
for (const [model, type, color] of [[commentCard,'comment',inkMarks],[focusCard,'focus',paperMarks]]) {
  const mark = new THREE.Group();
  mark.position.y = 0.36;
  mark.scale.setScalar(1.1);
  icon(mark, type, color);
  model.face.add(mark);
}
const commentShadow = shadow(ending);
const focusShadow = shadow(ending);
const bubbleMaterial = createToonMaterial(NEUTRAL_TONES, { transparent: true });
const bubbleRim = createSilhouetteOutlineMaterial(0.012, true, true);
const bubbleInk = inkMarks.clone();
bubbleInk.transparent = true;
bubbleInk.depthWrite = false;
const bubbleGeometry = boardGeometry(0.97, 0.53, 0.06, 0.12);
const bubbles = Array.from({ length: 4 }, () => {
  const item = new THREE.Group();
  outlined(item, bubbleGeometry, bubbleMaterial, bubbleRim);
  const tail = new THREE.Group();
  tail.position.z = 0.066;
  stroke(tail, [[-0.28,-0.25],[-0.29,-0.38],[-0.10,-0.25]], bubbleInk, 0.022);
  stroke(tail, [[-0.26,0.045],[0.26,0.045]], bubbleInk, 0.015);
  stroke(tail, [[-0.26,-0.075],[0.13,-0.075]], bubbleInk, 0.015);
  item.add(tail);
  ending.add(item);
  return item;
});

const phone = new THREE.Group();
ending.add(phone);
outlined(phone, boardGeometry(4.16, 6.76, 0.30, 0.28), neutral, createSilhouetteOutlineMaterial(0.037, true));
const screen = new THREE.Group();
screen.position.z = 0.20;
outlined(screen, boardGeometry(3.68, 6.19, 0.031, 0.20, 0.012), neutral);
phone.add(screen);
const phoneDetails = new THREE.Group();
phoneDetails.position.z = 0.247;
stroke(phoneDetails, [[-0.26,2.94],[0.26,2.94]], inkMarks, 0.024);
stroke(phoneDetails, [[-0.32,-2.84],[0.32,-2.84]], inkMarks, 0.022);
phone.add(phoneDetails);
const tileGeometry = boardGeometry(3.12, 1.13, 0.056, 0.12);
const feed = ['controller','code','pencil','film'].map((symbol, i) => {
  const tile = card(phone, i === 3 ? purple : neutral, tileGeometry);
  const marks = new THREE.Group();
  marks.position.x = -0.93;
  marks.scale.setScalar(0.77);
  const color = i === 3 ? paperMarks : inkMarks;
  icon(marks, symbol, color);
  tile.face.add(marks);
  stroke(tile.face, [[-0.31,0.13],[1.15,0.13]], color, 0.017);
  stroke(tile.face, [[-0.31,-0.12],[0.73,-0.12]], color, 0.015);
  return tile;
});
const phoneShadow = shadow(ending);

const loop = new THREE.Group();
ending.add(loop);
const loopPoints = [];
for (let i = 0; i <= 72; i++) {
  const a = -2.72 + (i / 72) * 6.10;
  loopPoints.push([3.42 * Math.cos(a), 3.70 * Math.sin(a)]);
}
const loopSegments = loopPoints.slice(1).map((point, i) => {
  const segment = new THREE.Group();
  stroke(segment, [loopPoints[i], point], inkMarks, 0.018);
  loop.add(segment);
  return segment;
});
const loopHead = new THREE.Group();
stroke(loopHead, [[-0.19,0.15],[0.06,0],[-0.19,-0.15]], inkMarks, 0.025);
loop.add(loopHead);

function updateEnding(t) {
  const commentShow = enter(t, 77.74, 0.46);
  const focusShow = enter(t, 79.22, 0.44);
  const feedShow = enter(t, 80.18, 0.58);
  const adviceExit = 1 - feedShow;
  commentCard.item.visible = commentShadow.visible = commentShow * adviceExit > 0;
  focusCard.item.visible = focusShadow.visible = focusShow * adviceExit > 0;
  const commentSize = 1.40 * commentShow * adviceExit;
  const focusSize = 1.40 * focusShow * adviceExit;
  const commentX = mix(-0.65, -2.65, focusShow) - feedShow * 0.6;
  place(commentCard.item, commentX, commentSize * (1.6 + 1.2 * 0.07) + 0.07, 0,
    commentSize, -0.11, 0.14, 0.07);
  place(focusCard.item, 2.65, focusSize * (1.6 + 1.2 * 0.06) + 0.07, 0.10, focusSize, -0.10, -0.16, -0.06);
  layShadow(commentShadow, commentX, 0, 1.45 * commentSize, 0.87 * commentSize);
  layShadow(focusShadow, 2.65, 0.10, 1.45 * focusSize, 0.87 * focusSize);
  const bubblesFade = (1 - ease(t, 78.51, 79.34)) * adviceExit;
  bubbleMaterial.uniforms.opacity.value = bubblesFade;
  bubbleRim.uniforms.opacity.value = bubblesFade;
  bubbleInk.opacity = bubblesFade;
  for (const [i, item] of bubbles.entries()) {
    const start = 77.86 + i * 0.11;
    const show = enter(t, start, 0.30);
    const drift = clamp((t - start) / 1.32);
    item.visible = show * bubblesFade > 0;
    place(item, -1.95 + i * 0.95 + drift * 0.54, 5.65 - (i % 2) * 0.56 + drift * 0.46,
      -0.12, show * (0.76 - i * 0.058), -0.08, -0.14, -0.12 + i * 0.085);
  }
  if (commentCard.item.visible) captionBelow(commentCard.item, commentShadow, ['kötü yorumlara takılma'], commentShow * adviceExit, 20);
  if (focusCard.item.visible) captionBelow(focusCard.item, focusShadow, ['kendi işine odaklan'], focusShow * adviceExit, 20);

  phone.visible = phoneShadow.visible = feedShow > 0;
  place(phone, mix(5.3, 2.67, feedShow), 3.28, 0.04, 1.012 * feedShow,
    -0.12, -0.24 + 0.055 * Math.sin((t - 80.18) * 0.68), -0.06);
  layShadow(phoneShadow, phone.position.x, 0, 2.52 * feedShow, 1.04);
  for (const [i, tile] of feed.entries()) {
    const show = enter(t, [80.61, 81.52, 82.55, 83.63][i], 0.39);
    tile.item.visible = show > 0;
    place(tile.item, (1 - show) * 0.34, 2.10 - i * 1.36 - (1 - show) * 0.13, 0.266, show);
  }
  text('akışını kendin kur', 523, 521, { font: 'Rowan', size: 60, fade: feedShow });
  const trace = ease(t, 85.34, 86.78);
  loop.visible = trace > 0;
  place(loop, phone.position.x + 0.27, 3.28, -0.38, 1, -0.05, -0.09, -0.065);
  const travel = trace * loopSegments.length;
  for (const [i, segment] of loopSegments.entries()) segment.visible = i + 1 <= travel;
  const index = Math.min(Math.floor(travel), loopSegments.length - 1);
  const [x0, y0] = loopPoints[index];
  const [x1, y1] = loopPoints[index + 1];
  place(loopHead, mix(x0, x1, travel - index), mix(y0, y1, travel - index), 0.01,
    ease(t, 85.34, 85.53), 0, 0, Math.atan2(y1 - y0, x1 - x0));
}

function positionCamera(t) {
  const pull = ease(t, 19.22, 21.38);
  const enterPaper = ease(t, 22.25, 23.20);
  const robloxFocus = ease(t, 40.31, 41.38) * (1 - ease(t, 45.46, 46.23));
  const studyFrame = ease(t, 55.11, 55.83) * (1 - ease(t, 67.05, 67.35));
  const walkersFrame = ease(t, 69.95, 70.46) * (1 - ease(t, 76.50, 76.88));
  const midFrame = enterPaper * (1 - ease(t, 50.40, 51.20));
  const aimX = 0.22 * Math.sin(t * 0.31 + 0.42) - robloxFocus * 1.16;
  const aimY = mix(2.84, 2.66, enterPaper) - midFrame * 0.58 - studyFrame * 0.52 - walkersFrame * 0.70;
  const orbit = 0.62 * Math.sin(t * 0.23 + 0.31);
  camera.position.set(aimX + orbit, aimY + mix(3.95, 5.47, enterPaper) + studyFrame * 0.7, 22);
  camera.up.set(0, 1, 0);
  camera.lookAt(aimX, aimY, -0.1);
  camera.zoom = 1 - pull * 0.15 * (1 - enterPaper) + robloxFocus * 0.11 + 0.015 * Math.sin(t * 0.35);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

// zaman_bukme: ses yenilendi (ben dili, 2026-12-05); yeni zaman -> eski zaman, kelime çapalarıyla
const ZAMAN_CAPA = [[0.4, 0.4], [0.86, 0.86], [1.14, 1.14], [1.6, 1.6], [2.08, 2.08], [2.26, 2.26], [2.46, 2.46], [2.84, 2.84], [3.02, 3.02], [3.62, 3.62], [4.26, 4.26], [4.5, 4.5], [4.82, 4.82], [5.12, 5.12], [5.3, 5.3], [5.5, 5.5], [5.7, 5.7], [6.36, 6.36], [6.98, 6.98], [7.36, 7.36], [7.58, 7.58], [8.12, 8.12], [8.18, 8.18], [8.5, 8.5], [8.82, 8.82], [9.18, 9.18], [9.7, 9.7], [10.06, 10.06], [10.44, 10.44], [10.82, 10.82], [11.06, 11.06], [11.76, 11.76], [12.14, 12.14], [12.6, 12.6], [13.14, 13.14], [13.34, 13.34], [13.86, 13.86], [14.16, 14.16], [14.8, 14.8], [14.92, 14.92], [15.58, 15.58], [15.78, 15.78], [16.06, 16.06], [16.4, 16.4], [16.84, 16.84], [17.3, 17.3], [17.58, 17.58], [18.0, 18.0], [18.32, 18.32], [18.74, 18.74], [19.22, 19.22], [19.44, 19.44], [19.96, 19.96], [20.54, 20.54], [20.88, 20.88], [21.1, 21.1], [21.38, 21.38], [23.05, 23.49], [23.23, 23.63], [23.65, 24.05], [24.09, 24.61], [24.49, 25.05], [24.69, 25.21], [25.09, 25.65], [25.63, 26.23], [25.83, 26.43], [26.03, 26.63], [26.85, 27.37], [27.27, 27.81], [27.69, 28.21], [28.47, 28.99], [28.63, 29.19], [29.03, 29.57], [29.23, 29.77], [29.65, 30.21], [30.25, 30.83], [30.41, 30.99], [31.09, 31.65], [31.53, 32.11], [31.81, 32.43], [32.39, 33.01], [32.67, 33.35], [32.85, 33.53], [33.01, 33.71], [33.19, 33.89], [33.69, 34.41], [33.77, 34.57], [34.13, 34.83], [34.19, 34.93], [34.61, 35.43], [34.99, 35.77], [35.35, 36.15], [35.81, 36.57], [36.05, 36.83], [36.23, 36.99], [36.67, 37.45], [36.83, 37.57], [37.43, 38.19], [37.51, 38.29], [37.83, 38.63], [37.97, 38.77], [38.39, 39.19], [38.77, 39.55], [39.11, 39.89], [39.53, 40.31], [39.89, 40.63], [40.07, 40.83], [40.59, 41.43], [40.69, 41.45], [41.17, 41.91], [41.37, 42.09], [41.69, 42.41], [42.25, 42.97], [42.37, 43.09], [42.75, 43.45], [43.21, 43.95], [43.55, 44.25], [43.73, 44.47], [44.11, 44.85], [44.55, 45.29], [44.63, 45.35], [44.93, 45.67], [45.53, 46.23], [46.23, 46.91], [47.07, 47.65], [47.35, 47.99], [47.59, 48.19], [48.01, 48.59], [48.61, 49.21], [48.83, 49.43], [49.13, 49.71], [49.97, 50.55], [50.21, 50.79], [50.61, 51.19], [50.91, 51.49], [51.31, 51.89], [51.41, 51.99], [51.65, 52.23], [52.53, 53.11], [52.61, 53.19], [52.81, 53.39], [53.15, 53.73], [53.55, 54.13], [53.81, 54.39], [54.53, 55.11], [54.79, 55.37], [54.93, 55.51], [55.25, 55.83], [55.69, 56.27], [56.13, 56.71], [56.79, 57.37], [57.23, 57.81], [57.47, 58.05], [57.77, 58.35], [57.85, 58.43], [58.07, 58.65], [58.35, 58.93], [58.97, 59.55], [59.35, 59.93], [59.47, 60.05], [59.73, 60.31], [60.39, 60.97], [60.55, 61.13], [60.97, 61.55], [61.49, 62.07], [61.91, 62.49], [62.15, 62.73], [62.51, 63.09], [62.79, 63.37], [63.17, 63.75], [63.43, 64.01], [63.93, 64.51], [64.05, 64.63], [64.43, 65.01], [64.91, 65.49], [65.15, 65.73], [65.57, 66.15], [65.83, 66.41], [66.31, 66.89], [66.77, 67.35], [66.99, 67.57], [67.29, 67.87], [67.59, 68.17], [68.05, 68.63], [68.65, 69.23], [68.85, 69.43], [69.03, 69.61], [69.37, 69.95], [69.63, 70.21], [69.77, 70.35], [70.23, 70.81], [70.71, 71.29], [71.01, 71.59], [71.55, 72.13], [71.83, 72.41], [72.37, 72.95], [72.61, 73.19], [73.05, 73.63], [73.35, 73.93], [73.95, 74.53], [74.23, 74.81], [74.45, 75.03], [74.75, 75.33], [75.01, 75.59], [76.3, 76.88], [76.54, 77.12], [76.7, 77.28], [77.16, 77.74], [77.34, 77.92], [77.7, 78.28], [78.0, 78.58], [78.64, 79.22], [78.84, 79.42], [79.1, 79.68], [79.6, 80.18], [79.9, 80.48], [80.34, 80.92], [80.76, 81.34], [81.04, 81.62], [81.28, 81.86], [81.7, 82.28], [82.06, 82.64], [82.26, 82.84], [82.7, 83.28], [83.1, 83.68], [83.34, 83.92], [83.44, 84.02], [83.76, 84.34], [84.2, 84.78], [84.76, 85.34], [85.24, 85.82], [85.62, 86.2], [86.04, 86.62], [86.2, 86.78], [86.62, 87.2]];
function eskiZaman(t) {
  const c = ZAMAN_CAPA;
  if (t <= c[0][0]) return t + c[0][1] - c[0][0];
  for (let i = 1; i < c.length; i++) if (t <= c[i][0]) return c[i-1][1] + (t - c[i-1][0]) * (c[i][1] - c[i-1][1]) / (c[i][0] - c[i-1][0]);
  const n = c[c.length - 1]; return t + n[1] - n[0];
}
// Tempo pass 2 (2026-12-05): composition-level events on the narration clock (kelimeler-s10.json).
// SHOTS reframe the whole camera (fast ease-out, then hold); PANELS are large cream cards that take
// the free half of the frame. Both read the scene clock `nt`, the 3D chapters keep reading old time.
const CREAM = '#FBF4EA';
const RED = '#C8261E';
const easeOut = p => 1 - (1 - clamp(p)) ** 3;
const easeIn = p => clamp(p) ** 3;
const FRONT = [0, 2.78, 0.38];
const PATH_Y = 2.22;
const SHOTS = [
  { at: 1.14, k: 1.20, p: FRONT },
  { at: 2.46, k: 1.60, p: [0.85, 2.05, 0.5], to: [1060, 600] },
  { at: 3.02 },
  { at: 4.50, k: 1.25, p: [5.2, 3.3, -0.2], to: [1100, 540] },
  { at: 5.50, k: 1.25, p: [-5.2, 3.3, -0.2], to: [820, 540] },
  { at: 6.36 },
  { at: 8.50, k: 1.15, p: [-4.5, 0.5, -6], to: [960, 600] },
  { at: 9.70, k: 1.30, p: FRONT, to: [960, 520] },
  { at: 10.82 },
  { at: 11.76, k: 1.20, p: [-5.6, 1.35, -1], to: [720, 560] },
  { at: 12.60, k: 1.20, p: [5.6, 1.35, -1], to: [1200, 560] },
  { at: 13.86 },
  { at: 14.80, k: 1.40, p: [0, 1.17, -24.2], to: [960, 430] },
  { at: 15.58 },
  { at: 16.06, k: 1.0, p: FRONT, to: [1330, 540] },
  { at: 17.30 },
  { at: 23.23, k: 1.10 },
  { at: 24.09, k: 1.30, p: [-6.15, PATH_Y, 0], to: [1150, 540] },
  { at: 25.83, k: 1.30, p: [-2.05, PATH_Y, 0], to: [760, 540] },
  { at: 28.47, k: 1.30, p: [2.05, PATH_Y, 0], to: [1250, 540] },
  { at: 30.25, k: 1.30, p: [6.15, PATH_Y, 0] },
  { at: 31.09, k: 1.30, p: [-2.05, 1.5, 4], to: [760, 560] },
  { at: 33.69 },
  { at: 35.35, k: 1.30, p: [6.3, 0.9, 0.3], to: [1150, 600] },
  { at: 37.27 },
  { at: 37.97, k: 1.30, p: [6.2, 1.7, -2.4], to: [1150, 540] },
  { at: 39.53 },
  { at: 40.59, k: 1.0, p: [-1.37, PATH_Y, 0], to: [640, 560] },
  { at: 43.73, k: 1.25, p: [-1.37, PATH_Y, 0], to: [640, 580] },
  { at: 45.35 },
  { at: 47.59, k: 1.12, p: [0, 2.4, 0.8], to: [960, 580] },
  { at: 48.61 },
  { at: 52.53, k: 1.15, p: [2.6, 2.5, 0], to: [1150, 540] },
  { at: 53.81 },
  { at: 55.69, k: 1.25, p: [0, 1.8, 0], to: [700, 560] },
  { at: 58.35 },
  { at: 59.60, k: 0.90, o: [-330, 20] },
  { at: 63.43 },
  { at: 64.43, k: 1.20, p: [5.1, 0.4, 0.67], to: [1150, 640] },
  { at: 66.31 },
  { at: 67.59, k: 1.05, p: [0, 2.52, -0.3], to: [620, 540] },
  { at: 69.37 },
  { at: 70.23, k: 1.20, p: [0, 1.4, 0], to: [960, 600] },
  { at: 71.01, k: 1.45, p: [0, 1.6, 2.2], to: [960, 620] },
  { at: 72.37 },
  { at: 73.95, k: 1.15, p: [0, 1.4, 1.5], to: [960, 680] },
  { at: 75.01 },
  { at: 78.00, k: 1.25, p: [-0.65, 2.4, 0], to: [960, 520] },
  { at: 78.64 },
  { at: 80.34, k: 1.15, p: [2.67, 3.28, 0], to: [1200, 540] },
  { at: 81.28, k: 1.45, p: [2.67, 5.38, 0.3], to: [1150, 430] },
  { at: 82.26, k: 1.45, p: [2.67, 2.66, 0.3], to: [1150, 600] },
  { at: 83.34 },
  { at: 85.62, k: 1.12, p: [2.67, 3.28, 0], to: [1100, 540] },
  { at: 86.62 }
];

const PANELS = [
  { at: 7.36, out: 8.50, lines: ['akışta yok'], x: 960, y: 880, size: 100, from: 'd' },
  { at: 16.40, out: 17.30, lines: ['ekranda yok'], x: 560, y: 540, size: 104, from: 'l' },
  { at: 18.32, out: 19.44, lines: ['hayatta kalma', 'yanılgısı'], x: 960, y: 540, size: 104, from: 'u', accent: 1 },
  { at: 20.88, out: 22.30, lines: ['kolay sanıyorsun'], x: 960, y: 880, size: 92, from: 'd' },
  { at: 25.09, out: 25.83, lines: ['sektörün içinde'], x: 540, y: 540, size: 80, from: 'l' },
  { at: 26.85, out: 27.69, lines: ['Lua'], x: 1440, y: 560, size: 130, from: 'r', accent: 0 },
  { at: 29.23, out: 30.07, lines: ['oyun denemeleri'], x: 620, y: 560, size: 84, from: 'l' },
  { at: 32.67, out: 33.69, lines: ['1-2 kişi'], sub: 'biliyor', x: 1400, y: 820, size: 110, from: 'r' },
  { at: 36.23, out: 37.27, lines: ['özensiz iş'], x: 1450, y: 860, size: 100, from: 'r' },
  { at: 38.67, out: 39.53, lines: ['kaliteli iş'], x: 1450, y: 250, size: 100, from: 'u', accent: 0 },
  { at: 41.37, out: 45.35, lines: ['para kazandırıyor'], x: 1340, y: 400, size: 72, from: 'r', strike: 44.93 },
  { at: 42.75, out: 45.35, lines: ['çocuk kategorisi'], x: 1340, y: 640, size: 72, from: 'r', strike: 45.05 },
  { at: 50.61, out: 51.31, lines: ['pratik anlamı ne?'], x: 960, y: 520, size: 110, from: 'd' },
  { at: 56.79, out: 58.35, lines: ['52+'], sub: 'video', x: 1360, y: 500, size: 150, from: 'r', accent: 0 },
  { at: 60.97, out: 61.91, lines: ["3'te 1'i"], sub: '1.000 aboneyi geçmiş', x: 1450, y: 500, size: 120, from: 'r' },
  { at: 62.51, out: 63.43, lines: ['neden-sonuç', 'değil'], x: 1450, y: 520, size: 92, from: 'r' },
  { at: 65.57, out: 66.31, lines: ['hiç denememiş'], x: 1330, y: 400, size: 96, from: 'r' },
  { at: 68.05, out: 69.37, lines: ['araştırma'], x: 1360, y: 400, size: 100, from: 'r' },
  { at: 68.85, out: 69.37, lines: ['emek'], x: 1360, y: 650, size: 120, from: 'r', accent: 0 },
  { at: 72.37, out: 75.92, lines: ['Emek olmadan yemek olmaz.'], x: 960, y: 250, size: 80, from: 'u' },
  { at: 76.30, out: 77.16, lines: ['iki şey daha'], x: 960, y: 520, size: 120, from: 'd' },
  { at: 84.20, out: 85.24, lines: ['onlarla dolsun'], x: 523, y: 770, size: 80, from: 'l' }
];

const neutralShot = { k: 1, o: [0, 0] };
const projected = new THREE.Vector3();

function shotValue(shot) {
  if (!shot) return neutralShot;
  const k = shot.k ?? 1;
  if (!shot.p) return { k, o: shot.o || [0, 0] };
  projected.set(...shot.p).project(camera);
  const px = (projected.x + 1) * WIDTH / 2;
  const py = (1 - projected.y) * HEIGHT / 2;
  const [dx, dy] = shot.to || [WIDTH / 2, HEIGHT / 2];
  return { k, o: [dx - WIDTH / 2 - (px - WIDTH / 2) * k, dy - HEIGHT / 2 - (py - HEIGHT / 2) * k] };
}

// Runs after the base camera: projects the targets with it, then zooms about the centre and pans.
function applyShot(nt) {
  let i = -1;
  for (let j = 0; j < SHOTS.length; j++) if (SHOTS[j].at <= nt) i = j;
  if (i < 0) return;
  const from = shotValue(SHOTS[i - 1]);
  const to = shotValue(SHOTS[i]);
  const p = easeOut((nt - SHOTS[i].at) / 0.34);
  const k = mix(from.k, to.k, p);
  const ox = mix(from.o[0], to.o[0], p);
  const oy = mix(from.o[1], to.o[1], p);
  camera.zoom *= k;
  camera.updateProjectionMatrix();
  const unit = 100 * camera.zoom;
  camera.translateX(-ox / unit);
  camera.translateY(oy / unit);
  camera.updateMatrixWorld();
}

function traceLine(x0, y0, x1, y1, progress, width) {
  if (progress <= 0) return;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(mix(x0, x1, progress), mix(y0, y1, progress));
  ctx.strokeStyle = RED;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawPanel(panel, nt) {
  const arrive = easeOut((nt - panel.at) / 0.32);
  const leave = easeIn((nt - panel.out) / 0.28);
  if (arrive <= 0 || leave >= 1) return;
  const [dx, dy] = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }[panel.from];
  const shift = 150 * (1 - arrive) + 170 * leave;
  const { size, lines, sub } = panel;
  const subSize = Math.max(36, Math.round(size * 0.36));
  ctx.save();
  ctx.translate(panel.x + dx * shift, panel.y + dy * shift);
  const scale = mix(0.94, 1, arrive);
  ctx.scale(scale, scale);
  ctx.globalAlpha = arrive * (1 - leave);
  ctx.font = `700 ${size}px "Rowan"`;
  let width = Math.max(...lines.map(line => ctx.measureText(line).width));
  if (sub) {
    ctx.font = `700 ${subSize}px "Etiket"`;
    width = Math.max(width, ctx.measureText(sub).width);
  }
  const lineHeight = size * 1.08;
  const pad = Math.max(40, size * 0.42);
  const boxW = Math.max(width + pad * 2, 520);
  const boxH = lines.length * lineHeight + (sub ? subSize * 1.5 : 0) + pad * 1.4;
  roundedRect(-boxW / 2, -boxH / 2, boxW, boxH, 26);
  ctx.shadowColor = 'rgba(24,19,19,0.20)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const top = -boxH / 2 + pad * 0.7;
  let y = top + lineHeight / 2;
  ctx.font = `700 ${size}px "Rowan"`;
  for (const [i, line] of lines.entries()) {
    ctx.fillStyle = panel.accent === i ? PURPLE : INK;
    ctx.fillText(line, 0, y + size * 0.04);
    if (panel.strike) {
      const w = ctx.measureText(line).width;
      traceLine(-w / 2 - 14, y + size * 0.10, w / 2 + 14, y - size * 0.06,
        easeOut((nt - panel.strike) / 0.30), Math.max(8, size * 0.11));
    }
    y += lineHeight;
  }
  if (sub) {
    ctx.font = `700 ${subSize}px "Etiket"`;
    ctx.fillStyle = INK;
    ctx.fillText(sub, 0, top + lines.length * lineHeight + subSize * 0.62);
  }
  ctx.restore();
}

function drawPanels(nt) {
  for (const panel of PANELS) drawPanel(panel, nt);
  // 78.00 "takılma": a red strike crosses the bad-comments card.
  if (nt >= 77.99 && nt < 79.8 && commentCard.item.visible) {
    const [x0, y0] = screenPoint(commentCard.item, -1.05, 1.35, cardFaceZ + 0.02);
    const [x1, y1] = screenPoint(commentCard.item, 1.05, -1.35, cardFaceZ + 0.02);
    ctx.save();
    ctx.globalAlpha = 1 - ease(nt, 79.10, 79.50);
    traceLine(x0, y0, x1, y1, easeOut((nt - 78.00) / 0.30), 14);
    ctx.restore();
  }
}


window.seek = function seek(rawTime) {
  const nt = clamp(Number.isFinite(rawTime) ? rawTime : 0, 0, DURATION);
  rawTime = eskiZaman(nt);
  const t = clamp(Number.isFinite(rawTime) ? rawTime : 0, 0, DURATION);
  positionCamera(t);
  applyShot(nt);
  clearColor.copy(inkColor).lerp(paperColor, ease(t, 22.25, 23.20));
  renderer.setClearColor(clearColor, 1);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  opening.visible = t < 23.20;
  pathChapter.visible = t >= 22.25 && t < 46.23;
  advice.visible = t >= 46.23 && t < 50.91;
  practical.visible = t >= 50.55 && t < 55.18;
  study.visible = t >= 55.11 && t < 67.35;
  effort.visible = t >= 67.35 && t < 76.88;
  ending.visible = t >= 76.88;

  if (opening.visible) {
    updateOpening(t);
    drawOpening(t);
  }
  if (pathChapter.visible) {
    updatePath(t);
    drawPath(t);
  }
  if (advice.visible) updateAdvice(t);
  if (practical.visible) updatePractical(t);
  if (study.visible) updateStudy(t);
  if (effort.visible) updateEffort(t);
  if (ending.visible) updateEnding(t);
  drawPanels(nt);
  renderer.render(scene, camera);
};

const turkish = 'ı İ ş ğ ü ö ç İndirilmeyen deneme';
await Promise.all([
  document.fonts.load('700 60px Rowan', turkish),
  document.fonts.load('500 34px Etiket', turkish),
  document.fonts.load('700 36px Etiket', turkish)
]);
window.seek(0);
const tl = gsap.timeline({ paused: true });
tl.to({ v: 0 }, { v: 1, duration: 87.32, ease: 'none', onUpdate() { window.seek(tl.time()); } }, 0);
window.__timelines = { main: tl };
window.__ready = true;

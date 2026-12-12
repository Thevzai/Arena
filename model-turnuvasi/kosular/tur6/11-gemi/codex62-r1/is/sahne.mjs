import * as THREE from './vendor/three.module.min.js';
import { makeAtmosphere } from './atmosfer.mjs';
import { makeShip } from './gemi.mjs';

const cycle = 30;
const tau = Math.PI * 2;
const canvas = document.querySelector('#webgl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const camera = new THREE.PerspectiveCamera(37.5, 1, 0.1, 1000);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffffff, 0.009);
const atmosphere = makeAtmosphere();
const ship = makeShip();
scene.add(ship.root);

const ambient = new THREE.HemisphereLight(0xd7e6ef, 0xa36e50, 1.3);
const fill = new THREE.DirectionalLight(0xffe4cf, 0.62);
fill.position.set(5.5, 7.8, 11.7);
const key = new THREE.DirectionalLight(0xffcf98, 2);
key.target.position.set(0.2, 2.85, 0);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -9.8;
key.shadow.camera.right = 9.8;
key.shadow.camera.top = 7.7;
key.shadow.camera.bottom = -7.7;
key.shadow.camera.near = 16;
key.shadow.camera.far = 46;
key.shadow.bias = -0.00034;
key.shadow.normalBias = 0.026;
key.shadow.radius = 2;
scene.add(ambient, fill, key, key.target);

// Sky zenith, middle, horizon, sun halo; shaded clouds, lit clouds, haze;
// hemisphere sky, hemisphere ground, directional light, camera-side fill.
const dawn = [
  0x364e83, 0x8b789f, 0xf6b490, 0xff9456, 0x696889, 0xf7c8a8,
  0xb49bac, 0xc7d6f1, 0x9c6b66, 0xffbd85, 0xffd7ab,
];
const frames = [
  { at: 0, colors: dawn, sun: [-0.25, 0.075, 0.98], night: 0.06, lamps: 0.24,
    powers: [2.65, 1.36, 0.69], fog: [0.010, 0.0094] },
  { at: 2.45, colors: [0x386bab, 0x7798bd, 0xffcfab, 0xffb676, 0x797b9c, 0xffdfb7,
    0xc0adb3, 0xd3e4fb, 0xa77860, 0xffd4a8, 0xffdfc3], sun: [-0.16, 0.23, 0.92],
    night: 0, lamps: 0.06, powers: [2.75, 1.54, 0.68], fog: [0.0085, 0.0078] },
  { at: 5, colors: [0x2769a9, 0x559bcf, 0xdbeaf0, 0xffedd2, 0x8b9fbe, 0xfff1da,
    0xc3d5e2, 0xd8ecff, 0xab846a, 0xffebcf, 0xffe4cd], sun: [-0.04, 0.65, 0.58],
    night: 0, lamps: 0, powers: [2.64, 1.65, 0.67], fog: [0.0064, 0.0062] },
  { at: 9, colors: [0x225fa1, 0x4d9ad3, 0xd6edf5, 0xfff4dc, 0x819abb, 0xfffaf1,
    0xc9dce8, 0xd7eeff, 0xad8b73, 0xfff4df, 0xffead5], sun: [-0.28, 1.13, 0.48],
    night: 0, lamps: 0, powers: [2.80, 1.72, 0.66], fog: [0.006, 0.0057] },
  { at: 12.2, colors: [0x3268a5, 0x719bc5, 0xf6decb, 0xffc895, 0x929db7, 0xffead1,
    0xd1c6cb, 0xd8e6f5, 0xb48770, 0xffe0ba, 0xffe2ca], sun: [-0.61, 0.57, 0.64],
    night: 0, lamps: 0.03, powers: [2.65, 1.60, 0.68], fog: [0.0074, 0.0074] },
  { at: 15.25, colors: [0x393c75, 0xa2638c, 0xffa679, 0xff7746, 0x745a80, 0xf7a98c,
    0xc2879a, 0xc2c6eb, 0x9c6171, 0xffac74, 0xffc3a2], sun: [-0.92, 0.085, 1],
    night: 0.01, lamps: 0.35, powers: [2.80, 1.30, 0.73], fog: [0.011, 0.0105] },
  { at: 17.05, colors: [0x211e47, 0x66456f, 0xc4798c, 0xff7180, 0x4c425f, 0xab829d,
    0x896886, 0x9fafd9, 0x584266, 0xd9a1b7, 0xd6a2b5], sun: [-1.00, -0.055, 0.23],
    night: 0.39, lamps: 0.68, powers: [1.65, 1.09, 0.70], fog: [0.012, 0.012] },
  { at: 18.5, colors: [0x0b1431, 0x18274a, 0x405073, 0x946785, 0x242e50, 0x778ab1,
    0x434e6d, 0x91b6e8, 0x49466d, 0xbbd6ff, 0x99b1df], sun: [-1.06, -0.28, 0],
    night: 1, lamps: 1, powers: [1.52, 0.98, 0.61], fog: [0.0105, 0.0105] },
  { at: 23, colors: [0x070f24, 0x122443, 0x344b6d, 0x758ab1, 0x192a45, 0x6a8eb6,
    0x374d6a, 0x90b7f0, 0x3a4563, 0xb2d7ff, 0x8cafe2], sun: [-0.80, -0.60, 0],
    night: 1, lamps: 1, powers: [1.46, 0.95, 0.64], fog: [0.010, 0.0107] },
  { at: 27, colors: [0x141835, 0x363657, 0x6b5571, 0xb77882, 0x323956, 0x8d91b4,
    0x5b5773, 0xa4bce2, 0x655272, 0xd1d7f3, 0xaeb3d7], sun: [-0.34, -0.14, 0],
    night: 0.84, lamps: 0.90, powers: [1.57, 1.07, 0.65], fog: [0.011, 0.0111] },
  { at: 30, colors: dawn, sun: [-0.25, 0.075, 0.98], night: 0.06, lamps: 0.24,
    powers: [2.65, 1.36, 0.69], fog: [0.010, 0.0094] },
];
for (const frame of frames) frame.colors = frame.colors.map(hex => new THREE.Color(hex));

const u = atmosphere.uniforms;
const palette = [u.skyTop.value, u.skyMiddle.value, u.horizon.value, u.glowColor.value,
  u.cloudShade.value, u.cloudLight.value, u.cloudHaze.value, ambient.color, ambient.groundColor, key.color, fill.color];
const target = new THREE.Vector3();
const drawingBuffer = new THREE.Vector2();
const moonAzimuth = -0.235;
const moonAltitude = 0.160;
const flightDirection = new THREE.Vector3();
const lerp = THREE.MathUtils.lerp;

function direction(out, azimuth, altitude) {
  const h = Math.cos(altitude);
  return out.set(Math.sin(azimuth) * h, Math.sin(altitude), -Math.cos(azimuth) * h);
}

function lightAt(time, yaw) {
  let segment = 0;
  while (time >= frames[segment + 1].at) segment++;
  const a = frames[segment], b = frames[segment + 1];
  const f = (time - a.at) / (b.at - a.at);
  const t = f * f * (3 - 2 * f);
  for (let i = 0; i < palette.length; i++) palette[i].lerpColors(a.colors[i], b.colors[i], t);
  const sunAzimuth = lerp(a.sun[0], b.sun[0], t);
  const sunAltitude = lerp(a.sun[1], b.sun[1], t);
  const horizontalFit = Math.min(1, camera.aspect / 1.52);
  direction(u.solarDirection.value, lerp(-yaw, sunAzimuth, horizontalFit), sunAltitude);
  direction(u.moonDirection.value, lerp(-yaw, moonAzimuth, horizontalFit), moonAltitude);
  direction(flightDirection, lerp(-yaw, sunAzimuth, horizontalFit), Math.max(0.15, sunAltitude));
  const night = lerp(a.night, b.night, t);
  u.night.value = night;
  u.sunlight.value = lerp(a.sun[2], b.sun[2], t);
  u.sunStrength.value = u.sunlight.value * (1 - night);
  u.keyDirection.value.copy(flightDirection).lerp(u.moonDirection.value, night).normalize();
  key.position.copy(key.target.position).addScaledVector(u.keyDirection.value, 31);
  key.intensity = lerp(a.powers[0], b.powers[0], t);
  ambient.intensity = lerp(a.powers[1], b.powers[1], t);
  fill.intensity = lerp(a.powers[2], b.powers[2], t);
  scene.fog.color.copy(u.cloudHaze.value);
  scene.fog.density = lerp(a.fog[0], b.fog[0], t);
  u.mistFalloff.value = lerp(a.fog[1], b.fog[1], t);
  return lerp(a.lamps, b.lamps, t);
}

let viewportWidth = 0, viewportHeight = 0, viewportRatio = 0;
function fitViewport() {
  const width = Math.max(canvas.clientWidth, 1);
  const height = Math.max(canvas.clientHeight, 1);
  const ratio = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(2600000 / (width * height)));
  if (width === viewportWidth && height === viewportHeight && ratio === viewportRatio) return;
  viewportWidth = width;
  viewportHeight = height;
  viewportRatio = ratio;
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  renderer.getDrawingBufferSize(drawingBuffer);
  atmosphere.resize(drawingBuffer.x, drawingBuffer.y);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.seek = function seek(seconds) {
  const time = seconds % cycle;
  const phase = time * tau / cycle;
  fitViewport();

  const yaw = 0.57 + 0.154 * Math.cos(phase + 0.27) + 0.022 * Math.sin(phase * 2 + 0.56);
  const elevation = 0.101 + 0.044 * Math.sin(phase - 0.28) + 0.012 * Math.sin(phase * 2 + 0.28);
  const distance = Math.max(20.7, 8.10 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect))
    + 0.65 * Math.cos(phase - 0.52);
  target.set(0.79 + 0.20 * Math.sin(phase + 0.8), 3.10 + 0.23 * Math.sin(phase + 0.42), 0.02);
  camera.position.set(Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation), Math.cos(yaw) * Math.cos(elevation))
    .multiplyScalar(distance).add(target);
  camera.lookAt(target);

  ship.pose(phase, lightAt(time, yaw));
  scene.fog.density *= Math.min(1, 38 / distance);
  u.phase.value = phase;
  u.travel.value = time / cycle * 216;
  u.shipPosition.value.copy(ship.root.position);

  atmosphere.render(renderer, camera);
  renderer.clearDepth();
  renderer.render(scene, camera);
};

window.seek(0);
window.__ready = true;

if (new URLSearchParams(window.location.search).get('test') !== '1') {
  const start = performance.now();
  function play(now) {
    window.seek(Math.max(0, now - start) / 1000);
    requestAnimationFrame(play);
  }
  requestAnimationFrame(play);
}

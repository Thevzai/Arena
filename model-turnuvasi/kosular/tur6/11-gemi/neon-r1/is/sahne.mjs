import * as THREE from './vendor/three.module.min.js';
import { TAU } from './prng.mjs';
import {
  createWoodHullTextures,
  createDeckTextures,
  createSailTextures,
  createSternWindowTextures,
  createCloudWispTexture,
  createGlowTexture,
  createMoonTexture,
} from './textures.mjs';
import { createDayState, computeDayState, createSkySystem } from './sky.mjs';
import { createShip } from './ship.mjs';
import { createCloudSystem } from './clouds.mjs';

const canvas = document.getElementById('webgl');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const fog = new THREE.FogExp2(0xe89974, 0.0042);
scene.fog = fog;

const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.4, 950);

// --- Generate All Procedural Textures Deterministically (Seeded PRNG, Zero External Assets) ---
const textures = {
  woodHull: createWoodHullTextures(),
  deck: createDeckTextures(),
  sail: createSailTextures(),
  sternWin: createSternWindowTextures(),
  cloudWispMap: createCloudWispTexture(),
  glowMap: createGlowTexture(),
  moonMap: createMoonTexture(),
};

// --- Lighting Rig ---
// Single shadow-casting directional key light (follows Sun during day/dawn/sunset, Moon during night;
// transitions cleanly at intensity === 0 so there is zero shadow pop and optimal 60fps performance).
const keyLight = new THREE.DirectionalLight(0xffd2a0, 2.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 1024;
keyLight.shadow.mapSize.height = 1024;
keyLight.shadow.camera.near = 6;
keyLight.shadow.camera.far = 90;
keyLight.shadow.camera.left = -19;
keyLight.shadow.camera.right = 19;
keyLight.shadow.camera.top = 19;
keyLight.shadow.camera.bottom = -16;
keyLight.shadow.bias = -0.0008;
keyLight.shadow.normalBias = 0.03;
scene.add(keyLight);
scene.add(keyLight.target);

// Sky/Cloud Bounce Hemisphere Light + Subtle Ambient Fill
const hemiLight = new THREE.HemisphereLight(0xa8d4ff, 0x8a7060, 1.0);
scene.add(hemiLight);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
scene.add(ambientLight);

// --- Build Scene Subsystems ---
const skySystem = createSkySystem(textures);
scene.add(skySystem.group);

const ship = createShip(textures);
scene.add(ship.group);

const cloudSystem = createCloudSystem(textures);
scene.add(cloudSystem.group);

// --- Reusable Per-Frame State (Zero Allocations in seek) ---
const dayState = createDayState();
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
let currentPixelRatio = 1;
let lastRenderedT = 0;

function updateViewportSize() {
  const w = Math.max(1, window.innerWidth || canvas.clientWidth || 1280);
  const h = Math.max(1, window.innerHeight || canvas.clientHeight || 720);
  currentPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(currentPixelRatio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

/**
 * Pure deterministic camera choreography (smooth 30s closed periodic loop).
 */
function updateCamera(u, shipY) {
  const th = TAU * u;
  // Stately 360-degree cinematic orbit starting at front-starboard 3/4 hero angle at t=0
  const angle = -0.82 + th + 0.16 * Math.sin(th);
  const radius = 33.4 + 2.0 * Math.cos(th - 0.8) - 1.0 * Math.sin(2.0 * th);
  const height = 7.0 + 1.8 * Math.sin(th - 0.35) - 0.5 * Math.cos(2.0 * th);

  camPos.set(
    Math.sin(angle) * radius,
    height + shipY * 0.22,
    Math.cos(angle) * radius
  );

  camTarget.set(
    0.45 * Math.sin(th),
    5.25 + shipY * 0.32 + 0.35 * Math.sin(th),
    0.55 + 0.85 * Math.cos(th)
  );

  camera.position.copy(camPos);
  camera.lookAt(camTarget);
}

/**
 * Computes and renders the entire frame strictly from time t (seconds >= 0, loops every 30s).
 * Completely stateless and deterministic: seek(t) produces the exact same image regardless of call order.
 */
window.seek = function seek(t) {
  const safeT = Number.isFinite(t) ? t : 0;
  lastRenderedT = safeT;

  // 1. Time of day, sun/moon directions, sky & cloud palettes
  computeDayState(safeT, dayState);

  // 2. Renderer & fog atmosphere
  renderer.toneMappingExposure = dayState.exposure;
  fog.color.copy(dayState.fogColor);
  fog.density = dayState.fogDensity;

  // 3. Ship motion, billowing sails, fluttering pennants, glowing lanterns & point lights
  ship.update(dayState);
  const shipY = ship.group.position.y;

  // 4. Key directional light (shadow-casting sun or moon) + ambient/hemisphere fill
  keyLight.color.copy(dayState.keyLightColor);
  keyLight.intensity = dayState.keyLightIntensity;
  keyLight.position.copy(dayState.keyLightDir).multiplyScalar(42);
  keyLight.position.y += shipY;
  keyLight.target.position.set(0, 3.0 + shipY, 0);
  keyLight.target.updateMatrixWorld();

  hemiLight.color.copy(dayState.hemiSkyColor);
  hemiLight.groundColor.copy(dayState.hemiGroundColor);
  hemiLight.intensity = dayState.hemiIntensity;

  ambientLight.color.copy(dayState.hemiSkyColor).lerp(dayState.cloudLitColor, 0.35);
  ambientLight.intensity = dayState.ambientIntensity;

  // 5. Smooth cinematic camera
  updateCamera(dayState.u, shipY);

  // 6. Sky dome, moon, stars, shooting stars (centered on camera)
  skySystem.update(dayState, camPos, currentPixelRatio);

  // 7. Multi-layer sea of clouds, sculpted cumulus banks, hull mist, wake, wind motes & sky-birds
  cloudSystem.update(dayState, shipY, currentPixelRatio);

  // 8. Render frame
  renderer.render(scene, camera);
};

// Initial sizing and resize handler
updateViewportSize();
window.addEventListener('resize', () => {
  updateViewportSize();
  window.seek(lastRenderedT);
});

// Determine normal live playback vs deterministic ?test=1 mode
const params = new URLSearchParams(window.location.search);
const isTestMode = params.get('test') === '1';

// Always render initial frame at t = 0 before signaling readiness
window.seek(0);
window.__ready = true;

if (!isTestMode) {
  let startMs = null;
  function animate(nowMs) {
    if (startMs === null) startMs = nowMs;
    const elapsedSeconds = (nowMs - startMs) * 0.001;
    window.seek(elapsedSeconds);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

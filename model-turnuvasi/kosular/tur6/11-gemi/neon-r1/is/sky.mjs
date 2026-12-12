import * as THREE from './vendor/three.module.min.js';
import {
  DAY_DURATION,
  TAU,
  mulberry32,
  wrapDayTime,
  clamp,
  smoothstep,
  sampleCyclicKeyframes,
} from './prng.mjs';

const DEG2RAD = Math.PI / 180;

function hex(v) {
  return new THREE.Color(v);
}

// Cyclic time-of-day keyframes (t = 0 and t = 30 are identical for seamless looping).
const COLOR_KEYS = [
  'skyZenith',
  'skyMid',
  'skyHorizon',
  'skyBelow',
  'sunGlowColor',
  'keyLightColor',
  'hemiSkyColor',
  'hemiGroundColor',
  'fogColor',
  'cloudLitColor',
  'cloudShadowColor',
  'cloudRimColor',
  'sailBacklitColor',
];

const SCALAR_KEYS = [
  'sunLightIntensity',
  'moonLightIntensity',
  'hemiIntensity',
  'ambientIntensity',
  'fogDensity',
  'starAlpha',
  'lanternGlow',
  'exposure',
  'cirrusAlpha',
  'sailBacklitStrength',
];

function makeKeyframes() {
  const kf0 = {
    t: 0.0, // Dawn start: warm low sun, rose-gold horizon, soft twilight zenith
    skyZenith: hex(0x1f2d59),
    skyMid: hex(0x7c5373),
    skyHorizon: hex(0xf9a46c),
    skyBelow: hex(0xd47d62),
    sunGlowColor: hex(0xffb86b),
    keyLightColor: hex(0xffad66),
    hemiSkyColor: hex(0x9a7da8),
    hemiGroundColor: hex(0x8a5146),
    fogColor: hex(0xe89974),
    cloudLitColor: hex(0xffcca3),
    cloudShadowColor: hex(0x5d4a6e),
    cloudRimColor: hex(0xffd699),
    sailBacklitColor: hex(0xff9b52),
    sunLightIntensity: 2.1,
    moonLightIntensity: 0.0,
    hemiIntensity: 0.85,
    ambientIntensity: 0.28,
    fogDensity: 0.0046,
    starAlpha: 0.14,
    lanternGlow: 0.55,
    exposure: 1.08,
    cirrusAlpha: 0.42,
    sailBacklitStrength: 0.30,
  };

  return [
    kf0,
    {
      t: 2.6, // Peak Golden Dawn
      skyZenith: hex(0x2d68a8),
      skyMid: hex(0x7ea5cf),
      skyHorizon: hex(0xffcca0),
      skyBelow: hex(0xd9b19a),
      sunGlowColor: hex(0xffd28a),
      keyLightColor: hex(0xffd093),
      hemiSkyColor: hex(0x9ec0e6),
      hemiGroundColor: hex(0xa8826e),
      fogColor: hex(0xf0c5a6),
      cloudLitColor: hex(0xfff0db),
      cloudShadowColor: hex(0x7b89ad),
      cloudRimColor: hex(0xffe6b8),
      sailBacklitColor: hex(0xffc078),
      sunLightIntensity: 2.75,
      moonLightIntensity: 0.0,
      hemiIntensity: 1.05,
      ambientIntensity: 0.34,
      fogDensity: 0.0038,
      starAlpha: 0.0,
      lanternGlow: 0.16,
      exposure: 1.06,
      cirrusAlpha: 0.38,
      sailBacklitStrength: 0.22,
    },
    {
      t: 5.2, // Full Day morning
      skyZenith: hex(0x1f6fc4),
      skyMid: hex(0x63aef0),
      skyHorizon: hex(0xcde8ff),
      skyBelow: hex(0xbcd9f0),
      sunGlowColor: hex(0xfff4d6),
      keyLightColor: hex(0xfff6e5),
      hemiSkyColor: hex(0xa8d4ff),
      hemiGroundColor: hex(0x9cb3cc),
      fogColor: hex(0xc5e1f8),
      cloudLitColor: hex(0xffffff),
      cloudShadowColor: hex(0x8aa8c9),
      cloudRimColor: hex(0xffffff),
      sailBacklitColor: hex(0xfff4d8),
      sunLightIntensity: 3.15,
      moonLightIntensity: 0.0,
      hemiIntensity: 1.25,
      ambientIntensity: 0.42,
      fogDensity: 0.0031,
      starAlpha: 0.0,
      lanternGlow: 0.0,
      exposure: 1.02,
      cirrusAlpha: 0.32,
      sailBacklitStrength: 0.12,
    },
    {
      t: 9.0, // High Noon: radiant azure sky, crisp white clouds
      skyZenith: hex(0x1461bd),
      skyMid: hex(0x4ea3ef),
      skyHorizon: hex(0xd4eeff),
      skyBelow: hex(0xc4dff4),
      sunGlowColor: hex(0xfff9e6),
      keyLightColor: hex(0xfffaf0),
      hemiSkyColor: hex(0xb4dcff),
      hemiGroundColor: hex(0xa7bdd6),
      fogColor: hex(0xcce6fa),
      cloudLitColor: hex(0xffffff),
      cloudShadowColor: hex(0x88a8cc),
      cloudRimColor: hex(0xffffff),
      sailBacklitColor: hex(0xfff9e6),
      sunLightIntensity: 3.35,
      moonLightIntensity: 0.0,
      hemiIntensity: 1.32,
      ambientIntensity: 0.45,
      fogDensity: 0.0029,
      starAlpha: 0.0,
      lanternGlow: 0.0,
      exposure: 1.00,
      cirrusAlpha: 0.30,
      sailBacklitStrength: 0.10,
    },
    {
      t: 12.8, // Late Afternoon: warming golden light
      skyZenith: hex(0x215ea8),
      skyMid: hex(0x6d99cc),
      skyHorizon: hex(0xf6d5b2),
      skyBelow: hex(0xd8ba9e),
      sunGlowColor: hex(0xffd699),
      keyLightColor: hex(0xffdfb0),
      hemiSkyColor: hex(0x9fc0e0),
      hemiGroundColor: hex(0xa38b78),
      fogColor: hex(0xe8c9ad),
      cloudLitColor: hex(0xfff1dc),
      cloudShadowColor: hex(0x828da8),
      cloudRimColor: hex(0xffe4ba),
      sailBacklitColor: hex(0xffcb85),
      sunLightIntensity: 2.9,
      moonLightIntensity: 0.0,
      hemiIntensity: 1.12,
      ambientIntensity: 0.36,
      fogDensity: 0.0034,
      starAlpha: 0.0,
      lanternGlow: 0.04,
      exposure: 1.03,
      cirrusAlpha: 0.36,
      sailBacklitStrength: 0.18,
    },
    {
      t: 15.2, // Sunset begins: blazing tangerine, coral & magenta-violet
      skyZenith: hex(0x2a245c),
      skyMid: hex(0x9a496f),
      skyHorizon: hex(0xff8e53),
      skyBelow: hex(0xc75c55),
      sunGlowColor: hex(0xff8a3d),
      keyLightColor: hex(0xff944d),
      hemiSkyColor: hex(0xb86e8a),
      hemiGroundColor: hex(0x7c414d),
      fogColor: hex(0xe07b5c),
      cloudLitColor: hex(0xffb47d),
      cloudShadowColor: hex(0x4c365e),
      cloudRimColor: hex(0xffbe6b),
      sailBacklitColor: hex(0xff7f3b),
      sunLightIntensity: 2.45,
      moonLightIntensity: 0.0,
      hemiIntensity: 0.88,
      ambientIntensity: 0.28,
      fogDensity: 0.0044,
      starAlpha: 0.05,
      lanternGlow: 0.34,
      exposure: 1.08,
      cirrusAlpha: 0.48,
      sailBacklitStrength: 0.36,
    },
    {
      t: 16.9, // Peak Sunset: fiery crimson-amber horizon, deep purple zenith, long shadows
      skyZenith: hex(0x161640),
      skyMid: hex(0x6d305f),
      skyHorizon: hex(0xff6b4a),
      skyBelow: hex(0x8f3a4e),
      sunGlowColor: hex(0xff6536),
      keyLightColor: hex(0xff7642),
      hemiSkyColor: hex(0x8a4e7a),
      hemiGroundColor: hex(0x4e2940),
      fogColor: hex(0xb95354),
      cloudLitColor: hex(0xff9266),
      cloudShadowColor: hex(0x31234a),
      cloudRimColor: hex(0xffaa63),
      sailBacklitColor: hex(0xff6733),
      sunLightIntensity: 1.65,
      moonLightIntensity: 0.0,
      hemiIntensity: 0.68,
      ambientIntensity: 0.22,
      fogDensity: 0.0050,
      starAlpha: 0.28,
      lanternGlow: 0.74,
      exposure: 1.12,
      cirrusAlpha: 0.46,
      sailBacklitStrength: 0.42,
    },
    {
      t: 17.9, // Dusk handoff: sun drops to 0 cleanly before moonlight rises
      skyZenith: hex(0x0b102c),
      skyMid: hex(0x28204c),
      skyHorizon: hex(0x743c5c),
      skyBelow: hex(0x3a2442),
      sunGlowColor: hex(0xd45a4a),
      keyLightColor: hex(0x8ba8d8),
      hemiSkyColor: hex(0x464878),
      hemiGroundColor: hex(0x23203d),
      fogColor: hex(0x473052),
      cloudLitColor: hex(0x877399),
      cloudShadowColor: hex(0x1b1936),
      cloudRimColor: hex(0xc48b9c),
      sailBacklitColor: hex(0x7888b8),
      sunLightIntensity: 0.0,
      moonLightIntensity: 0.0,
      hemiIntensity: 0.50,
      ambientIntensity: 0.20,
      fogDensity: 0.0052,
      starAlpha: 0.68,
      lanternGlow: 0.94,
      exposure: 1.16,
      cirrusAlpha: 0.28,
      sailBacklitStrength: 0.08,
    },
    {
      t: 19.6, // Early Night: moonlight rising, stars bright, lanterns glowing warm
      skyZenith: hex(0x050919),
      skyMid: hex(0x0e1a3a),
      skyHorizon: hex(0x203259),
      skyBelow: hex(0x101a33),
      sunGlowColor: hex(0x526a9c),
      keyLightColor: hex(0x9bc0f5),
      hemiSkyColor: hex(0x3c588c),
      hemiGroundColor: hex(0x18223d),
      fogColor: hex(0x1a2a4a),
      cloudLitColor: hex(0x8eaad4),
      cloudShadowColor: hex(0x131d36),
      cloudRimColor: hex(0xcce0ff),
      sailBacklitColor: hex(0x7da4db),
      sunLightIntensity: 0.0,
      moonLightIntensity: 1.15,
      hemiIntensity: 0.56,
      ambientIntensity: 0.24,
      fogDensity: 0.0046,
      starAlpha: 0.95,
      lanternGlow: 1.0,
      exposure: 1.18,
      cirrusAlpha: 0.20,
      sailBacklitStrength: 0.14,
    },
    {
      t: 22.8, // Deep Midnight: peak silver moonlight, rich stars & Milky Way, warm lanterns
      skyZenith: hex(0x030714),
      skyMid: hex(0x0b1736),
      skyHorizon: hex(0x1c3057),
      skyBelow: hex(0x0d1730),
      sunGlowColor: hex(0x466399),
      keyLightColor: hex(0xa8cbff),
      hemiSkyColor: hex(0x44649c),
      hemiGroundColor: hex(0x172440),
      fogColor: hex(0x172848),
      cloudLitColor: hex(0x9dbbe6),
      cloudShadowColor: hex(0x121c36),
      cloudRimColor: hex(0xdbeaff),
      sailBacklitColor: hex(0x8eb4eb),
      sunLightIntensity: 0.0,
      moonLightIntensity: 1.38,
      hemiIntensity: 0.62,
      ambientIntensity: 0.26,
      fogDensity: 0.0044,
      starAlpha: 1.0,
      lanternGlow: 1.0,
      exposure: 1.20,
      cirrusAlpha: 0.22,
      sailBacklitStrength: 0.16,
    },
    {
      t: 26.6, // Late Night: moon descending, first subtle hint of pre-dawn
      skyZenith: hex(0x060a1d),
      skyMid: hex(0x142042),
      skyHorizon: hex(0x2c365c),
      skyBelow: hex(0x151e38),
      sunGlowColor: hex(0x7c5a7e),
      keyLightColor: hex(0x9bb8e8),
      hemiSkyColor: hex(0x425688),
      hemiGroundColor: hex(0x1c233c),
      fogColor: hex(0x243052),
      cloudLitColor: hex(0x8aa0c9),
      cloudShadowColor: hex(0x17203a),
      cloudRimColor: hex(0xc9d7f5),
      sailBacklitColor: hex(0x889cc9),
      sunLightIntensity: 0.0,
      moonLightIntensity: 0.92,
      hemiIntensity: 0.54,
      ambientIntensity: 0.23,
      fogDensity: 0.0048,
      starAlpha: 0.88,
      lanternGlow: 1.0,
      exposure: 1.17,
      cirrusAlpha: 0.24,
      sailBacklitStrength: 0.12,
    },
    {
      t: 28.35, // Pre-dawn handoff: moon reaches 0 cleanly before rising dawn sun takes over
      skyZenith: hex(0x111738),
      skyMid: hex(0x3f2e59),
      skyHorizon: hex(0xa85966),
      skyBelow: hex(0x63364c),
      sunGlowColor: hex(0xf08560),
      keyLightColor: hex(0xff9a62),
      hemiSkyColor: hex(0x695985),
      hemiGroundColor: hex(0x472d3d),
      fogColor: hex(0x854d5e),
      cloudLitColor: hex(0xc78986),
      cloudShadowColor: hex(0x2c2445),
      cloudRimColor: hex(0xf5a984),
      sailBacklitColor: hex(0xe8865c),
      sunLightIntensity: 0.0,
      moonLightIntensity: 0.0,
      hemiIntensity: 0.62,
      ambientIntensity: 0.23,
      fogDensity: 0.0050,
      starAlpha: 0.45,
      lanternGlow: 0.84,
      exposure: 1.14,
      cirrusAlpha: 0.34,
      sailBacklitStrength: 0.18,
    },
    {
      ...kf0,
      t: DAY_DURATION,
      skyZenith: kf0.skyZenith.clone(),
      skyMid: kf0.skyMid.clone(),
      skyHorizon: kf0.skyHorizon.clone(),
      skyBelow: kf0.skyBelow.clone(),
      sunGlowColor: kf0.sunGlowColor.clone(),
      keyLightColor: kf0.keyLightColor.clone(),
      hemiSkyColor: kf0.hemiSkyColor.clone(),
      hemiGroundColor: kf0.hemiGroundColor.clone(),
      fogColor: kf0.fogColor.clone(),
      cloudLitColor: kf0.cloudLitColor.clone(),
      cloudShadowColor: kf0.cloudShadowColor.clone(),
      cloudRimColor: kf0.cloudRimColor.clone(),
      sailBacklitColor: kf0.sailBacklitColor.clone(),
    },
  ];
}

const KEYFRAMES = makeKeyframes();

function dirFromElevAz(elevDeg, azDeg, outVec) {
  const elev = elevDeg * DEG2RAD;
  const az = azDeg * DEG2RAD;
  const ce = Math.cos(elev);
  outVec.set(ce * Math.sin(az), Math.sin(elev), ce * Math.cos(az)).normalize();
  return outVec;
}

/**
 * Create a reusable dayState object (zero per-frame allocations).
 */
export function createDayState() {
  const s = {
    cycleT: 0,
    u: 0,
    sunDir: new THREE.Vector3(),
    moonDir: new THREE.Vector3(),
    keyLightDir: new THREE.Vector3(),
    keyLightIntensity: 0,
    isMoonKey: false,
    sunElevDeg: 0,
    moonElevDeg: 0,
  };
  for (const k of COLOR_KEYS) s[k] = new THREE.Color();
  for (const k of SCALAR_KEYS) s[k] = 0;
  return s;
}

/**
 * Pure deterministic function computing full sky, sun, moon, and lighting state from time t.
 */
export function computeDayState(t, outState) {
  const cycleT = wrapDayTime(t);
  const u = cycleT / DAY_DURATION;
  outState.cycleT = cycleT;
  outState.u = u;

  sampleCyclicKeyframes(KEYFRAMES, cycleT, outState, COLOR_KEYS, SCALAR_KEYS);

  // Smooth periodic sun orbital arc
  const sPhase = u - 0.035;
  const sunElevDeg =
    10.5 +
    41.5 * Math.sin(TAU * sPhase) -
    4.5 * Math.sin(TAU * 2.0 * sPhase);
  const sunAzDeg = 158.0 - 360.0 * u;
  outState.sunElevDeg = sunElevDeg;
  dirFromElevAz(sunElevDeg, sunAzDeg, outState.sunDir);

  // Smooth periodic moon orbital arc (stays visible in upper sky across night t=19..26.5s)
  const moonElevDeg = -8.0 + 23.0 * Math.sin(TAU * (u - 0.52));
  const moonAzDeg = 360.0 * u - 216.0;
  outState.moonElevDeg = moonElevDeg;
  dirFromElevAz(moonElevDeg, moonAzDeg, outState.moonDir);

  // Single shadow-casting key light switches cleanly when intensity === 0 (at t=17.9 and t=28.35)
  if (outState.moonLightIntensity > outState.sunLightIntensity) {
    outState.isMoonKey = true;
    outState.keyLightDir.copy(outState.moonDir);
    outState.keyLightIntensity = outState.moonLightIntensity;
  } else {
    outState.isMoonKey = false;
    outState.keyLightDir.copy(outState.sunDir);
    outState.keyLightIntensity = outState.sunLightIntensity;
  }
  // Clamp minimum light elevation slightly above horizon so shadows stay clean & continuous
  if (outState.keyLightDir.y < 0.07) {
    outState.keyLightDir.y = 0.07;
    outState.keyLightDir.normalize();
  }

  return outState;
}

const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uZenithColor;
uniform vec3 uMidColor;
uniform vec3 uHorizonColor;
uniform vec3 uBelowColor;
uniform vec3 uFogColor;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunGlowColor;
uniform float uSunVis;
uniform float uMoonVis;
uniform float uStarAlpha;
uniform float uCirrusAlpha;
uniform float uCycleU;

varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Tileable value noise with integer period for exact 30s looping
float tileNoise(vec2 p, vec2 period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 i00 = mod(i, period);
  vec2 i10 = mod(i + vec2(1.0, 0.0), period);
  vec2 i01 = mod(i + vec2(0.0, 1.0), period);
  vec2 i11 = mod(i + vec2(1.0, 1.0), period);
  float a = hash21(i00);
  float b = hash21(i10);
  float c = hash21(i01);
  float d = hash21(i11);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float tileFbm(vec2 uv, vec2 basePeriod) {
  float val = 0.0;
  float amp = 0.5;
  vec2 p = basePeriod;
  for (int i = 0; i < 4; i++) {
    val += amp * tileNoise(uv * p, p);
    p *= 2.0;
    amp *= 0.5;
  }
  return val;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = dir.y;

  // Multi-stop vertical atmosphere gradient
  vec3 skyCol;
  if (h >= 0.0) {
    float midT = smoothstep(0.0, 0.26, h);
    float zenT = smoothstep(0.18, 0.82, h);
    skyCol = mix(uHorizonColor, uMidColor, midT);
    skyCol = mix(skyCol, uZenithColor, zenT);
  } else {
    float lowT = smoothstep(0.0, -0.35, h);
    skyCol = mix(uHorizonColor, uBelowColor, lowT);
  }

  // Warm atmospheric horizon belt boosted toward sun azimuth
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  float horizonBand = exp(-abs(h) * 6.5);
  float sunAzGlow = pow(sunDot, 2.6) * horizonBand;
  skyCol += uSunGlowColor * sunAzGlow * (0.42 * uSunVis + 0.16);

  // Mie scattering aura + crisp glowing sun disc
  float mieWide = pow(sunDot, 8.0) * 0.34;
  float mieTight = pow(sunDot, 72.0) * 0.72;
  float sunDisc = smoothstep(0.9986, 0.99945, dot(dir, normalize(uSunDir)));
  float aboveH = smoothstep(-0.04, 0.03, h);
  skyCol += uSunGlowColor * (mieWide + mieTight) * uSunVis * aboveH;
  skyCol += mix(uSunGlowColor, vec3(1.0, 0.99, 0.94), 0.72) * sunDisc * 2.4 * uSunVis * aboveH;

  // Cool silver atmospheric moon halo
  float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
  float moonHalo = pow(moonDot, 14.0) * 0.24 + pow(moonDot, 90.0) * 0.45;
  skyCol += vec3(0.62, 0.78, 1.0) * moonHalo * uMoonVis * aboveH;

  // Subtle Milky Way luminous band across the night sky
  if (uStarAlpha > 0.01 && h > 0.0) {
    // Tilt vector defines galactic plane
    vec3 galNormal = normalize(vec3(0.45, 0.55, -0.70));
    float galDist = abs(dot(dir, galNormal));
    float band = exp(-galDist * galDist * 16.0);
    vec2 gUv = vec2(atan(dir.z, dir.x) / 6.2831853 + 0.5, asin(clamp(dir.y, -1.0, 1.0)) / 3.1415926 + 0.5);
    float dust = tileFbm(gUv * vec2(3.0, 2.0), vec2(12.0, 8.0));
    float mw = band * smoothstep(0.32, 0.78, dust) * smoothstep(0.04, 0.30, h);
    skyCol += vec3(0.20, 0.28, 0.48) * mw * uStarAlpha * 0.65;
  }

  // High-altitude wispy cirrus clouds scrolling smoothly with exact 30s periodicity
  if (h > 0.03 && uCirrusAlpha > 0.01) {
    vec2 skyPlane = dir.xz / (h + 0.22);
    // Tile cleanly every 4.0 units; scroll exactly 1.0 period in 30s
    vec2 cUv = skyPlane * 0.22 + vec2(0.0, uCycleU * 1.0);
    float n1 = tileFbm(cUv, vec2(6.0, 6.0));
    float n2 = tileFbm(cUv * vec2(1.0, 2.0) + vec2(0.35, 0.12), vec2(8.0, 12.0));
    float wisps = smoothstep(0.50, 0.80, n1 * 0.65 + n2 * 0.35);
    float elevFade = smoothstep(0.03, 0.20, h) * smoothstep(0.95, 0.32, h);
    vec3 cirrusCol = mix(uHorizonColor, vec3(1.0, 0.97, 0.94), 0.45);
    cirrusCol = mix(cirrusCol, uSunGlowColor * 1.25, pow(sunDot, 3.0) * 0.55 * uSunVis);
    cirrusCol = mix(cirrusCol, vec3(0.55, 0.68, 0.90), uStarAlpha * 0.75);
    skyCol = mix(skyCol, cirrusCol, wisps * elevFade * uCirrusAlpha);
  }

  // Seamless blend right near the horizon into exact scene fog color so distant clouds melt cleanly
  float fogBelt = exp(-abs(h - 0.005) * 14.0) * 0.58;
  skyCol = mix(skyCol, uFogColor, fogBelt);

  gl_FragColor = vec4(skyCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const STAR_VERTEX_SHADER = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute float aFreq;
attribute vec3 aColor;

uniform float uCycleU;
uniform float uStarAlpha;
uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  // Exact periodic twinkling (aFreq is an integer)
  float twinkle = 0.68 + 0.32 * sin(6.2831853 * aFreq * uCycleU + aPhase);
  float elev = normalize(position).y;
  float horizonExt = smoothstep(0.03, 0.26, elev);
  vAlpha = uStarAlpha * twinkle * horizonExt;
  vColor = aColor;
  gl_PointSize = aSize * uPixelRatio * (0.85 + 0.25 * twinkle);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  // Crisp bright core + soft diffraction halo
  float core = exp(-r2 * 7.5);
  float halo = exp(-r2 * 2.4) * 0.42;
  float a = clamp(core + halo, 0.0, 1.0) * vAlpha;
  gl_FragColor = vec4(vColor * (1.0 + core * 0.65), a);
}
`;

/**
 * Builds the procedural sky dome, 3D textured moon + halo, twinkling starfield, and shooting stars.
 */
export function createSkySystem(textures) {
  const group = new THREE.Group();
  group.name = 'SkySystem';

  // 1. Sky Dome
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color() },
    uMidColor: { value: new THREE.Color() },
    uHorizonColor: { value: new THREE.Color() },
    uBelowColor: { value: new THREE.Color() },
    uFogColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
    uSunGlowColor: { value: new THREE.Color() },
    uSunVis: { value: 1.0 },
    uMoonVis: { value: 0.0 },
    uStarAlpha: { value: 0.0 },
    uCirrusAlpha: { value: 0.35 },
    uCycleU: { value: 0.0 },
  };

  const skyGeo = new THREE.SphereGeometry(460, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -100;
  group.add(skyDome);

  // 2. 3D Textured Luminous Moon + Halo Sprite
  const moonGroup = new THREE.Group();
  const moonMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: textures.moonMap },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      void main() {
        if (uOpacity <= 0.005) discard;
        vec3 tex = texture2D(uMap, vUv).rgb;
        // Soft limb brightening & gentle gibbous shading so it feels genuinely spherical
        float ndotv = clamp(vNormalV.z, 0.0, 1.0);
        float gibbous = smoothstep(-0.35, 0.45, vNormalV.x * 0.45 + vNormalV.y * 0.25 + ndotv * 0.85);
        vec3 lit = tex * mix(vec3(0.42, 0.52, 0.72), vec3(1.18, 1.22, 1.32), gibbous);
        lit += vec3(0.18, 0.24, 0.36) * pow(1.0 - ndotv, 2.0);
        gl_FragColor = vec4(lit, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(14.5, 28, 20), moonMat);
  moonGroup.add(moonMesh);

  const moonGlowMat = new THREE.SpriteMaterial({
    map: textures.glowMap,
    color: new THREE.Color(0x9ec4ff),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const moonGlow = new THREE.Sprite(moonGlowMat);
  moonGlow.scale.set(92, 92, 1);
  moonGroup.add(moonGlow);
  moonGroup.renderOrder = -85;
  group.add(moonGroup);

  // 3. Procedural Twinkling Starfield
  const starCount = 1750;
  const rand = mulberry32(9001);
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const phases = new Float32Array(starCount);
  const freqs = new Float32Array(starCount);

  const starPalette = [
    new THREE.Color(0xcad8ff), // blue-white
    new THREE.Color(0xeef3ff), // pure white
    new THREE.Color(0xfff5dc), // warm ivory
    new THREE.Color(0xffdcb8), // subtle amber giant
    new THREE.Color(0xb6d0ff), // pale sapphire
  ];

  for (let i = 0; i < starCount; i++) {
    // Uniform hemisphere above y = 0.02
    const u = rand();
    const v = rand();
    const theta = u * TAU;
    const sinPhi = 0.02 + v * 0.98; // y component
    const cosPhi = Math.sqrt(Math.max(0, 1.0 - sinPhi * sinPhi));
    const r = 425.0;

    positions[i * 3] = r * cosPhi * Math.cos(theta);
    positions[i * 3 + 1] = r * sinPhi;
    positions[i * 3 + 2] = r * cosPhi * Math.sin(theta);

    // Power-law size: mostly crisp pinpoint stars + a few standout bright beacons
    const mag = Math.pow(rand(), 4.2);
    sizes[i] = 1.6 + mag * 4.4;
    phases[i] = rand() * TAU;
    // Integer frequency for exact 30s loop
    freqs[i] = 2 + Math.floor(rand() * 6);

    const col = starPalette[Math.floor(rand() * starPalette.length)];
    const bright = 0.72 + mag * 0.55;
    colors[i * 3] = col.r * bright;
    colors[i * 3 + 1] = col.g * bright;
    colors[i * 3 + 2] = col.b * bright;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  starGeo.setAttribute('aFreq', new THREE.BufferAttribute(freqs, 1));

  const starUniforms = {
    uCycleU: { value: 0 },
    uStarAlpha: { value: 0 },
    uPixelRatio: { value: 1 },
  };

  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.renderOrder = -90;
  group.add(starPoints);

  // 4. Two delicate deterministic shooting stars during deep night (t in [20.5..25.5])
  const meteors = [
    {
      tStart: 20.8,
      duration: 1.05,
      start: new THREE.Vector3(240, 145, 290),
      dir: new THREE.Vector3(-0.78, -0.42, 0.46).normalize(),
      speed: 130,
      length: 34,
    },
    {
      tStart: 24.4,
      duration: 0.95,
      start: new THREE.Vector3(-120, 170, 340),
      dir: new THREE.Vector3(0.82, -0.45, -0.35).normalize(),
      speed: 140,
      length: 30,
    },
  ];

  const meteorMeshes = meteors.map((m) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(6);
    const alpha = new Float32Array([0.0, 1.0]);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          if (uOpacity <= 0.005) discard;
          gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), vAlpha * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = -80;
    group.add(line);
    return { cfg: m, line, geo, mat };
  });

  const tmpPos = new THREE.Vector3();
  const tmpTail = new THREE.Vector3();

  function update(dayState, cameraPos, pixelRatio) {
    // Keep sky centered on camera so dome feels infinitely distant
    group.position.copy(cameraPos);

    skyUniforms.uZenithColor.value.copy(dayState.skyZenith);
    skyUniforms.uMidColor.value.copy(dayState.skyMid);
    skyUniforms.uHorizonColor.value.copy(dayState.skyHorizon);
    skyUniforms.uBelowColor.value.copy(dayState.skyBelow);
    skyUniforms.uFogColor.value.copy(dayState.fogColor);
    skyUniforms.uSunDir.value.copy(dayState.sunDir);
    skyUniforms.uMoonDir.value.copy(dayState.moonDir);
    skyUniforms.uSunGlowColor.value.copy(dayState.sunGlowColor);

    const sunVis = smoothstep(-7.5, 4.0, dayState.sunElevDeg);
    const moonVis = smoothstep(-3.0, 6.0, dayState.moonElevDeg) * smoothstep(0.05, 0.55, dayState.starAlpha + 0.15);
    skyUniforms.uSunVis.value = sunVis;
    skyUniforms.uMoonVis.value = moonVis;
    skyUniforms.uStarAlpha.value = dayState.starAlpha;
    skyUniforms.uCirrusAlpha.value = dayState.cirrusAlpha;
    skyUniforms.uCycleU.value = dayState.u;

    // Position and fade Moon
    moonGroup.position.copy(dayState.moonDir).multiplyScalar(385);
    moonGroup.visible = moonVis > 0.005;
    moonMat.uniforms.uOpacity.value = clamp(moonVis * 1.1, 0, 1);
    moonGlowMat.opacity = clamp(moonVis * 0.58, 0, 0.65);

    // Stars
    starUniforms.uCycleU.value = dayState.u;
    starUniforms.uStarAlpha.value = dayState.starAlpha;
    starUniforms.uPixelRatio.value = pixelRatio;
    starPoints.visible = dayState.starAlpha > 0.005;

    // Shooting stars
    const ct = dayState.cycleT;
    for (let i = 0; i < meteorMeshes.length; i++) {
      const m = meteorMeshes[i];
      const local = (ct - m.cfg.tStart) / m.cfg.duration;
      if (local > 0 && local < 1 && dayState.starAlpha > 0.5) {
        m.line.visible = true;
        const env = Math.sin(local * Math.PI);
        m.mat.uniforms.uOpacity.value = env * dayState.starAlpha * 0.9;
        tmpPos.copy(m.cfg.start).addScaledVector(m.cfg.dir, local * m.cfg.speed);
        tmpTail.copy(tmpPos).addScaledVector(m.cfg.dir, -m.cfg.length * (0.4 + 0.6 * env));
        const arr = m.geo.attributes.position.array;
        arr[0] = tmpTail.x; arr[1] = tmpTail.y; arr[2] = tmpTail.z;
        arr[3] = tmpPos.x;  arr[4] = tmpPos.y;  arr[5] = tmpPos.z;
        m.geo.attributes.position.needsUpdate = true;
      } else {
        m.line.visible = false;
      }
    }
  }

  return { group, update };
}

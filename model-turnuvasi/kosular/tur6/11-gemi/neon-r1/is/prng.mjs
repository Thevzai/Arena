// Deterministic PRNG, periodic math helpers, and seeded noise.

export const DAY_DURATION = 30.0;
export const TAU = Math.PI * 2.0;

/**
 * Seeded Mulberry32 PRNG returning deterministic floats in [0, 1).
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function fract(x) {
  return x - Math.floor(x);
}

/**
 * Wrap any non-negative (or negative) time t into [0, DAY_DURATION).
 */
export function wrapDayTime(t) {
  const m = t % DAY_DURATION;
  return m < 0 ? m + DAY_DURATION : m;
}

/**
 * Deterministic 2D hash in [0, 1) for integer grid coordinates.
 */
export function hash2(ix, iy, seed = 1337) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Periodic tileable 2D value noise with period (px, py).
 */
export function tileableNoise2D(x, y, px, py, seed = 1337) {
  const gx = ((x % px) + px) % px;
  const gy = ((y % py) + py) % py;
  const ix0 = Math.floor(gx);
  const iy0 = Math.floor(gy);
  const ix1 = (ix0 + 1) % px;
  const iy1 = (iy0 + 1) % py;
  const fx = gx - ix0;
  const fy = gy - iy0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const v00 = hash2(ix0, iy0, seed);
  const v10 = hash2(ix1, iy0, seed);
  const v01 = hash2(ix0, iy1, seed);
  const v11 = hash2(ix1, iy1, seed);

  return lerp(lerp(v00, v10, ux), lerp(v01, v11, ux), uy);
}

/**
 * Tileable 2D fBm noise in [0, 1].
 */
export function tileableFbm2D(u, v, basePeriod = 4, octaves = 4, seed = 1337) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileableNoise2D(u * p, v * p, p, p, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

/**
 * Cyclic keyframe interpolation over [0, DAY_DURATION].
 * Keyframes must be sorted by `t` with first at t=0 and last at t=DAY_DURATION.
 */
export function sampleCyclicKeyframes(keyframes, cycleT, outObj, colorKeys, scalarKeys) {
  let idx = 0;
  const n = keyframes.length;
  for (let i = 0; i < n - 1; i++) {
    if (cycleT >= keyframes[i].t && cycleT <= keyframes[i + 1].t) {
      idx = i;
      break;
    }
  }
  const k0 = keyframes[idx];
  const k1 = keyframes[idx + 1];
  const span = Math.max(1e-6, k1.t - k0.t);
  const alpha = smootherstep(0, 1, (cycleT - k0.t) / span);

  for (let i = 0; i < colorKeys.length; i++) {
    const key = colorKeys[i];
    outObj[key].copy(k0[key]).lerp(k1[key], alpha);
  }
  for (let i = 0; i < scalarKeys.length; i++) {
    const key = scalarKeys[i];
    outObj[key] = lerp(k0[key], k1[key], alpha);
  }
  return outObj;
}

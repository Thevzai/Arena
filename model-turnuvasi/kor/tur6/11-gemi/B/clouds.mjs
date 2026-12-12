import * as THREE from './vendor/three.module.min.js';
import { TAU, mulberry32, clamp, lerp, fract, smoothstep } from './prng.mjs';

const Z_SPAN = 360.0;
const Z_HALF = Z_SPAN * 0.5;

/**
 * Helper to merge simple non-indexed geometries (position, normal, localHeight attribute) for 3D cloud clusters.
 */
function buildSculptedCloudGeometry(seed) {
  const rand = mulberry32(seed);
  // 7 overlapping puffed lobes forming a classic fluffy cumulus cluster with flatter underside
  const lobes = [
    { x: 0.0,   y: 0.12,  z: 0.0,   rx: 1.05, ry: 0.72, rz: 0.95 },
    { x: -0.78, y: -0.06, z: 0.16,  rx: 0.78, ry: 0.56, rz: 0.76 },
    { x: 0.80,  y: -0.02, z: -0.14, rx: 0.82, ry: 0.58, rz: 0.78 },
    { x: -0.28, y: 0.28,  z: -0.58, rx: 0.72, ry: 0.62, rz: 0.72 },
    { x: 0.34,  y: 0.24,  z: 0.56,  rx: 0.74, ry: 0.58, rz: 0.72 },
    { x: -1.18, y: -0.18, z: -0.22, rx: 0.56, ry: 0.42, rz: 0.56 },
    { x: 1.18,  y: -0.16, z: 0.26,  rx: 0.58, ry: 0.44, rz: 0.58 },
  ];

  const baseSphere = new THREE.IcosahedronGeometry(1.0, 1);
  const nonIdx = baseSphere.index ? baseSphere.toNonIndexed() : baseSphere;
  const vPerLobe = nonIdx.attributes.position.count;
  const srcPos = nonIdx.attributes.position.array;

  const totalVerts = vPerLobe * lobes.length;
  const outPos = new Float32Array(totalVerts * 3);
  const outNorm = new Float32Array(totalVerts * 3);
  const outH = new Float32Array(totalVerts);

  let minY = 999, maxY = -999;

  for (let l = 0; l < lobes.length; l++) {
    const lb = lobes[l];
    const pOff = rand() * TAU;
    for (let i = 0; i < vPerLobe; i++) {
      const sx = srcPos[i * 3];
      const sy = srcPos[i * 3 + 1];
      const sz = srcPos[i * 3 + 2];

      // Subtle organic bumpy puffiness on each sphere lobe
      const bump =
        1.0 +
        0.10 * Math.sin(sx * 3.1 + sy * 2.7 + pOff) * Math.cos(sz * 2.9 - pOff) +
        0.05 * Math.sin(sy * 5.2 - sx * 4.1 + pOff * 1.7);

      // Gently flatten underside for classic cumulus flat base
      const flatY = sy < 0 ? sy * 0.62 : sy;

      const px = lb.x + sx * lb.rx * bump;
      const py = lb.y + flatY * lb.ry * bump;
      const pz = lb.z + sz * lb.rz * bump;

      const idx = l * vPerLobe + i;
      outPos[idx * 3] = px;
      outPos[idx * 3 + 1] = py;
      outPos[idx * 3 + 2] = pz;

      // Soft outward fluffy normal blended between local lobe normal & cluster outward normal
      let nx = sx * 0.65 + px * 0.42;
      let ny = sy * 0.68 + (py + 0.15) * 0.48;
      let nz = sz * 0.65 + pz * 0.42;
      const nLen = Math.hypot(nx, ny, nz) || 1.0;
      outNorm[idx * 3] = nx / nLen;
      outNorm[idx * 3 + 1] = ny / nLen;
      outNorm[idx * 3 + 2] = nz / nLen;

      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }

  const hSpan = Math.max(0.01, maxY - minY);
  for (let i = 0; i < totalVerts; i++) {
    outH[i] = clamp((outPos[i * 3 + 1] - minY) / hSpan, 0, 1);
  }

  baseSphere.dispose();
  if (nonIdx !== baseSphere) nonIdx.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(outNorm, 3));
  geo.setAttribute('aHeight', new THREE.BufferAttribute(outH, 1));
  return geo;
}

// --- 1. Infinite Cloud Sea Floor Shader ---
const CLOUD_FLOOR_VERT = /* glsl */ `
uniform float uCycleU;

varying vec3 vWorldPos;
varying vec2 vNoiseUv;
varying float vElev;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float tileNoise(vec2 p, vec2 period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 i00 = mod(i, period);
  vec2 i10 = mod(i + vec2(1.0, 0.0), period);
  vec2 i01 = mod(i + vec2(0.0, 1.0), period);
  vec2 i11 = mod(i + vec2(1.0, 1.0), period);
  return mix(
    mix(hash21(i00), hash21(i10), u.x),
    mix(hash21(i01), hash21(i11), u.x),
    u.y
  );
}

float cloudHeight(vec2 uv) {
  float h = 0.0;
  h += 0.56 * tileNoise(uv * 4.0, vec2(4.0));
  h += 0.28 * tileNoise(uv * 8.0 + vec2(1.7, 3.1), vec2(8.0));
  h += 0.16 * tileNoise(uv * 16.0 + vec2(4.2, 1.9), vec2(16.0));
  return h;
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  // Shift z by +360*uCycleU over 90-unit tile => shifts uv.y by exact +4.0 (period 4.0) => 100% seamless 30s loop!
  // Feature moves in -Z direction (streaming past ship bow->stern).
  vec2 uv = vec2(wp.x, wp.z + uCycleU * 360.0) / 90.0;
  float h = cloudHeight(uv);
  // Gentle depression directly along ship corridor so sea floor never clips hull
  float corridor = smoothstep(4.0, 22.0, abs(wp.x));
  float disp = (h - 0.5) * (5.0 + 3.2 * corridor);
  wp.y += disp;

  vWorldPos = wp.xyz;
  vNoiseUv = uv;
  vElev = h;

  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CLOUD_FLOOR_FRAG = /* glsl */ `
uniform vec3 uLitColor;
uniform vec3 uShadowColor;
uniform vec3 uRimColor;
uniform vec3 uFogColor;
uniform vec3 uKeyDir;
uniform float uFogDensity;
uniform float uLanternGlow;
uniform vec3 uShipPos;

varying vec3 vWorldPos;
varying vec2 vNoiseUv;
varying float vElev;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float tileNoise(vec2 p, vec2 period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 i00 = mod(i, period);
  vec2 i10 = mod(i + vec2(1.0, 0.0), period);
  vec2 i01 = mod(i + vec2(0.0, 1.0), period);
  vec2 i11 = mod(i + vec2(1.0, 1.0), period);
  return mix(
    mix(hash21(i00), hash21(i10), u.x),
    mix(hash21(i01), hash21(i11), u.x),
    u.y
  );
}

float cloudDetail(vec2 uv) {
  float h = 0.0;
  h += 0.50 * tileNoise(uv * 4.0, vec2(4.0));
  h += 0.27 * tileNoise(uv * 8.0 + vec2(1.7, 3.1), vec2(8.0));
  h += 0.14 * tileNoise(uv * 16.0 + vec2(4.2, 1.9), vec2(16.0));
  h += 0.09 * tileNoise(uv * 32.0 + vec2(2.4, 6.3), vec2(32.0));
  return h;
}

void main() {
  // Finite-difference normal on the rolling cloud ocean
  float eps = 0.016;
  float hC = cloudDetail(vNoiseUv);
  float hX = cloudDetail(vNoiseUv + vec2(eps, 0.0));
  float hZ = cloudDetail(vNoiseUv + vec2(0.0, eps));
  vec3 N = normalize(vec3((hC - hX) * 6.5, 1.0, (hC - hZ) * 6.5));

  vec3 L = normalize(uKeyDir);
  vec3 V = normalize(vWorldPos - cameraPosition);

  // Velvety wrap lighting + cloud-crest elevation brightening
  float ndotl = dot(N, L) * 0.5 + 0.5;
  float crest = smoothstep(0.26, 0.78, hC);
  float lightFactor = clamp(mix(pow(ndotl, 1.25), crest, 0.52), 0.0, 1.0);

  vec3 col = mix(uShadowColor, uLitColor, lightFactor);

  // Silver-lining forward scatter toward sun/moon
  float fwd = pow(max(dot(V, L), 0.0), 4.5);
  col += uRimColor * fwd * (0.20 + 0.36 * crest);

  // Warm golden lantern bounce on clouds passing right underneath the ship at sunset/night
  vec2 dShip = vWorldPos.xz - uShipPos.xz;
  float shipDist2 = dot(dShip, dShip);
  float lanternBounce = exp(-shipDist2 / 260.0) * uLanternGlow;
  col += vec3(1.0, 0.58, 0.20) * lanternBounce * (0.35 + 0.45 * crest);

  // Exact exponential-squared fog matching THREE.FogExp2 + smooth edge melt
  float camDist = length(vWorldPos - cameraPosition);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
  float edgeFade = smoothstep(235.0, 355.0, length(vWorldPos.xz));
  fogFactor = clamp(max(fogFactor, edgeFade), 0.0, 1.0);
  col = mix(col, uFogColor, fogFactor);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// --- 2. Sculpted 3D Cumulus Cloud Cluster Instanced Shader ---
const CLOUD_CLUSTER_VERT = /* glsl */ `
attribute float aHeight;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vLocalHeight;

void main() {
  vec4 localPos = vec4(position, 1.0);
  vec4 worldPos = modelMatrix * instanceMatrix * localPos;

  // Exact normal transform for non-uniformly scaled instances
  mat3 instM3 = mat3(instanceMatrix);
  vec3 invScale2 = vec3(
    1.0 / max(1e-5, dot(instM3[0], instM3[0])),
    1.0 / max(1e-5, dot(instM3[1], instM3[1])),
    1.0 / max(1e-5, dot(instM3[2], instM3[2]))
  );
  vec3 worldNormal = normalize(mat3(modelMatrix) * (instM3 * (normal * invScale2)));

  vWorldPos = worldPos.xyz;
  vWorldNormal = worldNormal;
  vLocalHeight = aHeight;

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const CLOUD_CLUSTER_FRAG = /* glsl */ `
uniform vec3 uLitColor;
uniform vec3 uShadowColor;
uniform vec3 uRimColor;
uniform vec3 uFogColor;
uniform vec3 uKeyDir;
uniform float uFogDensity;
uniform float uLanternGlow;
uniform vec3 uShipPos;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vLocalHeight;

// Cheap 3D procedural puff texture to break up geometric smoothness
float puffNoise(vec3 p) {
  float n = sin(p.x * 0.42 + p.z * 0.31) * cos(p.y * 0.55 - p.x * 0.27);
  n += 0.5 * sin(p.x * 0.95 - p.y * 0.88 + p.z * 0.76);
  return n * 0.33 + 0.5;
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uKeyDir);
  vec3 V = normalize(cameraPosition - vWorldPos);

  float puff = puffNoise(vWorldPos);
  // Velvety wrap lighting + vertical self-occlusion (fluffy bright tops, rich deep undersides)
  float wrapNdotL = clamp(dot(N, L) * 0.52 + 0.50, 0.0, 1.0);
  float verticalAO = smoothstep(0.02, 0.92, vLocalHeight);
  float litMix = clamp(mix(verticalAO, pow(wrapNdotL, 1.2), 0.58) + (puff - 0.5) * 0.14, 0.0, 1.0);

  vec3 col = mix(uShadowColor, uLitColor, litMix);

  // Soft cotton Fresnel rim + forward-scattering silver lining
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.2);
  float forwardScatter = pow(max(dot(-V, L), 0.0), 3.2);
  col += uRimColor * (fresnel * 0.24 + forwardScatter * (0.28 + 0.35 * fresnel)) * (0.35 + 0.65 * verticalAO);

  // Warm golden lantern bounce on clouds passing close beneath the ship
  vec3 toShip = vWorldPos - uShipPos;
  float dist2 = dot(toShip, toShip);
  float shipGlow = exp(-dist2 / 340.0) * uLanternGlow * (0.45 + 0.55 * verticalAO);
  col += vec3(1.0, 0.56, 0.18) * shipGlow * 0.55;

  // Exponential fog matching scene
  float camDist = length(vWorldPos - cameraPosition);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// --- 3. Soft Billboarded Mist & Wake Puff Shader (InstancedMesh) ---
const WISP_VERT = /* glsl */ `
attribute vec4 aInstPosScale; // xyz = world pos, w = scale
attribute vec2 aInstRotAlpha; // x = roll rad, y = alpha

varying vec2 vUv;
varying float vAlpha;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vec3 center = aInstPosScale.xyz;
  float sc = aInstPosScale.w;
  float rot = aInstRotAlpha.x;

  // Camera-facing billboard basis from viewMatrix rows
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  float c = cos(rot);
  float s = sin(rot);
  vec2 rPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c);

  vec3 worldPos = center + (camRight * rPos.x + camUp * rPos.y) * sc;
  vWorldPos = worldPos;

  // Smooth fade when very close to camera so mist never smears across lens
  float camDist = length(center - cameraPosition);
  float nearFade = smoothstep(5.5, 12.5, camDist);
  vAlpha = aInstRotAlpha.y * nearFade;

  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
}
`;

const WISP_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uLitColor;
uniform vec3 uShadowColor;
uniform vec3 uRimColor;
uniform vec3 uFogColor;
uniform vec3 uKeyDir;
uniform float uFogDensity;
uniform float uLanternGlow;
uniform vec3 uShipPos;

varying vec2 vUv;
varying float vAlpha;
varying vec3 vWorldPos;

void main() {
  if (vAlpha <= 0.003) discard;
  vec4 tex = texture2D(uMap, vUv);
  float a = tex.a * vAlpha;
  if (a <= 0.004) discard;

  vec3 V = normalize(vWorldPos - cameraPosition);
  vec3 L = normalize(uKeyDir);

  // Soft vertical self-shading across puff sprite
  float topGrad = smoothstep(0.10, 0.88, vUv.y);
  vec3 col = mix(uShadowColor, uLitColor, 0.35 + 0.65 * topGrad) * tex.rgb;

  // Forward-scattering silver/gold rim
  float fwd = pow(max(dot(V, L), 0.0), 3.5);
  col += uRimColor * fwd * 0.34;

  // Warm lantern glow on mist & wake near ship
  vec3 dShip = vWorldPos - uShipPos;
  float shipBounce = exp(-dot(dShip, dShip) / 220.0) * uLanternGlow;
  col += vec3(1.0, 0.60, 0.22) * shipBounce * 0.68;

  // Distance fog
  float camDist = length(vWorldPos - cameraPosition);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Builds the multi-layer Cloud Sea, sculpted 3D cloud banks, hull mist wisps, ship wake, golden motes, and sky-birds.
 */
export function createCloudSystem(textures) {
  const group = new THREE.Group();
  group.name = 'CloudSystem';
  const rand = mulberry32(4242);

  // Shared uniforms updated once per frame
  const sharedUniforms = {
    uLitColor: { value: new THREE.Color(0xffffff) },
    uShadowColor: { value: new THREE.Color(0x8aa8c9) },
    uRimColor: { value: new THREE.Color(0xffffff) },
    uFogColor: { value: new THREE.Color(0xc5e1f8) },
    uKeyDir: { value: new THREE.Vector3(0.5, 0.6, 0.5) },
    uFogDensity: { value: 0.0032 },
    uLanternGlow: { value: 0.0 },
    uShipPos: { value: new THREE.Vector3(0, 0, 0) },
    uCycleU: { value: 0.0 },
  };

  // --- Layer A: Infinite Undulating Cloud Sea Floor ---
  const floorGeo = new THREE.PlaneGeometry(760, 760, 84, 84);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floorMat = new THREE.ShaderMaterial({
    uniforms: {
      uLitColor: sharedUniforms.uLitColor,
      uShadowColor: sharedUniforms.uShadowColor,
      uRimColor: sharedUniforms.uRimColor,
      uFogColor: sharedUniforms.uFogColor,
      uKeyDir: sharedUniforms.uKeyDir,
      uFogDensity: sharedUniforms.uFogDensity,
      uLanternGlow: sharedUniforms.uLanternGlow,
      uShipPos: sharedUniforms.uShipPos,
      uCycleU: sharedUniforms.uCycleU,
    },
    vertexShader: CLOUD_FLOOR_VERT,
    fragmentShader: CLOUD_FLOOR_FRAG,
    fog: false,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -11.0;
  group.add(floorMesh);

  // --- Layer B: 210 Sculpted 3D Cumulus Cloud Clusters (InstancedMesh) ---
  const clusterGeo = buildSculptedCloudGeometry(777);
  const clusterMat = new THREE.ShaderMaterial({
    uniforms: {
      uLitColor: sharedUniforms.uLitColor,
      uShadowColor: sharedUniforms.uShadowColor,
      uRimColor: sharedUniforms.uRimColor,
      uFogColor: sharedUniforms.uFogColor,
      uKeyDir: sharedUniforms.uKeyDir,
      uFogDensity: sharedUniforms.uFogDensity,
      uLanternGlow: sharedUniforms.uLanternGlow,
      uShipPos: sharedUniforms.uShipPos,
    },
    vertexShader: CLOUD_CLUSTER_VERT,
    fragmentShader: CLOUD_CLUSTER_FRAG,
    fog: false,
  });

  const clusterCount = 210;
  const clusterMesh = new THREE.InstancedMesh(clusterGeo, clusterMat, clusterCount);
  clusterMesh.frustumCulled = false;

  const clusters = [];
  for (let i = 0; i < clusterCount; i++) {
    const isFlankingTower = i >= 125;
    let x, y, sx, sy, sz;
    const z0 = (rand() - 0.5) * Z_SPAN;
    const rotY = rand() * TAU;

    if (!isFlankingTower) {
      // Deep continuous lower cloud deck beneath and around the ship (never clips hull or camera!)
      x = (rand() - 0.5) * 230.0;
      const nearCorridor = Math.abs(x) < 42.0;
      sx = 6.5 + rand() * 11.5;
      sz = 6.5 + rand() * 11.5;
      sy = nearCorridor ? 2.8 + rand() * 2.5 : 3.6 + rand() * 4.5;
      // Keep top of near-corridor clouds safely below ship keel (-2.2)
      y = nearCorridor ? -8.6 - rand() * 2.2 : -9.2 + rand() * 4.2;
    } else {
      // Grand towering cumulus cloud banks flanking left & right (|x| >= 48 -> NEVER blocks camera orbit!)
      const side = rand() > 0.5 ? 1 : -1;
      x = side * (48.0 + Math.pow(rand(), 0.85) * 120.0);
      sx = 12.0 + rand() * 17.0;
      sz = 12.0 + rand() * 17.0;
      sy = 6.5 + rand() * 9.5;
      y = -5.5 + rand() * 13.0;
    }

    clusters.push({
      x,
      y,
      z0,
      sx,
      sy,
      sz,
      rotY,
      bobAmp: 0.20 + rand() * 0.45,
      bobFreq: 1 + Math.floor(rand() * 3), // integer for exact 30s loop
      bobPhase: rand() * TAU,
    });
  }
  group.add(clusterMesh);

  // --- Layer C: Soft Translucent Mist Wisps + Ship Bow/Aft Cloud Wake (Single InstancedMesh!) ---
  const mistCount = 110;
  const bowWakeCount = 24;
  const aftWakeCount = 60;
  const totalWisps = mistCount + bowWakeCount + aftWakeCount;

  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const wispGeo = new THREE.InstancedBufferGeometry();
  wispGeo.index = baseQuad.index;
  wispGeo.attributes.position = baseQuad.attributes.position;
  wispGeo.attributes.uv = baseQuad.attributes.uv;

  const instPosScale = new Float32Array(totalWisps * 4);
  const instRotAlpha = new Float32Array(totalWisps * 2);
  const posScaleAttr = new THREE.InstancedBufferAttribute(instPosScale, 4);
  const rotAlphaAttr = new THREE.InstancedBufferAttribute(instRotAlpha, 2);
  wispGeo.setAttribute('aInstPosScale', posScaleAttr);
  wispGeo.setAttribute('aInstRotAlpha', rotAlphaAttr);
  wispGeo.instanceCount = totalWisps;

  const wispMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: textures.cloudWispMap },
      uLitColor: sharedUniforms.uLitColor,
      uShadowColor: sharedUniforms.uShadowColor,
      uRimColor: sharedUniforms.uRimColor,
      uFogColor: sharedUniforms.uFogColor,
      uKeyDir: sharedUniforms.uKeyDir,
      uFogDensity: sharedUniforms.uFogDensity,
      uLanternGlow: sharedUniforms.uLanternGlow,
      uShipPos: sharedUniforms.uShipPos,
    },
    vertexShader: WISP_VERT,
    fragmentShader: WISP_FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
  });

  const wispMesh = new THREE.Mesh(wispGeo, wispMat);
  wispMesh.frustumCulled = false;
  wispMesh.renderOrder = 10;
  group.add(wispMesh);

  // Precompute deterministic seeds for mist & wake particles
  const mistSeeds = [];
  for (let i = 0; i < mistCount; i++) {
    // Concentrate some dreamy wisps right along the hull cloud-line (y=-4.0..-1.0)
    const closeBand = i < 48;
    const x = closeBand ? (rand() - 0.5) * 34.0 : (rand() - 0.5) * 140.0;
    const y = closeBand ? -4.2 + rand() * 3.0 : -6.5 + rand() * 7.5;
    const z0 = (rand() - 0.5) * Z_SPAN;
    const scale = closeBand ? 5.5 + rand() * 7.5 : 10.0 + rand() * 14.0;
    const alpha = closeBand ? 0.16 + rand() * 0.18 : 0.14 + rand() * 0.18;
    mistSeeds.push({ x, y, z0, scale, alpha, rot: rand() * TAU, spinDir: rand() > 0.5 ? 1 : -1 });
  }

  const bowSeeds = [];
  for (let i = 0; i < bowWakeCount; i++) {
    bowSeeds.push({
      offset: i / bowWakeCount,
      side: i % 2 === 0 ? 1 : -1,
      spread: 0.8 + rand() * 0.65,
      yJitter: (rand() - 0.5) * 0.7,
      scaleBase: 2.2 + rand() * 1.8,
      rot0: rand() * TAU,
    });
  }

  const aftSeeds = [];
  for (let i = 0; i < aftWakeCount; i++) {
    aftSeeds.push({
      offset: i / aftWakeCount,
      side: (i % 3 === 0) ? 0 : (i % 2 === 0 ? 1 : -1),
      xRand: (rand() - 0.5) * 1.8,
      yRand: (rand() - 0.5) * 1.1,
      scaleBase: 3.4 + rand() * 3.2,
      rot0: rand() * TAU,
      curlPhase: rand() * TAU,
    });
  }

  // --- Layer D: Magical Drifting Wind Motes / Fireflies (56 particles) ---
  const moteCount = 56;
  const motePos = new Float32Array(moteCount * 3);
  const moteAlpha = new Float32Array(moteCount);
  const moteSeeds = [];
  for (let i = 0; i < moteCount; i++) {
    moteSeeds.push({
      x0: (rand() - 0.5) * 24.0,
      y0: -1.5 + rand() * 12.0,
      z0: (rand() - 0.5) * 60.0,
      phase: rand() * TAU,
      freq: 2 + Math.floor(rand() * 4),
    });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aAlpha', new THREE.BufferAttribute(moteAlpha, 1));
  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffd27d) },
      uPixelRatio: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (38.0 / max(4.0, -mv.z)) * uPixelRatio;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        float g = exp(-r2 * 5.0);
        gl_FragColor = vec4(uColor, g * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.renderOrder = 15;
  group.add(motePoints);

  // --- Layer E: Soaring Sky-Birds (6 graceful gliding birds circling high around the ship) ---
  const birdMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xeae6df),
    roughness: 0.7,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  // Clean single-wing triangle geometry pivoted at x=0
  const wingGeoL = new THREE.BufferGeometry();
  wingGeoL.setAttribute('position', new THREE.Float32BufferAttribute([
    0.0, 0.0, 0.22,
    0.72, 0.05, -0.04,
    0.0, 0.0, -0.20,
    0.72, 0.05, -0.04,
    1.15, -0.02, -0.18,
    0.0, 0.0, -0.20,
  ], 3));
  wingGeoL.computeVertexNormals();

  const wingGeoR = new THREE.BufferGeometry();
  wingGeoR.setAttribute('position', new THREE.Float32BufferAttribute([
    0.0, 0.0, 0.22,
    0.0, 0.0, -0.20,
    -0.72, 0.05, -0.04,
    -0.72, 0.05, -0.04,
    0.0, 0.0, -0.20,
    -1.15, -0.02, -0.18,
  ], 3));
  wingGeoR.computeVertexNormals();

  const bodyGeo = new THREE.ConeGeometry(0.08, 0.55, 5);
  bodyGeo.rotateX(Math.PI * 0.5);

  const birds = [];
  for (let i = 0; i < 6; i++) {
    const bGroup = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, birdMat);
    const wingL = new THREE.Mesh(wingGeoL, birdMat);
    const wingR = new THREE.Mesh(wingGeoR, birdMat);
    bGroup.add(body, wingL, wingR);
    const sc = 0.58 + rand() * 0.34;
    bGroup.scale.setScalar(sc);
    group.add(bGroup);

    birds.push({
      group: bGroup,
      wingL,
      wingR,
      rx: 13.0 + rand() * 9.0,
      rz: 14.0 + rand() * 10.0,
      yBase: 9.2 + rand() * 5.2,
      yAmp: 0.9 + rand() * 1.1,
      angleOffset: (i / 6) * TAU + rand() * 0.4,
      orbitTurns: i % 2 === 0 ? 1 : 2, // integer turns per 30s -> exact seamless loop
      flapFreq: 18 + Math.floor(rand() * 10), // integer flaps per 30s
      flapPhase: rand() * TAU,
    });
  }

  // Reusable scratch transforms (zero per-frame allocations)
  const dummyMatrix = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);

  function update(dayState, shipY, pixelRatio) {
    const u = dayState.u;
    const th = TAU * u;

    // Update shared lighting & atmosphere uniforms
    sharedUniforms.uLitColor.value.copy(dayState.cloudLitColor);
    sharedUniforms.uShadowColor.value.copy(dayState.cloudShadowColor);
    sharedUniforms.uRimColor.value.copy(dayState.cloudRimColor);
    sharedUniforms.uFogColor.value.copy(dayState.fogColor);
    sharedUniforms.uKeyDir.value.copy(dayState.keyLightDir);
    sharedUniforms.uFogDensity.value = dayState.fogDensity;
    sharedUniforms.uLanternGlow.value = dayState.lanternGlow;
    sharedUniforms.uShipPos.value.set(0, shipY, 0);
    sharedUniforms.uCycleU.value = u;

    // 1. Update 210 Sculpted 3D Cumulus Cloud Clusters (exact 360-unit drift in 30s -> seamless loop!)
    const driftZ = u * Z_SPAN;
    for (let i = 0; i < clusterCount; i++) {
      const c = clusters[i];
      let z = c.z0 - driftZ;
      z = ((((z + Z_HALF) % Z_SPAN) + Z_SPAN) % Z_SPAN) - Z_HALF;

      // Smooth scale fade near wrap boundary |z| in [150..180] (already deep in fog)
      const edgeScale = smoothstep(Z_HALF, Z_HALF - 28.0, Math.abs(z));
      const yBob = c.y + Math.sin(c.bobFreq * th + c.bobPhase) * c.bobAmp;

      dummyPos.set(c.x, yBob, z);
      dummyQuat.setFromAxisAngle(yAxis, c.rotY);
      dummyScale.set(c.sx * edgeScale, c.sy * edgeScale, c.sz * edgeScale);
      dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
      clusterMesh.setMatrixAt(i, dummyMatrix);
    }
    clusterMesh.instanceMatrix.needsUpdate = true;

    // 2. Update Soft Mist Wisps (drifting seamlessly -Z)
    let wIdx = 0;
    for (let i = 0; i < mistCount; i++) {
      const m = mistSeeds[i];
      let z = m.z0 - driftZ;
      z = ((((z + Z_HALF) % Z_SPAN) + Z_SPAN) % Z_SPAN) - Z_HALF;
      const edgeFade = smoothstep(Z_HALF, Z_HALF - 32.0, Math.abs(z));

      instPosScale[wIdx * 4] = m.x;
      instPosScale[wIdx * 4 + 1] = m.y + Math.sin(2 * th + m.rot) * 0.25;
      instPosScale[wIdx * 4 + 2] = z;
      instPosScale[wIdx * 4 + 3] = m.scale;

      instRotAlpha[wIdx * 2] = m.rot + m.spinDir * 0.35 * Math.sin(th + m.rot);
      instRotAlpha[wIdx * 2 + 1] = m.alpha * edgeFade;
      wIdx++;
    }

    // 3. Update Bow Wave Cloud Spray (parting V-wake around the bow & flanks)
    for (let i = 0; i < bowWakeCount; i++) {
      const b = bowSeeds[i];
      const age = fract(u * 8.0 + b.offset); // 8 cycles per 30s -> seamless loop
      const env = Math.sin(age * Math.PI);
      const px = b.side * (0.45 + Math.pow(age, 0.78) * 5.2 * b.spread);
      const py = shipY - 1.55 + Math.sin(age * Math.PI) * 0.85 - age * 0.9 + b.yJitter;
      const pz = 8.4 - age * 19.5;
      const sc = b.scaleBase * (0.55 + age * 1.35);

      instPosScale[wIdx * 4] = px;
      instPosScale[wIdx * 4 + 1] = py;
      instPosScale[wIdx * 4 + 2] = pz;
      instPosScale[wIdx * 4 + 3] = sc;

      instRotAlpha[wIdx * 2] = b.rot0 + b.side * age * 1.4;
      instRotAlpha[wIdx * 2 + 1] = env * env * 0.36;
      wIdx++;
    }

    // 4. Update Billowing Aft Cloud Wake (trailing behind stern to z = -54)
    for (let i = 0; i < aftWakeCount; i++) {
      const a = aftSeeds[i];
      const age = fract(u * 5.0 + a.offset); // 5 cycles per 30s -> seamless loop
      const env = smoothstep(0.0, 0.15, age) * smoothstep(1.0, 0.28, age);
      const spreadX = a.side * (1.8 + age * 7.8) + a.xRand * (1.0 + age * 2.2);
      const swirl = Math.sin(age * 5.0 + a.curlPhase) * 0.55 * age;
      const px = spreadX + swirl;
      const py = shipY - 1.75 + Math.sin(age * Math.PI) * 0.65 - age * 1.4 + a.yRand * (0.5 + age);
      const pz = -5.5 - age * 48.0;
      const sc = a.scaleBase * (0.65 + age * 2.1);

      instPosScale[wIdx * 4] = px;
      instPosScale[wIdx * 4 + 1] = py;
      instPosScale[wIdx * 4 + 2] = pz;
      instPosScale[wIdx * 4 + 3] = sc;

      instRotAlpha[wIdx * 2] = a.rot0 + (a.side || 1) * age * 1.8;
      instRotAlpha[wIdx * 2 + 1] = env * 0.38;
      wIdx++;
    }

    posScaleAttr.needsUpdate = true;
    rotAlphaAttr.needsUpdate = true;

    // 5. Update Floating Wind Motes / Fireflies (warm amber at dusk/night, subtle sunlit dust in day)
    moteMat.uniforms.uPixelRatio.value = pixelRatio;
    moteMat.uniforms.uColor.value.setRGB(
      lerp(1.0, 1.0, dayState.lanternGlow),
      lerp(0.95, 0.72, dayState.lanternGlow),
      lerp(0.84, 0.32, dayState.lanternGlow)
    );
    const baseMoteVis = 0.22 + dayState.lanternGlow * 0.68;
    for (let i = 0; i < moteCount; i++) {
      const m = moteSeeds[i];
      let z = m.z0 - u * 60.0; // exact 60-unit span in 30s -> seamless loop
      z = ((((z + 30.0) % 60.0) + 60.0) % 60.0) - 30.0;
      const edge = smoothstep(30.0, 22.0, Math.abs(z));
      motePos[i * 3] = m.x0 + Math.sin(2 * th + m.phase) * 1.4;
      motePos[i * 3 + 1] = m.y0 + Math.cos(3 * th + m.phase) * 0.9 + shipY * 0.3;
      motePos[i * 3 + 2] = z;
      const twinkle = 0.55 + 0.45 * Math.sin(m.freq * th + m.phase);
      moteAlpha[i] = baseMoteVis * twinkle * edge;
    }
    moteGeo.attributes.position.needsUpdate = true;
    moteGeo.attributes.aAlpha.needsUpdate = true;

    // 6. Update Soaring Sky-Birds (visible primarily Dawn/Day/Sunset, gliding gently fainter at deep night)
    const birdVis = 1.0 - smoothstep(0.65, 0.95, dayState.starAlpha);
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.group.visible = birdVis > 0.05;
      if (!b.group.visible) continue;

      const ang = b.angleOffset + b.orbitTurns * th;
      const bx = Math.cos(ang) * b.rx;
      const bz = Math.sin(ang) * b.rz + 2.0;
      const by = b.yBase + Math.sin(2 * th + b.angleOffset) * b.yAmp;

      // Tangent direction for banking & heading
      const vx = -Math.sin(ang) * b.rx * b.orbitTurns;
      const vz = Math.cos(ang) * b.rz * b.orbitTurns;
      b.group.position.set(bx, by, bz);
      b.group.rotation.y = Math.atan2(vx, vz);
      b.group.rotation.z = 0.22; // graceful inward bank toward ship

      // Smooth rhythmic flap with brief soaring glides
      const glideMix = 0.45 + 0.55 * Math.sin(2 * th + b.flapPhase);
      const flap = Math.sin(b.flapFreq * th + b.flapPhase) * 0.58 * glideMix + 0.12;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }
  }

  return { group, update };
}

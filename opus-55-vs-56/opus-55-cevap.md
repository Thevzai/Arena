**Metafor:** Bir fikri bir *kristalleşme* olarak düşündüm. Zihin, dağınık düşünce tozlarıyla dolu ve aşırı doymuş bir sıvı gibi. Tek bir çekirdek oluştuğunda bu toz düzene girip kenetleniyor. Ortaya çıkan kristal sonra ışığını başka zihinlere taşıyor.
**0–4 s:** Karanlıkta flu, başıboş ve yer yer kıvılcımlanan parçacıklar var. İzleyen ne olduğunu anlamıyor.
**4–7.2 s:** Parçacıklar girdap gibi dönüyor. Merkezde iki zayıf "kalp atışı" görünüyor, ardından nefes tutuluyor ve tozlar merkeze çekiliyor.
**7.2–15 s:** Çekirdeklenme anında bir flaş ve şok halkası çıkıyor. Tozlar uçup kafese kenetleniyor. Akkor bir büyüme cephesiyle dallanan, yanardöner bir kristal büyüyor; kamera da geri çekiliyor.
**15–20 s:** Bir ışık darbesi kökten uçlara koşuyor. Uçlardan ışık iplikleri karanlığa fırlıyor ve uzaktaki yüzlerce yeni çekirdeği zincirleme tutuşturuyor: tek bir fikir bir takımyıldızı doğuruyor.

> Not: Bu dosyayı tarayıcıda açıp test etmedim. Kontroller aşağıdaki maddelerle sınırlı kaldı.

- **Doğrulanmayanlar:** Hatasız çalışma, 60 fps hedefi ve görsel ayarlar (parlaklık, bloom) sınanmadı. Bu yüzden ilk çalıştırmada küçük düzeltmeler gerekebilir.
- **EffectComposer kullanmadım:** r183'ten beri `THREE.Clock` konsola kullanımdan kaldırma uyarısı veriyor. EffectComposer'ın hâlâ ona bağlı olup olmadığını doğrulayamadım. Uyarı riskine karşı bloom ve son işlem geçişlerini doğrudan çağırdım.
- **Shader hata denetimi kapalı:** Bazı ekran kartı sürücülerinin yazdığı shader uyarılarının konsola düşmemesi için `renderer.debug.checkShaderErrors` kapalı. Bunun bedeli var: bir shader derlenmezse three.js bunu açıkça bildirmez, sahne sessizce bozuk görünür. Hata ayıklarken bu satırı `true` yapın.

```html
<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bir Fikrin Doğuşu</title>
<link rel="icon" href="data:,">
<style>
  html, body { margin: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
  canvas { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: block; }
</style>
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.184.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.184.0/examples/jsm/"}}</script>
</head>
<body>
<script type="module">
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ------------------------------------------------------------------ sabitler
const W = 1920, H = 1080, DURATION = 20;
const T_NUC = 7.2;          // çekirdeklenme anı
const PULSE_T = 15.2;       // ışık darbesinin başlangıcı
const PULSE_D = 1.4;        // darbenin kökten uçlara yolculuk süresi

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 1);
renderer.debug.checkShaderErrors = false;
document.body.appendChild(renderer.domElement);

function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  renderer.domElement.style.width = (W * s) + 'px';
  renderer.domElement.style.height = (H * s) + 'px';
}
window.addEventListener('resize', fit);
fit();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, W / H, 0.05, 2500);

// ------------------------------------------------------------------ yardımcılar
const sq = x => x * x;
const clamp01 = x => Math.min(Math.max(x, 0), 1);
const sm = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const smoother = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * u * (u * (u * 6 - 15) + 10); };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(0x1DEA2026);
const R = (a, b) => a + (b - a) * rng();
function gauss() { let u = rng(); if (u < 1e-9) u = 1e-9; return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); }
function randDir() { const u = R(-1, 1), a = R(0, Math.PI * 2), s = Math.sqrt(1 - u * u); return new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a)); }
function randPerp(v) {
  for (let k = 0; k < 16; k++) { const r = randDir(); r.addScaledVector(v, -r.dot(v)); if (r.lengthSq() > 1e-3) return r.normalize(); }
  return new THREE.Vector3(1, 0, 0);
}
function inSphere(rad) {
  for (;;) { const x = R(-1, 1), y = R(-1, 1), z = R(-1, 1); if (x * x + y * y + z * z <= 1) return new THREE.Vector3(x, y, z).multiplyScalar(rad); }
}

// ------------------------------------------------------------------ kristal (dendrit) üretimi
const crystals = [];
const tips = [];
const MAXC = 20000;
function addCrystal(p, d, len, wid, path) {
  if (crystals.length >= MAXC) return;
  crystals.push({ p: p.clone(), d: d.clone().normalize(), len, wid, path, r: [rng(), rng(), rng(), rng()] });
}
const STEP = [0.085, 0.07, 0.06, 0.052];
function grow(origin, dir, length, depth, path0, scale) {
  const step = STEP[depth];
  const n = Math.max(2, Math.floor(length / step));
  const p = origin.clone();
  const d = dir.clone().normalize();
  const bend = randPerp(d).multiplyScalar(0.012);
  let nextSide = R(0.14, 0.3);
  for (let i = 1; i <= n; i++) {
    const dist = i * step;
    d.addScaledVector(randPerp(d), 0.03).add(bend).normalize();
    p.addScaledVector(d, step);
    const f = dist / length;
    const taper = (1 - 0.62 * f) * scale;
    const path = path0 + dist;
    const k = depth === 0 ? 3 : (depth === 1 ? 2 : 1);
    for (let j = 0; j < k; j++) {
      const side = randPerp(d);
      const pp = p.clone().addScaledVector(side, R(0.0, 0.045) * taper);
      let cd;
      if (j === 0) cd = d.clone().addScaledVector(side, R(0, 0.3));
      else cd = d.clone().multiplyScalar(R(0.3, 0.9)).add(side);
      const len = R(0.12, 0.26) * taper * (j === 0 ? 1 : 0.75);
      addCrystal(pp, cd, len, len * R(0.17, 0.3), path + R(0, 0.03));
    }
    if (depth < 3 && dist >= nextSide && f < 0.86) {
      const sl = (length - dist) * R(0.45, 0.7) * (depth === 0 ? 0.9 : 0.75);
      if (sl > step * 3) {
        const ax = randPerp(d);
        const ang = R(0.85, 1.15);
        const bd = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(ax, Math.sin(ang));
        grow(p, bd, sl, depth + 1, path, taper * 0.85);
        if (depth === 0 && rng() < 0.55) {
          const bd2 = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(ax, -Math.sin(ang));
          grow(p, bd2, sl * R(0.75, 1.0), depth + 1, path, taper * 0.85);
        }
      }
      nextSide = dist + R(0.22, 0.42) * (depth === 0 ? 1 : 0.7);
    }
  }
  const tl = R(0.28, 0.42) * scale * (depth === 0 ? 1.5 : 1.0);
  addCrystal(p, d, tl, tl * 0.27, path0 + length + 0.02);
  tips.push({ p: p.clone(), d: d.clone(), path: path0 + length, depth });
}

// çekirdek kümesi
for (let i = 0; i < 9; i++) {
  const d = randDir(); const l = R(0.2, 0.34);
  addCrystal(d.clone().multiplyScalar(0.015), d, l, l * 0.28, 0);
}
// ana kollar
const arms = [];
for (let i = 0; i < 6; i++) {
  const a = i / 6 * Math.PI * 2 + R(-0.12, 0.12), e = R(-0.16, 0.16);
  arms.push({ d: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), L: R(4.2, 4.8), s: 1.0 });
}
arms.push({ d: new THREE.Vector3(R(-0.12, 0.12), 1, R(-0.12, 0.12)).normalize(), L: R(2.8, 3.3), s: 0.85 });
arms.push({ d: new THREE.Vector3(R(-0.12, 0.12), -1, R(-0.12, 0.12)).normalize(), L: R(2.8, 3.3), s: 0.85 });
for (const arm of arms) grow(new THREE.Vector3(), arm.d, arm.L, 0, 0, arm.s);

const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0.3, -0.2));
for (const c of crystals) { c.p.applyQuaternion(tilt); c.d.applyQuaternion(tilt); }
for (const tp of tips) { tp.p.applyQuaternion(tilt); tp.d.applyQuaternion(tilt); }

let maxPath = 0;
for (const c of crystals) maxPath = Math.max(maxPath, c.path);
const arrivalOf = path => path <= 0 ? T_NUC : T_NUC + 0.15 + 7.5 * Math.pow(path / maxPath, 0.75);

const NC = crystals.length;
const cPos = new Float32Array(NC * 3), cDir = new Float32Array(NC * 3), cSize = new Float32Array(NC * 2);
const cRnd = new Float32Array(NC * 4), cArr = new Float32Array(NC), cU = new Float32Array(NC);
crystals.forEach((c, i) => {
  c.arr = arrivalOf(c.path);
  cPos[i * 3] = c.p.x; cPos[i * 3 + 1] = c.p.y; cPos[i * 3 + 2] = c.p.z;
  cDir[i * 3] = c.d.x; cDir[i * 3 + 1] = c.d.y; cDir[i * 3 + 2] = c.d.z;
  cSize[i * 2] = c.len; cSize[i * 2 + 1] = c.wid;
  cRnd[i * 4] = c.r[0]; cRnd[i * 4 + 1] = c.r[1]; cRnd[i * 4 + 2] = c.r[2]; cRnd[i * 4 + 3] = c.r[3];
  cArr[i] = c.arr;
  cU[i] = c.path / maxPath;
});

// ------------------------------------------------------------------ toz / zerre verisi
const ND = 16000;
const NP = NC + ND;
const pLat = new Float32Array(NP * 3), pOff = new Float32Array(NP * 3), pRnd = new Float32Array(NP * 4);
const pArr = new Float32Array(NP), pSz = new Float32Array(NP);
for (let i = 0; i < NP; i++) {
  let off;
  if (i < NC) {
    const c = crystals[i];
    pLat[i * 3] = c.p.x; pLat[i * 3 + 1] = c.p.y; pLat[i * 3 + 2] = c.p.z;
    off = inSphere(3.4);
    pArr[i] = c.arr;
    pSz[i] = R(0.005, 0.012);
  } else {
    off = inSphere(9.0);
    pArr[i] = 1000.0;
    pSz[i] = R(0.003, 0.008);
  }
  pOff[i * 3] = off.x; pOff[i * 3 + 1] = off.y; pOff[i * 3 + 2] = off.z;
  pRnd[i * 4] = rng(); pRnd[i * 4 + 1] = rng(); pRnd[i * 4 + 2] = rng(); pRnd[i * 4 + 3] = rng();
}

// ------------------------------------------------------------------ uzak çekirdekler ve ışık iplikleri
const PAL = [[1.0, 0.72, 0.42], [0.5, 0.78, 1.0], [0.85, 0.52, 1.0], [1.0, 0.93, 0.84]];
const NS = 900;
const seedPos = [], seedCol = [];
const centers = [];
for (let i = 0; i < 34; i++) { const d = randDir(); d.y *= 0.45; d.normalize().multiplyScalar(R(40, 105)); centers.push(d); }
for (let i = 0; i < NS; i++) {
  let v;
  if (i < 560) v = new THREE.Vector3(gauss(), gauss() * 0.6, gauss()).multiplyScalar(R(2.5, 7)).add(centers[i % centers.length]);
  else { v = randDir(); v.y *= 0.4; v.normalize().multiplyScalar(R(32, 120)); }
  if (v.length() < 30) v.setLength(30);
  seedPos.push(v);
  seedCol.push(PAL[Math.floor(rng() * PAL.length)]);
}
const seedDir = seedPos.map(v => v.clone().normalize());
const ign = new Float32Array(NS).fill(1000);
const used = new Uint8Array(NS);
const threads = [];
const cand = tips.filter(tp => tp.depth <= 1).sort((a, b) => b.path - a.path).slice(0, 110);
for (const tp of cand) {
  const dir = tp.p.clone().normalize();
  let best = -1, bd = -2;
  for (let s = 0; s < NS; s++) { if (used[s]) continue; const dd = seedDir[s].dot(dir); if (dd > bd) { bd = dd; best = s; } }
  if (best < 0) break;
  used[best] = 1;
  const launch = PULSE_T + PULSE_D * Math.min(tp.path / maxPath, 1) + 0.03;
  const dur = R(0.9, 1.6);
  ign[best] = launch + dur;
  const p0 = tp.p.clone(), p2 = seedPos[best].clone();
  const L = p0.distanceTo(p2);
  const p1 = p0.clone().lerp(p2, 0.5).addScaledVector(randPerp(p2.clone().sub(p0).normalize()), L * R(0.06, 0.18));
  const sc = seedCol[best];
  threads.push({ p0, p1, p2, launch, dur, col: [0.6 + 0.4 * sc[0], 0.5 + 0.4 * sc[1], 0.4 + 0.4 * sc[2]] });
}
for (let s = 0; s < NS; s++) {
  if (used[s]) continue;
  let bestD = Infinity, bi = -1;
  for (let p = 0; p < NS; p++) { if (!used[p]) continue; const dd = seedPos[s].distanceTo(seedPos[p]); if (dd < bestD) { bestD = dd; bi = p; } }
  ign[s] = bi >= 0 ? ign[bi] + 0.2 + bestD * 0.03 + R(0, 0.35) : 1000;
}

// ------------------------------------------------------------------ uniformlar
const U = {
  uTime: { value: 0 }, uCore: { value: 0 }, uFlash: { value: 0 },
  uRing: { value: 0 }, uRingA: { value: 0 }, uScale: { value: 2.5 },
  uPx: { value: 1 }, uFocus: { value: 4 }, uAperture: { value: 20 }, uGain: { value: 0 },
  uNeb: { value: 0.35 }, uHalo: { value: 0 }, uCoreDir: { value: new THREE.Vector3(0, 0, -1) },
  uPulseT: { value: PULSE_T }, uPulseD: { value: PULSE_D }
};
const additive = (vs, fs, extra = {}) => new THREE.ShaderMaterial(Object.assign({
  uniforms: U, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor
}, extra));

// ------------------------------------------------------------------ arka plan
const BG_VS = /* glsl */`
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
}`;
const BG_FS = /* glsl */`
uniform float uTime;
uniform float uNeb;
uniform float uHalo;
uniform vec3 uCoreDir;
varying vec3 vDir;
float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  float a = hash3(i);
  float b = hash3(i + vec3(1.0, 0.0, 0.0));
  float c = hash3(i + vec3(0.0, 1.0, 0.0));
  float d = hash3(i + vec3(1.0, 1.0, 0.0));
  float e = hash3(i + vec3(0.0, 0.0, 1.0));
  float f1 = hash3(i + vec3(1.0, 0.0, 1.0));
  float g = hash3(i + vec3(0.0, 1.0, 1.0));
  float h = hash3(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, f1, f.x), mix(g, h, f.x), f.y), f.z);
}
float fbm(vec3 p){
  float s = 0.0; float a = 0.5;
  for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
void main(){
  vec3 d = normalize(vDir);
  float n = fbm(d * 2.6 + vec3(0.0, 0.0, uTime * 0.012));
  float n2 = fbm(d * 6.0 - vec3(uTime * 0.008));
  float neb = smoothstep(0.42, 0.85, n) * (0.55 + 0.45 * n2);
  vec3 col = vec3(0.0035, 0.0045, 0.010);
  col += neb * mix(vec3(0.018, 0.03, 0.075), vec3(0.07, 0.025, 0.075), smoothstep(0.3, 0.7, n2)) * uNeb;
  float hd = max(dot(d, uCoreDir), 0.0);
  col += (vec3(0.32, 0.17, 0.08) * pow(hd, 14.0) + vec3(0.04, 0.06, 0.15) * pow(hd, 3.0)) * uHalo;
  gl_FragColor = vec4(col, 1.0);
}`;
const bg = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24),
  new THREE.ShaderMaterial({ uniforms: U, vertexShader: BG_VS, fragmentShader: BG_FS, side: THREE.BackSide, depthTest: false, depthWrite: false }));
bg.frustumCulled = false;
bg.renderOrder = -10;
scene.add(bg);

// ------------------------------------------------------------------ kristal mesh (instanced)
function makeCrystalGeometry() {
  const top = [], bot = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    top.push(new THREE.Vector3(Math.cos(a), 0.55, Math.sin(a)));
    bot.push(new THREE.Vector3(Math.cos(a), -0.55, Math.sin(a)));
  }
  const tipT = new THREE.Vector3(0, 1, 0), tipB = new THREE.Vector3(0, -1, 0);
  const tris = [];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    tris.push([bot[i], bot[j], top[j]], [bot[i], top[j], top[i]], [top[i], top[j], tipT], [bot[j], bot[i], tipB]);
  }
  const arr = [];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3(), cc = new THREE.Vector3();
  for (const [a, b, d] of tris) {
    e1.subVectors(b, a); e2.subVectors(d, a); nn.crossVectors(e1, e2);
    cc.copy(a).add(b).add(d);
    if (nn.dot(cc) < 0) arr.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z);
    else arr.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}
const CR_VS = /* glsl */`
uniform float uTime;
attribute vec3 aPos;
attribute vec3 aDir;
attribute vec2 aSize;
attribute vec4 aRnd;
attribute float aArr;
attribute float aU;
varying vec3 vN;
varying vec3 vW;
varying float vAge;
varying float vU;
varying vec4 vRnd;
varying float vLy;
void main(){
  float age = uTime - aArr;
  float g = clamp(age / 0.5, 0.0, 1.0);
  float gm = g - 1.0;
  float s = (1.0 + 2.70158 * gm * gm * gm + 1.70158 * gm * gm) * step(0.0, age);
  vec3 Y = normalize(aDir);
  vec3 hlp = abs(Y.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 X = normalize(cross(hlp, Y));
  vec3 Z = cross(X, Y);
  float tw = aRnd.x * 6.2831853;
  vec3 X2 = X * cos(tw) + Z * sin(tw);
  vec3 Z2 = cross(X2, Y);
  mat3 Rm = mat3(X2, Y, Z2);
  vec3 sc = vec3(aSize.y, aSize.x, aSize.y);
  vec3 lp = position * sc * s;
  lp.y += 0.55 * aSize.x * s;
  vec3 wp = aPos + Rm * lp;
  vN = normalize(Rm * (normal / sc));
  vW = wp;
  vAge = age;
  vU = aU;
  vRnd = aRnd;
  vLy = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const CR_FS = /* glsl */`
uniform float uTime;
uniform float uCore;
uniform float uPulseT;
uniform float uPulseD;
varying vec3 vN;
varying vec3 vW;
varying float vAge;
varying float vU;
varying vec4 vRnd;
varying float vLy;
float sq(float x){ return x * x; }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.0);
  float r = length(vW);
  vec3 D = vW / max(r, 1e-3);
  float lam = max(dot(N, -D), 0.0);
  float coreI = uCore * (0.08 + 1.0 / (1.0 + r * r * 0.3));
  float trans = pow(max(dot(V, D), 0.0), 5.0) * coreI;
  vec3 Rf = reflect(-V, N);
  float envT = clamp(Rf.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 env = mix(vec3(0.008, 0.01, 0.025), vec3(0.14, 0.2, 0.45), envT * envT);
  vec3 irid = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.67) + ndv * 1.3 + vU * 0.9 + vRnd.y * 0.4));
  vec3 body = mix(vec3(0.05, 0.09, 0.22), vec3(0.15, 0.07, 0.25), vRnd.z);
  vec3 Lk = normalize(vec3(0.4, 0.85, 0.35));
  float key = max(dot(N, Lk), 0.0);
  vec3 col = body * (0.3 + 0.9 * key + 1.2 * lam * coreI);
  col += env * (0.3 + 1.8 * fres);
  col += irid * fres * (0.45 + 1.4 * coreI);
  col += vec3(1.0, 0.64, 0.34) * lam * coreI * 1.5;
  col += vec3(0.85, 0.72, 0.6) * trans * 0.9;
  vec3 Hh = normalize(Lk + V);
  col += vec3(0.75, 0.85, 1.0) * pow(max(dot(N, Hh), 0.0), 90.0) * 2.2;
  float tipGlow = smoothstep(0.3, 1.0, vLy);
  float age = max(vAge, 0.0);
  col += vec3(1.0, 0.82, 0.55) * exp(-age * 2.4) * 5.0;
  col += vec3(1.0, 0.45, 0.15) * exp(-age * 0.7) * 0.5 * (0.4 + tipGlow);
  float pf = (uTime - uPulseT) / uPulseD;
  col += vec3(1.0, 0.9, 0.75) * exp(-sq((vU - pf) / 0.035)) * 4.0;
  float litUp = smoothstep(0.0, 0.08, pf - vU);
  col += (irid * 0.22 * (0.35 + tipGlow) + vec3(0.9, 0.6, 0.35) * 0.06) * litUp;
  gl_FragColor = vec4(col, 1.0);
}`;
const baseCG = makeCrystalGeometry();
const cGeo = new THREE.InstancedBufferGeometry();
cGeo.setAttribute('position', baseCG.getAttribute('position'));
cGeo.setAttribute('normal', baseCG.getAttribute('normal'));
cGeo.setAttribute('aPos', new THREE.InstancedBufferAttribute(cPos, 3));
cGeo.setAttribute('aDir', new THREE.InstancedBufferAttribute(cDir, 3));
cGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(cSize, 2));
cGeo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(cRnd, 4));
cGeo.setAttribute('aArr', new THREE.InstancedBufferAttribute(cArr, 1));
cGeo.setAttribute('aU', new THREE.InstancedBufferAttribute(cU, 1));
cGeo.instanceCount = NC;
const crystalMesh = new THREE.Mesh(cGeo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: CR_VS, fragmentShader: CR_FS }));
crystalMesh.frustumCulled = false;
scene.add(crystalMesh);

// ------------------------------------------------------------------ düşünce tozu (zerreler + toz)
const MOTE_VS = /* glsl */`
uniform float uTime;
uniform float uPx;
uniform float uFocus;
uniform float uAperture;
uniform float uGain;
attribute vec3 aOff;
attribute vec4 aRnd;
attribute float aArr;
attribute float aSz;
varying vec3 vCol;
varying float vA;
varying float vSharp;
float sq(float x){ return x * x; }
void main(){
  float t = uTime;
  float TN = ${T_NUC.toFixed(3)};
  vec3 lat = position;
  vec3 base = lat * 0.5 + aOff;
  float pre = smoothstep(3.2, 7.15, t);
  float post = smoothstep(TN, TN + 2.0, t);
  base *= 1.0 - 0.17 * pre * pre + 0.13 * post;
  float rr = length(base);
  float ang = 0.035 * t + (0.55 * pre * pre + 0.35 * post) / (0.7 + 0.22 * rr);
  float ca = cos(ang); float sa = sin(ang);
  base.xz = vec2(ca * base.x - sa * base.z, sa * base.x + ca * base.z);
  vec3 ph = aRnd.xyz * 6.2831853;
  vec3 fr = 0.25 + aRnd.wzy * 0.5;
  base += (sin(t * fr + ph) + 0.5 * sin(t * fr.yzx * 2.3 + ph.zxy * 1.7)) * 0.06;
  float st = max(t - TN, 0.0);
  float sOn = step(TN, t);
  float front = st * 5.5;
  float shock = sOn * exp(-sq((rr - front) / 0.7)) * exp(-st * 0.5);
  base += normalize(base + vec3(1e-4)) * 0.45 * shock;
  float fly = 0.9;
  float s = clamp((t - (aArr - fly)) / fly, 0.0, 1.0);
  float e = s * s * s;
  vec3 pos = mix(base, lat, e);
  pos += cross(vec3(0.0, 1.0, 0.0), lat - base) * 0.3 * sin(3.14159265 * s);
  float alive = 1.0 - step(aArr, t);
  float isDust = step(500.0, aArr);
  float fl = fract(aRnd.w * 13.7 + t * (0.12 + 0.45 * pre) * (0.5 + aRnd.x));
  float spark = smoothstep(0.0, 0.015, fl) * (1.0 - smoothstep(0.015, 0.07, fl)) * step(0.55, aRnd.y);
  float inhale = 1.0 - 0.55 * smoothstep(6.5, 7.15, t) * (1.0 - sOn);
  float coreProx = exp(-rr * 0.35) * smoothstep(TN, TN + 0.6, t);
  vec3 cool = mix(vec3(0.32, 0.52, 0.78), vec3(0.62, 0.66, 0.82), aRnd.z);
  vec3 warm = vec3(1.0, 0.68, 0.38);
  vec3 col = mix(cool, warm, clamp(coreProx * 0.9 + e, 0.0, 1.0));
  float bright = (0.5 + 3.0 * spark * (0.35 + pre)) * inhale + shock * 2.2 + e * e * 3.5;
  bright *= 1.0 - 0.6 * smoothstep(12.0, 18.0, t) * isDust;
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float z = -mv.z;
  float zc = max(z, 0.05);
  float sharpPx = aSz * uPx / zc;
  float coc = abs(zc - uFocus) / zc * uAperture;
  float size = clamp(sharpPx + coc, 1.0, 44.0);
  float energy = clamp((sharpPx * sharpPx + 1.5) / (size * size), 0.0, 1.0);
  vSharp = clamp(1.0 - coc / 5.0, 0.0, 1.0);
  vCol = col;
  vA = uGain * bright * pow(energy, 0.6) * smoothstep(0.1, 0.5, z) * alive;
  gl_PointSize = size;
  gl_Position = alive > 0.5 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const MOTE_FS = /* glsl */`
varying vec3 vCol;
varying float vA;
varying float vSharp;
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float disc = (1.0 - smoothstep(0.75, 1.0, r)) * (0.65 + 0.35 * smoothstep(0.3, 0.9, r));
  float g = exp(-r * r * 4.0);
  float a = mix(disc, g, vSharp) * vA;
  gl_FragColor = vec4(vCol * a, 1.0);
}`;
const mGeo = new THREE.BufferGeometry();
mGeo.setAttribute('position', new THREE.BufferAttribute(pLat, 3));
mGeo.setAttribute('aOff', new THREE.BufferAttribute(pOff, 3));
mGeo.setAttribute('aRnd', new THREE.BufferAttribute(pRnd, 4));
mGeo.setAttribute('aArr', new THREE.BufferAttribute(pArr, 1));
mGeo.setAttribute('aSz', new THREE.BufferAttribute(pSz, 1));
const motes = new THREE.Points(mGeo, additive(MOTE_VS, MOTE_FS));
motes.frustumCulled = false;
motes.renderOrder = 1;
scene.add(motes);

// ------------------------------------------------------------------ ışık iplikleri
const SEG = 48;
const NT = threads.length;
const lPos = new Float32Array(NT * SEG * 2 * 3), lU = new Float32Array(NT * SEG * 2);
const lL = new Float32Array(NT * SEG * 2), lD = new Float32Array(NT * SEG * 2), lC = new Float32Array(NT * SEG * 2 * 3);
const tv = new THREE.Vector3();
function bez(th, u, out) {
  const iu = 1 - u;
  return out.set(0, 0, 0).addScaledVector(th.p0, iu * iu).addScaledVector(th.p1, 2 * iu * u).addScaledVector(th.p2, u * u);
}
let vi = 0;
for (const th of threads) {
  for (let k = 0; k < SEG; k++) {
    for (let e = 0; e < 2; e++) {
      const u = (k + e) / SEG;
      bez(th, u, tv);
      lPos[vi * 3] = tv.x; lPos[vi * 3 + 1] = tv.y; lPos[vi * 3 + 2] = tv.z;
      lU[vi] = u; lL[vi] = th.launch; lD[vi] = th.dur;
      lC[vi * 3] = th.col[0]; lC[vi * 3 + 1] = th.col[1]; lC[vi * 3 + 2] = th.col[2];
      vi++;
    }
  }
}
const TH_VS = /* glsl */`
uniform float uTime;
attribute float aU;
attribute float aLaunch;
attribute float aDur;
attribute vec3 aCol;
varying vec3 vC;
varying float vA;
void main(){
  float head = (uTime - aLaunch) / aDur;
  float behind = head - aU;
  float on = step(0.0, behind);
  vA = on * (exp(-max(behind, 0.0) * 7.0) * 2.4 + 0.05 * smoothstep(0.0, 0.5, behind));
  vC = aCol;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;
const TH_FS = /* glsl */`
varying vec3 vC;
varying float vA;
void main(){ gl_FragColor = vec4(vC * vA, 1.0); }`;
const lGeo = new THREE.BufferGeometry();
lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
lGeo.setAttribute('aU', new THREE.BufferAttribute(lU, 1));
lGeo.setAttribute('aLaunch', new THREE.BufferAttribute(lL, 1));
lGeo.setAttribute('aDur', new THREE.BufferAttribute(lD, 1));
lGeo.setAttribute('aCol', new THREE.BufferAttribute(lC, 3));
const threadLines = new THREE.LineSegments(lGeo, additive(TH_VS, TH_FS));
threadLines.frustumCulled = false;
threadLines.renderOrder = 2;
scene.add(threadLines);

// iplik başları (kuyruklu yıldız çekirdekleri)
const hP0 = new Float32Array(NT * 3), hP1 = new Float32Array(NT * 3), hP2 = new Float32Array(NT * 3);
const hL = new Float32Array(NT), hD = new Float32Array(NT), hC = new Float32Array(NT * 3);
threads.forEach((th, i) => {
  hP0[i * 3] = th.p0.x; hP0[i * 3 + 1] = th.p0.y; hP0[i * 3 + 2] = th.p0.z;
  hP1[i * 3] = th.p1.x; hP1[i * 3 + 1] = th.p1.y; hP1[i * 3 + 2] = th.p1.z;
  hP2[i * 3] = th.p2.x; hP2[i * 3 + 1] = th.p2.y; hP2[i * 3 + 2] = th.p2.z;
  hL[i] = th.launch; hD[i] = th.dur;
  hC[i * 3] = th.col[0]; hC[i * 3 + 1] = th.col[1]; hC[i * 3 + 2] = th.col[2];
});
const HEAD_VS = /* glsl */`
uniform float uTime;
attribute vec3 aP1;
attribute vec3 aP2;
attribute float aLaunch;
attribute float aDur;
attribute vec3 aCol;
varying vec3 vC;
varying float vA;
void main(){
  float h = (uTime - aLaunch) / aDur;
  float u = clamp(h, 0.0, 1.0);
  float iu = 1.0 - u;
  vec3 p = iu * iu * position + 2.0 * iu * u * aP1 + u * u * aP2;
  float on = step(0.0, h) * (1.0 - step(1.0, h));
  vA = on * (1.4 + 1.2 * smoothstep(0.0, 0.1, h));
  vC = aCol;
  gl_PointSize = 11.0;
  gl_Position = on > 0.5 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const HEAD_FS = /* glsl */`
varying vec3 vC;
varying float vA;
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float a = (exp(-r2 * 12.0) * 1.5 + exp(-r2 * 3.0) * 0.3) * vA;
  gl_FragColor = vec4(vC * a, 1.0);
}`;
const hGeo = new THREE.BufferGeometry();
hGeo.setAttribute('position', new THREE.BufferAttribute(hP0, 3));
hGeo.setAttribute('aP1', new THREE.BufferAttribute(hP1, 3));
hGeo.setAttribute('aP2', new THREE.BufferAttribute(hP2, 3));
hGeo.setAttribute('aLaunch', new THREE.BufferAttribute(hL, 1));
hGeo.setAttribute('aDur', new THREE.BufferAttribute(hD, 1));
hGeo.setAttribute('aCol', new THREE.BufferAttribute(hC, 3));
const heads = new THREE.Points(hGeo, additive(HEAD_VS, HEAD_FS));
heads.frustumCulled = false;
heads.renderOrder = 3;
scene.add(heads);

// uzak çekirdekler (yeni fikirler)
const sPos = new Float32Array(NS * 3), sIgn = new Float32Array(NS), sCol = new Float32Array(NS * 3);
const sSz = new Float32Array(NS), sPh = new Float32Array(NS);
for (let i = 0; i < NS; i++) {
  sPos[i * 3] = seedPos[i].x; sPos[i * 3 + 1] = seedPos[i].y; sPos[i * 3 + 2] = seedPos[i].z;
  sIgn[i] = ign[i];
  sCol[i * 3] = seedCol[i][0]; sCol[i * 3 + 1] = seedCol[i][1]; sCol[i * 3 + 2] = seedCol[i][2];
  sSz[i] = (2.0 + 6.0 * Math.pow(rng(), 3)) * (used[i] ? 1.6 : 1.0);
  sPh[i] = rng();
}
const SEED_VS = /* glsl */`
uniform float uTime;
attribute float aIgn;
attribute vec3 aCol;
attribute float aSz;
attribute float aPh;
varying vec3 vC;
varying float vA;
varying float vF;
void main(){
  float age = uTime - aIgn;
  float on = step(0.0, age);
  float a = max(age, 0.0);
  float flash = exp(-a * 2.8) * on;
  float tw = 0.8 + 0.2 * sin(uTime * 3.0 + aPh * 6.2831853);
  vA = on * smoothstep(0.0, 0.06, a) * (0.9 * tw + 5.0 * flash);
  vF = flash;
  vC = aCol;
  gl_PointSize = clamp(aSz * (1.0 + 4.0 * flash), 1.0, 64.0);
  gl_Position = on > 0.5 ? projectionMatrix * viewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SEED_FS = /* glsl */`
varying vec3 vC;
varying float vA;
varying float vF;
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float core = exp(-r * r * 18.0);
  float halo = exp(-r * r * 4.0) * 0.25;
  float spk = (exp(-abs(c.x) * 28.0) + exp(-abs(c.y) * 28.0)) * (1.0 - r) * (0.25 + vF);
  float a = (core + halo + spk) * vA * (1.0 - smoothstep(0.85, 1.0, r));
  gl_FragColor = vec4(vC * a, 1.0);
}`;
const sGeo = new THREE.BufferGeometry();
sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
sGeo.setAttribute('aIgn', new THREE.BufferAttribute(sIgn, 1));
sGeo.setAttribute('aCol', new THREE.BufferAttribute(sCol, 3));
sGeo.setAttribute('aSz', new THREE.BufferAttribute(sSz, 1));
sGeo.setAttribute('aPh', new THREE.BufferAttribute(sPh, 1));
const seeds = new THREE.Points(sGeo, additive(SEED_VS, SEED_FS));
seeds.frustumCulled = false;
seeds.renderOrder = 4;
scene.add(seeds);

// ------------------------------------------------------------------ çekirdek ışığı / flaş / şok halkası
const BB_VS = /* glsl */`
uniform float uScale;
varying vec2 vUv;
void main(){
  vUv = position.xy;
  vec4 mv = viewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uScale;
  gl_Position = projectionMatrix * mv;
}`;
const BB_FS = /* glsl */`
uniform float uCore;
uniform float uFlash;
uniform float uRing;
uniform float uRingA;
uniform float uScale;
varying vec2 vUv;
float sq(float x){ return x * x; }
void main(){
  vec2 p = vUv * uScale;
  float r = length(p);
  float edge = 1.0 - smoothstep(0.7, 1.0, length(vUv));
  float core = exp(-r * r * 90.0) * 3.0 + 0.012 / (r * r + 0.012) * 0.5;
  vec3 col = vec3(1.0, 0.78, 0.52) * core * uCore;
  col += vec3(0.55, 0.72, 1.0) * exp(-abs(p.y) * 70.0) * exp(-abs(p.x) * 0.9) * (uFlash * 3.0 + uCore * 0.12);
  col += vec3(0.6, 0.8, 1.0) * exp(-sq((r - uRing) * 7.0)) * uRingA * 0.6;
  gl_FragColor = vec4(col * edge, 1.0);
}`;
const billboard = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), additive(BB_VS, BB_FS, { depthTest: false }));
billboard.frustumCulled = false;
billboard.renderOrder = 10;
scene.add(billboard);

// ------------------------------------------------------------------ post-processing
const rtScene = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const rtPost = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.7, 0.55, 0.22);
const outputPass = new OutputPass();
const gradePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uFade;
uniform float uFlash;
varying vec2 vUv;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec2 d = vUv - 0.5;
  float ca = 0.0012 + 0.004 * uFlash;
  vec3 col;
  col.r = texture2D(tDiffuse, vUv - d * ca).r;
  col.g = texture2D(tDiffuse, vUv).g;
  col.b = texture2D(tDiffuse, vUv + d * ca).b;
  float v = length(d * vec2(1.0, 0.82));
  col *= 1.0 - 0.55 * smoothstep(0.25, 0.85, v);
  float g = hash12(vUv * vec2(1920.0, 1080.0) + fract(uTime * 7.31) * vec2(311.7, 183.3)) - 0.5;
  col += g * 0.022;
  col = max(col, vec3(0.0)) * uFade;
  gl_FragColor = vec4(col, 1.0);
}`
});
gradePass.renderToScreen = true;

function draw() {
  renderer.setRenderTarget(rtScene);
  renderer.clear();
  renderer.render(scene, camera);
  bloom.render(renderer, null, rtScene, 0, false);
  outputPass.render(renderer, rtPost, rtScene, 0, false);
  gradePass.render(renderer, null, rtPost, 0, false);
}

// ------------------------------------------------------------------ kamera
const lookTarget = new THREE.Vector3(0, 0, 0);
function placeCamera(t) {
  let d;
  if (t < T_NUC) d = 4.6 - 2.5 * (0.5 - 0.5 * Math.cos(Math.PI * t / T_NUC));
  else d = 2.1 + 23.9 * smoother(T_NUC, DURATION, t);
  const az = 0.4 + 2.1 * smoother(0, DURATION, t);
  const el = 0.08 + 0.36 * sm(4, DURATION, t);
  camera.position.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(d);
  const hh = 0.005 * d * (1 - 0.7 * sm(15, 20, t));
  camera.position.x += hh * (Math.sin(t * 1.1) + 0.5 * Math.sin(t * 2.3 + 1.3));
  camera.position.y += hh * (Math.sin(t * 1.3 + 2.0) + 0.5 * Math.sin(t * 2.9 + 0.4));
  camera.position.z += hh * (Math.sin(t * 0.9 + 4.0) + 0.5 * Math.sin(t * 2.1 + 2.2));
  const k = t - T_NUC;
  if (k > 0) { const s = 0.03 * Math.exp(-k * 5) * Math.sin(k * 38); camera.position.x += s * 0.6; camera.position.y += s; }
  camera.lookAt(lookTarget);
  camera.updateMatrixWorld();
  return camera.position.length();
}

// ------------------------------------------------------------------ zaman çizelgesi
const PX = H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
function update(t) {
  const dist = placeCamera(t);
  const a = t - T_NUC;
  let core = 0.12 * Math.exp(-sq((t - 5.35) / 0.12)) + 0.22 * Math.exp(-sq((t - 6.3) / 0.12));
  if (a < 0) core += 0.05 * sm(4.5, T_NUC, t);
  else core += 0.42 + 2.6 * Math.exp(-a * 3.0);
  core += 0.9 * Math.exp(-sq((t - PULSE_T) / 0.3)) + 0.2 * sm(PULSE_T, PULSE_T + 2.0, t);
  const flash = (a >= 0 ? Math.exp(-a * 4.0) : 0) + 0.3 * Math.exp(-sq((t - PULSE_T) / 0.25));

  U.uTime.value = t;
  U.uCore.value = core;
  U.uFlash.value = flash;
  U.uRing.value = Math.max(a, 0) * 5.5;
  U.uRingA.value = a >= 0 ? Math.exp(-a * 1.3) : 0;
  U.uScale.value = Math.max(2.5, U.uRing.value * 1.2 + 1.0);
  U.uGain.value = sm(0.0, 2.2, t);
  U.uAperture.value = (a < 0 ? 24 : 24 - 20 * sm(T_NUC, 12, t)) - 1.5 * sm(12, 20, t);
  U.uFocus.value = dist;
  U.uPx.value = PX;
  U.uNeb.value = 0.35 + 0.65 * sm(T_NUC, 12, t) + 0.3 * sm(15, 20, t);
  U.uHalo.value = Math.min(core, 3.0) * 0.35;
  U.uCoreDir.value.copy(camera.position).negate().normalize();

  bloom.strength = 0.7 + 1.3 * flash;
  gradePass.uniforms.uTime.value = t;
  gradePass.uniforms.uFade.value = sm(0.0, 1.8, t);
  gradePass.uniforms.uFlash.value = flash;
}

function renderAt(t) {
  let tt = Number(t);
  if (!Number.isFinite(tt)) tt = 0;
  tt = Math.min(Math.max(tt, 0), DURATION);
  update(tt);
  draw();
}
window.renderAt = renderAt;

// ------------------------------------------------------------------ oynatma
update(0);
renderer.compile(scene, camera);
const query = new URLSearchParams(window.location.search);
if (query.has('t')) {
  renderAt(parseFloat(query.get('t')));
} else {
  renderAt(0);
  let start = -1;
  const loop = now => {
    if (start < 0) start = now;
    const t = Math.min((now - start) / 1000, DURATION);
    renderAt(t);
    if (t < DURATION) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
</script>
</body>
</html>
```

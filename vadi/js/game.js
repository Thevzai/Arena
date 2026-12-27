/* VADİ — oyun akışı. */
(function () {
'use strict';
const V = window.VADI;
const { clamp, sat, lerp, smooth, damp, DEG, v3, m4 } = V;
const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem('vadi.' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('vadi.' + k, v); } catch (e) { /* özel sekme */ } } };

const coarse = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
const QS = {
  high: { name: 'high', ds: 5, dd: 4.6, density: 1, lods: [[120, 92], [54, 46], [26, 24]], lodD: [165, 560], cell: 2, trees: 12000, stones: 5200, leaf: [16, 120, 52], rockTex: 1024, shadow: 2048, shNear: 115, msaa: 4, fogDiv: 2, fogSteps: 26, dust: 1500, bseg: 4, brow: 26, balLod: 280, farEvery: 2, farTrees: true, treeD: 1100, maxPix: 2.3e6, minScale: 0.55 },
  low: { name: 'low', ds: 7.5, dd: 7, density: 0.75, lods: [[70, 58], [38, 34], [20, 20]], lodD: [105, 360], cell: 2.7, trees: 2400, stones: 1700, leaf: [6, 32, 20], rockTex: 1024, shadow: 1024, shNear: 85, msaa: 2, fogDiv: 3, fogSteps: 14, dust: 600, bseg: 2, brow: 16, balLod: 160, farEvery: 3, farTrees: false, treeD: 650, maxPix: 1.05e6, minScale: 0.5 }
};
const qPref = store.get('kalite') || 'auto';
const Q = Object.assign({}, QS[qPref === 'auto' ? (coarse ? 'low' : 'high') : qPref] || QS.high);

function fatal(title, text) {
  $('load').hidden = true; $('hata').hidden = false; $('hataBaslik').textContent = title; $('hataMetin').textContent = text;
}

/* ================================================================== açılış */
async function boot() {
  const canvas = $('sahne'), G = V.createGL(canvas);
  if (!G) { fatal('WebGL 2 açılamadı', 'Vadi, WebGL 2 destekleyen güncel bir tarayıcı ister. Chrome, Edge, Firefox ya da Safari\'nin son sürümünde donanım hızlandırmayı açıp yeniden dene.'); return; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fatal('Görüntü bağlantısı koptu', 'Ekran kartı oyunu bıraktı. Sayfayı yenileyince kaldığın yerden değil, en baştan başlarsın.'); });
  const step = async (label, p) => { $('yukMetin').textContent = label; $('yukCizgi').style.transform = 'scaleX(' + p + ')'; await new Promise(r => setTimeout(r, 24)); };
  await step('Şafak bekleniyor', 0.04);
  const P = V.buildPrograms(G);
  const W = await V.createWorld(Q, step);
  V.placeBalloons(W);
  const R = await V.createRenderer(G, P, W, Q, step);
  await step('Işık ayarlanıyor', 0.95);
  let k = 0; for (const p of G.programs) { G.finalize(p); if (++k % 4 === 0) await step('Işık ayarlanıyor', 0.95 + 0.05 * k / G.programs.length); }
  if (G.errors.length) { $('uyari').hidden = false; $('uyari').textContent = 'Bazı görsel katmanlar bu cihazda derlenemedi: ' + G.errors.map(e => e.slice(0, 220)).join(' | '); }
  run(G, W, R);
}

/* ================================================================== oyun */
function run(G, W, R) {
  const canvas = G.gl.canvas, A = V.createAudio(), F = V.createFlight(W), pilot = V.createPilot(G), chute = V.createChute(G), X = V.createActors(W, R.NT);
  const S = {
    mode: 'title', t: 0, time: 0, clock: 0, next: 0, last: -1, passed: 0, crashes: 0, minNear: 99, top: 0, paused: false, fade: 1, fadeT: 0, prog: 0, tunnel: 0,
    expo: 0.8, hintKey: '', touch: false, inv: store.get('ters') === '1', shake: 0, warnT: 0, gateFx: [0, 0, 0], chuteReady: false, cut: true, landT: 0, hintT: 0, rise: false, mor: 1, best: parseFloat(store.get('sure')) || 0
  };
  if (store.get('ses') === '0') A.muted = true;

  /* ---------------------------------------------------------- giriş */
  const keys = {}, inp = { x: 0, y: 0 }, stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const act = () => { A.start(); if (S.paused) return; if (S.mode === 'title') begin(); else if (S.mode === 'fly') openChute(); else if (S.mode === 'win' && S.t > 2.5) restart(); };
  addEventListener('keydown', e => {
    if (e.repeat) { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    keys[e.code] = true;
    if (/^Arrow/.test(e.code)) e.preventDefault();
    if (e.code === 'Space' || e.code === 'Enter') { if (e.target && e.target.tagName === 'BUTTON') return; e.preventDefault(); act(); }
    if (e.code === 'Escape' || e.code === 'KeyP') pause(!S.paused);
    if (e.code === 'KeyM') mute();
    if (e.code === 'KeyF') full();
    if (e.code === 'KeyR' && !S.paused && (S.mode === 'fly' || S.mode === 'chute')) crash('Son geçide dönülüyor', true);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const RAD = 64;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    A.start(); if (stick.id !== null) return; stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* sentetik olay */ }
    if (e.pointerType !== 'mouse') { S.touch = true; document.body.classList.add('dokun'); }
    drawStick();
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const l = Math.hypot(dx, dy);
    if (l > RAD * 1.35) { const k = (l - RAD * 1.35) / l; stick.ox += dx * k; stick.oy += dy * k; dx = e.clientX - stick.ox; dy = e.clientY - stick.oy; }
    stick.x = clamp(dx / RAD, -1, 1); stick.y = clamp(dy / RAD, -1, 1); drawStick();
  });
  const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; drawStick(); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  function drawStick() {
    const el = $('cubuk'), on = stick.id !== null && (S.mode === 'fly' || S.mode === 'chute' || S.mode === 'jump'); el.hidden = !on; if (!on) return;
    const ch = S.mode === 'chute', a = ch ? 'fren' : 'yüksel', b = ch ? 'hızlı in' : 'dal'; $('dokU').textContent = S.inv ? b : a; $('dokD').textContent = S.inv ? a : b;
    el.style.transform = 'translate(' + stick.ox + 'px,' + stick.oy + 'px)'; $('topuz').style.transform = 'translate(' + stick.x * RAD * 0.8 + 'px,' + stick.y * RAD * 0.8 + 'px)';
  }
  let padBtn = false;
  function readInput(dt) {
    const c = v => { const a = Math.abs(v); return Math.sign(v) * Math.max(0, (a - 0.08) / 0.92); };
    let x = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    let y = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0), an = false;
    if (S.inv) y = -y;
    if (stick.id !== null) { x = c(stick.x); y = c(-stick.y) * (S.inv ? -1 : 1); an = true; }
    const gp = navigator.getGamepads ? Array.from(navigator.getGamepads()).find(g => g && g.connected && g.axes.length > 1) : null;
    if (gp) { if (Math.hypot(gp.axes[0], gp.axes[1]) > 0.18) { x = c(gp.axes[0]); y = c(gp.axes[1]) * (S.inv ? -1 : 1); an = true; } const b = gp.buttons[0] && gp.buttons[0].pressed; if (b && !padBtn) act(); padBtn = b; }
    const rate = an ? 13 : 5.5; inp.x = damp(inp.x, x, rate, dt); inp.y = damp(inp.y, y, rate, dt);
  }

  /* ---------------------------------------------------------- arayüz */
  const show = (id, v) => { $(id).hidden = !v; };
  let msgT = 0;
  function say(big, small, sec) { $('mesajB').textContent = big || ''; $('mesajK').textContent = small || ''; $('mesaj').classList.remove('acik'); void $('mesaj').offsetWidth; $('mesaj').classList.add('acik'); msgT = sec || 2.6; }
  function hint(key, desk, touch) { if (S.hintKey === key) return; S.hintKey = key; S.hintT = key === 'open' ? 1e9 : 7; const el = $('ipucu'); el.classList.remove('acik'); if (desk) { el.textContent = S.touch || coarse ? (touch || desk) : desk; void el.offsetWidth; el.classList.add('acik'); } }
  const fmt = s => { const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; };
  function pause(p) {
    if (p && !(S.mode === 'fly' || S.mode === 'chute' || S.mode === 'jump' || S.mode === 'crash')) return;
    S.paused = p; show('dur', p); A.pause(p); if (p) { $('devam').focus({ preventScroll: true }); }
  }
  function mute() { A.muted = !A.muted; A.start(); A.mute(A.muted); store.set('ses', A.muted ? '0' : '1'); labels(); }
  function labels() {
    $('sesB').setAttribute('aria-pressed', String(!A.muted)); $('sesB').setAttribute('aria-label', A.muted ? 'Sesi aç' : 'Sesi kapat'); $('sesYol').style.opacity = A.muted ? 0 : 1; $('sesCiz').style.opacity = A.muted ? 1 : 0;
    $('tersB').textContent = 'Dikey yön: ' + (S.inv ? 'ters' : 'normal'); $('kaliteB').textContent = 'Görüntü: ' + ({ auto: 'otomatik', high: 'yüksek', low: 'hafif' }[store.get('kalite') || 'auto']);
    const u = S.inv ? 'burun kaldır' : 'dal', d = S.inv ? 'dal' : 'burun kaldır'; $('tusU').textContent = u; $('tusD').textContent = d;
  }
  $('atla').onclick = () => { A.start(); begin(); }; $('durB').onclick = () => { A.start(); $('durB').blur(); pause(true); }; $('sesB').onclick = () => { $('sesB').blur(); mute(); }; $('devam').onclick = () => pause(false);
  $('bastan').onclick = () => { pause(false); restart(); }; $('tekrar').onclick = () => { A.start(); restart(); };
  $('tersB').onclick = () => { S.inv = !S.inv; store.set('ters', S.inv ? '1' : '0'); labels(); };
  $('kaliteB').onclick = () => { const o = ['auto', 'high', 'low'], c = store.get('kalite') || 'auto'; store.set('kalite', o[(o.indexOf(c) + 1) % 3]); labels(); $('kaliteNot').hidden = false; };
  $('parasut').addEventListener('pointerdown', e => { e.preventDefault(); A.start(); openChute(); }); $('parasut').onclick = () => openChute();
  /* tam ekran: tarayıcı izin veriyorsa; telefonda yatay da kilitlenir */
  const root = document.documentElement, fsEl = () => document.fullscreenElement || document.webkitFullscreenElement, canFs = (document.fullscreenEnabled || document.webkitFullscreenEnabled) && (root.requestFullscreen || root.webkitRequestFullscreen);
  function full() {
    if (!canFs) return; $('tamB').blur();
    try {
      if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else Promise.resolve((root.requestFullscreen || root.webkitRequestFullscreen).call(root)).then(() => { if (coarse && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {});
    } catch (e) { /* tarayıcı izin vermedi */ }
  }
  function fsMark() { const on = !!fsEl(); $('tamB').setAttribute('aria-label', on ? 'Tam ekrandan çık' : 'Tam ekran'); $('tamYol').setAttribute('d', on ? 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5' : 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'); }
  if (canFs) { show('tamB', true); document.body.classList.add('tam'); $('tamB').onclick = full; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, fsMark); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); A.pause(true); } else if (!S.paused) A.pause(false); });
  labels();

  /* ---------------------------------------------------------- akış */
  const tip = W.tip, titlePilot = [tip[0], tip[1] + 0.97, tip[2]];
  const cam = { eye: [0, 0, 0], fwd: [0, 0, -1], up: [0, 1, 0], dir: [0, 0, -1], lag: [0, 0, 0], roll: 0, fov: 52, pv: [0, 0, 0], from: null, ft: 0 };
  function begin() {
    if (S.mode !== 'title') return;
    S.mode = 'jump'; S.t = 0; S.clock = 0; S.next = 0; S.last = -1; S.passed = 0; S.crashes = 0; S.minNear = 99; S.top = 0; S.rise = false; S.hintKey = ''; S.gateFx = [0, 0, 0]; S.leapt = S.chuteReady = S.prompt = false;
    show('giris', false); show('son', false); show('hud', true); document.body.classList.add('oyunda'); X.resetBirds(); X.trailReset();
    cam.from = { eye: cam.eye.slice(), fwd: cam.fwd.slice(), fov: cam.fov }; cam.ft = 0;
    F.reset(titlePilot, [0, 0, -0.01], 90 * DEG); A.motif('intro');
  }
  function restart() { S.mode = 'title'; S.fade = 1; S.prog = 0; S.cut = true; S.t = 1; begin(); titleCam(0); cam.from = { eye: cam.eye.slice(), fwd: cam.fwd.slice(), fov: cam.fov }; }
  function crash(txt, soft) {
    if (S.mode !== 'fly' && S.mode !== 'chute') return;
    S.mode = 'crash'; S.t = 0; S.shake = soft ? 0 : 1; if (!soft) { S.crashes++; A.crash(); X.burst(F.pos, 34, v3.mul(F.vel, 0.10), 9, 2.4, 0.75, 2.6, dustCol(1)); }
    say(txt, S.last >= 0 ? (S.last + 1) + '. geçitten devam' : 'Baştan başlıyorsun', 2.2); hint('x', ''); S.crashVel = v3.mul(F.vel, 0.06); show('parasut', false);
  }
  function respawn() {
    if (S.last < 0) { F.reset([0, 288, -66], [0, -15, -38], -24 * DEG); }
    else { const g = W.gates[S.last]; const y = g.c[1]; F.reset([g.c[0] + g.F.f[0] * 14, y, g.c[2] + g.F.f[2] * 14], [g.F.f[0] * 48, -2, g.F.f[2] * 48], -2 * DEG); }
    S.mode = 'fly'; S.t = 0; S.next = S.last + 1; S.cut = true; cam.dir = v3.norm(F.vel); cam.lag = [0, 0, 0]; cam.pv = F.vel.slice(); cam.roll = 0; cam.from = null; X.trailReset(); S.hintKey = ''; S.warnT = 0; S.safe = 0.6; S.chuteReady = S.prompt = false;
  }
  function openChute() {
    if (S.mode !== 'fly') return;
    if (!S.chuteReady) { if (S.t > 1 && msgT < 1) say('Henüz değil', 'Paraşüt vadinin sonunda açılır', 1.6); return; }
    S.mode = 'chute'; S.t = 0; drawStick(); F.open = 0; F.turn = 0; F.brake = 0; F.stall = 0; F.psi = Math.atan2(F.vel[0], -F.vel[2]); A.chute(); S.shake = 0.6; show('parasut', false); X.trailReset();
    hint('chute', 'A D ile dön, W hızlı in, S fren. Yere yakınken S ile yumuşak bas', 'Sağ sol dön. Yukarı fren, aşağı hızlı iniş. Yere yakınken yukarı it');
    if (S.inv) hint('chuteI', 'A D ile dön, S hızlı in, W fren. Yere yakınken W ile yumuşak bas', 'Sağ sol dön. Aşağı fren, yukarı hızlı iniş. Yere yakınken aşağı çek');
  }
  function land() {
    const d = Math.hypot(F.pos[0] - W.LAND.x, F.pos[2] - W.LAND.z);
    if (d > W.LAND.r) { S.mode = 'chute'; crash('Alanın dışına indin'); return; }
    S.mode = 'win'; S.t = 0; F.pos[1] = W.T.height(F.pos[0], F.pos[2]) + 0.97; F.vel = [0, 0, 0]; A.land(); A.motif('win'); X.burst([F.pos[0], F.pos[1] - 0.9, F.pos[2]], 16, [0, 0.4, 0], 3.2, 1.3, 0.5, 2.2, dustCol(1)); hint('x', ''); show('hud', false); document.body.classList.remove('oyunda');
    const best = S.best && S.best < S.clock ? S.best : S.clock, isB = !S.best || S.clock < S.best; S.best = best; store.set('sure', best.toFixed(1));
    $('sSure').textContent = fmt(S.clock); $('sEn').textContent = isB ? 'Şimdiye dek en iyi' : 'En iyi ' + fmt(best);
    $('sHiz').textContent = Math.round(S.top * 3.6); $('sYakin').textContent = S.minNear < 90 ? S.minNear.toFixed(1).replace('.', ',') : '–'; $('sGecit').textContent = S.passed + '/3'; $('sKaza').textContent = S.crashes;
    $('sBas').textContent = d < 9 ? 'Tam ortasına indin' : d < 30 ? 'İndin' : 'Kıyısından da olsa indin';
  }

  /* ---------------------------------------------------------- ışık: güneş yol boyunca yükselir */
  const L = {};
  function light() {
    const u = S.prog, el = lerp(6.2, 17.5, u) * DEG, az = lerp(-49, -44, u) * DEG;
    L.sun = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
    L.sunCol = v3.lerp([3.5, 1.66, 0.66], [3.75, 2.58, 1.52], smooth(0, 0.9, u)); L.skyAmb = v3.lerp([0.42, 0.355, 0.335], [0.50, 0.455, 0.425], u);
    L.gndAmb = v3.lerp([0.25, 0.170, 0.110], [0.34, 0.245, 0.160], u); L.hazeAmb = v3.lerp([0.50, 0.380, 0.300], [0.50, 0.405, 0.325], u);
  }
  const dustCol = k => { const c = v3.add(v3.mul(L.sunCol, 0.17), v3.mul(L.skyAmb, 0.55)); return [c[0] * 0.80 * k, c[1] * 0.73 * k, c[2] * 0.68 * k]; };

  /* ---------------------------------------------------------- kamera */
  function vfov(deg) { const asp = canvas.width / canvas.height, v = deg * DEG; if (asp >= 1.25) return v; const need = 2 * Math.atan(Math.tan(v / 2) * 1.25 / asp); return Math.min(lerp(v, need, 0.62), 98 * DEG); }
  function titleCam(dt) {
    const t = S.time, tall = canvas.height > canvas.width;
    cam.eye = [tip[0] + (tall ? 1.5 : 2.7) + 0.35 * Math.sin(t * 0.13), tip[1] + 1.55 + 0.18 * Math.sin(t * 0.17), tip[2] + 5.0 + 0.3 * Math.cos(t * 0.11)];
    const tx = tall ? -5.5 : -8.0; cam.fwd = v3.norm(v3.sub([tip[0] + tx, tip[1] - (tall ? 11.5 : 3.4), tip[2] - 40], cam.eye)); cam.up = [0, 1, 0]; cam.fov = 50; S.shake = 0;
  }
  function chaseCam(dt) {
    const ch = S.mode === 'chute', sp = v3.len(F.vel);
    let vd = v3.norm(F.vel); if (ch) vd = v3.norm([Math.sin(F.psi), -0.20, -Math.cos(F.psi)]);
    /* atlayışta ufuk kadrajda kalır: vadi pilotun önünde açılır, kamera yere dikilmez */
    const low = lerp(-0.90, -0.52, S.mode === 'jump' ? 1 : smooth(3.2, 0.6, S.clock - 2.7) * sat(1 + inp.y));
    if (vd[1] < low) { const h = Math.hypot(vd[0], vd[2]) || 1, k = Math.sqrt(1 - low * low) / h; vd = [vd[0] * k, low, vd[2] * k]; }
    cam.dir = v3.norm(v3.lerp(cam.dir, vd, 1 - Math.exp(-(ch ? 1.9 : 4.4) * dt)));
    const acc = v3.mul(v3.sub(F.vel, cam.pv), 1 / Math.max(dt, 0.001)); cam.pv = F.vel.slice();
    const al = Math.min(v3.len(acc), 45) / Math.max(v3.len(acc), 0.01); cam.lag = v3.lerp(cam.lag, v3.mul(acc, -0.024 * al), 1 - Math.exp(-4.5 * dt));
    let r = v3.norm(v3.cross(cam.dir, [0, 1, 0])); const u = v3.cross(r, cam.dir);
    const k = ch ? smooth(0, 1.6, S.t) : 0, dist = lerp(lerp(4.5, 6.9, sat((sp - 26) / 70)), 14.5, k), hgt = lerp(1.15, 4.2, k);
    let eye = v3.add(v3.mad(v3.mad(F.pos, cam.dir, -dist), u, hgt), cam.lag);
    for (let i = 0; i < 2; i++) { const d = W.dist(eye[0], eye[1], eye[2]).d; if (d < 1.0) { const n = W.normal(eye[0], eye[1], eye[2]); eye = v3.mad(eye, v3.len(n) > 0.5 ? n : [0, 1, 0], Math.min(1.05 - d, 4)); } }
    const look = v3.mad(v3.mad(F.pos, cam.dir, 15), u, lerp(0.5, 1.2, k));
    cam.roll = damp(cam.roll, F.roll * (ch ? 0.12 : 0.44), 3.6, dt);
    const near = sat(1 - F.near / 9) * sat(sp / 50), sh = S.shake * 0.6 + near * 0.13 + Math.pow(sat((sp - 48) / 50), 2) * 0.10 + F.stall * 0.10, T = S.time;
    const j = [Math.sin(T * 37) + Math.sin(T * 61 + 1), Math.sin(T * 43 + 2) + Math.sin(T * 71), 0];
    let fwd = v3.norm(v3.sub(look, eye)); fwd = v3.norm(v3.add(fwd, v3.add(v3.mul(r, j[0] * sh * 0.017), v3.mul(u, j[1] * sh * 0.017))));
    cam.fov = damp(cam.fov, (ch ? 54 : 57) + 27 * sat((sp - 34) / 62), 3, dt);
    cam.eye = eye; cam.fwd = fwd; cam.up = v3.add(v3.mul(u, Math.cos(cam.roll)), v3.mul(r, Math.sin(cam.roll)));
    if (cam.from) { cam.ft += dt; const q = smooth(0.35, 2.3, cam.ft); if (q >= 1) cam.from = null; else { cam.eye = v3.lerp(cam.from.eye, eye, q); cam.fwd = v3.norm(v3.lerp(cam.from.fwd, fwd, q)); cam.up = v3.norm(v3.lerp([0, 1, 0], cam.up, q)); } }
  }
  function winCam(dt) {
    const a = F.psi + 2.4 + S.t * 0.10, d = lerp(6, 10.5, smooth(0, 7, S.t)), c = F.pos;
    const eye = [c[0] - Math.sin(a) * d, c[1] + lerp(0.6, 2.6, smooth(0, 8, S.t)), c[2] + Math.cos(a) * d], g = W.T.height(eye[0], eye[2]) + 0.6; if (eye[1] < g) eye[1] = g;
    const k = 1 - Math.exp(-2.0 * dt), wide = canvas.width > canvas.height * 1.1, f = v3.norm(v3.sub([c[0], c[1] + (wide ? 0.6 : -0.9), c[2]], eye)), r = v3.norm(v3.cross(f, [0, 1, 0]));
    cam.eye = v3.lerp(cam.eye, eye, k); cam.fwd = v3.norm(v3.lerp(cam.fwd, v3.norm(v3.mad(f, r, wide ? 0.34 : 0)), k)); cam.up = v3.norm(v3.lerp(cam.up, [0, 1, 0], k)); cam.fov = damp(cam.fov, 50, 1.5, dt);
  }

  /* ---------------------------------------------------------- pilot duruşu */
  const PM = { m: new Float32Array(16), c: new Float32Array(16), tips: [[0, 0, 0], [0, 0, 0]] };
  function posePilot(dt) {
    const p = pilot.pose, k = 1 - Math.exp(-5.5 * dt), to = (n, v) => { p[n] = lerp(p[n], v, k); };
    p.t = S.time; const m = S.mode;
    if (m === 'title' || (m === 'jump' && !S.leapt)) { to('arm', 17 + (m === 'jump' ? 26 : 0)); to('leg', 0.16); to('foot', 84); to('head', 8); to('flex', 0.0); to('bend', 0); to('flut', 0.22); to('armL', 1.5 * Math.sin(S.time * 0.9)); to('armR', 1.5 * Math.sin(S.time * 0.8 + 1)); }
    else if (m === 'win') { const c = S.t > 0.7 && S.t < 4.2; to('arm', c ? 152 : 22); to('leg', 0.22); to('foot', 84); to('head', c ? 0 : 10); to('flex', 0); to('bend', 0); to('flut', 0.15); to('armL', 0); to('armR', 0); }
    else if (m === 'chute') { to('arm', lerp(95, 158 - 62 * F.brake, F.open)); to('armL', 40 * Math.min(0, F.turn)); to('armR', -40 * Math.max(0, F.turn)); to('leg', 0.30); to('foot', 40); to('head', 24); to('flex', 0); to('bend', 0.1); to('flut', 0.35); }
    else {
      const dv = Math.max(0, -inp.y), open = m === 'jump' || (F.launch > 3.4) ? 0.85 : 1;
      to('arm', (84 - 17 * dv + 4 * Math.max(0, inp.y)) * open); to('armL', -7 * inp.x); to('armR', 7 * inp.x); to('leg', 1 - 0.35 * dv); to('foot', 6); to('head', 66 - F.pitch / DEG * 0.25);
      to('flex', clamp((F.load - 1) * 0.035, -0.05, 0.12)); to('bend', 0.25 + 0.9 * Math.max(0, inp.y) - 0.25 * dv); to('flut', 0.25 + sat(F.air / 80) * 0.75 + F.stall * 1.6);
    }
    pilot.update();
    const pos = F.pos, ps = F.psi, cp = Math.cos(F.pitch), sp = Math.sin(F.pitch), cs = Math.cos(ps), sn = Math.sin(ps);
    let f = [sn * cp, sp, -cs * cp], u0 = [-sn * sp, cp, cs * sp], r0 = [cs, 0, sn], cr = Math.cos(F.roll), sr = Math.sin(F.roll);
    let r = v3.sub(v3.mul(r0, cr), v3.mul(u0, sr)), u = v3.add(v3.mul(u0, cr), v3.mul(r0, sr));
    const cu = v3.add([0, cr, 0], v3.mul(r0, sr)), fh = [sn, 0, -cs];
    if (m === 'chute' || (m === 'win')) { const q = m === 'win' ? 1 : smooth(0.1, 0.95, F.open), hf = v3.norm(v3.mad(cu, fh, m === 'win' ? 0.02 : 0.14)); f = v3.norm(v3.lerp(f, hf, q)); r = v3.norm(v3.lerp(r, r0, q)); u = v3.norm(v3.cross(r, f)); r = v3.cross(f, u); }
    if (m === 'title' || m === 'jump') { const sway = m === 'title' ? 0.012 * Math.sin(S.time * 0.7) : 0; f = v3.norm(v3.mad(f, r0, sway)); }
    PM.m = m4.basis(r, u, v3.mul(f, -1), pos);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, a = (p.arm + (s < 0 ? p.armL : p.armR)) * DEG, q = m4.point(PM.m, [s * (0.185 + 0.74 * Math.sin(a)), 0.74 * (p.flex - 0.03), -0.50 + 0.74 * Math.cos(a)]); PM.tips[i] = [q[0], q[1], q[2]]; }
    if (m === 'chute' || (m === 'win' && S.t < 9)) {
      const cst = chute.st, fall = m === 'win' ? smooth(0.1, 2.6, S.t) : 0, o = F.open; cst.t = S.time; cst.turn = F.turn; cst.brake = F.brake;
      cst.open = m === 'win' ? lerp(1, 0.55, fall) : sat(smooth(0.10, 1, o) * (1 + 0.16 * Math.sin(o * Math.PI))); chute.refresh();
      const c = Math.cos(fall * 1.48), s = Math.sin(fall * 1.48), uu = v3.sub(v3.mul(cu, c), v3.mul(fh, s)), ff = v3.add(v3.mul(fh, c), v3.mul(cu, s)), rr = v3.norm(v3.cross(ff, uu)), u2 = v3.cross(rr, ff);
      PM.c = m4.basis(rr, u2, v3.mul(ff, -1), v3.add(pos, v3.mul(cu, 0.45)));
    }
  }

  /* ---------------------------------------------------------- oyun adımı */
  function gates(prev) {
    if (S.next > 2) return; const g = W.gates[S.next], rel = p => v3.dot(v3.sub(p, g.c), g.F.f), a = rel(prev), b = rel(F.pos);
    if (!(a < 0 && b >= 0)) return;
    const u = v3.dot(v3.sub(F.pos, g.c), g.F.r), v = F.pos[1] - g.c[1], i = S.next; S.next++;
    if (Math.hypot(u, v) < g.r * 1.28) { S.last = i; S.passed++; S.gateFx[i] = 1; A.gateWhoosh(); A.motif('gate' + i); say((i + 1) + '. geçit', ['Kanyona giriyorsun', 'Balonlara doğru yüksel', 'Şimdi mor ışığa'][i], 2.6); }
    else { A.motif('miss'); say('Geçidi kaçırdın', 'Çarparsan ' + (S.last < 0 ? 'baştan' : (S.last + 1) + '. geçitten') + ' başlarsın', 2.6); }
  }
  function hints() {
    const s = -F.pos[2], h = F.pos[1] - W.floorLin(s), i = S.inv;
    if (F.stall) hint('stall', 'Düşüyorsun. Hızlanana kadar bekle', 'Düşüyorsun. Hızlanana kadar bekle');
    else if (F.air < 32 && F.launch <= 0 && S.t > 2) hint('slow', 'Hız bitiyor. ' + (i ? 'S' : 'W') + ' ile dal', 'Hız bitiyor. Parmağını ' + (i ? 'yukarı' : 'aşağı') + ' it');
    else if (s < 700) { if (S.clock > 4) hint('basic', (i ? 'S dal, W burnunu kaldır' : 'W dal, S burnunu kaldır') + ', A D dön', 'Ekrana basıp sürükle: ' + (i ? 'aşağı yüksel, yukarı dal' : 'yukarı yüksel, aşağı dal')); }
    else if (s < 1250 && h > 135) hint('forest', 'Dal, bacaların arasına gir');
    else if (s > 2520 && s < 2985 && h > 62) hint('g2', 'Geçit alçakta. Dal ve içinden geç');
    else if (s > 3130 && s < 3900) hint('rise', 'Güneş havayı ısıtıyor. Burnunu kaldır, yükselen havaya bin');
    else if (S.chuteReady && S.prompt) hint('open', 'Şimdi. Boşluk tuşuyla paraşütü aç', 'Şimdi. Paraşütü aç');
    else hint('none', '');
  }
  function flyStep(dt) {
    const prev = F.pos.slice(); F.step(dt, inp.y, inp.x, S.mode === 'jump' || (S.safe || 0) > 0); S.safe = Math.max(0, (S.safe || 0) - dt);
    if (S.mode === 'jump') return;
    S.top = Math.max(S.top, F.air); if (F.near < S.minNear && F.near > 0 && F.nearKind !== 4 && S.t > 1) S.minNear = Math.max(0.5, F.near);
    gates(prev);
    const s = -F.pos[2], ld = Math.hypot(F.pos[0] - W.LAND.x, F.pos[2] - W.LAND.z), lh = F.pos[1] - W.LAND.y, d = Math.abs(F.pos[0] - W.cx(s));
    S.chuteReady = s > 4640 && s < W.S_LAND + 260 && F.ground > 20; S.prompt = lh - 14 > (ld - 30) / 2.75 || (F.ground < 55 && ld < 900);
    show('parasut', S.chuteReady); $('parasut').classList.toggle('simdi', S.chuteReady && S.prompt);
    if (!S.rise && S.next === 2 && F.up > 6) { S.rise = true; A.motif('rise'); }
    /* yakın geçişte kayadan kalkan toz */
    if (F.near < 5.5 && F.air > 35 && F.nearKind !== 4 && Math.random() < dt * 26) { const n = W.normal(F.pos[0], F.pos[1], F.pos[2]); X.puff(v3.mad(F.pos, n, -F.near), v3.add(v3.mul(F.vel, 0.12), v3.mul(n, 1.5)), 0.7, 1.7, 0.34, 1.5, dustCol(1)); }
    if (F.event === 'graze') { A.graze(); S.shake = Math.max(S.shake, 0.75); X.burst(v3.mad(F.pos, F.normal, -0.7), 12, v3.mul(F.vel, 0.25), 5, 0.9, 0.6, 1.3, dustCol(1)); if (navigator.vibrate) try { navigator.vibrate(40); } catch (e) { /* yok say */ } }
    if (F.event === 'crash') { if (navigator.vibrate) try { navigator.vibrate(120); } catch (e) { /* yok say */ } crash(F.nearKind === 4 ? 'Balona çarptın' : F.nearKind === 1 ? 'Yere çarptın' : 'Kayaya çarptın'); return; }
    if (d > W.tW(s) + 330) { S.warnT += dt; if (msgT <= 0) say('Vadiye dön', '', 1.5); if (S.warnT > 7) crash('Vadiden çıktın', true); } else S.warnT = 0;
    if (s > W.S_LAND + 420) crash('İniş alanını geçtin', true);
    hints();
  }
  function step(dt) {
    S.t += dt; readInput(dt); S.shake = damp(S.shake, 0, 2.6, dt); if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('mesaj').classList.remove('acik'); }
    if (S.hintT > 0 && (S.hintT -= dt) <= 0) $('ipucu').classList.remove('acik');
    for (let i = 0; i < 3; i++) if (S.gateFx[i] > 0) S.gateFx[i] = S.gateFx[i] + dt * 1.3;
    if (S.mode !== 'title' && S.mode !== 'win') S.clock += dt;
    switch (S.mode) {
      case 'title': F.pos = titlePilot.slice(); F.pitch = 90 * DEG; F.roll = 0; F.psi = -0.10; F.vel = [0, 0, 0]; F.air = 0; F.near = 99; titleCam(dt); break;
      case 'jump':
        if (!S.leapt) { const q = smooth(0, 0.62, S.t); F.pos = [titlePilot[0], titlePilot[1] - 0.10 * Math.sin(q * Math.PI), titlePilot[2] - 0.55 * q]; F.pitch = lerp(90, 58, q) * DEG; F.psi = -0.10 * (1 - q); F.vel = [0, 0, -1]; F.near = 99;
          if (S.t > 0.64) { S.leapt = true; const p = F.pos.slice(); F.reset(p, [0, 2.6, -7.2], 58 * DEG); F.launch = 5.2; F.pr = -1.1; A.jump(); X.burst([p[0], tip[1] + 0.1, p[2] + 0.3], 9, [0, 0.4, -1.4], 2, 0.6, 0.45, 1.8, dustCol(1)); } }
        else { flyStep(dt); if (S.t > 2.7) { S.mode = 'fly'; S.t = 0; } }
        chaseCam(dt); break;
      case 'fly': flyStep(dt); chaseCam(dt); break;
      case 'crash':
        F.pos = v3.mad(F.pos, S.crashVel, dt * 0.25); cam.eye = v3.mad(cam.eye, cam.fwd, -dt * 1.6); cam.eye[1] += dt * 0.7;
        if (S.t > 1.35) respawn(); break;
      case 'chute': F.stepChute(dt, inp.y, inp.x); if (F.event === 'land') land(); else if (F.event === 'crash') crash('Kayaya çarptın'); if (S.mode === 'chute') chaseCam(dt); break;
      case 'win': F.near = 99; F.air = damp(F.air, 0, 2, dt); F.roll = damp(F.roll, 0, 3, dt); F.pitch = 90 * DEG; winCam(dt); if (S.t > 1.7 && $('son').hidden) show('son', true); break;
    }
    const fadeTo = S.mode === 'crash' ? (S.t > 0.62 ? 1 : 0) : 0; S.fade = damp(S.fade, fadeTo, S.mode === 'crash' ? 7 : 2.4, dt); if (S.fade < 0.002) S.fade = 0;
    const s = clamp(-F.pos[2], 0, W.S_LAND); S.prog = damp(S.prog, S.mode === 'title' ? 0 : s / W.S_LAND, 0.9, dt);
    S.tunnel = W.inTunnel(cam.eye[0], cam.eye[1], cam.eye[2]);
    const ex = lerp(0.80, 1.85, S.tunnel); S.expo = damp(S.expo, ex, ex > S.expo ? 2.6 : 1.25, dt);
    /* ışığın içine girince göz alışır, altın sabah geri gelir */
    { const q = Math.hypot(cam.eye[0] - W.LAND.x, cam.eye[2] - W.LAND.z); S.mor = damp(S.mor, S.mode === 'win' ? 0.28 : lerp(0.55, 1, smooth(30, 130, q)), 1.4, dt); }
    light(); X.balloons(dt, S.time, cam.eye, v3.norm(v3.cross(cam.fwd, cam.up))); X.birdsStep(dt, S.time, F.pos, F.vel, () => A.birds()); X.puffStep(dt); posePilot(dt);
    if (S.mode === 'fly') X.trailStep(PM.tips, cam.eye, sat((Math.abs(F.load) - 1.35) / 1.6) * sat((F.air - 34) / 20)); else X.trail.on = false;
    /* ses */
    let pan = 0; if (S.mode === 'fly' && F.near < 22) { const n = W.normal(F.pos[0], F.pos[1], F.pos[2]); pan = -v3.dot(n, [Math.cos(F.psi), 0, Math.sin(F.psi)]); }
    A.update({ air: S.mode === 'crash' ? 4 : F.air, load: F.load, near: F.near, nearPan: pan, stall: S.mode === 'fly' ? Math.max(F.stall, 0.7 * smooth(34, 27, F.air) * (F.launch > 0 ? 0 : 1)) : 0, chute: S.mode === 'chute', still: S.mode === 'title' || S.mode === 'win', fires: X.fires, pad: S.mode === 'win' ? 0.13 : S.mode === 'title' ? 0.10 : 0.065 });
  }

  /* ---------------------------------------------------------- gösterge */
  const hv = {}; const put = (id, v) => { if (hv[id] !== v) { hv[id] = v; $(id).textContent = v; } };
  function hud() {
    if (S.mode === 'title' || S.mode === 'win') return;
    put('hiz', String(Math.round(F.air * 3.6))); put('yuk', String(Math.max(0, Math.round(F.ground > 900 ? 0 : F.pos[1] - W.T.height(F.pos[0], F.pos[2])))));
    $('hizK').classList.toggle('az', S.mode === 'fly' && F.launch <= 0 && F.air < 32);
    $('yolN').style.left = (100 * clamp(-F.pos[2] / W.S_LAND, 0, 1)).toFixed(2) + '%';
    for (let i = 0; i < 3; i++) { const c = S.next > i ? (S.gateFx[i] > 0 ? 'g gecti' : 'g kacti') : 'g'; if (hv['g' + i] !== c) { hv['g' + i] = c; $('g' + i).className = c; } }
    /* hedef işareti */
    const el = $('hedef'), vp = R.vp, show_ = vp && (S.mode === 'fly' || S.mode === 'chute'); if (!show_) { el.hidden = true; return; }
    const g = S.mode === 'fly' && S.next < 3 ? W.gates[S.next].c : [W.LAND.x, W.LAND.y + 2, W.LAND.z], q = m4.point(vp, g); let x = q[0] / Math.abs(q[3] || 1), y = q[1] / Math.abs(q[3] || 1);
    const w = innerWidth, h = innerHeight, dist = v3.dist(g, F.pos); if (q[3] < 0) y = -1; const out = q[3] < 0 || Math.abs(x) > 0.92 || Math.abs(y) > 0.84; if (out) { const m = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.84, 0.001); x /= m; y /= m; }
    el.hidden = dist < 45; el.classList.toggle('mor', S.next > 2 || S.mode === 'chute'); el.classList.toggle('kenar', out); el.style.transform = 'translate(' + ((x * 0.5 + 0.5) * w).toFixed(1) + 'px,' + ((0.5 - y * 0.5) * h).toFixed(1) + 'px)'; put('hedefM', dist > 950 ? (dist / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(dist / 10) * 10 + ' m');
  }

  /* ---------------------------------------------------------- görüntü */
  let scale = 1, cw = 0, chh = 0, acc = 0, cnt = 0, slow = 0, lastDrop = -99, ups = 0, drops = 0;
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight); let d = Math.min(window.devicePixelRatio || 1, 2); d = Math.min(d, Math.sqrt(Q.maxPix / (w * h)));
    d = Math.max(d, 0.5); const nw = Math.max(1, Math.round(w * d)), nh = Math.max(1, Math.round(h * d)); if (nw !== cw || nh !== chh) { cw = nw; chh = nh; canvas.width = nw; canvas.height = nh; }
    R.resize(cw * scale, chh * scale);
  }
  /* kare hızı düşerse çözünürlük, yetmezse sis ve kenar yumuşatma kısılır */
  function adapt(ms) {
    if (S.t < 1.2 || ms > 200) return; acc += ms; cnt++; if (cnt < 40) return; const m = acc / cnt; acc = cnt = 0;
    if (m > 21.5) { slow++; if (slow >= 2) { slow = 0; lastDrop = S.time; drops++; if (scale > Q.minScale + 0.01) scale = Math.max(Q.minScale, scale * (m > 32 ? 0.78 : 0.88)); else if (Q.fogSteps > 10) { Q.fogSteps = Math.max(10, Q.fogSteps - 6); Q.farEvery = 4; } else if (Q.msaa > 0) { Q.msaa = 0; R.touch(); } } }
    else { slow = 0; if (m < 17.6 && scale < 1 && ups < 3 && S.time - lastDrop > 9) { ups++; lastDrop = S.time; scale = Math.min(1, scale * 1.10); } }
  }
  function draw(dt) {
    resize();
    const fx = R.fxList; fx.length = 0; const T = S.time, e = cam.eye;
    for (let i = 0; i < 3; i++) {
      const g = W.gates[i], d = v3.dist(g.c, e), t = S.gateFx[i]; let k = 0, r = g.r;
      if (t > 0) { k = Math.max(0, 1 - (t - 1) / 1.5) * 1.6; r *= 1 + (t - 1) * 0.35; } else if (S.next === i) k = 1; else if (S.next < i) k = 0.35;
      k *= Math.exp(-d / 2600) * smooth(3, 16, d); if (S.mode === 'title') k *= 0.5;
      if (k > 0.01) fx.push({ o: g.c, a: v3.mul(g.F.r, r / 0.84), b: [0, r / 0.84, 0], c: [2.5, 1.50, 0.52], mode: 0, k: k * (0.9 + 0.1 * Math.sin(T * 2.2)) });
    }
    const Ld = W.LAND, lx = Ld.x - e[0], lz = Ld.z - e[2], ld = Math.hypot(lx, lz), wd = Math.max(24, ld * 0.013), H = 380, close = smooth(20, 260, ld);
    fx.push({ o: [Ld.x, Ld.y - 0.20 + clamp((ld - 50) * 0.008, 0, 3), Ld.z], a: [Ld.r / 0.95, 0, 0], b: [0, 0, Ld.r / 0.95], c: [0.95, 0.22, 1.85], mode: 2, k: 1.25 * S.mor });
    fx.push({ o: [Ld.x, Ld.y + H, Ld.z], a: [-lz / Math.max(ld, 1) * wd, 0, lx / Math.max(ld, 1) * wd], b: [0, H, 0], c: [0.80, 0.19, 1.60], mode: 1, k: lerp(0.12, 1.15, close) * lerp(1, 0.55, smooth(1500, 5600, ld)) * S.mor });
    const sp = v3.len(F.vel), flying = S.mode === 'fly' || S.mode === 'jump';
    R.frame({
      eye: cam.eye, fwd: cam.fwd, up: cam.up, fov: vfov(cam.fov), time: T, sun: L.sun, sunCol: L.sunCol, skyAmb: L.skyAmb, gndAmb: L.gndAmb, hazeAmb: L.hazeAmb, beaconI: (1.7 + 0.25 * Math.sin(T * 1.9)) * S.mor * S.mor, dark: 1 - 0.80 * S.tunnel,
      pilotOn: S.mode !== 'crash' || S.crashSoft, pilotM: PM.m, pilot: pilot, chuteOn: S.mode === 'chute' || (S.mode === 'win' && S.t < 9), chuteM: PM.c, chute: chute, puffs: X.puffs, birds: X.birds, trail: X.trail,
      vel: S.mode === 'crash' ? [0, 0, 0] : F.vel, velDir: sp > 5 ? v3.mul(F.vel, 1 / sp) : cam.fwd, streak: 0.013, updraft: sat(F.up / 15), blur: flying ? sat((F.air - 46) / 52) : 0, fade: S.fade, fadeC: [0.60, 0.42, 0.25], stall: flying && F.stall ? 1 : 0, exposure: S.expo, cut: S.cut
    });
    S.cut = false;
  }

  /* ---------------------------------------------------------- döngü */
  let lt = 0, bad = 0;
  function tick(now) {
    requestAnimationFrame(tick); const ms = lt ? now - lt : 16; lt = now; const dt = Math.min(ms / 1000, 0.05); if (dt <= 0) return;
    if (S.paused) return;
    try { S.time += dt; step(dt); draw(dt); hud(); adapt(ms); bad = 0; }
    catch (err) { console.error(err); if (++bad > 20) { S.paused = true; fatal('Oyun durdu', String(err && err.message || err)); } }
  }
  light(); titleCam(0); show('load', false); show('giris', true);
  V.debug = { S, F, W, R, G, Q, cam, act, inp };
  requestAnimationFrame(tick);
}

boot().catch(err => { console.error(err); fatal('Vadi açılamadı', String(err && err.message || err)); });
})();

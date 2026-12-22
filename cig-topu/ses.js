/* ÇIĞ TOPU - ses (WebAudio, dış dosya yok) */
(function () {
'use strict';
var ac = null, olc = null, ana, efektYol, muzikYol, gurultu, yG, yF, sessizMi = false;
var mAd = null, mZaman = null, mAdim = 0, mSira = 0;
var PENTA = [0, 2, 4, 7, 9];

function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }

function baslat() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  var C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C();
  var sik = ac.createDynamicsCompressor();
  sik.threshold.value = -16; sik.knee.value = 20; sik.ratio.value = 8; sik.attack.value = .004; sik.release.value = .2;
  ana = ac.createGain(); ana.gain.value = sessizMi ? 0 : .8;
  /* yumuşak tavan: 0.7 altı aynen geçer, üstü en çok ~0.9 */
  var tavan = ac.createWaveShaper(), egri = new Float32Array(2049);
  for (var j = 0; j < egri.length; j++) {
    var x = j / 1024 - 1, m = Math.abs(x);
    egri[j] = m < .7 ? x : Math.sign(x) * (.7 + .25 * Math.tanh((m - .7) / .25));
  }
  tavan.curve = egri;
  sik.connect(ana); ana.connect(tavan); tavan.connect(ac.destination);
  olc = ac.createAnalyser(); olc.fftSize = 2048; tavan.connect(olc);
  efektYol = ac.createGain(); efektYol.gain.value = .9; efektYol.connect(sik);
  muzikYol = ac.createGain(); muzikYol.gain.value = .42; muzikYol.connect(sik);
  gurultu = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  var v = gurultu.getChannelData(0);
  for (var i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
  var k = ac.createBufferSource(); k.buffer = gurultu; k.loop = true;
  yF = ac.createBiquadFilter(); yF.type = 'lowpass'; yF.frequency.value = 200;
  yG = ac.createGain(); yG.gain.value = 0;
  k.connect(yF); yF.connect(yG); yG.connect(sik); k.start();
  if (ac.state === 'suspended') ac.resume();
  if (mAd) calmayaBasla();
}

function nota(f, t, sure, ses, tip, yol, f2) {
  var o = ac.createOscillator(), g = ac.createGain();
  o.type = tip || 'sine';
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + sure);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(ses, t + .008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
  o.connect(g); g.connect(yol || efektYol);
  o.start(t); o.stop(t + sure + .05);
}
function cin(n, t, sure, ses, yol) {
  var f = hz(n);
  nota(f, t, sure, ses, 'sine', yol);
  nota(f * 2.76, t, sure * .45, ses * .28, 'sine', yol);
  nota(f * 2.005, t, sure * .7, ses * .18, 'sine', yol);
}
function hisirti(t, sure, ses, tip, f, f2, yol) {
  var k = ac.createBufferSource(), s = ac.createBiquadFilter(), g = ac.createGain();
  k.buffer = gurultu; k.loop = true;
  s.type = tip; s.frequency.setValueAtTime(f, t);
  if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + sure);
  g.gain.setValueAtTime(ses, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
  k.connect(s); s.connect(g); g.connect(yol || efektYol);
  k.start(t, Math.random()); k.stop(t + sure + .05);
}

function cal(ad, guc) {
  if (!ac) return;
  if (guc === undefined) guc = 1;
  var t = ac.currentTime + .005, i;
  switch (ad) {
    case 'yut': {
      var k = Math.max(0, Math.min(19, (guc | 0) - 1));
      var n = 72 + PENTA[k % 5] + 12 * Math.floor(k / 5);
      cin(n, t, .35, .22);
      hisirti(t, .12, .12, 'highpass', 6000);
      hisirti(t + .05, .1, .08, 'highpass', 7500);
      break;
    }
    case 'para': cin(88, t, .25, .18); cin(95, t + .07, .4, .2); break;
    case 'carp':
      nota(130, t, .45, .7, 'sine', efektYol, 40);
      hisirti(t, .5, .6, 'lowpass', 1800, 150);
      break;
    case 'zipla': nota(220, t, .35, .25, 'triangle', efektYol, 700); hisirti(t, .3, .12, 'bandpass', 600, 2500); break;
    case 'inis': nota(100, t, .25, .45, 'sine', efektYol, 45); hisirti(t, .3, .35, 'lowpass', 900, 200); break;
    case 'gong':
      [1, 2, 2.4, 3, 4.2, 5.4].forEach(function (c, j) { nota(98 * c, t, 4.5 / (1 + j * .35), .4 / (1 + j * .6), 'sine'); });
      nota(98.7, t, 4.5, .25, 'sine');
      hisirti(t, .15, .2, 'bandpass', 1200);
      break;
    case 'kazandin':
      [72, 76, 79, 84, 79, 84, 88].forEach(function (m, j) { cin(m, t + j * .13, .8, .22); nota(hz(m - 12), t + j * .13, .3, .1, 'triangle'); });
      for (i = 0; i < 6; i++) { hisirti(t + .6 + i * .35, .4, .2, 'bandpass', 800 + Math.random() * 2500, 300); }
      break;
    case 'kaybettin': [67, 63, 60, 55].forEach(function (m, j) { nota(hz(m), t + j * .22, .5, .25, 'triangle'); }); break;
    case 'tik': nota(1500, t, .05, .18, 'square', efektYol, 900); break;
    case 'satinal': cin(79, t, .3, .2); cin(84, t + .09, .3, .2); cin(91, t + .18, .6, .22); hisirti(t, .2, .1, 'highpass', 6500); break;
    case 'rekor': [76, 79, 83, 88, 91, 95].forEach(function (m, j) { cin(m, t + j * .08, .6, .2); }); break;
  }
}

function yuvarlan(hiz, r) {
  if (!ac) return;
  var t = ac.currentTime, h = Math.max(0, hiz || 0);
  var s = h > .1 ? Math.min(.28, .04 + h * .005 + (r || 0) * .02) : 0;
  yG.gain.setTargetAtTime(s, t, .08);
  yF.frequency.setTargetAtTime(Math.max(90, (180 + h * 22) / (1 + (r || 0) * .25)), t, .1);
}

/* 8'lik adımlar; 0 = sus */
var EZGI = {
  menu: { tempo: 100, ezgi: [76,0,79,0,84,0,83,81, 79,0,0,0,76,0,0,0, 77,0,81,0,86,0,84,83, 84,0,0,0,0,0,0,0],
    bas: [48, 52, 53, 48] },
  tur: { tempo: 146, ezgi: [76,76,79,0,81,79,76,0, 74,76,77,0,79,0,74,0, 76,76,79,0,84,83,81,79, 81,0,83,0,84,0,0,0,
    88,0,86,84,81,0,84,0, 86,0,84,81,79,0,0,0, 76,79,81,84,83,0,79,0, 81,83,86,0,84,0,0,0],
    bas: [48, 43, 45, 48, 45, 50, 40, 43] },
  final: { tempo: 164, ezgi: [84,0,84,86,88,0,84,0, 89,0,88,86,88,0,0,0, 84,86,88,89,91,0,88,0, 86,88,86,83,84,0,91,0],
    bas: [48, 53, 45, 43] }
};
function adimCal() {
  var p = EZGI[mAd]; if (!p) return;
  var s = 30 / p.tempo;
  if (mZaman < ac.currentTime) mZaman = ac.currentTime + .05;
  while (mZaman < ac.currentTime + .25) {
    var i = mAdim % p.ezgi.length, n = p.ezgi[i], kok = p.bas[Math.floor(i / 8) % p.bas.length];
    if (n) cin(n, mZaman, s * 3.2, .2, muzikYol);
    if (i % 2 === 0) nota(hz(kok + (i % 4 === 2 ? 7 : 0)), mZaman, s * 1.7, .3, 'triangle', muzikYol);
    if (mAd !== 'menu') {
      hisirti(mZaman, .06, i % 2 ? .07 : .15, 'highpass', 7000, 0, muzikYol);
      if (i % 4 === 0) nota(110, mZaman, .14, .35, 'sine', muzikYol, 45);
    } else if (i % 4 === 2) hisirti(mZaman, .1, .06, 'highpass', 7500, 0, muzikYol);
    mZaman += s; mAdim++;
  }
}
function calmayaBasla() {
  clearInterval(mSira);
  mAdim = 0; mZaman = ac.currentTime + .08;
  mSira = setInterval(adimCal, 60);
}
function muzik(ad) {
  if (ad === mAd) return;
  mAd = EZGI[ad] ? ad : null;
  if (!ac) return;
  if (mAd) calmayaBasla(); else clearInterval(mSira);
}
function sessiz(b) {
  sessizMi = !!b;
  if (ac) ana.gain.setTargetAtTime(sessizMi ? 0 : .8, ac.currentTime, .03);
}

/* çıkış düzeyi (son ~46 ms): tepe ve ortalama (RMS) */
function duzey() {
  if (!olc) return { tepe: 0, ort: 0 };
  var a = new Float32Array(olc.fftSize), t = 0, k = 0;
  olc.getFloatTimeDomainData(a);
  for (var i = 0; i < a.length; i++) { var v = Math.abs(a[i]); if (v > t) t = v; k += v * v; }
  return { tepe: t, ort: Math.sqrt(k / a.length), durum: ac.state };
}

window.Ses = { duzey: duzey, baslat: baslat, cal: cal, yuvarlan: yuvarlan, muzik: muzik, sessiz: sessiz };
})();

/* ÇIĞ TOPU - görsel dünya (klasik betik, window.THREE ister) */
(function () {
'use strict';
var T = null, scene, camera, renderer;
var YARI = 13, uzunluk = 800, zaman = 0;
var nesneler = new Set(), yapisik = [], sacilan = [];
var MAT = {}, GEO = {}, havuz = {};
var topG, donenG, karTop, rim, kalkanG, golge, topR = 1, sonTop = { x: 0, d: 0, r: 1 };
var arazi, araziSatir = null, agaclar, direkler, ampuller, karYagis, gok, ay, yildiz, daglar, aurora = [];
var kule = null, kuleT = -1, fisekSure = 0;
var iz, izNokta = [];

var NX = 41, NZ = 101, ADIM = 3;
var R = { sus: .35, hediye: .5, kurabiye: .6, penguen: .8, camKucuk: 1.2, kardanAdam: 1.6, geyik: 1.8, kizak: 2.1,
  camBuyuk: 3, kulube: 3.8, kaya: 4.5, rampa: 3, altin: .8, buz: 2.5 };
var TEMA = [
  { ust: 0x050a2a, ufuk: 0x23407e, isik: 0x2a63c9 },  // lacivert
  { ust: 0x120526, ufuk: 0x55307e, isik: 0x9a48d0 },  // mor
  { ust: 0x02121f, ufuk: 0x14605c, isik: 0x3dffa0 },  // kuzey ışığı
  { ust: 0x171a4a, ufuk: 0xb8628a, isik: 0xff9ac0 }   // şafak pembesi
];

function sinirla(v, a, b) { return v < a ? a : v > b ? b : v; }
function yumusak(t) { t = sinirla(t, 0, 1); return t * t * (3 - 2 * t); }
function karma(a, b) { var s = Math.sin(a * 127.1 + (b || 0) * 311.7) * 43758.5453; return s - Math.floor(s); }

function merkez(d) { return (Math.sin(d * 0.013) * 10 + Math.sin(d * 0.029) * 4) * yumusak(d / 70); }
function yer(x, d) {
  var a = uzunluk - 55, e = d, dalga = 1;
  if (d > a) { e = a + 20 * (1 - Math.exp(-(d - a) / 20)); dalga = 1 - yumusak((d - a) / 25); }
  var y = -0.28 * e + (Math.sin(d * 0.085) * 0.55 + Math.sin(d * 0.21 + x * 0.17) * 0.18) * dalga;
  var k = Math.abs(x - merkez(d)) - YARI;
  if (k > 0) y += 3.2 * yumusak(k / 5) + Math.max(0, k - 5) * 0.12 + Math.sin(x * 0.4 + d * 0.13) * 0.5 * yumusak(k / 8);
  return y;
}
function egim(x, d) { return Math.atan((yer(x, d + 2) - yer(x, d - 2)) / 4); }

/* ---------- geometri yardımcıları ---------- */
function temel(ad) {
  if (GEO[ad]) return GEO[ad];
  var g;
  if (ad === 'kure') g = new T.SphereGeometry(1, 12, 9);
  else if (ad === 'kutu') g = new T.BoxGeometry(1, 1, 1);
  else if (ad === 'sil') g = new T.CylinderGeometry(1, 1, 1, 10);
  else if (ad === 'koni') g = new T.ConeGeometry(1, 1, 10);
  else if (ad === 'piramit') { g = new T.ConeGeometry(1, 1, 4); g.rotateY(Math.PI / 4); }
  else if (ad === 'halka') g = new T.TorusGeometry(1, 0.22, 6, 16);
  else if (ad === 'tas') g = new T.DodecahedronGeometry(1, 0);
  else if (ad === 'yildiz') {
    var s = new T.Shape();
    for (var i = 0; i < 10; i++) {
      var a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 : 1;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g = new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false });
    g.translate(0, 0, -0.15);
  }
  return (GEO[ad] = g);
}

function Model() { this.mat = []; this.isik = []; }
function ekle(liste, ad, renk, x, y, z, sx, sy, sz, rx, ry, rz) {
  var g = temel(ad); g = g.index ? g.toNonIndexed() : g.clone();
  var m = new T.Matrix4().compose(new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)),
    new T.Vector3(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz));
  g.applyMatrix4(m);
  liste.push({ g: g, c: new T.Color(renk) });
}
function birlestir(liste) {
  if (!liste.length) return null;
  var n = 0; liste.forEach(function (p) { n += p.g.attributes.position.count; });
  var P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), o = 0;
  liste.forEach(function (p) {
    var a = p.g.attributes.position, k = a.count;
    P.set(a.array.subarray(0, k * 3), o * 3);
    N.set(p.g.attributes.normal.array.subarray(0, k * 3), o * 3);
    for (var i = 0; i < k; i++) { C[(o + i) * 3] = p.c.r; C[(o + i) * 3 + 1] = p.c.g; C[(o + i) * 3 + 2] = p.c.b; }
    o += k; p.g.dispose();
  });
  var g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute('normal', new T.BufferAttribute(N, 3));
  g.setAttribute('color', new T.BufferAttribute(C, 3));
  g.computeBoundingSphere();
  return g;
}

/* ---------- nesne modelleri (taban y=0, ön yüz +z) ---------- */
function modelKur(tur, v) {
  var m = new Model(), L = m.mat, I = m.isik, i, a;
  var P = function () { ekle.apply(null, [L].concat([].slice.call(arguments))); };
  var G = function () { ekle.apply(null, [I].concat([].slice.call(arguments))); };
  var KAR = 0xf2f7ff;
  if (tur === 'sus') {
    var c = [0xff2a45, 0xffc21a, 0x22c8ff][v];
    G('kure', c, 0, .36, 0, .32);
    G('kure', 0xffffff, -.11, .48, .26, .07);
    P('sil', 0xffd860, 0, .7, 0, .09, .12, .09);
    P('halka', 0xffd860, 0, .8, 0, .07);
  } else if (tur === 'hediye') {
    var k = [[0xe8203a, 0xffe14a], [0x18b85a, 0xff3355], [0x2a66ff, 0xffffff]][v];
    P('kutu', k[0], 0, .38, 0, .75, .7, .75);
    G('kutu', k[1], 0, .39, 0, .16, .73, .78);
    G('kutu', k[1], 0, .39, 0, .78, .73, .16);
    G('halka', k[1], -.16, .83, 0, .15, .15, .15, 0, 0, -.5);
    G('halka', k[1], .16, .83, 0, .15, .15, .15, 0, 0, .5);
  } else if (tur === 'kurabiye') {
    var z = 0xd9852f;
    P('kure', z, 0, 1.0, 0, .36, .36, .16);
    P('kure', z, 0, .55, 0, .3, .38, .15);
    P('kutu', z, 0, .66, 0, 1.15, .2, .18);
    P('kutu', z, -.2, .2, 0, .22, .5, .18, 0, 0, -.35);
    P('kutu', z, .2, .2, 0, .22, .5, .18, 0, 0, .35);
    G('kure', 0xffffff, -.13, 1.08, .16, .06);
    G('kure', 0xffffff, .13, 1.08, .16, .06);
    G('kutu', 0xffffff, 0, .9, .16, .2, .04, .03);
    G('kure', 0xff2040, 0, .66, .17, .065);
    G('kure', 0x30e070, 0, .46, .17, .065);
    G('kutu', 0xffffff, -.5, .66, .1, .05, .22, .03);
    G('kutu', 0xffffff, .5, .66, .1, .05, .22, .03);
  } else if (tur === 'penguen') {
    P('kure', 0x1b2340, 0, .72, 0, .55, .7, .5);
    P('kure', 0xffffff, 0, .65, .18, .42, .55, .4);
    P('kure', 0x1b2340, 0, 1.48, 0, .4);
    P('kure', 0xffffff, -.14, 1.55, .32, .11);
    P('kure', 0xffffff, .14, 1.55, .32, .11);
    P('kure', 0x000000, -.14, 1.55, .43, .05);
    P('kure', 0x000000, .14, 1.55, .43, .05);
    G('koni', 0xff9a10, 0, 1.4, .48, .13, .32, .13, Math.PI / 2);
    G('halka', 0xff2a3c, 0, 1.18, 0, .38, .38, .5, Math.PI / 2);
    G('kutu', 0xff2a3c, .2, .93, .45, .16, .46, .08);
    P('kure', 0x1b2340, -.56, .8, 0, .12, .45, .22, 0, 0, -.45);
    P('kure', 0x1b2340, .56, .8, 0, .12, .45, .22, 0, 0, .45);
    G('kure', 0xff9a10, -.22, .06, .28, .18, .08, .28);
    G('kure', 0xff9a10, .22, .06, .28, .18, .08, .28);
  } else if (tur === 'camKucuk' || tur === 'camBuyuk') {
    var s = tur === 'camBuyuk' ? 2.7 : 1;
    P('sil', 0x6b4226, 0, .25 * s, 0, .2 * s, .5 * s, .2 * s);
    for (i = 0; i < 3; i++) {
      var w = (1.15 - i * .27) * s, y = (.95 + i * .65) * s;
      P('koni', i % 2 ? 0x138a54 : 0x0f7446, 0, y, 0, w, 1.1 * s, w);
      P('koni', KAR, 0, y + .36 * s, 0, w * .4, .4 * s, w * .4);
      for (a = 0; a < 7; a++) {
        var q = a / 7 * 6.283 + i;
        G('kure', [0xff3048, 0xffd030, 0x30d0ff, 0xff60e0][(a + i) % 4],
          Math.cos(q) * w * .85, y - .38 * s, Math.sin(q) * w * .85, (tur === 'camBuyuk' ? .24 : .11));
      }
    }
    G('yildiz', 0xffe24a, 0, 3.0 * s, 0, .28 * s);
  } else if (tur === 'kardanAdam') {
    P('kure', KAR, 0, .85, 0, 1.0);
    P('kure', KAR, 0, 2.05, 0, .72);
    P('kure', KAR, 0, 3.0, 0, .52);
    P('kure', 0x101018, -.18, 3.12, .46, .08);
    P('kure', 0x101018, .18, 3.12, .46, .08);
    G('koni', 0xff8a10, 0, 2.98, .78, .12, .6, .12, Math.PI / 2);
    P('sil', 0x20203a, 0, 3.45, 0, .55, .08, .55);
    P('sil', 0x20203a, 0, 3.75, 0, .37, .55, .37);
    G('sil', 0xff2a3c, 0, 3.55, 0, .385, .13, .385);
    G('halka', 0x22d070, 0, 2.6, 0, .5, .5, .8, Math.PI / 2);
    G('kutu', 0x22d070, .28, 2.2, .66, .2, .7, .1);
    for (i = 0; i < 3; i++) G('kure', 0xff3048, 0, 1.7 + i * .27, .72 - Math.abs(i - 1) * .03, .09);
    P('sil', 0x7a4a26, -1.05, 2.35, 0, .06, 1.1, .06, 0, 0, 1.0);
    P('sil', 0x7a4a26, 1.05, 2.35, 0, .06, 1.1, .06, 0, 0, -1.0);
  } else if (tur === 'geyik') {
    var b = 0xa8642c;
    P('kure', b, 0, 1.6, -.2, .7, .7, 1.2);
    [-.4, .4].forEach(function (x) { [-.9, .5].forEach(function (z2) { P('sil', 0x8a4e20, x, .65, z2, .14, 1.3, .14); }); });
    P('sil', b, 0, 2.25, .75, .26, 1.1, .26, .55);
    P('kure', b, 0, 2.85, 1.15, .42, .4, .55);
    G('kure', 0xff1020, 0, 2.78, 1.72, .2);
    G('kure', 0xffffff, -.2, 3.0, 1.55, .09);
    G('kure', 0xffffff, .2, 3.0, 1.55, .09);
    [-1, 1].forEach(function (s2) {
      P('sil', 0xf0d8a0, s2 * .45, 3.55, .95, .08, 1.0, .08, 0, 0, -s2 * .5);
      P('sil', 0xf0d8a0, s2 * .85, 3.8, .95, .065, .6, .065, 0, 0, -s2 * 1.2);
      P('sil', 0xf0d8a0, s2 * .5, 4.0, .95, .065, .55, .065, 0, 0, s2 * .35);
      P('kure', b, s2 * .45, 3.1, 1.0, .1, .25, .08, 0, 0, -s2 * .8);
    });
    G('halka', 0x20d060, 0, 2.3, .78, .33, .33, .6, Math.PI / 2 + .55);
  } else if (tur === 'kizak') {
    G('kutu', 0xd81830, 0, 1.0, 0, 2.2, .8, 3.0);
    G('kutu', 0xd81830, 0, 1.75, 1.35, 2.2, 1.1, .35, .25);
    G('kutu', 0xffd040, 0, 1.45, 0, 2.35, .14, 3.1);
    [-.95, .95].forEach(function (x) {
      G('kutu', 0xffd040, x, .1, 0, .14, .14, 3.6);
      G('halka', 0xffd040, x, .45, -1.8, .38, .38, .4, 0, Math.PI / 2);
      P('kutu', 0x8a5a20, x, .4, -.9, .12, .6, .12);
      P('kutu', 0x8a5a20, x, .4, .9, .12, .6, .12);
    });
    P('kutu', 0x18b85a, -.45, 1.85, -.3, .95, .9, .95);
    P('kutu', 0x2a66ff, .55, 1.75, .3, .8, .75, .8);
    G('kutu', 0xffffff, -.45, 1.87, -.3, .18, .93, .98);
    G('kutu', 0xffe14a, .55, 1.77, .3, .83, .78, .16);
    P('kure', 0xc89050, .3, 2.0, -.85, .6);
  } else if (tur === 'kulube') {
    P('kutu', 0x9a4a2c, 0, 1.6, 0, 5, 3.2, 4.4);
    for (i = 0; i < 4; i++) P('kutu', 0x6e321e, 0, .5 + i * .75, 0, 5.1, .12, 4.5);
    P('piramit', KAR, 0, 4.5, 0, 4.5, 2.7, 4.1);
    P('kutu', 0x6a4040, 1.5, 5.0, -.6, .7, 1.8, .7);
    P('kutu', KAR, 1.5, 5.95, -.6, .85, .2, .85);
    G('kutu', 0xffc24a, -1.55, 1.8, 2.22, 1.1, 1.1, .06);
    G('kutu', 0xffc24a, 1.55, 1.8, 2.22, 1.1, 1.1, .06);
    G('kutu', 0xffc24a, -2.52, 1.8, 0, .06, 1.1, 1.3);
    G('kutu', 0xffc24a, 2.52, 1.8, 0, .06, 1.1, 1.3);
    P('kutu', 0x4a2010, -1.55, 1.8, 2.27, .1, 1.1, .04);
    P('kutu', 0x4a2010, 1.55, 1.8, 2.27, .1, 1.1, .04);
    P('kutu', 0x2a6a3a, 0, 1.05, 2.22, 1.1, 2.1, .1);
    G('halka', 0xff3040, 0, 1.6, 2.32, .28);
    for (i = 0; i < 11; i++) G('kure', [0xff3048, 0xffd030, 0x30d0ff][i % 3], -2.5 + i * .5, 3.15 - (i % 2) * .15, 2.4, .13);
  } else if (tur === 'kaya') {
    P('tas', 0x4a5678, 0, 2.2, 0, 4.2, 3.4, 3.8, .2, .4, .1);
    P('tas', 0x3a4666, 2.6, 1.0, 1.4, 2.0, 1.7, 1.9, .7, .1, .3);
    P('tas', 0x56648a, -2.8, .9, .8, 1.8, 1.5, 1.7, .1, .9, .5);
    P('kure', KAR, -.2, 4.7, 0, 2.8, 1.0, 2.6);
    P('kure', KAR, 2.6, 2.4, 1.4, 1.3, .5, 1.2);
  } else if (tur === 'altin') {
    G('yildiz', 0xffd21e, 0, 0, 0, .8);
    G('yildiz', 0xfff6b0, 0, 0, 0, .42, .42, 1.25);
  }
  return { mat: birlestir(m.mat), isik: birlestir(m.isik) };
}

function rampaModel() {
  var w = 3, l = 3, h = 1.6;
  var v = [[-w, 0, l], [w, 0, l], [w, h, -l], [-w, h, -l], [-w, 0, -l], [w, 0, -l]];
  var f = [0, 1, 2, 0, 2, 3, 1, 5, 2, 0, 3, 4, 3, 2, 5, 3, 5, 4];
  var P = [];
  f.forEach(function (i) { P.push(v[i][0], v[i][1], v[i][2]); });
  var g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  var c = new T.Color(0xcfe4ff), C = [];
  for (var i = 0; i < f.length; i++) C.push(c.r, c.g, c.b);
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  var I = [], e = Math.atan(h / (2 * l));
  [1.4, -.2, -1.8].forEach(function (z) {
    var y = h * (l - z) / (2 * l) + .08;
    ekle(I, 'kutu', 0xff8a10, -.7, y, z, 1.9, .08, .45, e, .6, 0);
    ekle(I, 'kutu', 0xff8a10, .7, y, z, 1.9, .08, .45, e, -.6, 0);
  });
  [-w, w].forEach(function (x) { ekle(I, 'kutu', 0x30e0ff, x, h / 2 + .06, 0, .2, .12, Math.hypot(2 * l, h), e, 0, 0); });
  return { mat: g, isik: birlestir(I) };
}
function buzModel() {
  var g = new T.PlaneGeometry(4, 10, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, .14, 0);
  var c = new T.Color(0x36c4ff), C = [];
  for (var i = 0; i < 4; i++) C.push(c.r, c.g, c.b);
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  var I = [];
  [-2, 2].forEach(function (x) { ekle(I, 'kutu', 0xc8f4ff, x, .16, 0, .16, .05, 10); });
  for (var k = 0; k < 4; k++) ekle(I, 'kutu', 0xe8fcff, (k % 2 ? .7 : -.7), .17, -3.6 + k * 2.3, .09, .03, 1.8, 0, .5, 0);
  return { mat: g.toNonIndexed(), isik: birlestir(I) };
}

function model(tur, v) {
  var a = tur + v;
  if (!GEO[a]) GEO[a] = tur === 'rampa' ? rampaModel() : tur === 'buz' ? buzModel() : modelKur(tur, v);
  return GEO[a];
}
function modelGrubu(tur, v) {
  var m = model(tur, v), g = new T.Group();
  if (m.mat) g.add(new T.Mesh(m.mat, tur === 'buz' ? MAT.buz : MAT.kat));
  if (m.isik) g.add(new T.Mesh(m.isik, MAT.isik));
  return g;
}

/* ---------- nesne işlemleri ---------- */
function nesneEkle(tur, x, d, olcek, yukseklik) {
  if (olcek === undefined) olcek = 1;
  var v = (tur === 'sus' || tur === 'hediye') ? Math.floor(karma(x, d) * 3) % 3 : 0;
  var g = modelGrubu(tur, v);
  g.scale.setScalar(olcek);
  var y = yer(x, d);
  if (tur === 'altin') y += 1 + (yukseklik || 0);
  g.position.set(x, y, -d);
  if (tur === 'rampa' || tur === 'buz') g.rotation.x = egim(x, d);
  else if (tur !== 'altin') g.rotation.y = (karma(d, x) - .5) * .7;
  var h = { tur: tur, x: x, d: d, r: (R[tur] || 1) * olcek, olcek: olcek, grup: g, golge: null, halka: null, y0: y, faz: karma(x, d) * 6.28 };
  if (tur !== 'rampa' && tur !== 'buz' && tur !== 'altin') {
    var s = new T.Mesh(GEO.golgeDuz, MAT.golge);
    s.scale.setScalar((R[tur] || 1) * 1.25); s.position.y = .12; g.add(s); h.golge = s;
  }
  scene.add(g); nesneler.add(h);
  return h;
}
function nesneSil(h) {
  if (!h || !h.grup) return;
  if (h.halka) { scene.remove(h.halka); h.halka = null; }
  if (h.grup.parent) h.grup.parent.remove(h.grup);
  nesneler.delete(h);
}
function isaretle(h, tehlike) {
  if (!h) return;
  if (tehlike && !h.halka) {
    var m = new T.Mesh(GEO.uyari, MAT.uyari);
    m.position.set(h.x, yer(h.x, h.d) + .3, -h.d);
    m.rotation.x = egim(h.x, h.d);
    m.scale.setScalar(h.r * 1.3);
    scene.add(m); h.halka = m;
  } else if (!tehlike && h.halka) { scene.remove(h.halka); h.halka = null; }
}

var _v = null, _q = null, _Y = null;
function yerlestirYapisik(s) {
  var hedef = sinirla(s.boy, topR * .27, topR * .45);
  s.g.position.copy(s.yon).multiplyScalar(topR * 1.02 - hedef * .35);
  s.g.scale.setScalar(s.olcek * hedef / s.boy);
}
function yapistir(h) {
  if (!h || !h.grup) return;
  if (h.halka) { scene.remove(h.halka); h.halka = null; }
  if (h.golge) h.grup.remove(h.golge);
  nesneler.delete(h);
  _v.copy(h.grup.position); _v.y += h.r * .7;
  sac(havuz.kivilcim, 14, _v.x, _v.y, _v.z, 7, 3, RENK.fisek, .6, 9, .4);
  _v.sub(topG.position);
  if (_v.lengthSq() < 1e-4) _v.set(0, 1, 0);
  _v.normalize();
  _v.x += Math.random() * 2 - 1; _v.y += Math.random() * 1.8 - .6; _v.z += Math.random() * 2 - .8;
  _v.normalize().applyQuaternion(_q.copy(donenG.quaternion).invert());
  var s = { g: h.grup, yon: _v.clone(), boy: Math.max(.3, h.r), olcek: h.olcek };
  if (h.tur === 'altin') s.boy = .8;
  s.g.quaternion.setFromUnitVectors(_Y, s.yon);
  donenG.add(s.g);
  yerlestirYapisik(s);
  yapisik.push(s);
  while (yapisik.length > 45) donenG.remove(yapisik.shift().g);
}

/* ---------- parçacıklar ---------- */
function nokta(renk) {
  var c = document.createElement('canvas'); c.width = c.height = 64;
  var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(' + renk + ',1)'); g.addColorStop(.45, 'rgba(' + renk + ',.75)'); g.addColorStop(1, 'rgba(' + renk + ',0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/* kameraya 3 birimden yakın noktayı gizle, ekrandaki boyu sınırla */
function noktaSinir(m, ust) {
  var px = (ust * Math.min(window.devicePixelRatio || 1, 1.5)).toFixed(1);
  m.onBeforeCompile = function (s) {
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n gl_PointSize = min(gl_PointSize, ' + px +
      ');\n if (-mvPosition.z < 3.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  };
  m.customProgramCacheKey = function () { return 'nokta' + px; };
  return m;
}
function Havuz(n, boy, toplamali, sisli, ust) {
  this.n = n; this.i = 0;
  this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 3); this.V = new Float32Array(n * 3);
  this.ana = new Float32Array(n * 3); this.omur = new Float32Array(n); this.tam = new Float32Array(n); this.g = new Float32Array(n);
  for (var i = 0; i < n; i++) this.P[i * 3 + 1] = -1e6;
  var geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(this.P, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('color', new T.BufferAttribute(this.C, 3).setUsage(T.DynamicDrawUsage));
  this.m = new T.Points(geo, noktaSinir(new T.PointsMaterial({ size: boy, map: MAT.nokta, vertexColors: true, transparent: true,
    depthWrite: false, fog: sisli, blending: toplamali ? T.AdditiveBlending : T.NormalBlending, toneMapped: false }), ust));
  this.m.frustumCulled = false; this.soner = toplamali;
  scene.add(this.m);
}
Havuz.prototype.at = function (x, y, z, vx, vy, vz, renk, omur, grav) {
  var i = this.i, j = i * 3; this.i = (i + 1) % this.n;
  this.P[j] = x; this.P[j + 1] = y; this.P[j + 2] = z;
  this.V[j] = vx; this.V[j + 1] = vy; this.V[j + 2] = vz;
  this.ana[j] = renk.r; this.ana[j + 1] = renk.g; this.ana[j + 2] = renk.b;
  this.C[j] = renk.r; this.C[j + 1] = renk.g; this.C[j + 2] = renk.b;
  this.omur[i] = this.tam[i] = omur; this.g[i] = grav;
};
Havuz.prototype.guncelle = function (dt) {
  for (var i = 0; i < this.n; i++) {
    if (this.omur[i] <= 0) continue;
    var j = i * 3; this.omur[i] -= dt;
    if (this.omur[i] <= 0) { this.P[j + 1] = -1e6; continue; }
    this.V[j + 1] -= this.g[i] * dt;
    this.P[j] += this.V[j] * dt; this.P[j + 1] += this.V[j + 1] * dt; this.P[j + 2] += this.V[j + 2] * dt;
    if (this.soner) {
      var k = Math.min(1, this.omur[i] / this.tam[i] * 1.6);
      this.C[j] = this.ana[j] * k; this.C[j + 1] = this.ana[j + 1] * k; this.C[j + 2] = this.ana[j + 2] * k;
    }
  }
  this.m.geometry.attributes.position.needsUpdate = true;
  this.m.geometry.attributes.color.needsUpdate = true;
};
function sac(h, adet, x, y, z, hiz, yukari, renkler, omur, grav, yay) {
  for (var i = 0; i < adet; i++) {
    var a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), v = hiz * (.45 + Math.random() * .55);
    h.at(x + (Math.random() - .5) * yay, y + (Math.random() - .5) * yay * .5, z + (Math.random() - .5) * yay,
      Math.cos(a) * s * v, u * v + yukari, Math.sin(a) * s * v,
      renkler[(Math.random() * renkler.length) | 0], omur * (.6 + Math.random() * .6), grav);
  }
}
var RENK = {};
function fisek(x, y, z) {
  var c = RENK.fisek[(Math.random() * RENK.fisek.length) | 0];
  sac(havuz.fisek, 90, x, y, z, 17, 2, [c, c, c, RENK.beyaz], 1.8, 7, .2);
}
function efekt(ad, x, y, d, guc) {
  var z = -d; guc = guc || 1;
  var n = Math.min(3, guc);
  if (ad === 'kar') sac(havuz.toz, 14 * n | 0, x, y, z, 4, 2, RENK.kar, .7, 12, .6);
  else if (ad === 'altin') sac(havuz.kivilcim, 22, x, y, z, 6, 2, RENK.altin, .7, 8, .3);
  else if (ad === 'carpma') { sac(havuz.toz, 70, x, y, z, 10 * n, 4, RENK.kar, 1.1, 16, 1.5); sac(havuz.kivilcim, 30, x, y, z, 9, 3, RENK.sicak, .6, 10, 1); }
  else if (ad === 'inis') { for (var i = 0; i < 40; i++) { var a = i / 40 * 6.283; havuz.toz.at(x, y - topR * .8, z, Math.cos(a) * 9, 1 + Math.random() * 2, Math.sin(a) * 9, RENK.kar[0], .6, 8); } }
  else if (ad === 'havai') fisek(x, y, z);
}

/* ---------- arazi, orman, ışık zinciri ---------- */
function yanOfset(i) { var u = (i / (NX - 1)) * 2 - 1; return u * 34 + u * u * u * 46; }
function araziKur() {
  var g = new T.BufferGeometry(), idx = [];
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(NX * NZ * 3), 3));
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(NX * NZ * 3), 3));
  for (var j = 0; j < NZ - 1; j++) for (var i = 0; i < NX - 1; i++) {
    var a = j * NX + i, b = a + 1, c = a + NX, e = c + 1;
    idx.push(a, b, c, b, e, c);
  }
  g.setIndex(idx);
  arazi = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x14244e }));
  arazi.frustumCulled = false; scene.add(arazi);

  var cam = model('camKucuk', 9), dirg = [];
  agaclar = new T.InstancedMesh(cam.mat, MAT.kat, 200);
  ekle(dirg, 'sil', 0x6a4a38, 0, 1.6, 0, .13, 3.2, .13);
  ekle(dirg, 'kure', 0xf2f7ff, 0, 3.25, 0, .24);
  direkler = new T.InstancedMesh(birlestir(dirg), MAT.kat, 44);
  ampuller = new T.InstancedMesh(new T.SphereGeometry(.2, 6, 5), new T.MeshBasicMaterial({ toneMapped: false }), 264);
  var renk = [0xff3048, 0xffd030, 0x30d0ff, 0x40ff80].map(function (h) { return new T.Color(h); });
  for (var k = 0; k < 264; k++) ampuller.setColorAt(k, renk[k % 4]);
  [agaclar, direkler, ampuller].forEach(function (m) { m.frustumCulled = false; scene.add(m); });
}
function araziGuncelle(d, zorla) {
  var satir = Math.floor((d - 36) / ADIM);
  if (!zorla && satir === araziSatir) return;
  araziSatir = satir;
  var P = arazi.geometry.attributes.position, C = arazi.geometry.attributes.color;
  var pist = new T.Color(0xe4f1ff), pist2 = new T.Color(0xc4dcff), kenar = new T.Color(0x8fb4f4), dis = new T.Color(0x7c98d8), c = new T.Color();
  for (var j = 0; j < NZ; j++) {
    var dd = (satir + j) * ADIM, m = merkez(dd);
    for (var i = 0; i < NX; i++) {
      var o = yanOfset(i), x = m + o, k = j * NX + i, a = Math.abs(o);
      P.setXYZ(k, x, yer(x, dd), -dd);
      if (a < YARI - 1.5) c.copy(pist).lerp(pist2, karma(i, satir + j) * .7);
      else if (a < YARI + 2) c.copy(kenar);
      else c.copy(dis).lerp(pist2, karma(satir + j, i) * .6);
      C.setXYZ(k, c.r, c.g, c.b);
    }
  }
  P.needsUpdate = C.needsUpdate = true;
  arazi.geometry.computeVertexNormals();

  var o3 = new T.Object3D(), n = 0, bas = Math.floor((d - 30) / 8), r, s;
  for (r = 0; r < 34; r++) {
    var sr = bas + r;
    for (s = 0; s < 6; s++) {
      var yan = s % 2 ? 1 : -1, td = sr * 8 + karma(sr, s) * 7;
      var uz = YARI + 6 + (s >> 1) * 8 + karma(s, sr) * 6;
      if (td > uzunluk - 45) uz += 26;
      var tx = merkez(td) + yan * uz, olc = 1 + karma(sr + 3, s) * 1.5;
      if (n >= 200) break;
      o3.position.set(tx, yer(tx, td) - .3, -td); o3.scale.setScalar(olc); o3.rotation.set(0, karma(sr, s + 9) * 6, 0); o3.updateMatrix();
      agaclar.setMatrixAt(n++, o3.matrix);
    }
  }
  agaclar.count = n; agaclar.instanceMatrix.needsUpdate = true;

  var dn = 0, an = 0, ilk = Math.floor((d - 24) / 14);
  o3.rotation.set(0, 0, 0); o3.scale.setScalar(1);
  for (r = 0; r < 22; r++) {
    var d0 = (ilk + r) * 14, d1 = d0 + 14;
    if (d0 > uzunluk - 14) break;
    [-1, 1].forEach(function (yn) {
      var x0 = merkez(d0) + yn * (YARI + 1.2), x1 = merkez(d1) + yn * (YARI + 1.2);
      var y0 = yer(x0, d0), y1 = yer(x1, d1);
      o3.position.set(x0, y0, -d0); o3.updateMatrix(); direkler.setMatrixAt(dn++, o3.matrix);
      for (var q = 0; q < 6; q++) {
        var t = (q + .5) / 6;
        o3.position.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 3.1 - Math.sin(t * Math.PI) * .9, -(d0 + 14 * t));
        o3.updateMatrix(); ampuller.setMatrixAt(an++, o3.matrix);
      }
    });
  }
  direkler.count = dn; ampuller.count = an;
  direkler.instanceMatrix.needsUpdate = ampuller.instanceMatrix.needsUpdate = true;
}

/* ---------- gökyüzü ---------- */
function gokKur() {
  var g = new T.SphereGeometry(700, 24, 16);
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  gok = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  gok.renderOrder = -10; gok.frustumCulled = false; scene.add(gok);
  var P = [], i;
  for (i = 0; i < 700; i++) {
    var a = Math.random() * 6.283, y = Math.random() * .85 + .03, s = Math.sqrt(1 - y * y);
    P.push(Math.cos(a) * s * 600, y * 600, Math.sin(a) * s * 600);
  }
  var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  yildiz = new T.Points(sg, new T.PointsMaterial({ color: 0xdfeaff, size: 1.8, sizeAttenuation: false, fog: false, map: MAT.nokta, transparent: true, depthWrite: false }));
  yildiz.frustumCulled = false; scene.add(yildiz);
  var av = document.createElement('canvas'); av.width = av.height = 256;
  var ax = av.getContext('2d'), ag = ax.createRadialGradient(128, 128, 36, 128, 128, 128);
  ag.addColorStop(0, 'rgba(190,210,255,.55)'); ag.addColorStop(1, 'rgba(140,170,255,0)');
  ax.fillStyle = ag; ax.fillRect(0, 0, 256, 256);
  ax.fillStyle = '#fff6d8'; ax.beginPath(); ax.arc(128, 128, 40, 0, 6.3); ax.fill();
  var at = new T.CanvasTexture(av); at.colorSpace = T.SRGBColorSpace;
  ay = new T.Sprite(new T.SpriteMaterial({ map: at, fog: false, transparent: true, depthWrite: false, toneMapped: false }));
  ay.scale.set(130, 130, 1);
  scene.add(ay);
  daglar = new T.Group();
  MAT.dag = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
  MAT.tepe = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
  for (i = 0; i < 22; i++) {
    var q = i / 22 * 6.283, h = 80 + karma(i, 1) * 90, w = 75 + karma(i, 2) * 50;
    var d1 = new T.Mesh(new T.ConeGeometry(w, h, 7, 1, true), MAT.dag);
    d1.position.set(Math.cos(q) * 420, h / 2 - 150, Math.sin(q) * 420);
    var t = new T.Mesh(new T.ConeGeometry(w * .3, h * .3, 7, 1, true), MAT.tepe);
    t.position.y = h * .351; t.scale.set(1.02, 1, 1.02); d1.add(t); daglar.add(d1);
  }
  scene.add(daglar);
  for (i = 0; i < 3; i++) {
    var pg = new T.PlaneGeometry(420, 70, 48, 2);
    var n = pg.attributes.position.count, C = new Float32Array(n * 3);
    for (var k = 0; k < n; k++) {
      var sat = Math.floor(k / 49), kol = k % 49;
      var v = sat === 1 ? 1 : 0; v *= .55 + .45 * Math.sin(kol * .7 + i * 2);
      v *= Math.sin(kol / 48 * Math.PI);
      C[k * 3] = C[k * 3 + 1] = C[k * 3 + 2] = v;
    }
    pg.setAttribute('color', new T.BufferAttribute(C, 3));
    var am = new T.Mesh(pg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .4, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
    am.userData = { taban: pg.attributes.position.array.slice(), i: i }; am.frustumCulled = false;
    aurora.push(am); scene.add(am);
  }
  var KN = 900, KP = new Float32Array(KN * 3);
  for (i = 0; i < KN * 3; i++) KP[i] = Math.random() * 60;
  var kg = new T.BufferGeometry(); kg.setAttribute('position', new T.BufferAttribute(KP, 3));
  karYagis = new T.Points(kg, noktaSinir(new T.PointsMaterial({ color: 0xffffff, size: .22, map: MAT.nokta, transparent: true, opacity: .85, depthWrite: false }), 8));
  karYagis.frustumCulled = false; scene.add(karYagis);
}
function tema(yil) {
  var t = TEMA[Math.abs(yil | 0) % TEMA.length];
  var ust = new T.Color(t.ust), ufuk = new T.Color(t.ufuk), c = new T.Color();
  var P = gok.geometry.attributes.position, C = gok.geometry.attributes.color;
  for (var i = 0; i < P.count; i++) {
    c.copy(ufuk).lerp(ust, yumusak((P.getY(i) / 700 + .12) / .6));
    C.setXYZ(i, c.r, c.g, c.b);
  }
  C.needsUpdate = true;
  scene.fog.color.copy(ufuk); scene.background = ufuk.clone();
  var koyu = ust.clone().lerp(ufuk, .45), tepe = ufuk.clone().lerp(new T.Color(0xcfe0ff), .42);
  daglar.children.forEach(function (m) {
    boya(m, m.position.y, koyu);
    m.children.forEach(function (k) { boya(k, m.position.y + k.position.y, tepe); });
  });
  function boya(m, taban, renk) {
    var g = m.geometry, p = g.attributes.position;
    if (!g.attributes.color) g.setAttribute('color', new T.BufferAttribute(new Float32Array(p.count * 3), 3));
    for (var j = 0; j < p.count; j++) {
      c.copy(ufuk).lerp(renk, yumusak((taban + p.getY(j) + 85) / 100));
      g.attributes.color.setXYZ(j, c.r, c.g, c.b);
    }
    g.attributes.color.needsUpdate = true;
  }
  aurora.forEach(function (a) { a.material.color.set(t.isik); });
}

/* ---------- saat kulesi ---------- */
function kuleKur() {
  var g = new T.Group(), L = [], I = [], i, s;
  function P() { ekle.apply(null, [L].concat([].slice.call(arguments))); }
  function G() { ekle.apply(null, [I].concat([].slice.call(arguments))); }
  P('kutu', 0x7a86b0, 0, 1.5, 0, 14, 3, 14);
  P('kutu', 0xa8503c, 0, 16, 0, 9, 26, 9);
  [-4.6, 4.6].forEach(function (x) { [-4.6, 4.6].forEach(function (z) { P('kutu', 0xe8d8b0, x, 16, z, 1, 26, 1); }); });
  P('kutu', 0xe8d8b0, 0, 29.5, 0, 12, 1.2, 12);
  P('kutu', 0xb85a40, 0, 34.5, 0, 11, 9, 11);
  P('kutu', 0xf2f7ff, 0, 39.3, 0, 12.4, .8, 12.4);
  P('piramit', 0x2a7a70, 0, 43, 0, 8, 7, 8);
  for (i = 0; i < 4; i++) for (s = -1; s <= 1; s += 2) G('kutu', 0xffc24a, s * 2, 6 + i * 5.5, 4.56, 1.5, 2.6, .1);
  G('kutu', 0xffb040, 0, 4.6, 7.05, 3.2, 3.2, .1);
  for (i = 0; i <= 14; i++) {
    var c = [0xff3048, 0xffd030, 0x30d0ff, 0x40ff80][i % 4];
    G('kure', c, -6 + i * .857, 29.5, 6.15, .28);
    G('kure', c, -6 + i * .857, 39.3, 6.35, .28);
    G('kure', c, -4.7, 4 + i * 1.75, 5.15, .25);
    G('kure', c, 4.7, 4 + i * 1.75, 5.15, .25);
  }
  G('yildiz', 0xffe24a, 0, 48.6, 0, 2.6);
  var govde = new T.Group();
  govde.add(new T.Mesh(birlestir(L), MAT.kuleKat));
  govde.add(new T.Mesh(birlestir(I), MAT.kuleIsik));

  var cv = document.createElement('canvas'); cv.width = cv.height = 256;
  var x = cv.getContext('2d');
  x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(128, 128, 126, 0, 6.3); x.fill();
  x.lineWidth = 8; x.strokeStyle = '#8a5a10'; x.stroke();
  x.fillStyle = '#2a1a08'; x.font = 'bold 26px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (i = 1; i <= 12; i++) { var a = i / 12 * 6.283; x.fillText(String(i), 128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); }
  var tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
  var kadran = new T.Mesh(new T.CircleGeometry(4.6, 48), new T.MeshBasicMaterial({ map: tx, fog: false, toneMapped: false }));
  kadran.position.set(0, 34.5, 5.56); govde.add(kadran);
  var im = new T.MeshBasicMaterial({ color: 0x18100a, fog: false });
  function ibre(boy, en, z) {
    var bg = new T.BoxGeometry(en, boy, .12); bg.translate(0, boy / 2 - .3, 0);
    var m = new T.Mesh(bg, im); m.position.set(0, 34.5, z); govde.add(m); return m;
  }
  g.userData = { govde: govde, yel: ibre(3.8, .28, 5.8), akrep: ibre(2.6, .48, 5.68) };
  var hale = new T.Sprite(new T.SpriteMaterial({ map: MAT.nokta, color: 0xffb858, fog: false, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false }));
  hale.scale.set(44, 44, 1); hale.position.set(0, 36, -7); govde.add(hale);
  g.userData.hale = hale;
  g.add(govde);
  [[-20, 4, 1.5], [20, 3, 1.5], [-32, -6, 1.8], [33, -4, 1.7], [-15, -16, 1.4], [16, -18, 1.4]].forEach(function (p) {
    var e = modelGrubu('kulube', 0); e.position.set(p[0], 0, p[1]); e.scale.setScalar(p[2]); g.add(e);
  });
  var cam = modelGrubu('camBuyuk', 0); cam.position.set(-13, 0, 2); cam.scale.setScalar(2.2); g.add(cam);
  var cam2 = modelGrubu('camBuyuk', 0); cam2.position.set(27, 0, -16); cam2.scale.setScalar(1.6); g.add(cam2);
  return g;
}

/* ---------- uzaktan seçilen hedef işareti ---------- */
var yildizIsik, huzme;
function isaretKur() {
  var cv = document.createElement('canvas'); cv.width = cv.height = 128;
  var x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(.18, 'rgba(255,215,90,.9)'); g.addColorStop(1, 'rgba(255,170,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(255,240,170,.9)';
  x.beginPath(); x.moveTo(64, 2); x.lineTo(69, 59); x.lineTo(126, 64); x.lineTo(69, 69); x.lineTo(64, 126); x.lineTo(59, 69); x.lineTo(2, 64); x.lineTo(59, 59); x.fill();
  var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
  function sprite(map) {
    var s = new T.Sprite(new T.SpriteMaterial({ map: map, fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    s.renderOrder = 20; scene.add(s); return s;
  }
  yildizIsik = sprite(t);
  huzme = sprite(MAT.nokta); huzme.material.color.set(0xffc040); huzme.center.set(.5, .08);
}
function isaretGuncelle() {
  var k = camera.position, p = kule.position;
  var dx = p.x - k.x, dy = p.y + 50 - k.y, dz = p.z - k.z, uz = Math.hypot(dx, dz);
  var guc = yumusak((uz - 80) / 140), o = Math.min(1, 300 / Math.max(1, uz));
  yildizIsik.visible = huzme.visible = guc > .01 && kuleT < 0;
  yildizIsik.position.set(k.x + dx * o, k.y + dy * o + (uz > 300 ? 30 * yumusak((uz - 300) / 200) : 0), k.z + dz * o);
  var b = (16 + 26 * yumusak(1 - (uz - 200) / 1200)) * (1 + Math.sin(zaman * 4) * .1);
  yildizIsik.scale.set(b, b, 1); yildizIsik.material.opacity = guc;
  huzme.position.copy(yildizIsik.position); huzme.scale.set(b * .3, b * 4.5, 1); huzme.material.opacity = guc * .85;
}

/* ---------- top ---------- */
function topKur() {
  topG = new T.Group(); donenG = new T.Group(); topG.add(donenG);
  var g = new T.IcosahedronGeometry(1, 5), P = g.attributes.position, C = [], v = new T.Vector3(), c = new T.Color();
  for (var i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    var n = Math.sin(v.x * 7 + v.y * 3) * Math.sin(v.y * 8 - v.z * 4) * Math.sin(v.z * 6 + v.x * 5);
    var leke = Math.sin(v.x * 2.6 + 1) * Math.sin(v.y * 3.1) * Math.sin(v.z * 2.3 + 2);
    v.multiplyScalar(1 + n * .09); P.setXYZ(i, v.x, v.y, v.z);
    c.set(0xf6faff).lerp(new T.Color(0x9fc0f0), sinirla(.25 - n + leke, 0, 1));
    C.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  karTop = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1c2c58 }));
  donenG.add(karTop);
  rim = new T.Mesh(new T.SphereGeometry(1.08, 24, 18), new T.MeshBasicMaterial({ color: 0x5c8cff, side: T.BackSide, transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false }));
  topG.add(rim);
  kalkanG = new T.Group();
  kalkanG.add(new T.Mesh(new T.SphereGeometry(1.45, 24, 18), new T.MeshBasicMaterial({ color: 0x40c8ff, transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false })));
  kalkanG.add(new T.Mesh(new T.IcosahedronGeometry(1.47, 1), new T.MeshBasicMaterial({ color: 0xbff0ff, wireframe: true, transparent: true, opacity: .55, depthWrite: false })));
  kalkanG.visible = false; topG.add(kalkanG);
  scene.add(topG);
  golge = new T.Mesh(GEO.golgeDuz, MAT.golge); scene.add(golge);
  var ig = new T.BufferGeometry(), idx = [];
  ig.setAttribute('position', new T.BufferAttribute(new Float32Array(90 * 2 * 3), 3));
  for (var j = 0; j < 89; j++) { var a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  ig.setIndex(idx);
  iz = new T.Mesh(ig, new T.MeshBasicMaterial({ color: 0x5578c8, transparent: true, opacity: .38, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  iz.frustumCulled = false; scene.add(iz);
}
function izGuncelle(x, d, r, yerde) {
  var son = izNokta[izNokta.length - 1];
  if (son && (Math.abs(d - son.d) > 5 || Math.abs(x - son.x) > 5)) { izNokta = []; son = null; }
  if (!son || d - son.d > 1) izNokta.push({ x: x, d: d, w: yerde ? r * .6 : 0 });
  if (izNokta.length > 89) izNokta.shift();
  var P = iz.geometry.attributes.position;
  for (var i = 0; i < 90; i++) {
    var p = izNokta[Math.min(i, izNokta.length - 1)];
    if (i >= izNokta.length) p = { x: x, d: d, w: yerde ? r * .6 : 0 };
    var y = yer(p.x, p.d) + .12;
    P.setXYZ(i * 2, p.x - p.w, y, -p.d); P.setXYZ(i * 2 + 1, p.x + p.w, y, -p.d);
  }
  P.needsUpdate = true;
}
function top(o) {
  var r = o.r || 1, dt = o.dt || 0, eski = topR;
  topR = r; sonTop = { x: o.x, y: o.y, d: o.d, r: r };
  topG.position.set(o.x, o.y, -o.d);
  var vx = o.vx || 0, h = o.hiz || 0, v = Math.hypot(vx, h);
  if (v > .01 && dt > 0) {
    _v.set(-h, 0, -vx).normalize();
    donenG.quaternion.premultiply(_q.setFromAxisAngle(_v, v * dt / r));
  }
  karTop.scale.setScalar(r); rim.scale.setScalar(r);
  if (Math.abs(eski - r) > .001) yapisik.forEach(yerlestirYapisik);
  kalkanG.visible = o.kalkan > 0;
  if (o.kalkan > 0) { kalkanG.scale.setScalar(r); kalkanG.rotation.y += dt * 1.5; }
  var zemin = yer(o.x, o.d), yuk = Math.max(0, o.y - r - zemin), yerde = yuk < .5;
  golge.position.set(o.x, zemin + .15, -o.d);
  golge.rotation.x = egim(o.x, o.d);
  golge.scale.setScalar(r * 1.35 / (1 + yuk * .15));
  golge.visible = topG.visible;
  izGuncelle(o.x, o.d, r, yerde && topG.visible);
  if (yerde && h > 3 && topG.visible) {
    var n = Math.min(3, 1 + (h / 15 | 0));
    for (var i = 0; i < n; i++)
      havuz.toz.at(o.x + (Math.random() - .5) * r * 1.4, zemin + .2, -o.d + r * .7, (Math.random() - .5) * 3 + vx * .2,
        1 + Math.random() * 2.5, -h * .35, RENK.kar[i % 2], .35 + Math.random() * .35, 8);
  }
}
function topGoster(b) { topG.visible = !!b; golge.visible = !!b; }
function sacilanEkle(g, omur) {
  var a = Math.random() * 6.283, v = 6 + Math.random() * 10;
  sacilan.push({ g: g, vx: Math.cos(a) * v, vy: 5 + Math.random() * 10, vz: Math.sin(a) * v, omur: omur,
    wx: Math.random() * 8 - 4, wz: Math.random() * 8 - 4 });
}
function topDagit() {
  var p = topG.position;
  sac(havuz.toz, 220, p.x, p.y, p.z, 14, 5, RENK.kar, 1.4, 14, topR * 1.5);
  for (var i = 0; i < 16; i++) {
    var m = new T.Mesh(GEO.parca, MAT.parca);
    m.scale.setScalar(topR * (.15 + Math.random() * .22)); m.position.copy(p); scene.add(m); sacilanEkle(m, 2.5);
  }
  topG.updateMatrixWorld(true);
  yapisik.forEach(function (s) { scene.attach(s.g); sacilanEkle(s.g, 3); });
  yapisik = [];
  topGoster(false);
}

/* ---------- ana akış ---------- */
function kur(canvas) {
  T = window.THREE;
  renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  scene = new T.Scene();
  scene.fog = new T.Fog(0x23407e, 70, 330);
  camera = new T.PerspectiveCamera(62, 1, .3, 1600);
  camera.position.set(0, 7, 14); camera.lookAt(0, 0, -10);
  function boyut() {
    var w = window.innerWidth || 1, h = window.innerHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  boyut(); window.addEventListener('resize', boyut);
  scene.add(new T.HemisphereLight(0xb4ccff, 0x4a58a0, 2.3));
  var gunes = new T.DirectionalLight(0xd8e6ff, 2.1); gunes.position.set(-6, 10, 7); scene.add(gunes);
  var sicak = new T.DirectionalLight(0xffb070, .5); sicak.position.set(8, 3, -4); scene.add(sicak);

  _v = new T.Vector3(); _q = new T.Quaternion(); _Y = new T.Vector3(0, 1, 0);
  var RK = function (a) { return a.map(function (h) { return new T.Color(h); }); };
  RENK.kar = RK([0xffffff, 0xcfe2ff]); RENK.altin = RK([0xffd21e, 0xfff0a0]); RENK.sicak = RK([0xff7a30, 0xffd060]);
  RENK.fisek = RK([0xff3050, 0x40ff90, 0x40b0ff, 0xffd030, 0xff60e0]); RENK.beyaz = new T.Color(0xffffff);

  MAT.nokta = nokta('255,255,255');
  MAT.kat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x0c1226 });
  MAT.isik = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  MAT.kuleKat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1c20, fog: false });
  MAT.kuleIsik = new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  MAT.buz = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.golge = new T.MeshBasicMaterial({ map: nokta('20,35,80'), transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  MAT.uyari = new T.MeshBasicMaterial({ color: 0xff2030, transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false, toneMapped: false });
  MAT.parca = new T.MeshLambertMaterial({ color: 0xeef5ff, flatShading: true, emissive: 0x1c2c58 });
  GEO.golgeDuz = new T.PlaneGeometry(2, 2); GEO.golgeDuz.rotateX(-Math.PI / 2);
  GEO.uyari = new T.RingGeometry(.78, 1.32, 32); GEO.uyari.rotateX(-Math.PI / 2);
  GEO.parca = new T.IcosahedronGeometry(1, 0);

  gokKur(); araziKur(); topKur();
  havuz.toz = new Havuz(700, .36, false, true, 14);
  havuz.kivilcim = new Havuz(300, .55, true, true, 18);
  havuz.fisek = new Havuz(1400, 2.6, true, false, 48);
  isaretKur();
  yeniTur(0, uzunluk);
  return { scene: scene, camera: camera, renderer: renderer };
}

function yeniTur(yil, boy) {
  uzunluk = boy || 800;
  Array.from(nesneler).forEach(nesneSil);
  yapisik.forEach(function (s) { donenG.remove(s.g); }); yapisik = [];
  sacilan.forEach(function (s) { scene.remove(s.g); }); sacilan = [];
  [havuz.toz, havuz.kivilcim, havuz.fisek].forEach(function (h) {
    for (var i = 0; i < h.n; i++) { h.omur[i] = 0; h.P[i * 3 + 1] = -1e6; }
    h.m.geometry.attributes.position.needsUpdate = true;
  });
  if (!kule) { kule = kuleKur(); scene.add(kule); }
  kule.position.set(merkez(uzunluk), yer(merkez(uzunluk), uzunluk) - .5, -uzunluk - 2);
  kule.userData.govde.rotation.z = 0; kuleT = -1;
  izNokta = []; topR = 1;
  donenG.quaternion.identity();
  topG.position.set(0, yer(0, 0) + 1, 0); karTop.scale.setScalar(1); rim.scale.setScalar(1); kalkanG.visible = false;
  topGoster(true);
  tema(yil || 0);
  araziGuncelle(0, true);
}

function guncelle(dt, durum) {
  dt = Math.min(dt || 0, .1); zaman += dt;
  durum = durum || {};
  var d = durum.d !== undefined ? durum.d : sonTop.d, i;
  araziGuncelle(d, false);
  var k = camera.position;
  gok.position.copy(k); yildiz.position.copy(k);
  daglar.position.set(k.x, k.y, k.z);
  ay.position.set(k.x - 130, k.y + 60, k.z - 450);
  isaretGuncelle();
  aurora.forEach(function (a) {
    var j = a.userData.i, P = a.geometry.attributes.position, B = a.userData.taban;
    for (var n = 0; n < P.count; n++)
      P.setXYZ(n, B[n * 3], B[n * 3 + 1] + Math.sin(B[n * 3] * .022 + zaman * .35 + j * 2) * 18, B[n * 3 + 2] + Math.sin(B[n * 3] * .04 + zaman * .2 + j) * 25);
    P.needsUpdate = true;
    a.position.set(k.x + (j - 1) * 90, k.y + 55 + j * 28, k.z - 500 + j * 20);
  });
  var K = karYagis.geometry.attributes.position, A = K.array;
  var mod = function (v, m) { return ((v % m) + m) % m; };
  for (i = 0; i < K.count; i++) {
    var j3 = i * 3;
    A[j3 + 1] -= dt * (2.2 + (i % 5) * .4);
    A[j3] += dt * Math.sin(zaman + i) * .6;
    A[j3] = k.x - 30 + mod(A[j3] - k.x + 30, 60);
    A[j3 + 1] = k.y - 20 + mod(A[j3 + 1] - k.y + 20, 36);
    A[j3 + 2] = k.z - 52 + mod(A[j3 + 2] - k.z + 52, 60);
  }
  K.needsUpdate = true;

  nesneler.forEach(function (h) {
    var g = h.grup, uz = h.d - d;
    /* geride kalan büyük nesneler kameranın önünü kapatmasın */
    var kuc = 1;
    if (h.r > 1) {
      if (uz < 0) kuc = Math.hypot(h.x - k.x, -h.d - k.z) < h.r * 1.6 + 2 ? 0 : 1 - sinirla((-uz - sonTop.r * .3) / (h.r * .7 + 1), 0, 1);
      g.scale.setScalar(h.olcek * kuc);
    }
    g.visible = uz > -40 && uz < 320 && kuc > .03;
    if (h.halka) h.halka.visible = g.visible;
    if (!g.visible) return;
    if (h.tur === 'altin') { g.rotation.y = zaman * 3 + h.faz; g.position.y = h.y0 + Math.sin(zaman * 3 + h.faz) * .2; }
    else if (h.tur === 'penguen') g.rotation.z = Math.sin(zaman * 4 + h.faz) * .16;
    if (h.halka) h.halka.scale.setScalar(h.r * (1.3 + Math.sin(zaman * 8) * .12));
  });
  MAT.uyari.opacity = .65 + Math.sin(zaman * 8) * .3;

  for (i = sacilan.length - 1; i >= 0; i--) {
    var s = sacilan[i], g = s.g;
    s.omur -= dt; s.vy -= 20 * dt;
    g.position.x += s.vx * dt; g.position.y += s.vy * dt; g.position.z += s.vz * dt;
    g.rotation.x += s.wx * dt; g.rotation.z += s.wz * dt;
    var zy = yer(g.position.x, -g.position.z);
    if (g.position.y < zy) { g.position.y = zy; s.vy *= -.35; s.vx *= .8; s.vz *= .8; }
    if (s.omur <= 0) { scene.remove(g); sacilan.splice(i, 1); }
  }

  var u = kule.userData, kalan = Math.max(0, durum.kalanSn || 0);
  if (durum.kalanSn !== undefined) {
    u.yel.rotation.z = (kalan / 60) * Math.PI * 2;
    u.akrep.rotation.z = (kalan / 720) * Math.PI * 2;
  }
  u.hale.scale.setScalar(44 + Math.sin(zaman * 2) * 3); u.hale.scale.z = 1;
  if (kuleT >= 0) {
    kuleT += dt;
    var son = Math.max(0, 1 - kuleT / 8);
    u.govde.rotation.z = Math.sin(kuleT * 11) * .05 * son * son;
    u.hale.scale.set(44 + 50 * son + Math.sin(kuleT * 14) * 12 * son, 44 + 50 * son + Math.sin(kuleT * 14) * 12 * son, 1);
    fisekSure -= dt;
    if (kuleT < 8 && fisekSure <= 0) {
      fisekSure = .22;
      var p = kule.position;
      fisek(p.x + (Math.random() - .5) * 60, p.y + 32 + Math.random() * 34, p.z + (Math.random() - .5) * 20);
    }
  }
  havuz.toz.guncelle(dt); havuz.kivilcim.guncelle(dt); havuz.fisek.guncelle(dt);
}

function kuleCal() { kuleT = 0; fisekSure = 0; }
function ciz() { renderer.render(scene, camera); }

window.Dunya = { YARI: YARI, kur: kur, merkez: merkez, yer: yer, yeniTur: yeniTur, nesneEkle: nesneEkle, nesneSil: nesneSil,
  isaretle: isaretle, yapistir: yapistir, top: top, topDagit: topDagit, topGoster: topGoster, efekt: efekt,
  guncelle: guncelle, ciz: ciz, kuleCal: kuleCal };
})();

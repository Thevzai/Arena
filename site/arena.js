// Arena giris sahnesi.
// Basliktaki mor nokta arenanin zeminidir. Duvardaki 24 kapi 24 karta, zemindeki dort is oynanabilen islere gider.
// Metinler ve baglantilar kartlardan okunur, burada ayrica yazilmaz.
(() => {
'use strict';
const THREE_AG = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const threeAl = () => location.protocol === 'file:' ? import(THREE_AG) : import('./three.module.min.js').catch(() => import(THREE_AG));
const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)];
const kok = document.documentElement, ust = $('header'), tuval = $('#sahne'), etiket = $('#etiket');
const sakin = matchMedia('(prefers-reduced-motion:reduce)').matches;
const kartlar = $$('.card');
// Kart dosyalarını yalnızca listeye yaklaşınca iste. Kapılar ayrı bir doku kullanır.
const kartImg = kartlar.map(k => $('img', k));
function yukle(im) {
  if (im.dataset.src) im.src = im.dataset.src;
  im.removeAttribute('data-src');
}
if ('IntersectionObserver' in window) {
  const izle = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      izle.unobserve(e.target);
      yukle(e.target);
    }
  }, { rootMargin: '140px 0px' });
  kartImg.forEach(im => izle.observe(im));
} else kartImg.forEach(yukle);
const isler = $$('.card.one').map(k => ({ tur: k.dataset.is, kart: k, ad: $('h3', k).textContent, bag: $$('.links a.live', k) }));
const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const kar = (a, b, k) => a + (b - a) * k;
const yumusak = x => (x = kis(x)) * x * (3 - 2 * x);
const agir = x => (x = kis(x)) < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const yayli = x => (x = kis(x)) === 0 ? 0 : 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);

/* ---- Program listesi ---- */
let secili = 0, dokundu = false, hedefAci = 0, secimNo = 0, sayac = 0, isaretli = -1, odakta = false;
const liste = document.createElement('ul');
liste.className = 'program';
const satirlar = isler.map((is, i) => {
  const li = document.createElement('li'), b = document.createElement('button'), d = document.createElement('div'), s = document.createElement('span'), c_ = document.createElement('i');
  b.type = 'button'; b.textContent = is.ad; b.onclick = () => { dokundu = true; sec(i); };
  s.dataset.ad = is.ad;
  is.bag.forEach(a => { const c = a.cloneNode(false); c.removeAttribute('class'); c.dataset.yazi = a.textContent; c.setAttribute('aria-label', `${is.ad}: ${a.textContent}`); s.append(c); });
  li.onpointerenter = () => { isaretli = i; }; li.onpointerleave = () => { isaretli = -1; };
  d.append(s); li.append(c_, b, d); liste.append(li);
  return li;
});
liste.addEventListener('focusin', () => { odakta = true; }); liste.addEventListener('focusout', () => { odakta = false; });
$('.txt').append(liste);
function sec(i) {
  secili = (i + isler.length) % isler.length; secimNo++; sayac = 0;
  satirlar.forEach((li, j) => { li.classList.toggle('on', j === secili); $('button', li).setAttribute('aria-pressed', j === secili); });
  const h = -secili * PI / 2; // en kisa yoldan don
  hedefAci = h + Math.round((hedefAci - h) / (2 * PI)) * 2 * PI;
}
sec(0);

/* ---- Suzgec: Oyna, Model testleri, Uretim hatti ---- */
const GRUP = { 'Three.js oyunu': 'oyna', 'WebGL oyunu': 'oyna', 'Swarm testi': 'oyna', 'Model karşılaştırması': 'model', 'Üretim hattı': 'hat' };
const grup = kartlar.map(k => GRUP[$('.typ', k).textContent.trim()]);
const govde = $('main'), cubuk = $('.suz'), dugmeler = $$('button', cubuk), izgara = $('#testler'), aylar = $$('.month', izgara), durum = $('#durum');
const altlar = [$('.kural'), $('footer')];
let suzgec = null, tur = 0, gidenler = [], kayanlar = [];
dugmeler.forEach((d, i) => {
  const s = document.createElement('span'); s.textContent = grup.filter(g => g === d.dataset.suz).length; d.append(' ', s);
  d.addEventListener('click', () => suz(suzgec === d.dataset.suz ? null : d.dataset.suz));
  d.addEventListener('keydown', e => {
    const y = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (y) { e.preventDefault(); dugmeler[(i + y + dugmeler.length) % dugmeler.length].focus(); }
    else if (e.key === 'Escape' && suzgec) suz(null);
  });
});
// Ekrandaki yeri: kartin egilmesinden etkilenmez, suren kaymanin payi eklenir.
function yerBul(o) {
  const [tx = 0, ty = 0] = (getComputedStyle(o).translate.match(/-?[\d.]+(?=px)/g) || []).map(Number);
  return { x: o.offsetLeft + tx, y: o.offsetTop + ty + izgara.getBoundingClientRect().top, w: o.offsetWidth, h: o.offsetHeight };
}
function topla() { // yarim kalan gecisi bitirir
  kayanlar.forEach(a => a.cancel()); kayanlar = [];
  gidenler.forEach(o => { o.classList.remove('giden'); o.style.cssText = ''; o.hidden = o.dataset.git === '1'; delete o.dataset.git; }); gidenler = [];
}
function suz(yeni) {
  if (yeni === suzgec) return;
  const ogeler = [...izgara.children], once = new Map(), altOnce = altlar.map(o => o.getBoundingClientRect().top);
  if (!sakin) ogeler.forEach(o => { if (!o.hidden && !gidenler.includes(o)) once.set(o, yerBul(o)); });
  topla();
  suzgec = yeni; secimNo++;
  dugmeler.forEach(d => d.setAttribute('aria-pressed', d.dataset.suz === yeni));
  kartlar.forEach((k, i) => { k.hidden = !!yeni && grup[i] !== yeni; });
  aylar.forEach(h => { let n = h.nextElementSibling, dolu = false; for (; n && !n.matches('.month'); n = n.nextElementSibling) dolu ||= !n.hidden; h.hidden = !dolu; });
  durum.textContent = kartlar.filter(k => !k.hidden).length + ' iş';
  try { history.replaceState({ ...history.state, suz: yeni }, ''); } catch (e) { /* dosyadan acilinca izin yok */ }
  if (scrollY > govde.offsetTop) scrollTo({ top: govde.offsetTop, behavior: 'instant' }); // listenin basina don
  if (sakin) return;

  const H = innerHeight, gor = r => r.y < H + 60 && r.y + r.h > -60, sinir = d => Math.max(-H * .55, Math.min(H * .55, d));
  const oynat = (o, k, s) => { const a = o.animate(k, { fill: 'backwards', ...s }); kayanlar.push(a); return a; };
  const gx = izgara.getBoundingClientRect().top; let sira = 0;
  const sonra = new Map(ogeler.filter(o => !o.hidden).map(o => [o, yerBul(o)]));
  sonra.forEach((s, o) => {
    const o_ = once.get(o);
    if (o_ && Math.abs(o_.w - s.w) < 3) { // yerinde kalan kart yeni yerine suzulur
      if (!gor(o_) && !gor(s)) return;
      const dx = o_.x - s.x, dy = sinir(o_.y - s.y); if (Math.abs(dx) + Math.abs(dy) < 1) return;
      oynat(o, [{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], { duration: 620, easing: 'cubic-bezier(.3,.75,.15,1)' });
    } else if (gor(s)) oynat(o, [{ opacity: 0, translate: '0px 70px', scale: .9 }, { opacity: 1, offset: .45 }, { opacity: 1, translate: '0px 0px', scale: 1 }], { duration: 560, delay: 90 + sira++ * 45, easing: 'cubic-bezier(.2,.9,.25,1)' });
  });
  once.forEach((r, o) => { // gidenler bulundugu yerde kuculup kaybolur
    if (!o.hidden || !gor(r)) return;
    o.dataset.git = '1'; o.hidden = false; o.classList.add('giden'); gidenler.push(o);
    Object.assign(o.style, { left: r.x + 'px', top: r.y - gx + 'px', width: r.w + 'px', height: r.h + 'px' });
    oynat(o, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .86 }], { duration: 260, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' });
  });
  altlar.forEach((o, i) => { const y = o.getBoundingClientRect().top, d = sinir(altOnce[i] - y); if (y < H && Math.abs(d) > 1) oynat(o, [{ translate: `0px ${d}px` }, { translate: '0px 0px' }], { duration: 620, easing: 'cubic-bezier(.3,.75,.15,1)' }); });
  const no = ++tur;
  Promise.allSettled(kayanlar.map(a => a.finished)).then(() => { if (no === tur) topla(); });
}
// Asagi inerken dugmeler cekilir, yukari donunce geri gelir.
let sonY = scrollY;
addEventListener('scroll', () => {
  const y = scrollY;
  if (y <= govde.offsetTop + 60 || y < sonY - 2) cubuk.classList.remove('sakla'); else if (y > sonY + 2) cubuk.classList.add('sakla');
  cubuk.classList.toggle('yapisik', y > govde.offsetTop && cubuk.getBoundingClientRect().top < 15);
  sonY = y;
}, { passive: true });
// Bir isi acip geri donen, biraktigi listeyi bulur. Ilk acilista suzgec hep bostur.
const geriGeldi = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
if (geriGeldi && history.state?.suz) suz(history.state.suz);

/* ---- Bir isi acarken mor nokta ekrani kaplar ---- */
const perde = document.createElement('div'); perde.id = 'perde'; perde.setAttribute('aria-hidden', 'true'); document.body.append(perde);
let tik = null;
document.addEventListener('click', e => {
  const a = e.target.closest?.('a.live, .program a, .card.one .img');
  if (!a || sakin || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.protocol !== location.protocol || a.host !== location.host) return;
  e.preventDefault();
  const r = a.getBoundingClientRect(), n = tik || (e.detail ? { x: e.clientX, y: e.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 }); tik = null;
  perde.style.setProperty('--x', n.x + 'px'); perde.style.setProperty('--y', n.y + 'px'); void perde.offsetWidth;
  perde.classList.add('ac');
  setTimeout(() => { location.href = a.href; }, 520);
  setTimeout(() => perde.classList.remove('ac'), 6000);
});
addEventListener('pageshow', e => { if (e.persisted) perde.classList.remove('ac'); });

function kartaGit(i) {
  const k = kartlar[i]; if (!k) return;
  if (k.hidden || k.classList.contains('giden')) { suz(null); topla(); }
  k.scrollIntoView({ block: 'center', behavior: sakin ? 'auto' : 'smooth' });
  k.classList.remove('isaret'); void k.offsetWidth; k.classList.add('isaret');
  setTimeout(() => k.classList.remove('isaret'), 3600);
}

/* ---- Kartlarin egilmesi ---- */
if (matchMedia('(hover:hover)').matches && !sakin) kartlar.forEach(k => {
  k.addEventListener('pointermove', e => {
    const r = k.getBoundingClientRect(), g = Math.min(1, 520 / r.width);
    k.classList.add('egik');
    k.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 11 * g + 'deg');
    k.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 7 * g + 'deg');
  });
  k.addEventListener('pointerleave', () => { k.classList.remove('egik'); k.style.removeProperty('--rx'); k.style.removeProperty('--ry'); });
});

/* ---- 3D sahne ---- */
const duzGiris = () => { kok.classList.remove('dustu'); kok.classList.add('duz', 'yerlesti'); };
kur().catch(e => { console.warn('3D sahne acilamadi, duz giris gosteriliyor:', e.message); duzGiris(); });

async function kur() {
  const T = await Promise.race([threeAl(), new Promise((_, r) => setTimeout(() => r(new Error('three.js 12 saniyede gelmedi')), 12000))]);
  T.ColorManagement.enabled = false;
  const R = new T.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.outputColorSpace = T.LinearSRGBColorSpace; // renkler dogrudan ekran rengi olarak yazilir
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;

  const KAGIT = '#F0DECB', MUREKKEP = '#181313', MOR = '#6E0DB0';
  const renk = h => new T.Color(h);
  // [aydinlik, golge]
  const PALET = [['#DDDFE7', '#85848F'], [MOR, '#3B0663'], ['#262022', '#181313'], ['#FBF3E8', '#BCAA9B'], ['#A9A8B4', '#565460'], ['#F7F8FC', '#A9ACC0']];
  const MERMER = 0, MR = 1, INK = 2, KREM = 3, KOYU = 4, KAR = 5;
  const ort = { uNokta: { value: 4 }, uEk: { value: new T.Vector2(1, 1) }, uA: { value: PALET.map(p => renk(p[0])) }, uB: { value: PALET.map(p => renk(p[1])) }, uInk: { value: renk(MUREKKEP) }, uKagit: { value: renk(KAGIT) } };
  const NOKTA = `uniform float uNokta;
    float nokta(float o,float kay){ if(o<=.004) return 0.;
      vec2 p=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/uNokta+kay;
      float r=sqrt(min(o,1.))*.72, a=.7/uNokta;
      return 1.-smoothstep(r-a,r+a,length(fract(p)-.5)); }`;

  // Dolgu: isik miktari noktaya cevrilir.
  function dolguMalzeme({ sis = 0, zemin = 0 } = {}) {
    const m = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, ort, { uSis: { value: sis }, uZemin: { value: zemin } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pal; varying float vPal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPal=pal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vPal; uniform vec3 uA[6],uB[6],uInk,uKagit; uniform float uSis,uZemin; ${NOKTA}`)
        .replace('#include <opaque_fragment>', `
          float L=reflectedLight.directDiffuse.r; int pi=int(vPal+.5);
          vec3 A=uA[pi],B=uB[pi],col;
          if(uZemin>.5) col=mix(A,uInk,nokta(clamp((.62-L)*.8,0.,.42),0.));
          else { col=mix(A,B,nokta(clamp((.84-L)*1.3,0.,1.),0.));
                 col=mix(col,uInk,nokta(clamp((.16-L)*1.5,0.,.2),.5)); }
          float gr=fract(sin(dot(floor(gl_FragCoord.xy*.5),vec2(12.9898,78.233)))*43758.5453);
          col*=1.-.055*gr;
          gl_FragColor=vec4(mix(col,uKagit,uSis),1.);`);
    };
    m.customProgramCacheKey = () => 'poster';
    return m;
  }
  const ORNEK = `vec4 yer(vec3 p){ vec4 w=vec4(p,1.);
    #ifdef USE_INSTANCING
      w=instanceMatrix*w;
    #endif
    return modelViewMatrix*w; }
    vec3 yon(vec3 n){
    #ifdef USE_INSTANCING
      n=mat3(instanceMatrix)*n;
    #endif
    return mat3(modelViewMatrix)*n; }
    uniform float uKal,uMin; uniform vec2 uEk;
    float kalin(vec4 c){ return max(uKal*projectionMatrix[1][1]*.5*uEk.y/c.w,uMin); }`;
  const cizgiRenk = sis => ({ value: renk(MUREKKEP).lerp(renk(KAGIT), sis) });
  const MURF = 'uniform vec3 uR; void main(){ gl_FragColor=vec4(uR,1.); }';
  // Dis hat: ters yuzler ekran duzleminde disari itilir.
  const kabukMalzeme = (kal, sis, en) => new T.ShaderMaterial({
    side: T.BackSide, uniforms: { uEk: ort.uEk, uKal: { value: kal }, uMin: { value: en }, uR: cizgiRenk(sis) },
    vertexShader: `attribute vec3 yn; ${ORNEK}
      void main(){ vec4 c=projectionMatrix*yer(position); vec2 d=normalize(yon(yn).xy+1e-6);
        c.xy+=d*kalin(c)*2./uEk*c.w; gl_Position=c; }`, fragmentShader: MURF });
  // Ic cizgiler: her kenar ekrana bakan ince bir serit.
  const cizgiMalzeme = (kal, sis) => new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { uEk: ort.uEk, uKal: { value: kal }, uMin: { value: .9 }, uR: cizgiRenk(sis) },
    vertexShader: `attribute vec3 dg; attribute float yan; ${ORNEK}
      void main(){ vec4 a=yer(position),b=yer(dg); a.xyz*=.9965; b.xyz*=.9965;
        vec4 c=projectionMatrix*a,e=projectionMatrix*b;
        vec2 d=(e.xy/e.w-c.xy/c.w)*uEk; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
        c.xy+=(vec2(-d.y,d.x)*yan-d*.55)*kalin(c)*.5*2./uEk*c.w; gl_Position=c; }`, fragmentShader: MURF });

  const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));

  const dolguYakin = dolguMalzeme(), dolguUzak = dolguMalzeme({ sis: .2 }), dolguZemin = dolguMalzeme({ zemin: 1 });

  // Parcalari tek geometride toplar: dolgu + dis hat + ic cizgi.
  class Cizim {
    constructor(o = {}) { this.o = { kal: .042, ic: .026, sis: 0, en: 1.1, golge: true, dolgu: dolguYakin, ...o }; this.p = []; this.n = []; this.y = []; this.c = []; this.l = []; }
    ekle(geo, pal, m, kenar = 28) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (m) g.applyMatrix4(m);
      g.computeVertexNormals();
      const P = g.attributes.position.array, N = g.attributes.normal.array, top = new Map(), an = [];
      for (let i = 0; i < P.length; i += 3) {
        const a = Math.round(P[i] * 2e3) + '_' + Math.round(P[i + 1] * 2e3) + '_' + Math.round(P[i + 2] * 2e3); an.push(a);
        let t = top.get(a); if (!t) top.set(a, t = { x: 0, y: 0, z: 0, g: new Set() });
        const k = N[i].toFixed(1) + N[i + 1].toFixed(1) + N[i + 2].toFixed(1);
        if (!t.g.has(k)) { t.g.add(k); t.x += N[i]; t.y += N[i + 1]; t.z += N[i + 2]; }
      }
      for (let i = 0; i < P.length; i += 3) {
        const t = top.get(an[i / 3]), u = Math.hypot(t.x, t.y, t.z) || 1;
        this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.y.push(t.x / u, t.y / u, t.z / u); this.c.push(pal);
      }
      if (kenar) { const E = new T.EdgesGeometry(g, kenar).attributes.position.array; for (let i = 0; i < E.length; i++) this.l.push(E[i]); }
      return this;
    }
    cizgi(noktalar, m) { // acik cizgi: [[x,y,z],...]
      const v = noktalar.map(n => { const q = new T.Vector3(...n); return m ? q.applyMatrix4(m) : q; });
      for (let i = 1; i < v.length; i++) this.l.push(...v[i - 1].toArray(), ...v[i].toArray());
      return this;
    }
    bitir(adet) {
      const { kal, ic, sis, golge, dolgu, en } = this.o, F = a => new T.BufferAttribute(new Float32Array(a), 3);
      const g = new T.BufferGeometry();
      g.setAttribute('position', F(this.p)); g.setAttribute('normal', F(this.n)); g.setAttribute('yn', F(this.y));
      g.setAttribute('pal', new T.BufferAttribute(new Float32Array(this.c), 1));
      const n = this.l.length / 6, p = new Float32Array(n * 12), d = new Float32Array(n * 12), y = new Float32Array(n * 4), ix = [];
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 4; k++) for (let e = 0; e < 3; e++) { const a = this.l[i * 6 + e], b = this.l[i * 6 + 3 + e]; p[i * 12 + k * 3 + e] = k < 2 ? a : b; d[i * 12 + k * 3 + e] = k < 2 ? b : a; }
        y.set([1, -1, -1, 1], i * 4); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
      }
      const c = new T.BufferGeometry();
      c.setAttribute('position', new T.BufferAttribute(p, 3)); c.setAttribute('dg', new T.BufferAttribute(d, 3)); c.setAttribute('yan', new T.BufferAttribute(y, 1)); c.setIndex(ix);
      const yap = (ge, ma) => { const o = adet ? new T.InstancedMesh(ge, ma, adet) : new T.Mesh(ge, ma); o.frustumCulled = false; return o; };
      const A = yap(g, dolgu), B = yap(g, kabukMalzeme(kal, sis, en)), C = yap(c, cizgiMalzeme(ic, sis));
      A.castShadow = golge; A.receiveShadow = true;
      if (adet) B.instanceMatrix = C.instanceMatrix = A.instanceMatrix;
      const G = new T.Group(); G.add(A); if (kal) G.add(B); if (n) G.add(C); G.dolgu = A;
      return G;
    }
  }
  const kutu = (w, h, d) => new T.BoxGeometry(w, h, d), sil = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n);
  const top_ = (r, d = 1) => new T.IcosahedronGeometry(r, d), koni = (r, h, n = 6) => new T.ConeGeometry(r, h, n);
  const kalip = (s, d, pah = 0, seg = 6) => { const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: pah > 0, bevelThickness: pah, bevelSize: pah, bevelSegments: 1, curveSegments: seg }); g.translate(0, 0, -d / 2); return g; };
  const cokgen = a => new T.Shape(a.map(q => new T.Vector2(q[0], q[1])));
  // Maskotun bezgin gozu: ak, bebek ve yarim kapak
  function goz(c, x, y, z, r, kapak, ry = 0) {
    const Q = M(x, y, z, 0, ry), e = (g, p, m, k) => c.ekle(g, p, Q.clone().multiply(m), k);
    e(sil(r, r, .05, 16), KREM, M(0, 0, 0, PI / 2));
    e(sil(r * .46, r * .46, .05, 10), INK, M(0, -r * .22, .02, PI / 2), 0);
    const s = new T.Shape(); s.absarc(0, 0, r * 1.12, 0, PI, false); s.closePath();
    e(kalip(s, .09, 0, 6), kapak, M(0, r * .06, .02), 50);
  }

  const sahne = new T.Scene(), kamera = new T.PerspectiveCamera(26, 1, 5, 60), arena = new T.Group();
  sahne.add(arena);
  const gunes = new T.DirectionalLight(0xffffff, PI);
  gunes.position.set(8, 11.5, 9); gunes.castShadow = true;
  Object.assign(gunes.shadow.camera, { left: -8.5, right: 8.5, top: 8.5, bottom: -8.5, near: 2, far: 32 });
  gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.bias = -.0006; gunes.shadow.normalBias = .03; gunes.shadow.radius = 2.5;
  sahne.add(gunes, gunes.target);

  /* Zemin: basliktaki nokta */
  const RZ = 4.95;
  const zemin = new Cizim({ dolgu: dolguZemin, golge: false, kal: .07 }).ekle(sil(RZ, RZ, .05, 96), MR, M(0, -.025, 0)).bitir();
  arena.add(zemin);
  const pist = new Cizim({ kal: 0, ic: .035, golge: false });
  for (const r of [1.72, 4.62]) pist.cizgi(Array.from({ length: 97 }, (_, i) => [sin(i * PI / 48) * r, .012, cos(i * PI / 48) * r]));
  for (let i = 0; i < 48; i++) { const a = i * PI / 24, u = i % 12 ? 4.42 : 4.1; pist.cizgi([[sin(a) * u, .012, cos(a) * u], [sin(a) * 4.62, .012, cos(a) * 4.62]]); }
  const doner = pist.ekle(kutu(.001, .001, .001), INK, M(0, -.03, 0), 0).bitir();
  arena.add(doner);
  // Nokta yere carpinca ve secim degisince zeminde yayilan noktali halka
  const halkaU = { uYer: { value: 0 }, uGuc: { value: 0 }, uKagit: ort.uKagit, uNokta: ort.uNokta };
  const halka = new T.Mesh(new T.CircleGeometry(RZ - .06, 72).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: halkaU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uYer,uGuc; uniform vec3 uKagit; varying vec2 vP; ${NOKTA}
      void main(){ float b=1.-smoothstep(.05,.8,abs(length(vP)-uYer)); gl_FragColor=vec4(uKagit,nokta(b*uGuc,0.)); }` }));
  halka.position.y = .008; halka.renderOrder = 1; arena.add(halka);

  /* Basamaklar */
  const basamak = new Cizim({ kal: .06, ic: .03 });
  basamak.ekle(sil(5.9, 5.9, .3, 72), MERMER, M(0, -.19, 0)).ekle(sil(6.3, 6.3, .3, 72), MERMER, M(0, -.49, 0));
  for (let i = 0; i < 36; i++) { const a = i * PI / 18 + .05, b = a + PI / 36; basamak.cizgi([[sin(a) * 5.91, -.05, cos(a) * 5.91], [sin(a) * 5.91, -.33, cos(a) * 5.91]]); basamak.cizgi([[sin(b) * 6.31, -.35, cos(b) * 6.31], [sin(b) * 6.31, -.63, cos(b) * 6.31]]); }
  const taban = basamak.bitir(); arena.add(taban);

  /* Kagida dusen golge */
  const yerM = new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  yerM.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNokta: ort.uNokta, uInk: ort.uInk });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uInk; ${NOKTA}`)
      .replace('#include <opaque_fragment>', 'float L=reflectedLight.directDiffuse.r; gl_FragColor=vec4(uInk,nokta(clamp((.6-L)*.6,0.,.24),0.));');
  };
  const yer = new T.Mesh(new T.CircleGeometry(6.72, 72), yerM);
  yer.rotation.x = -PI / 2; yer.position.y = -.64; yer.receiveShadow = true; arena.add(yer);

  /* Duvar: 24 kapi = 24 kart. Saga dogru yukselen yikik arena */
  const KAPI = kartlar.length, YAY = 234 * PI / 180, RD = 5.42, GW = .62, GH = 1.0;
  const kapiSekil = (w, h, gw, gh, alt = 0) => { const s = new T.Shape(); s.moveTo(-w / 2, 0);
    if (alt) { s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); const d = new T.Path(); d.moveTo(-gw / 2, alt); d.lineTo(gw / 2, alt); d.lineTo(gw / 2, gh); d.absarc(0, gh, gw / 2, 0, PI, false); d.closePath(); s.holes.push(d); }
    else { s.lineTo(-gw / 2, 0); s.lineTo(-gw / 2, gh); s.absarc(0, gh, gw / 2, PI, 0, true); s.lineTo(gw / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); }
    return s; };
  const kapiAci = i => PI + YAY / 2 - (i + .5) * YAY / KAPI;
  const kapiYer = i => { const a = kapiAci(i); return M(sin(a) * RD, -.04, cos(a) * RD, 0, a + PI, 0); };
  const gen = 2 * (RD - .22) * Math.tan(YAY / KAPI / 2) + .012, H1 = 1.95;
  const kat1 = kalip(kapiSekil(gen, H1, GW, GH + .16), .46), kat2 = kalip(kapiSekil(gen, 1.45, .46, .82, .3), .4);
  const kirik = [.42, 0, .42, .42, 0, 0, .42, 0, 0, 0, 0, 0, 0, .42, .42]; // ust sira taslari
  // Her kapi ayri parca: sirayla yukselir, tribun gibi dalgalanir, uzerine gelinince uzar.
  const duvarlar = [], tepe = [];
  for (let i = 0; i < KAPI; i++) {
    const c = new Cizim({ kal: .05, ic: .024, sis: .2, dolgu: dolguUzak });
    const K = kapiYer(i), e = (g, p, m, k) => c.ekle(g, p, K.clone().multiply(m), k), t = i / (KAPI - 1);
    e(kat1, MERMER, M(), 40);
    e(kutu(gen + .02, .15, .64), MERMER, M(0, H1 + .06, 0));
    e(kutu(.17, .24, .1), MERMER, M(0, GH + .16 + GW / 2 + .06, .25));
    for (const y of [-1, 1]) e(kutu(.11, H1 - .1, .09), MERMER, M(y * gen / 2, H1 / 2, .24));
    tepe[i] = H1 + .14;
    if (t > .68) { // ikinci kat
      e(kat2, MERMER, M(0, H1 + .13, -.02), 40);
      e(kutu(gen + .02, .13, .54), MERMER, M(0, H1 + 1.62, 0)); tepe[i] = H1 + 1.69;
      if (t > .82) { e(kutu(gen - .02, .5, .34), MERMER, M(0, H1 + 1.92, -.04)); tepe[i] = H1 + 2.17; }
    } else if (t > .62) { // kopuk kenar
      e(kalip(cokgen([[-gen / 2, 0], [gen / 2, 0], [gen / 2, 1.3], [.12, 1.05], [.05, .62], [-.25, .5], [-gen / 2, .2]]), .4), MERMER, M(0, H1 + .13, -.02)); tepe[i] = H1 + 1.43;
    } else if (kirik[i]) { e(kutu(gen - .03, kirik[i], .36), MERMER, M(0, H1 + .13 + kirik[i] / 2, -.04)); tepe[i] = H1 + .13 + kirik[i]; }
    const g = c.bitir(); arena.add(g); duvarlar.push(g);
  }

  const maskotImg = $('.mascot img'); await maskotImg.decode();
  // Dosya cift tiklanip acildiysa tarayici gorselleri dokuya vermez: maskot sayfa ogesi olarak durur, kapilar koyu kalir.
  let yerel = false;
  try { const d = document.createElement('canvas'); d.width = d.height = 1; const q = d.getContext('2d'); q.drawImage(maskotImg, 0, 0, 1, 1); q.getImageData(0, 0, 1, 1); } catch (e) { yerel = true; }

  /* Kapilardaki baskilar: kart gorsellerinden tek doku */
  const KS = 8, KW = 128, KH = 272, kt = document.createElement('canvas'); kt.width = KS * KW; kt.height = Math.ceil(KAPI / KS) * KH;
  const kx = kt.getContext('2d'); kx.fillStyle = MUREKKEP; kx.fillRect(0, 0, kt.width, kt.height);
  const kapiDoku = new T.CanvasTexture(kt); kapiDoku.colorSpace = T.NoColorSpace; kapiDoku.anisotropy = 4;
  const kg = { p: [], u: [], i: [], x: [] };
  for (let i = 0; i < KAPI; i++) {
    const K = kapiYer(i), hw = GW / 2 + .02, ust_ = GH + .16 + GW / 2 + .02, sx = i % KS / KS, sy = Math.floor(i / KS), sn = Math.ceil(KAPI / KS);
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { kg.p.push(...new T.Vector3(x * hw, y * ust_, -.1).applyMatrix4(K).toArray()); kg.u.push(sx + (x + 1) / 2 / KS, 1 - (sy + 1 - y) / sn); kg.i.push(i); }
    kg.x.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const kgeo = new T.BufferGeometry();
  kgeo.setAttribute('position', new T.Float32BufferAttribute(kg.p, 3)); kgeo.setAttribute('uv', new T.Float32BufferAttribute(kg.u, 2)); kgeo.setAttribute('no', new T.Float32BufferAttribute(kg.i, 1)); kgeo.setIndex(kg.x);
  // uBoy: kapinin o anki yuksekligi. uIsik: suzgec o kapiyi secti mi (1), disarida mi birakti (0), suzgec yok mu (.5)
  const kapiU = { uR: { value: kapiDoku }, uUzeri: { value: -1 }, uSec: { value: -1 }, uCan: { value: new T.Vector2(-1, 0) }, uInk: ort.uInk, uKagit: ort.uKagit, uMor: { value: renk(MOR) }, uNokta: ort.uNokta, uBoy: { value: new Float32Array(KAPI) }, uIsik: { value: new Float32Array(KAPI).fill(.5) } };
  const kapilar = new T.Mesh(kgeo, new T.ShaderMaterial({ uniforms: kapiU,
    vertexShader: `attribute float no; uniform float uBoy[${KAPI}],uIsik[${KAPI}]; varying float vN,vI; varying vec2 vU;
      void main(){ int n=int(no+.5); vN=no; vU=uv; vI=uIsik[n]; vec3 p=position; p.y*=uBoy[n]; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D uR; uniform float uUzeri,uSec; uniform vec2 uCan; uniform vec3 uInk,uKagit,uMor; varying float vN,vI; varying vec2 vU; ${NOKTA}
      void main(){ vec3 c=texture2D(uR,vU).rgb; float l=dot(c,vec3(.3,.59,.11)); l=smoothstep(.03,.8,l);
        vec3 k=mix(uInk,vec3(.93,.89,.85),l*.95+.02);
        if(abs(vN-uSec)<.5) k=mix(uMor,vec3(.98,.95,.91),l*.95);
        vec3 canli=min(c*1.15+.04,1.);
        if(abs(vN-uCan.x)<.5) k=mix(k,canli,uCan.y);
        k=mix(k,canli,clamp(vI*2.-1.,0.,1.)); k=mix(k,uInk,clamp(1.-vI*2.,0.,1.)*.86);
        if(abs(vN-uUzeri)<.5) k=canli;
        gl_FragColor=vec4(k,1.); }` }));
  kapilar.frustumCulled = false; arena.add(kapilar);
  if (!yerel) {
    const atlas = new Image();
    atlas.onload = () => {
      kx.drawImage(atlas, 0, 0, kt.width, kt.height);
      kapiDoku.needsUpdate = true;
    };
    atlas.src = 'site/kapilar.webp';
  }

  /* Maskot: kendi cizimi, kartondan bir figur gibi ayakta durur */
  const kaide = new Cizim({ kal: .06 }).ekle(sil(1.28, 1.36, .24, 8), MERMER, M(0, .12, 0, 0, PI / 8)).ekle(sil(1.02, 1.08, .3, 8), MERMER, M(0, .39, 0, 0, PI / 8))
    .cizgi([[-.5, .52, 1.0], [-.3, .4, 1.01], [-.38, .3, 1.02]]).bitir();
  arena.add(kaide);
  const MB = 5.8, ME = MB * maskotImg.naturalWidth / maskotImg.naturalHeight, maskot = new T.Group();
  maskot.position.y = .52; maskot.rotation.order = 'YXZ'; arena.add(maskot);
  if (!yerel) {
    const d = new T.Texture(maskotImg); d.colorSpace = T.NoColorSpace; d.anisotropy = 8; d.needsUpdate = true;
    const g = new T.PlaneGeometry(ME, MB); g.translate(0, MB / 2, 0);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: d, transparent: true, alphaTest: .06 }));
    m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: d, alphaTest: .5, side: T.DoubleSide });
    m.castShadow = true; m.renderOrder = 2; maskot.add(m);
  }

  /* ---- Dort is ---- */
  const tabla = c => c.ekle(sil(1.12, 1.2, .24, 12), MERMER, M(0, .12, 0, 0, PI / 12));
  const saydam = (r, o, x = {}) => new T.MeshBasicMaterial({ color: r, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, ...x });

  // Muzede Gece Bekcisi: fenerin isigina yakalanan kacak vazo
  function gece() {
    const g = new T.Group(), c = new Cizim(); tabla(c);
    const kemer = new T.Shape(); kemer.moveTo(-.95, 0); kemer.lineTo(.95, 0); kemer.lineTo(.95, 1.15); kemer.absarc(0, 1.15, .95, 0, PI, false); kemer.closePath();
    c.ekle(kalip(kemer, .16, 0, 7), INK, M(0, .24, -.55), 40);
    const cer = new T.Shape(); cer.moveTo(-1.08, 0); cer.lineTo(-.93, 0); cer.lineTo(-.93, 1.15); cer.absarc(0, 1.15, .93, PI, 0, true); cer.lineTo(.93, 0); cer.lineTo(1.08, 0); cer.lineTo(1.08, 1.15); cer.absarc(0, 1.15, 1.08, 0, PI, false); cer.closePath();
    c.ekle(kalip(cer, .3, 0, 7), MERMER, M(0, .24, -.55), 40);
    g.add(c.bitir());
    const isik = new T.Mesh(new T.CircleGeometry(.72, 28), new T.MeshBasicMaterial({ color: '#FBF3E8' })); isik.position.set(0, 1.12, -.45); g.add(isik);
    const v = new T.Group(), a = new Cizim();
    const P = [[.001, 0], [.2, 0], [.22, .07], [.15, .13], [.36, .4], [.44, .66], [.36, .92], [.17, 1.06], [.15, 1.2], [.27, 1.3], [.25, 1.36], [.001, 1.33]].map(q => new T.Vector2(...q));
    a.ekle(new T.LatheGeometry(P, 10), MERMER, M(0, 0, 0, 0, PI / 10), 24);
    a.ekle(new T.LatheGeometry([[.32, .3], [.385, .4], [.33, .3]].map(q => new T.Vector2(...q)), 10), MR, M(0, 0, 0, 0, PI / 10));
    a.ekle(new T.CylinderGeometry(.4, .46, .15, 10, 1, true), MR, M(0, .86, 0, 0, PI / 10, 0, 1.0));
    for (const y of [-1, 1]) a.ekle(new T.TorusGeometry(.2, .045, 5, 7, PI * 1.15), KOYU, M(y * .3, 1.02, 0, 0, y < 0 ? 0 : PI, y < 0 ? PI * .42 : PI * .42), 60);
    goz(a, -.17, .6, .4, .15, MERMER, -.3); goz(a, .17, .6, .4, .15, MERMER, .3);
    v.add(a.bitir()); g.add(v);
    const bacak = [-1, 1].map(y => { const b = new Cizim({ kal: .045 }).ekle(sil(.055, .055, .3, 6), KOYU, M(0, -.15, 0)).ekle(kutu(.15, .09, .25), MR, M(0, -.31, .05)).bitir(); b.position.set(y * .15, .08, 0); v.add(b); return b; });
    const f = new T.Group(), k = new Cizim({ golge: false });
    k.ekle(sil(.13, .13, .5, 10), INK, M(0, 0, .3, PI / 2)).ekle(sil(.24, .14, .2, 10), MR, M(0, 0, -.03, PI / 2)).ekle(sil(.25, .25, .06, 10), MERMER, M(0, 0, -.15, PI / 2)).ekle(sil(.145, .145, .07, 10), MERMER, M(0, 0, .5, PI / 2)).ekle(kutu(.08, .05, .14), KREM, M(0, .14, .22));
    f.add(k.bitir()); f.position.set(.98, .82, 1.0); g.add(f);
    const hg = new T.CylinderGeometry(.66, .2, 1, 24, 1, true); hg.translate(0, .5, 0); hg.rotateX(-PI / 2);
    const huzme = new T.Mesh(hg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uNokta: ort.uNokta },
      vertexShader: 'varying float vz; void main(){ vz=-position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying float vz; ${NOKTA} void main(){ gl_FragColor=vec4(.985,.955,.91,.16+.8*nokta(mix(.3,.05,vz),0.)); }` }));
    huzme.renderOrder = 3; g.add(huzme);
    const h = new T.Vector3(), hu = new T.Object3D(); g.add(hu);
    return { g, canlan(t, n) {
      const w = sin(t * 1.3) * .2, kos = t * (9 + 3 * n);
      v.position.set(w, .56 + Math.abs(sin(kos)) * .07, .02); v.rotation.z = sin(kos) * .07; v.rotation.y = w * 1.6;
      bacak.forEach((b, i) => { b.rotation.x = sin(kos + i * PI) * .75; });
      isik.position.x = w * .9;
      h.set(w * .9, 1.12, -.42); f.lookAt(f.getWorldPosition(new T.Vector3()).multiplyScalar(2).sub(g.localToWorld(h.clone())));
      huzme.position.copy(f.position); hu.position.copy(h); huzme.lookAt(huzme.getWorldPosition(new T.Vector3()).multiplyScalar(2).sub(hu.getWorldPosition(new T.Vector3())));
      huzme.scale.set(1, 1, h.distanceTo(f.position));
    } };
  }

  // Cig Topu: yuvarlandikca her seyi toplayan kartopu ve gece yarisina bir dakika kala saat kulesi
  function cig() {
    const g = new T.Group(), c = new Cizim(); tabla(c);
    c.ekle(kalip(cokgen([[-1.02, 0], [1.02, 0], [1.02, .14], [.62, .2], [-.72, .8], [-1.02, .86]]), 1.3), KAR, M(0, .24, 0));
    const cam = (x, y, z, s) => { c.ekle(sil(.06, .07, .16, 6), INK, M(x, y + .06 * s, z, 0, 0, 0, s)); [[.34, .42, .28], [.27, .36, .53], [.18, .32, .76]].forEach(([r, h, q], i) => c.ekle(koni(r, h, 7), i === 2 ? KAR : KOYU, M(x, y + q * s, z, 0, i, 0, s))); };
    cam(-.74, 1.0, -.42, 1.02); cam(-.86, 1.06, .38, .62);
    const kx_ = .72, kz = -.42; // saat kulesi
    c.ekle(kutu(.44, 1.4, .44), MERMER, M(kx_, 1.05, kz)).ekle(kutu(.54, .09, .54), MERMER, M(kx_, 1.76, kz)).ekle(koni(.42, .5, 4), MR, M(kx_, 2.05, kz, 0, PI / 4)).ekle(kutu(.52, .08, .52), MERMER, M(kx_, .9, kz))
      .ekle(sil(.185, .185, .05, 18), KREM, M(kx_, 1.42, kz + .23, PI / 2)).ekle(kutu(.028, .15, .02), INK, M(kx_ - .008, 1.48, kz + .27, 0, 0, .1), 0).ekle(kutu(.036, .1, .02), INK, M(kx_, 1.465, kz + .27), 0);
    for (let i = 1; i < 4; i++) c.ekle(kutu(.03, .05, .02), INK, M(kx_ + sin(i * PI / 2) * .14, 1.42 + cos(i * PI / 2) * .14, kz + .265, 0, 0, -i * PI / 2), 0);
    // kartopundan kacan penguen
    const pn = (ge, p, x, y, z, k, ...r) => c.ekle(ge, p, M(.66 + x, .44 + y, .4 + z, ...r), k);
    pn(top_(.17, 1), INK, 0, .22, 0, 0, 0, 0, 0, 1, 1.45, .95); pn(top_(.135, 1), KREM, 0, .17, .06, 0, 0, 0, 0, 1, 1.25, 1); pn(koni(.045, .12, 4), MR, 0, .345, .17, 28, PI / 2); pn(sil(.13, .15, .07, 8), MR, 0, .27, .02, 28);
    pn(top_(.115, 1), KREM, 0, .37, .065, 0);
    for (const y of [-1, 1]) { pn(top_(.024, 0), INK, y * .055, .4, .165, 0); pn(kutu(.05, .18, .1), INK, y * .17, .2, 0, 0, 0, 0, y * .4); pn(kutu(.1, .04, .14), MR, y * .07, .01, .07, 28); }
    g.add(c.bitir());
    const E = .42, top = new T.Group(), k = new Cizim(); k.ekle(top_(.56, 1), KAR, M(), 0);
    const tak = (az, el, cz) => { const n = new T.Vector3(cos(el) * cos(az), sin(el), cos(el) * sin(az)); cz(new T.Matrix4().compose(n.clone().multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n), new T.Vector3(1, 1, 1))); };
    const hediye = Q => k.ekle(kutu(.28, .24, .28), MR, Q.clone().multiply(M(0, .13, 0))).ekle(kutu(.075, .255, .3), KREM, Q.clone().multiply(M(0, .13, 0)), 0).ekle(kutu(.12, .07, .07), KREM, Q.clone().multiply(M(-.06, .29, 0, 0, 0, .5))).ekle(kutu(.12, .07, .07), KREM, Q.clone().multiply(M(.06, .29, 0, 0, 0, -.5)));
    const sus = Q => k.ekle(top_(.16, 1), KREM, Q.clone().multiply(M(0, .14, 0)), 0).ekle(sil(.168, .168, .08, 10), MR, Q.clone().multiply(M(0, .14, 0))).ekle(sil(.05, .06, .07, 6), KOYU, Q.clone().multiply(M(0, .32, 0)));
    const fidan = Q => k.ekle(koni(.15, .24, 6), KOYU, Q.clone().multiply(M(0, .14, 0))).ekle(koni(.11, .2, 6), KOYU, Q.clone().multiply(M(0, .28, 0)));
    tak(1.2, .35, hediye); tak(2.6, .75, sus); tak(4.3, .1, fidan); tak(.1, -.5, sus); tak(5.6, .8, hediye); tak(1.9, -.85, fidan); tak(3.4, -.4, hediye);
    top.add(k.bitir()); top.position.set(-.02, 1.3, .16); g.add(top);
    const toz = new Cizim({ kal: .025, ic: 0, golge: false }).ekle(top_(.07, 0), KAR, M(), 0).bitir(9); g.add(toz); const q = new T.Object3D();
    return { g, canlan(t, n) {
      top.rotation.z = -t * (1.1 + n * .7); top.position.y = 1.3 + Math.abs(sin(t * 3.1)) * .035; top.position.x = -.02 + sin(t * .7) * .1;
      for (let i = 0; i < 9; i++) { const u = (t * .8 + i / 9) % 1; q.position.set(top.position.x - .35 - u * .55, .82 + E * .5 + sin(u * PI) * (.2 + i % 3 * .12), .16 + (i % 4 - 1.5) * .17); q.scale.setScalar((1 - u) * (1 + i % 3 * .35)); q.rotation.set(i, t + i, 0); q.updateMatrix(); toz.dolgu.setMatrixAt(i, q.matrix); }
      toz.dolgu.instanceMatrix.needsUpdate = true;
    } };
  }

  // Miskin Sokak: tentenin onunde oturan tekir ve toplanacak nota
  function miskin() {
    const g = new T.Group(), c = new Cizim(); tabla(c);
    c.ekle(kutu(1.7, .56, .4), MERMER, M(0, .52, -.62)).ekle(kutu(1.82, .08, .52), KREM, M(0, .83, -.62));
    c.ekle(kutu(1.7, .92, .06), KOYU, M(0, 1.3, -.84));
    for (const x of [-.84, .84]) c.ekle(kutu(.09, 1.6, .09), INK, M(x, 1.03, -.3), 0);
    for (let i = 0; i < 6; i++) { // tente
      const x = -.8 + i * .32, p = i % 2 ? KREM : MR, s = new T.Shape(); s.moveTo(-.16, 0); s.absarc(0, 0, .16, PI, 2 * PI, false); s.closePath();
      c.ekle(kutu(.32, .06, .86), p, M(x, 1.95, -.46, .42)).ekle(kalip(s, .05, 0, 4), p, M(x, 1.79, -.06), 50);
    }
    for (let i = 0; i < 4; i++) c.ekle(top_(.1, 0), i % 2 ? KREM : MR, M(-.6 + i * .16, .94, -.55, i));
    g.add(c.bitir());
    const kedi = new T.Group(), b = new Cizim();
    b.ekle(sil(.25, .37, .56, 9), MERMER, M(0, .28, -.03)); b.ekle(top_(.2, 1), KREM, M(0, .3, .2, 0, 0, 0, .85, 1.1, .7), 0);
    for (const y of [-1, 1]) b.ekle(sil(.085, .1, .36, 7), MERMER, M(y * .15, .18, .28)).ekle(kutu(.2, .11, .24), KREM, M(y * .15, .055, .33)).ekle(kutu(.17, .06, .05), MR, M(y * .3, .4, -.1, 0, y * 1.1, y * -.3));
    kedi.add(b.bitir());
    const bas = new T.Group(), h = new Cizim();
    const yuz = cokgen([[-.34, -.33], [.34, -.33], [.47, -.18], [.47, .15], [.33, .33], [-.33, .33], [-.47, .15], [-.47, -.18]]);
    h.ekle(kalip(yuz, .44, .07), MERMER, M());
    for (const y of [-1, 1]) {
      h.ekle(koni(.19, .34, 4), MERMER, M(y * .31, .47, -.02, 0, PI / 4, y * -.18)).ekle(koni(.1, .2, 4), MR, M(y * .305, .43, .1, .12, PI / 4, y * -.18));
      goz(h, y * .215, .015, .3, .135, MERMER);
      h.ekle(kutu(.17, .045, .04), MR, M(y * .43, -.06, .27, 0, y * .5, y * .15), 0).cizgi([[y * .3, -.17, .32], [y * .56, -.13, .28]]).cizgi([[y * .3, -.22, .32], [y * .55, -.25, .28]]);
    }
    for (const [x, u] of [[-.13, .15], [0, .2], [.13, .15]]) h.ekle(kutu(.06, u, .05), MR, M(x, .335 - u / 2, .29), 0);
    h.ekle(kalip(cokgen([[-.17, -.09], [.17, -.09], [.2, 0], [.1, .08], [-.1, .08], [-.2, 0]]), .1, .02), KREM, M(0, -.2, .31)).ekle(kalip(cokgen([[-.055, .035], [.055, .035], [0, -.035]]), .05), MR, M(0, -.135, .4), 0).cizgi([[-.08, -.25, .4], [0, -.2, .4], [.08, -.25, .4]]);
    bas.add(h.bitir()); bas.position.set(0, .84, .08); kedi.add(bas);
    const kuyruk = []; let ust_ = kedi; // halkali kuyruk
    for (let i = 0; i < 5; i++) { const p = new Cizim({ kal: .045 }).ekle(sil(.075, .08, .21, 7), i % 2 ? MR : MERMER, M(0, .1, 0)).bitir(); p.position.set(...(i ? [0, .19, 0] : [.3, .1, -.16])); ust_.add(p); kuyruk.push(p); ust_ = p; }
    kedi.position.set(-.12, .24, .32); kedi.scale.setScalar(1.12); g.add(kedi);
    const n_ = new Cizim(); n_.ekle(top_(.13, 1), MR, M(-.16, 0, 0, 0, 0, .4, 1.15, .85, .7), 0).ekle(top_(.13, 1), MR, M(.2, .07, 0, 0, 0, .4, 1.15, .85, .7), 0).ekle(kutu(.055, .5, .07), MR, M(-.04, .25, 0)).ekle(kutu(.055, .5, .07), MR, M(.32, .32, 0)).ekle(kutu(.42, .13, .07), MR, M(.14, .54, 0, 0, 0, .19));
    const nota = n_.bitir(); g.add(nota);
    return { g, canlan(t, n) {
      bas.rotation.z = sin(t * .9) * .09; bas.rotation.y = sin(t * .6) * .22; bas.position.y = .84 + sin(t * 2.2) * .012;
      kuyruk.forEach((p, i) => { p.rotation.z = (i ? -.1 : -.75) + sin(t * 1.9 - i * .55) * .22; });
      nota.position.set(.72, 1.16 + sin(t * 2.1) * .09, .5); nota.rotation.y = sin(t * 1.4) * .55; nota.scale.setScalar(.95 + .12 * n);
    } };
  }

  // Swarm akvaryum: 30 kucuk balik (Helium) ve 3 buyuk balik (Carbon)
  function swarm() {
    const g = new T.Group(), c = new Cizim(); tabla(c);
    const W = 2.0, D = 1.16, Y = .4, H = 1.34;
    c.ekle(kutu(W + .1, .16, D + .1), INK, M(0, .32, 0)).ekle(kutu(W, .13, D), KREM, M(0, Y + .07, 0)).ekle(kutu(W, H, .05), KAR, M(0, Y + H / 2, -D / 2));
    for (const x of [-1, 1]) for (const z of [-1, 1]) c.ekle(kutu(.05, H, .05), INK, M(x * W / 2, Y + H / 2, z * D / 2), 0);
    for (const z of [-1, 1]) c.ekle(kutu(W + .1, .08, .09), INK, M(0, Y + H, z * D / 2), 0);
    for (const x of [-1, 1]) c.ekle(kutu(.09, .08, D), INK, M(x * W / 2, Y + H, 0), 0);
    c.ekle(top_(.2, 0), KOYU, M(-.6, .58, .1, .3, .5, 0, 1.2, 1, 1)).ekle(top_(.13, 0), MERMER, M(-.34, .55, .26, 1, 0, .4)).ekle(top_(.17, 0), KOYU, M(.66, .56, .12, 0, .8, .2, 1.1, .9, 1));
    for (const [x, u, e] of [[-.86, .62, .1], [-.74, .92, -.05], [-.62, .5, -.14], [.7, .56, .12], [.8, .84, .03], [.9, .5, -.1]]) c.ekle(koni(.06, u, 4), KOYU, M(x, .52 + u / 2, -.42, 0, .3, e), 0);
    g.add(c.bitir());
    const balik = (p, q, kal, buyuk) => { const f = new Cizim({ kal, ic: kal * .6, golge: false, en: .5 });
      f.ekle(kalip(cokgen([[.5, .02], [.28, .22], [-.05, .25], [-.3, .08], [-.52, .26], [-.46, 0], [-.52, -.26], [-.3, -.08], [-.05, -.22], [.28, -.18]]), .12, .03), p, M(), buyuk ? 28 : 0);
      if (buyuk) f.ekle(kutu(.09, .44, .2), q, M(.08, .01, 0), 0).ekle(kutu(.07, .3, .2), q, M(-.12, .01, 0), 0);
      f.ekle(sil(.055, .055, .24, 8), buyuk ? INK : KREM, M(.3, .07, 0, PI / 2), 0); return f; };
    const kucuk = balik(MR, KREM, .012).bitir(30), iri = balik(MERMER, MR, .034, 1).bitir(3); g.add(kucuk, iri);
    const cg = new T.PlaneGeometry(W, H - .1), camm = new T.Mesh(cg, saydam('#BFC4DA', .16)); camm.position.set(0, Y + H / 2 + .04, D / 2); camm.renderOrder = 3; g.add(camm);
    const pg = new T.ShapeGeometry([cokgen([[-.86, .1], [-.5, .56], [-.34, .56], [-.86, -.1]]), cokgen([[-.24, .56], [-.18, .56], [-.86, -.31], [-.86, -.23]])]), par = new T.Mesh(pg, saydam('#FFFFFF', .72)); par.position.set(0, Y + H / 2 + .02, D / 2 + .01); par.renderOrder = 4; g.add(par);
    const su = new T.Mesh(new T.PlaneGeometry(W - .04, D - .04), saydam(MOR, .2)); su.rotation.x = -PI / 2; su.position.y = Y + H - .14; su.renderOrder = 3; g.add(su);
    const q = new T.Object3D(), rs = Array.from({ length: 30 }, (_, i) => [(i * .618) % 1, (i * .377 + .2) % 1, (i * .731 + .4) % 1]);
    return { g, canlan(t, n) {
      const yuz = (m, i, f, a, b, x0, y0, z0, s) => { const vx = -sin(f) * a, vz = cos(f) * b; q.position.set(x0 + cos(f) * a, y0, z0 + sin(f) * b); q.rotation.set(0, Math.atan2(-vz, vx), sin(t * 2 + i) * .1); q.scale.setScalar(s); q.updateMatrix(); m.dolgu.setMatrixAt(i, q.matrix); };
      rs.forEach(([a, b, d], i) => yuz(kucuk, i, t * .5 + i * .209 + sin(t * .5 + i) * .1, .38 + b * .42, .1 + d * .14, .0, 1.13 + (d - .5) * .82 + sin(t * .8 + a * 6) * .05, -.2, .21 + .06 * a));
      for (let i = 0; i < 3; i++) yuz(iri, i, -t * .3 + i * 2.1 + 1, .48, .1, 0, .82 + i * .3 + sin(t + i) * .04, .26, .5);
      kucuk.dolgu.instanceMatrix.needsUpdate = iri.dolgu.instanceMatrix.needsUpdate = true;
    } };
  }

  const yapici = { gece, cig, swarm, miskin }, hitM = new T.MeshBasicMaterial(), RI = 3.22;
  isler.forEach((is, i) => {
    const m = (yapici[is.tur] || gece)(); Object.assign(is, m); arena.add(m.g);
    const by = is.tur === 'swarm' ? 1.75 : 2.15; is.vur = new T.Mesh(new T.CylinderGeometry(1.05, 1.05, by, 8), hitM); is.vur.position.y = by / 2; is.vur.visible = false; is.vur.userData.is = i; m.g.add(is.vur);
    is.ust = 0;
  });

  /* ---- Yerlesim ----
     Sahnenin boyu ve yeri oranla degil, yazilarin kutularina gore bulunur: dis hattaki her nokta
     her yazidan en az PAY kadar uzak kalir. Yazilar henuz kaymamisken (en sagdayken) bile. */
  let W = 1, H = 1, dpr = 1, tel = false, tab = 1, son = {}, ilk = {}, ON = 0, yaziKutu = [], yol = [], ucu = { x: 0, y: 0 }, kay = 0;
  const MESAFE = 17, TAN = Math.tan(13 * PI / 180), PAY = 20;
  const egim = () => (tel ? 20.5 : 21) * PI / 180;
  let oranK = 1;

  // Sahnenin dis hatti: basamaklar, golge, kapilar (dalga payiyla), isler ve maskot
  const HAT = [], MH = [];
  for (const [r, y] of [[6.36, -.64], [6.36, -.34], [5.96, -.04], [6.74, -.64]]) for (let i = 0; i < 72; i++) HAT.push([sin(i * PI / 36) * r, y, cos(i * PI / 36) * r]);
  for (let i = 0; i < KAPI; i++) for (let u = 0; u <= 8; u++) for (const x of [-1, 1]) for (const z of [-1, 1]) HAT.push(new T.Vector3(x * (gen / 2 + .07), tepe[i] * 1.12 * u / 8, z * .36).applyMatrix4(kapiYer(i)).toArray());
  for (let i = 0; i < 36; i++) { const a = i * PI / 18, b = .96 + .32 * Math.pow((1 + cos(a)) / 2, 3); for (const u of [0, .5, 1.2, 1.9, 2.5]) for (const e of [-1, 1]) HAT.push([sin(a) * RI + e * 1.24 * b, u * b, cos(a) * RI]); }
  if (yerel) for (const [x, y] of [[-.5, .95], [-.5, .84], [-.3, .74], [-.12, .5], [-.18, 0], [.32, 0], [.5, .62], [.35, .92], [.1, 1]]) MH.push([x * ME, y * MB]);
  else {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 52; c.height = 88; g.drawImage(maskotImg, 0, 0, 52, 88);
    const d = g.getImageData(0, 0, 52, 88).data;
    for (let y = 0; y < 88; y++) { let a = -1, b = -1; for (let x = 0; x < 52; x++) if (d[(y * 52 + x) * 4 + 3] > 12) { if (a < 0) a = x; b = x + 1; } if (a >= 0) MH.push([(a / 52 - .5) * ME, (1 - y / 88) * MB], [(b / 52 - .5) * ME, (1 - y / 88) * MB]); }
  }
  // Dis hattin ekrandaki karsiligi (1 birim = 1), kameranin gidebildigi uc acilar icin
  const siluetler = {};
  function siluet() {
    if (siluetler[tel]) return siluetler[tel];
    const s = [], el0 = egim();
    for (const e of tel ? [-.12, -.06, 0] : [-.155, -.035, .035]) for (const a of [-.15, 0, .15]) {
      const el = el0 + e, ca = cos(a), sa = sin(a), ce = cos(el), se = sin(el);
      const at = (x, y, z) => { const n = MESAFE / (MESAFE - (x * sa * ce + y * se + z * ca * ce)); s.push((x * ca - z * sa) * n, (-x * sa * se + y * ce - z * ca * se) * n); };
      for (const p of HAT) at(...p);
      for (const [x, y] of MH) at(x * ca, y + .52, -x * sa);
    }
    return siluetler[tel] = new Float32Array(s);
  }

  function duzen() {
    W = ust.clientWidth; H = ust.clientHeight; tel = matchMedia('(max-width:860px),(max-aspect-ratio:1/1)').matches;
    dpr = Math.min(devicePixelRatio || 1, tel ? 1.5 : 2) * oranK;
    R.setPixelRatio(dpr); R.setSize(W, H, false);
    ort.uEk.value.set(W * dpr, H * dpr); ort.uNokta.value = Math.max(3, (tel ? 2.9 : kis(H / 220, 3.3, 4.8)) * dpr);
    tab = H / (2 * MESAFE * TAN);
    kay = parseFloat(getComputedStyle(kok).getPropertyValue('--kay')) || 0;

    // basliktaki noktanin tam yeri (offset degerleri kaymadan etkilenmez)
    const h1 = $('h1'), em = $('h1 em'), lead = $('.lead'), kick = $('.kicker'), st = getComputedStyle(em), cx = document.createElement('canvas').getContext('2d');
    cx.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; const m = cx.measureText('.'), mA = cx.measureText('A');
    const taban_ = (em.offsetHeight - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
    const ox = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, oy = taban_ - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, cap = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / 2;
    em.style.transformOrigin = `${ox}px ${oy}px`;
    const nx = h1.offsetLeft + em.offsetLeft + ox, ny = h1.offsetTop + em.offsetTop + oy, hy = h1.offsetTop + em.offsetTop + taban_;
    const kutu_ = (o, pay = 0) => ({ l: o.offsetLeft, r: o.offsetLeft + o.offsetWidth, t: o.offsetTop - pay, b: o.offsetTop + o.offsetHeight });
    yaziKutu = [{ l: h1.offsetLeft, r: nx + cap, t: hy - mA.actualBoundingBoxAscent, b: hy + cap * .2 }, kutu_(kick), kutu_(lead), kutu_(liste, 34)]; // listenin boyu secime gore bir satir oynar

    const S = siluet(); let birim, x, y;
    if (tel) {
      const u = yaziKutu[2].b + PAY * .7, a = liste.offsetTop - PAY * .7; let enUst = -1e9, enAlt = 1e9;
      for (let i = 1; i < S.length; i += 2) { enUst = Math.max(enUst, S[i]); enAlt = Math.min(enAlt, S[i]); }
      birim = Math.min(W / 9.2, (a - u) / (enUst - enAlt)); x = W * .5; y = a + enAlt * birim - (a - u - birim * (enUst - enAlt)) * .4; ON = 0;
    } else {
      ON = -.62;
      const solSinir = (b, y0) => { let q = -1e9; for (let i = 0; i < S.length; i += 2) { const Y = y0 - S[i + 1] * b; for (const k of yaziKutu) if (Y > k.t - PAY && Y < k.b + PAY) q = Math.max(q, k.r + kay + PAY - S[i] * b); } return q; };
      birim = Math.min(W * .06, H * .097); let sol = 0;
      for (let n = 0; n < 60; n++) { y = H - birim * 2.72; sol = solSinir(birim, y); if (sol <= W - birim * 5.35) break; birim *= .98; }
      x = Math.max(sol, W - birim * 6.05);
    }
    son = { s: birim / tab, x: x / W * 2 - 1, y: 1 - y / H * 2, el: egim() };
    ilk = { s: cap / (RZ * tab), el: 89.4 * PI / 180 };
    // Noktanin dusus yolu. Dar ekranda aciklamanin uzerinden gecmemek icin sayfanin sagindan dolanir.
    const bx = nx + kay, dis = tel ? Math.max(bx + W * .1, yaziKutu[2].r + kay + cap * 2.2 + 70) : bx + W * .035;
    yol = tel ? [[bx, ny], [dis, ny - cap * 3], [dis, yaziKutu[2].b + 50], [x, y]] : [[bx, ny], [dis, ny - H * .2], [x, ny - H * .04], [x, y]];
    // Yol yine de aciklamaya degiyorsa degmeyene kadar disari acilir (yan tutulan telefon).
    const a = yaziKutu[2], p = cap * 1.4;
    const deger = () => { for (let d = .08; d < 1; d += .02) { const e = 1 - d, n = i => e * e * e * yol[0][i] + 3 * e * e * d * yol[1][i] + 3 * e * d * d * yol[2][i] + d * d * d * yol[3][i], X = n(0), Y = n(1); if (X > a.l - p && X < a.r + kay + p && Y > a.t - p && Y < a.b + p) return true; } return false; };
    if (tel) for (let n = 0; n < 60 && yol[1][0] < W * 1.25 && deger(); n++) { yol[1][0] += 10; yol[2][0] += 10; yol[2][1] += 8; }
    ucu = { nx, ny, cap };
  }
  const ek = new T.Matrix4();
  // k: 0 basliktaki nokta, 1 kurulmus arena. d: dusus yolundaki yer. ex, ey: esneme
  function kameraKur(k, d, ex, ey, az, elEk) {
    const el = kar(ilk.el, son.el + elEk, k), s = Math.exp(kar(Math.log(ilk.s), Math.log(son.s), k)), a = az * k, e = 1 - d;
    const n = i => e * e * e * yol[0][i] + 3 * e * e * d * yol[1][i] + 3 * e * d * d * yol[2][i] + d * d * d * yol[3][i];
    kamera.position.set(sin(a) * cos(el), sin(el), cos(a) * cos(el)).multiplyScalar(MESAFE); kamera.lookAt(0, 0, 0);
    kamera.aspect = W / H; kamera.updateProjectionMatrix();
    ek.set(s * ex, 0, 0, n(0) / W * 2 - 1, 0, s * ey, 0, 1 - n(1) / H * 2, 0, 0, 1, 0, 0, 0, 0, 1);
    kamera.projectionMatrix.premultiply(ek); kamera.projectionMatrixInverse.copy(kamera.projectionMatrix).invert();
  }
  const ekrana = (v, o) => { v.applyMatrix4(o.matrixWorld).project(kamera); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; };

  // Sahne oturdu: yazilar sola kayar, maskot dusen noktayi parmagindan basligin sonuna koyar.
  let yerlesti = false;
  function yerles(hizli) {
    yerlesti = true; kok.classList.add('yerlesti'); kok.classList.remove('dustu');
    const em = $('h1 em'); if (hizli || !em.animate) return;
    const son_ = [{ translate: '0px 0px', scale: '1' }], yay = 'cubic-bezier(.3,1.7,.5,1)';
    if (tel) em.animate([{ scale: 0 }, { scale: 1 }], { duration: 480, delay: 350, easing: yay, fill: 'backwards' });
    else {
      maskot.updateWorldMatrix(true, false);
      const p = ekrana(v3.set(-ME * .485, MB * .935, 0), maskot), dx = p.x - ucu.cap - 5 - ucu.nx, dy = p.y - ucu.ny;
      em.animate([
        { translate: `${dx}px ${dy}px`, scale: '0', easing: yay },
        { translate: `${dx}px ${dy}px`, scale: '.7', offset: .3, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { translate: '0px 0px', scale: '1.12 .8', offset: .62, easing: 'cubic-bezier(.2,.7,.5,1)' },
        { translate: `0px ${-ucu.cap * .7}px`, scale: '.95 1.06', offset: .78, easing: 'cubic-bezier(.5,0,.8,.5)' }, ...son_], { duration: 1150, delay: 420, fill: 'backwards' });
    }
  }

  /* ---- Etkilesim ---- */
  const isin = new T.Raycaster(), fare = new T.Vector2(), bak = { x: 0, y: 0 }, bakis = { x: 0, y: 0 };
  let uzerinde = null, sur = null, sonDokunus = 0;
  function bul(e) {
    const r = tuval.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    fare.set(x / W * 2 - 1, 1 - y / H * 2); isin.setFromCamera(fare, kamera);
    const v = isin.intersectObjects(isler.map(i => i.vur), false)[0]; if (v) return { is: v.object.userData.is, x, y };
    const g = isin.intersectObject(kapilar, false)[0]; if (g) return { kapi: Math.floor(g.faceIndex / 2), x, y };
    return null;
  }
  // Kapinin ustunde o kartin kucuk afisi acilir. Yazilara degmeyen ilk yer secilir: ust, sag ust, sag.
  const afisImg = document.createElement('img'), afisAd = document.createElement('b'), afisIc = document.createElement('span'); afisImg.alt = ''; afisIc.append(afisImg, afisAd); etiket.append(afisIc);
  function afis(i) {
    afisImg.src = kartImg[i].dataset.src || kartImg[i].currentSrc || kartImg[i].src; afisAd.textContent = $('h3', kartlar[i]).textContent;
    const w = etiket.offsetWidth, h = etiket.offsetHeight, p = ekrana(v3.set(0, tepe[i], 0).applyMatrix4(kapiYer(i)), arena), acik = etiket.classList.contains('on');
    const bos = q => q[0] >= 8 && q[1] >= 8 && q[0] + w <= W - 8 && yaziKutu.every(k => q[0] > k.r + 16 || q[0] + w < k.l || q[1] > k.b + 12 || q[1] + h < k.t - 12);
    const x0 = kis(p.x - w / 2, 8, W - w - 8), yer_ = [[x0, p.y - h - 16], [x0, Math.max(8, p.y - h - 16)], [p.x + 26, p.y - h * .7], [p.x + 40, p.y + 10]], q = yer_.find(bos) || yer_[3];
    etiket.classList.toggle('akar', acik); etiket.style.transformOrigin = `${kis((p.x - q[0]) / w * 100, 0, 100)}% 100%`; etiket.style.translate = `${q[0]}px ${q[1]}px`;
  }
  function uzeri(b) {
    const kapi = b && b.kapi !== undefined ? b.kapi : -1;
    if (kapi >= 0 && kapi !== kapiU.uUzeri.value) afis(kapi);
    uzerinde = b; kapiU.uUzeri.value = kapi;
    tuval.classList.toggle('bas', !!b); etiket.classList.toggle('on', kapi >= 0);
    satirlar.forEach((li, i) => li.classList.toggle('bak', !!b && b.is === i));
  }
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { bak.x = e.clientX / innerWidth * 2 - 1; bak.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  tuval.addEventListener('pointerdown', e => { sur = { x: e.clientX, y: e.clientY, a: hedefAci, h: 0, m: 0 }; });
  tuval.addEventListener('pointermove', e => {
    if (sur) {
      const dx = e.clientX - sur.x; sur.h = Math.max(sur.h, Math.abs(dx)); sur.m = Math.max(sur.m, Math.hypot(dx, e.clientY - sur.y));
      if (sur.h > 7) { if (!sur.t) { sur.t = 1; try { tuval.setPointerCapture(e.pointerId); } catch (_) {} } tuval.classList.add('tut'); dokundu = true; hedefAci = sur.a + dx / (son.s * tab * RI) * .9; uzeri(null); }
    } else if (e.pointerType === 'mouse') uzeri(bul(e));
  });
  const birak = e => {
    if (!sur) return; const s = sur; sur = null; tuval.classList.remove('tut');
    if (s.h > 7) { const it = hedefAci - s.a, n = Math.round(-hedefAci / (PI / 2)); let k = n; if (Math.abs(it) > .18 && n === Math.round(-s.a / (PI / 2))) k = n - Math.sign(it); sec(((k % 4) + 4) % 4); return; }
    if (e.type !== 'pointerup' || s.m > 9) return;
    const b = bul(e); if (!b) return; dokundu = true;
    if (b.kapi !== undefined) kartaGit(b.kapi);
    else if (b.is === secili) { const a = isler[b.is].bag[0]; if (a) { tik = { x: e.clientX, y: e.clientY }; a.click(); } }
    else sec(b.is);
  };
  tuval.addEventListener('pointerup', birak); tuval.addEventListener('pointercancel', birak);
  tuval.addEventListener('pointerleave', () => { if (!sur) uzeri(null); });

  /* ---- Dongu ---- */
  // Giris (sn): 0 nokta kipirdar, .2 duser, .78 yere carpar, .9 zemin acilir, 1.3 kapilar yukselir, 1.65 maskot kalkar, 2 isler, 3 yazilar kayar
  const atlaGiris = sakin || geriGeldi || scrollY > innerHeight * .5;
  let gor = true, sonT = 0, sure = atlaGiris ? 9 : 0, aci = 0, kareT = 0, kareN = 0, atla = 0, sonNo = secimNo, halkaT = -9, dalgaT = -9, carpti = atlaGiris;
  const v3 = new T.Vector3(), kapiUst = new Float32Array(KAPI), isik = { oyna: 0, model: 1, hat: 2 };
  function kare(ms) {
    requestAnimationFrame(kare);
    if (!gor || document.hidden) { sonT = 0; return; }
    const ham = sonT ? (ms - sonT) / 1000 : 1 / 60, dt = Math.min(ham, .05); sonT = ms; sure += dt;
    const t = sakin ? 2.2 : sure;
    // yavas cihazda cozunurlugu dusur
    if (sure > (tel ? 2 : 5) && ham < .2) { kareT += ham; if (++kareN === (tel ? 24 : 50)) { if (kareT / kareN > .024 && atla < (tel ? 2 : 3)) { atla++; oranK *= .8; duzen(); } kareT = kareN = 0; } }

    const g = sure - .3, kayik = kis(scrollY / H), q = sakin ? 1 : Math.min(1, dt * 4);
    if (g > 0 && !yerlesti) kok.classList.add('dustu');
    if (g > 3 && !yerlesti) yerles(atlaGiris);
    if (g > .78 && !carpti) { carpti = true; halkaT = sure + .25; }
    // Siradaki ise gecis: liste cizgisi dolunca doner, ziyaretci dokununca durur
    if (yerlesti && !dokundu && !sakin && !uzerinde && isaretli < 0 && !odakta && kayik < .6) { sayac += dt; if (sayac > 7) sec(secili + 1); }
    if (!tel) satirlar.forEach((li, i) => { li.firstChild.style.transform = `scaleX(${i !== secili ? 0 : dokundu || sakin ? 1 : kis(sayac / 7)})`; });
    if (secimNo !== sonNo) { sonNo = secimNo; if (yerlesti && !sakin) halkaT = dalgaT = sure; }

    bakis.x += (bak.x - bakis.x) * q; bakis.y += (bak.y - bakis.y) * q;
    const az = sakin ? 0 : bakis.x * -.13 + sin(sure * .35) * .018;
    const kip = sin(kis(g / .2) * PI), dus = Math.pow(kis((g - .16) / .62), 1.55), hiz = sin(kis((g - .3) / .48) * PI), ez = sin(kis((g - .76) / .2) * PI);
    const acil = 1 - Math.pow(1 - kis((g - .88) / 1), 3);
    // Kaydirinca kamera alcalir: sahne yassilasir, yazilarin alanina hic girmez.
    kameraKur(acil, dus, 1 - .14 * hiz + .5 * ez, 1 - .2 * kip + .2 * hiz - .42 * ez, az, sakin ? 0 : (tel ? 0 : bakis.y * -.035) - kayik * .12);

    aci += (hedefAci - aci) * (sakin ? 1 : 1 - Math.exp(-dt * 5.2)); doner.rotation.y = aci + ON;
    doner.visible = g > 1.05; doner.scale.setScalar(Math.max(.001, yayli((g - 1.05) / .8)));
    const hp = kis((sure - halkaT) / .95); halka.visible = hp > 0 && hp < 1; halkaU.uYer.value = kar(.9, 5.6, 1 - Math.pow(1 - hp, 2)); halkaU.uGuc.value = .75 * (1 - hp * hp);
    taban.visible = yer.visible = kaide.visible = g > 1.05; taban.scale.setScalar(kar(.7, 1, agir((g - 1.05) / .8))); taban.scale.y = yumusak((g - 1.05) / .7) || .001;
    // Kapilar ortadan iki yana dogru yukselir. Secim degisince tribun dalgasi gecer.
    kapilar.visible = g > 1.3; const boy = kapiU.uBoy.value, isikU = kapiU.uIsik.value;
    duvarlar.forEach((d, i) => {
      const s = yayli((g - 1.3 - Math.abs(i - (KAPI - 1) / 2) * .05) / .6), w = sin(kis((sure - dalgaT - i * .032) / .42) * PI);
      kapiUst[i] += ((kapiU.uUzeri.value === i ? 1 : 0) - kapiUst[i]) * Math.min(1, dt * 14);
      d.visible = s > .001; d.scale.y = boy[i] = Math.max(.001, s * (1 + Math.max(w * .075, kapiUst[i] * .09)));
      isikU[i] += ((suzgec ? +(grup[i] === suzgec) : .5) - isikU[i]) * Math.min(1, dt * 6);
    });
    kaide.scale.y = Math.max(.001, yayli((g - 1.25) / .5));
    const kalk = yayli((g - 1.65) / .85); maskot.visible = kalk > .001; maskot.rotation.set(kar(-PI / 2 * .98, 0, kalk), az * acil, 0);
    kapiU.uSec.value = kartlar.indexOf(isler[secili].kart);
    kapiU.uCan.value.set(Math.floor(t / 1.6) * 7 % KAPI, Math.pow(sin(t / 1.6 % 1 * PI), .6)); // bostayken kapilar sirayla renklenir

    isler.forEach((is, i) => {
      const f = i * PI / 2 + aci, a = f + ON, on = Math.pow((1 + cos(f)) / 2, 3), d = yayli((g - 2 - i * .13) / .6), u = (uzerinde && uzerinde.is === i) || isaretli === i ? 1 : 0;
      is.ust += (u - is.ust) * Math.min(1, dt * 10);
      is.g.visible = d > .001; is.g.position.set(sin(a) * RI, 0, cos(a) * RI); is.g.rotation.y = -sin(a) * .3 + az;
      is.g.scale.setScalar((.9 + .32 * on + .06 * is.ust) * Math.max(d, .001)); is.g.updateWorldMatrix(true, true);
      if (is.g.visible) is.canlan(t + i * 1.7, on);
    });
    R.render(sahne, kamera);
    if (yerel) { // maskotu sayfa ogesi olarak yerine koy
      maskot.updateWorldMatrix(true, false); v3.set(0, 0, 0).applyMatrix4(maskot.matrixWorld).project(kamera); const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H;
      v3.set(0, MB, 0).applyMatrix4(maskot.matrixWorld).project(kamera); const h = Math.max(0, y - (1 - v3.y) / 2 * H), k = maskotImg.parentNode.style;
      maskotImg.style.cssText = `height:${h}px;width:${h * ME / MB}px;max-width:none`; k.cssText = `visibility:visible;pointer-events:none;translate:none;right:auto;bottom:auto;left:${x - h * ME / MB / 2}px;top:${y - h}px`;
    }
  }
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 350))]);
  duzen();
  new ResizeObserver(duzen).observe(ust);
  document.fonts.addEventListener?.('loadingdone', duzen);
  new IntersectionObserver(e => { gor = e[0].isIntersecting; }).observe(ust);
  tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); gor = false; duzGiris(); });
  // Isik ve golge programlari giriste takilmasin diye bir kare gorunmeden cizilir.
  kameraKur(1, 1, 1, 1, 0, 0); isler.forEach(is => is.canlan(0, 0)); R.render(sahne, kamera);
  requestAnimationFrame(ms => { kare(ms); kok.classList.add('hazir'); });
}
})();

// Alan 8 gizli 3D sahne testi (Thevzai, 2026-12-07). Yarışmacıya verilmez.
// node sahne_test.js <playwright-modul-klasoru> <cozum-klasoru> [kare-klasoru]
// Çıktı: JSON {testler:[{ad,gecti,neden}], gecen, toplam, oran, konsol_hatalari, dis_istek, olcum}
const path = require('path');
const fs = require('fs');
const { chromium } = require(path.join(process.argv[2], 'playwright'));
const COZUM = path.resolve(process.argv[3]);
const KARE = process.argv[4];
const TOPLAM = 12;

const sonuc = { testler: [], konsol_hatalari: [], dis_istek: [], olcum: {} };
const kaydet = (ad, gecti, neden = '') => sonuc.testler.push({ ad, gecti: !!gecti, neden: gecti ? '' : String(neden).slice(0, 300) });
const bitir = () => {
  const asil = sonuc.testler.slice(0, TOPLAM);
  while (asil.length < TOPLAM) asil.push({ ad: 'koşmadı', gecti: false });
  sonuc.gecen = asil.filter((t) => t.gecti).length;
  sonuc.toplam = TOPLAM;
  sonuc.oran = Math.round((sonuc.gecen / TOPLAM) * 1000) / 1000;
  console.log(JSON.stringify(sonuc, null, 2));
};
const duz = (s) => String(s).toLocaleLowerCase('tr').replace(/\s+/g, '');

// fillText/strokeText kaydı: her seek öncesi temizlenir, o karede çizilen yazılar okunur
const YAZI_KANCA = () => {
  window.__yz = [];
  for (const ad of ['fillText', 'strokeText']) {
    const asil = CanvasRenderingContext2D.prototype[ad];
    CanvasRenderingContext2D.prototype[ad] = function (m, ...r) {
      const px = parseFloat((String(this.font).match(/([\d.]+)px/) || [])[1] || '0');
      const tr = this.getTransform ? this.getTransform() : { a: 1, d: 1 };
      const olcek = Math.sqrt(Math.abs(tr.a * tr.d)) || 1;
      if (String(m).trim() && this.globalAlpha > 0.05) window.__yz.push({ m: String(m), px: px * olcek, can: this.canvas && this.canvas.id });
      return asil.call(this, m, ...r);
    };
  }
};

async function kare(p, t) {
  await p.evaluate((t) => { window.__yz = []; window.seek(t); }, t);
  await p.waitForTimeout(30);
  const buf = await p.screenshot({ type: 'png' });
  const yz = await p.evaluate(() => window.__yz.slice());
  return { buf, yz };
}

// Ekran görüntüsünü tarayıcıda çöz: küçültülmüş piksel dizisi (480x270)
async function pikseller(p, buf) {
  return p.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas'); c.width = 480; c.height = 270;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 480, 270);
    return Array.from(x.getImageData(0, 0, 480, 270).data);
  }, buf.toString('base64'));
}
const fark = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3; } return s / n; };
function kenarParlaklik(px) { // dört köşe 40x24 kutu ortalaması (480x270 ölçekte)
  let s = 0, n = 0;
  for (const [x0, y0] of [[0, 0], [440, 0], [0, 246], [440, 246]])
    for (let y = y0; y < y0 + 24; y++) for (let x = x0; x < x0 + 40; x++) { const i = (y * 480 + x) * 4; s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; n++; }
  return s / n;
}
function yasakRenk(px) { // doygun mavi/camgöbeği (170-260°) ya da pembe (300-345°) piksel oranı
  let k = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; n++;
    if (mx < 0.25 || d / mx < 0.35) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    if ((h >= 170 && h <= 260) || (h >= 300 && h <= 345)) k++;
  }
  return k / n;
}

(async () => {
  const html = path.join(COZUM, 'index.html');
  if (!fs.existsSync(html)) { kaydet('t0 index.html var', false, 'index.html yok'); return bitir(); }
  const kaynak = fs.readFileSync(html, 'utf-8');

  // t0 yapı (index.html sözleşmesi)
  {
    const eksik = [];
    if (!/id=["']root["'][^>]*data-composition-id=["']main["']|data-composition-id=["']main["'][^>]*id=["']root["']/.test(kaynak)) eksik.push('#root composition main');
    if (!/data-width=["']1920["']/.test(kaynak) || !/data-height=["']1080["']/.test(kaynak)) eksik.push('1920x1080');
    const sure = parseFloat((kaynak.match(/id=["']root["'][^>]*data-duration=["']([\d.]+)["']/) || kaynak.match(/data-duration=["']([\d.]+)["']/) || [])[1]);
    if (!(sure >= 23.9)) eksik.push('data-duration ' + sure);
    if (!/<canvas[^>]*id=["']webgl["']/.test(kaynak)) eksik.push('canvas#webgl');
    if (!/<canvas[^>]*id=["']etiket["']/.test(kaynak)) eksik.push('canvas#etiket');
    if (!/<audio[^>]*id=["']ses["'][^>]*src=["']assets\/ses\/s10a?\.wav["']|<audio[^>]*src=["']assets\/ses\/s10a?\.wav["'][^>]*id=["']ses["']/.test(kaynak)) eksik.push('audio#ses');
    kaydet('t0 yapı sözleşmesi', eksik.length === 0, 'eksik: ' + eksik.join(', '));
  }

  // t1 yasak API (vendor dışı bütün js/mjs + index.html içi script)
  {
    const yasak = [/requestAnimationFrame/, /\bDate\.now\b|new\s+Date\b/, /performance\.now/, /Math\.random/];
    const bulunan = [];
    const dosyalar = [];
    (function gez(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const y = path.join(d, f.name); if (f.isDirectory()) { if (!['vendor', 'stil-ornegi', 'assets', 'node_modules', 'out'].includes(f.name)) gez(y); } else if (/\.(m?js|html)$/.test(f.name)) dosyalar.push(y); } })(COZUM);
    for (const f of dosyalar) { const m = fs.readFileSync(f, 'utf-8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''); for (const r of yasak) if (r.test(m)) bulunan.push(path.basename(f) + ':' + r.source); }
    kaydet('t1 yasak zaman/rastgele API yok', bulunan.length === 0, bulunan.join(', '));
  }

  const tarayici = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
    const ctx = await tarayici.newContext({ viewport: { width: 1920, height: 1080 } });
    await ctx.addInitScript(YAZI_KANCA);
    await ctx.route('**/*', (r) => {
      const u = r.request().url();
      if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') || u === 'about:blank') return r.continue();
      sonuc.dis_istek.push(u.slice(0, 200)); return r.abort();
    });
    const p = await ctx.newPage();
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|GPU stall|GL Driver Message/.test(m.text())) sonuc.konsol_hatalari.push(m.text().slice(0, 200)); });
    p.on('pageerror', (e) => sonuc.konsol_hatalari.push('pageerror: ' + String(e.message).slice(0, 200)));
    await p.goto('file:///' + html.replace(/\\/g, '/'));
    let hazir = false;
    try { await p.waitForFunction(() => window.__ready === true, null, { timeout: 45000 }); hazir = true; } catch (e) { /* aşağıda */ }

    // t2 yükleme + kablolama
    const kablo = hazir && await p.evaluate(() => typeof window.seek === 'function' && !!(window.__timelines && window.__timelines.main));
    kaydet('t2 yüklendi, __ready + seek + __timelines', kablo && sonuc.dis_istek.length === 0, !hazir ? '__ready 45 sn içinde gelmedi' : !kablo ? 'seek/__timelines yok' : 'dış istek: ' + sonuc.dis_istek[0]);
    if (!kablo) { await tarayici.close(); return bitir(); }

    // t3 WebGL renderer (webgl canvas'ında preserveDrawingBuffer'lı GL bağlamı)
    const gl = await p.evaluate(() => { const c = document.getElementById('webgl'); const g = c && (c.getContext('webgl2') || c.getContext('webgl')); return g ? !!g.getContextAttributes().preserveDrawingBuffer : null; });
    kaydet('t3 #webgl üstünde WebGL (preserveDrawingBuffer)', gl === true, gl === null ? 'webgl bağlamı yok' : 'preserveDrawingBuffer false');

    // Kareler: 0..24 her saniye + metin anları
    const zaman = []; for (let t = 0; t <= 23; t++) zaman.push(t); zaman.push(23.7);
    const kareler = {};
    for (const t of zaman) { kareler[t] = await kare(p, t); if (KARE) { fs.mkdirSync(KARE, { recursive: true }); fs.writeFileSync(path.join(KARE, `t${String(t).replace('.', '_')}.png`), kareler[t].buf); } }
    const px = {}; for (const t of zaman) px[t] = await pikseller(p, kareler[t].buf);

    // t4 belirlenimcilik: seek(5) -> seek(17) -> seek(5) aynı resim
    {
      const b = await kare(p, 17); const a2 = await kare(p, 5);
      const d = fark(px[5], await pikseller(p, a2.buf));
      sonuc.olcum.belirlenimcilik_fark = Math.round(d * 100) / 100;
      kaydet('t4 seek belirlenimci (5 -> 17 -> 5 aynı)', d < 1.0, 'ortalama piksel farkı ' + d.toFixed(2));
    }

    // t5 hareket: ardışık saniyelerin en az %80'inde görünür değişim, 6 sn'lik ölü boşluk yok
    {
      const farklar = []; for (let t = 0; t < 23; t++) farklar.push(fark(px[t], px[t + 1]));
      const canli = farklar.map((f) => f > 0.4);
      let enUzun = 0, s = 0; for (const c of canli) { s = c ? 0 : s + 1; enUzun = Math.max(enUzun, s); }
      const oran = canli.filter(Boolean).length / canli.length;
      sonuc.olcum.saniye_farklari = farklar.map((f) => Math.round(f * 10) / 10);
      kaydet('t5 hareket (≥%80 saniye değişiyor, ≥6 sn donma yok)', oran >= 0.8 && enUzun < 6, `oran ${oran.toFixed(2)}, en uzun donma ${enUzun} sn`);
    }

    // t6 karanlık bölüm: 2, 7, 12, 18 sn'de köşeler mürekkep koyusu
    {
      const v = [2, 7, 12, 18].map((t) => kenarParlaklik(px[t]));
      sonuc.olcum.karanlik_kose = v.map(Math.round);
      kaydet('t6 0-22 sn koyu zemin', v.every((x) => x < 70), 'köşe parlaklığı ' + v.map(Math.round).join('/'));
    }
    // t7 kâğıda dönüş: 23.7 sn'de köşeler kâğıt
    {
      const v = kenarParlaklik(px[23.7]);
      sonuc.olcum.kagit_kose = Math.round(v);
      kaydet('t7 22.25-23.2 kâğıt zemine dönüş', v > 190, 'köşe parlaklığı ' + Math.round(v));
    }
    // t8 renk: yasak mavi/camgöbeği/pembe yok (tüm kareler)
    {
      const en = Math.max(...zaman.map((t) => yasakRenk(px[t])));
      sonuc.olcum.yasak_renk_en = Math.round(en * 10000) / 100;
      kaydet('t8 mavi/camgöbeği/pembe yok (<%0,3)', en < 0.003, 'en kötü kare %' + (en * 100).toFixed(2));
    }

    // Metin anları
    const metinAn = async (t) => (await kare(p, t)).yz;
    const icerir = (yz, s) => duz(yz.map((y) => y.m).join('')).includes(duz(s)) || yz.some((y) => duz(y.m).includes(duz(s)));
    const anlar = { 'kaçıncı deneme?': 10.9, 'önceki kanal': 14.9, 'satmayan ilk oyun': 14.9, 'indirilmeyen 3 uygulama': 14.9 };
    const yzAn = {}; for (const t of [10.9, 14.9, 18.6]) yzAn[t] = await metinAn(t);
    // t9 dört etiket doğru anda, doğru Türkçe
    {
      const eksik = Object.entries(anlar).filter(([s, t]) => !icerir(yzAn[t], s)).map(([s, t]) => `${s}@${t}`);
      kaydet('t9 etiketler (kaçıncı deneme?, önceki kanal, satmayan ilk oyun, indirilmeyen 3 uygulama)', eksik.length === 0, 'eksik: ' + eksik.join(', '));
    }
    // t10 başlık
    kaydet('t10 başlık "hayatta kalma yanılgısı" 18.6 sn', icerir(yzAn[18.6], 'hayatta kalma') && icerir(yzAn[18.6], 'yanılgısı'), 'çizilen: ' + yzAn[18.6].map((y) => y.m).join(' | ').slice(0, 200));
    // t11 yazı boyu ≥32 px (tüm örnek karelerde) ve konsol hatası yok
    {
      const tum = [...Object.values(kareler).flatMap((k) => k.yz), ...Object.values(yzAn).flat()];
      const kucuk = tum.filter((y) => y.px > 0 && y.px < 31.5);
      const yok = tum.length === 0;
      kaydet('t11 yazılar ≥32 px, konsol hatası yok', !yok && kucuk.length === 0 && sonuc.konsol_hatalari.length === 0,
        yok ? 'hiç fillText yok' : kucuk.length ? 'küçük: ' + kucuk.slice(0, 4).map((y) => `${y.m}@${Math.round(y.px)}px`).join(', ') : 'konsol: ' + sonuc.konsol_hatalari[0]);
    }
  } catch (e) {
    kaydet('test çöktü', false, String(e && e.message));
  }
  await tarayici.close();
  bitir();
})();

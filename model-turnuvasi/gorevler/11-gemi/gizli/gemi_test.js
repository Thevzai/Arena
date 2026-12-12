// Alan 11 gizli canlı sahne testi (Thevzai, 2026-12-07). Yarışmacıya verilmez.
// node gemi_test.js <playwright-modul-klasoru> <cozum-klasoru> [kare-klasoru]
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

async function cozPx(p, buf) {
  return p.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = 320; c.height = 180;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 320, 180);
    return Array.from(x.getImageData(0, 0, 320, 180).data);
  }, buf.toString('base64'));
}
const fark = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3; } return s / n; };
const ort = (px) => { let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; } return { r: r / n, g: g / n, b: b / n, l: (0.299 * r + 0.587 * g + 0.114 * b) / n }; };

async function sayfa(tarayici, url, vp) {
  const ctx = await tarayici.newContext({ viewport: vp });
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') || u === 'about:blank') return r.continue();
    sonuc.dis_istek.push(u.slice(0, 200)); return r.abort();
  });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|GPU stall|GL Driver Message|WebGL: /.test(m.text())) sonuc.konsol_hatalari.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => sonuc.konsol_hatalari.push('pageerror: ' + String(e.message).slice(0, 200)));
  await p.goto(url);
  let hazir = false;
  try { await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }); hazir = true; } catch (e) { /* */ }
  return { ctx, p, hazir };
}

(async () => {
  const html = path.join(COZUM, 'index.html');
  if (!fs.existsSync(html)) { kaydet('t0 index.html + canvas#webgl', false, 'index.html yok'); return bitir(); }
  const kaynak = fs.readFileSync(html, 'utf-8');
  kaydet('t0 index.html + canvas#webgl', /<canvas[^>]*id=["']webgl["']/.test(kaynak) || /id\s*=\s*["']webgl["']|\.id\s*=\s*["']webgl["']/.test(kaynak + (fs.existsSync(path.join(COZUM, 'sahne.mjs')) ? fs.readFileSync(path.join(COZUM, 'sahne.mjs'), 'utf-8') : '')), 'canvas#webgl yok');
  {
    const bulunan = [];
    (function gez(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const y = path.join(d, f.name); if (f.isDirectory()) { if (!['vendor', 'node_modules'].includes(f.name)) gez(y); } else if (/\.(m?js|html)$/.test(f.name)) { const m = fs.readFileSync(y, 'utf-8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''); if (/Math\.random/.test(m)) bulunan.push(f.name); } } })(COZUM);
    kaydet('t1 Math.random yok', bulunan.length === 0, bulunan.join(', '));
  }
  const url = 'file:///' + html.replace(/\\/g, '/');
  const tarayici = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
    const { ctx, p, hazir } = await sayfa(tarayici, url + '?test=1', { width: 1920, height: 1080 });
    const kablo = hazir && await p.evaluate(() => typeof window.seek === 'function');
    kaydet('t2 test modu yüklendi (__ready + seek), dış istek yok', kablo && sonuc.dis_istek.length === 0, !hazir ? '__ready 60 sn içinde gelmedi' : !kablo ? 'seek yok' : 'dış istek: ' + sonuc.dis_istek[0]);
    if (!kablo) { await tarayici.close(); return bitir(); }
    const gl = await p.evaluate(() => { const c = document.getElementById('webgl'); const g = c && (c.getContext('webgl2') || c.getContext('webgl')); return g ? !!g.getContextAttributes().preserveDrawingBuffer : null; });
    kaydet('t3 #webgl üstünde WebGL (preserveDrawingBuffer)', gl === true, gl === null ? 'webgl bağlamı yok' : 'preserveDrawingBuffer false');

    // t5 test modunda kendiliğinden ilerlemiyor
    const s1 = await cozPx(p, await p.screenshot()); await p.waitForTimeout(1200); const s2 = await cozPx(p, await p.screenshot());
    sonuc.olcum.test_modu_fark = Math.round(fark(s1, s2) * 100) / 100;

    const kare = async (t) => { await p.evaluate((t) => window.seek(t), t); await p.waitForTimeout(30); const b = await p.screenshot(); if (KARE) { fs.mkdirSync(KARE, { recursive: true }); fs.writeFileSync(path.join(KARE, `t${String(t).replace('.', '_')}.png`), b); } return cozPx(p, b); };
    const px = {};
    const zaman = []; for (let t = 0; t <= 30; t++) zaman.push(t); zaman.push(15.5);
    for (const t of zaman) px[t] = await kare(t);
    const a = await (async () => { await p.evaluate(() => window.seek(25)); return kare(5); })();
    const d = fark(px[5], a);
    sonuc.olcum.belirlenimcilik_fark = Math.round(d * 100) / 100;
    kaydet('t4 seek belirlenimci (5 -> 25 -> 5 aynı)', d < 1.0, 'ortalama piksel farkı ' + d.toFixed(2));
    kaydet('t5 ?test=1 iken kendiliğinden oynamıyor', sonuc.olcum.test_modu_fark < 0.5, 'iki ekran farkı ' + sonuc.olcum.test_modu_fark);
    {
      const f = []; for (let t = 0; t < 30; t++) f.push(fark(px[t], px[t + 1]));
      const oran = f.filter((x) => x > 0.15).length / f.length;
      sonuc.olcum.saniye_farklari = f.map((x) => Math.round(x * 10) / 10);
      kaydet('t6 hareket (saniyelerin ≥%90\'ı değişiyor)', oran >= 0.9, 'oran ' + oran.toFixed(2));
    }
    {
      const gun = ort(px[9]), gece = ort(px[22]);
      sonuc.olcum.gun_parlaklik = Math.round(gun.l); sonuc.olcum.gece_parlaklik = Math.round(gece.l);
      kaydet('t7 gündüz (9 sn) gece (22 sn) farkı ≥ 45', gun.l - gece.l >= 45, `gündüz ${gun.l.toFixed(0)}, gece ${gece.l.toFixed(0)}`);
      const gb = ort(px[15.5]);
      const sicak = (gb.r - gb.b) - (gun.r - gun.b);
      sonuc.olcum.gunbatimi_sicaklik = Math.round(sicak);
      kaydet('t8 gün batımı (15.5 sn) gündüzden sıcak (R-B +12)', sicak >= 12, 'R-B farkı ' + sicak.toFixed(1));
    }
    {
      const dz = fark(px[0], px[30]);
      sonuc.olcum.dongu_fark = Math.round(dz * 100) / 100;
      kaydet('t9 döngü dikişsiz (0 ≈ 30)', dz < 3.0, 'fark ' + dz.toFixed(2));
    }
    await ctx.close();

    // t10 normal ziyaret: kendiliğinden oynuyor; t11 pencereye uyuyor, kaydırma çubuğu yok
    const n = await sayfa(tarayici, url, { width: 1280, height: 720 });
    let oynuyor = false, uyum = null;
    if (n.hazir) {
      await n.p.waitForTimeout(800);
      const a1 = await cozPx(n.p, await n.p.screenshot()); await n.p.waitForTimeout(1500); const a2 = await cozPx(n.p, await n.p.screenshot());
      sonuc.olcum.canli_fark = Math.round(fark(a1, a2) * 100) / 100;
      oynuyor = fark(a1, a2) > 0.4;
      uyum = await n.p.evaluate(() => { const c = document.getElementById('webgl'); const r = c.getBoundingClientRect(); const de = document.documentElement;
        return { w: r.width, h: r.height, iw: innerWidth, ih: innerHeight, kaydirma: de.scrollWidth > innerWidth + 1 || de.scrollHeight > innerHeight + 1 }; });
    }
    kaydet('t10 normal ziyarette kendiliğinden oynuyor', oynuyor, n.hazir ? 'iki an arası fark ' + sonuc.olcum.canli_fark : '__ready gelmedi');
    const uyar = uyum && Math.abs(uyum.w - uyum.iw) <= 2 && Math.abs(uyum.h - uyum.ih) <= 2 && !uyum.kaydirma;
    kaydet('t11 pencereyi dolduruyor (1280x720), kaydırma yok, konsol hatası yok', uyar && sonuc.konsol_hatalari.length === 0,
      !uyum ? 'ölçülmedi' : !uyar ? JSON.stringify(uyum) : 'konsol: ' + sonuc.konsol_hatalari[0]);
  } catch (e) {
    kaydet('test çöktü', false, String(e && e.message));
  }
  await tarayici.close();
  bitir();
})();

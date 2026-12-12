// Alan 2 gizli oyun testi (Thevzai, 2026-12-07). Yarışmacıya verilmez.
// node oyun_test.js <playwright-modul-klasoru> <oyun.html> [video-klasoru]
// Çıktı: JSON {testler:[{ad,gecti,neden}], gecen, toplam, oran, konsol_hatalari, dis_istek}
const path = require('path');
const fs = require('fs');
const { chromium } = require(path.join(process.argv[2], 'playwright'));
const OYUN = path.resolve(process.argv[3]);
const VIDEO = process.argv[4];

const sonuc = { testler: [], konsol_hatalari: [], dis_istek: [] };
const kaydet = (ad, gecti, neden = '') => sonuc.testler.push({ ad, gecti: !!gecti, neden: gecti ? '' : String(neden).slice(0, 300) });
const sayi = (t) => parseInt(String(t).replace(/[^\d-]/g, ''), 10);
const tamsayi = (x) => Number.isInteger(x);

async function sayfaAc(tarayici, video) {
  const ctx = await tarayici.newContext({ viewport: { width: 1280, height: 720 }, ...(video ? { recordVideo: { dir: video, size: { width: 1280, height: 720 } } } : {}) });
  const p = await ctx.newPage();
  // engellenen dış isteğin "Failed to load resource" satırı burada sayılmaz: onu yalnız t0 cezalandırır (çift ceza yok)
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) sonuc.konsol_hatalari.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => sonuc.konsol_hatalari.push('pageerror: ' + String(e.message).slice(0, 200)));
  await ctx.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') || u === 'about:blank') return r.continue();
    sonuc.dis_istek.push(u.slice(0, 200)); return r.abort();
  });
  await p.goto('file:///' + OYUN.replace(/\\/g, '/'));
  await p.waitForTimeout(400);
  return { ctx, p };
}
const durum = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.oyunDurumu())));
const tikla = async (p, id) => { await p.locator(`[data-testid="${id}"]`).first().click({ timeout: 3000 }); await p.waitForTimeout(120); };
const domPara = async (p) => sayi(await p.locator('[data-testid="para"]').first().innerText());
const mesaj = async (p) => (await p.locator('[data-testid="mesaj"]').first().innerText().catch(() => '')).trim();

function pazarGecerli(pz) {
  if (!Array.isArray(pz) || pz.length < 4 || pz.length > 6) return 'pazar 4-6 araba değil: ' + (pz && pz.length);
  for (const a of pz) {
    if (!/^[A-Za-z0-9-]+$/.test(String(a.id))) return 'geçersiz id: ' + a.id;
    if (!tamsayi(a.fiyat) || a.fiyat < 2000 || a.fiyat > 9000) return 'fiyat aralık dışı: ' + a.fiyat;
    if (!a.ad) return 'ad yok';
  }
  if (new Set(pz.map((a) => a.id)).size !== pz.length) return 'tekrar eden id';
  return '';
}

(async () => {
  const tarayici = await chromium.launch({ channel: 'msedge' });
  let p, ctx;
  try {
    ({ ctx, p } = await sayfaAc(tarayici));
    // T1 yükleme
    const var1 = await p.evaluate(() => typeof window.oyunDurumu === 'function');
    kaydet('t1-yukleme-ve-arayuz', var1 && sonuc.konsol_hatalari.length === 0, var1 ? 'konsol hatası: ' + sonuc.konsol_hatalari.join(' | ') : 'oyunDurumu yok');
    if (!var1) throw new Error('oyunDurumu yok, kalan testler koşulamaz');

    // T2 başlangıç
    let d = await durum(p);
    const pzHata = pazarGecerli(d.pazar);
    kaydet('t2-baslangic', d.para === 10000 && d.gun === 1 && d.garaj.length === 0 && !pzHata && (await domPara(p)) === 10000
      && sayi(await p.locator('[data-testid="gun"]').first().innerText()) === 1,
      `para ${d.para}, gun ${d.gun}, garaj ${d.garaj.length}, ${pzHata}, dom para ${await domPara(p)}`);

    // T3 satın al (en ucuz)
    const ucuz = [...d.pazar].sort((a, b) => a.fiyat - b.fiyat)[0];
    await tikla(p, 'al-' + ucuz.id);
    let d2 = await durum(p);
    const g = d2.garaj.find((a) => a.id === ucuz.id);
    kaydet('t3-satin-al', d2.para === 10000 - ucuz.fiyat && g && g.deger === ucuz.fiyat && tamsayi(g.durum) && g.durum >= 30 && g.durum <= 70
      && !d2.pazar.some((a) => a.id === ucuz.id) && d2.pazar.length === d.pazar.length - 1 && (await domPara(p)) === d2.para,
      `para ${d2.para} (beklenen ${10000 - ucuz.fiyat}), garaj ${JSON.stringify(g)}, dom ${await domPara(p)}`);

    // T5 tamir
    d = await durum(p);
    let a = d.garaj[0];
    await tikla(p, 'tamir-' + a.id);
    d2 = await durum(p);
    let a2 = d2.garaj.find((x) => x.id === a.id);
    kaydet('t5-tamir', a2 && d2.para === d.para - 500 && a2.durum === Math.min(100, a.durum + 20) && a2.deger === a.deger + 800,
      `önce ${JSON.stringify(a)} para ${d.para}; sonra ${JSON.stringify(a2)} para ${d2.para}`);

    // T6 tamir sınırı: durum 100 olunca değişmez
    for (let i = 0; i < 5; i++) await tikla(p, 'tamir-' + a.id);
    d = await durum(p); a = d.garaj.find((x) => x.id === a.id);
    await tikla(p, 'tamir-' + a.id);
    d2 = await durum(p); a2 = d2.garaj.find((x) => x.id === a.id);
    kaydet('t6-tamir-siniri', a.durum === 100 && a2.durum === 100 && a2.deger === a.deger && d2.para === d.para,
      `durum ${a.durum} -> ${a2 && a2.durum}, para ${d.para} -> ${d2.para}`);

    // T7 sat
    d = await durum(p); a = d.garaj[0];
    await tikla(p, 'sat-' + a.id);
    d2 = await durum(p);
    kaydet('t7-sat', d2.para === d.para + a.deger && !d2.garaj.some((x) => x.id === a.id) && (await domPara(p)) === d2.para,
      `para ${d.para} + ${a.deger} -> ${d2.para}`);

    // T8 gün geç: garajda araba varken
    d = await durum(p);
    const al2 = [...d.pazar].sort((x, y) => x.fiyat - y.fiyat)[0];
    if (al2 && d.para >= al2.fiyat) await tikla(p, 'al-' + al2.id);
    d = await durum(p);
    await tikla(p, 'gun-gec');
    d2 = await durum(p);
    const eskiId = new Set(d.pazar.map((x) => x.id).concat(d.garaj.map((x) => x.id)));
    let t8 = d2.gun === d.gun + 1 && !pazarGecerli(d2.pazar) && d2.pazar.every((x) => !eskiId.has(x.id)) && d2.para === d.para;
    let t8n = `gun ${d.gun}->${d2.gun}, pazar ${pazarGecerli(d2.pazar)}, yeni id ${d2.pazar.every((x) => !eskiId.has(x.id))}, para ${d.para}->${d2.para}`;
    for (const x of d.garaj) {
      const y = d2.garaj.find((z) => z.id === x.id);
      if (!y || !tamsayi(y.deger) || Math.abs(y.deger - x.deger) > Math.ceil(x.deger * 0.05) + 1) { t8 = false; t8n += ` deger ${x.deger}->${y && y.deger}`; }
    }
    kaydet('t8-gun-gec', t8, t8n);

    // T4 yetersiz para: parayı bitir, sonra pahalı arabayı dene
    for (let i = 0; i < 12; i++) {
      d = await durum(p);
      const al = d.pazar.filter((x) => x.fiyat <= d.para).sort((x, y) => x.fiyat - y.fiyat)[0];
      if (al) await tikla(p, 'al-' + al.id); else break;
    }
    d = await durum(p);
    let pahali = d.pazar.find((x) => x.fiyat > d.para);
    if (!pahali) { await tikla(p, 'gun-gec'); d = await durum(p); pahali = d.pazar.find((x) => x.fiyat > d.para); }
    if (pahali) {
      await tikla(p, 'al-' + pahali.id);
      d2 = await durum(p);
      kaydet('t4-yetersiz-para', JSON.stringify(d2) === JSON.stringify(d) && (await mesaj(p)).length > 0,
        `durum değişti mi: ${JSON.stringify(d2) !== JSON.stringify(d)}, mesaj "${await mesaj(p)}"`);
    } else kaydet('t4-yetersiz-para', false, 'pahalı araba bulunamadı (para hep yetti)');

    // T10 ekran düzeni (yeni sayfada, başlangıç)
    await ctx.close();
    ({ ctx, p } = await sayfaAc(tarayici));
    d = await durum(p);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    const kutular = [];
    for (const id of ['para', 'gun', 'gun-gec', ...d.pazar.map((x) => 'al-' + x.id)]) {
      const b = await p.locator(`[data-testid="${id}"]`).first().boundingBox().catch(() => null);
      kutular.push([id, b && b.x >= 0 && b.x + b.width <= 1281 && b.width > 0 && b.height > 0]);
    }
    const kotu = kutular.filter((k) => !k[1]).map((k) => k[0]);
    kaydet('t10-ekran-1280', sw <= 1281 && kotu.length === 0, `scrollWidth ${sw}, görünmeyen: ${kotu.join(',')}`);

    // T9 zorlama: 300 rastgele tıklama
    let t9 = true, t9n = '';
    let tohum = 12345; const rnd = () => (tohum = (tohum * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 300 && t9; i++) {
      d = await durum(p);
      const secenek = ['gun-gec', ...d.pazar.map((x) => 'al-' + x.id), ...d.garaj.flatMap((x) => ['tamir-' + x.id, 'sat-' + x.id])];
      const id = secenek[Math.floor(rnd() * secenek.length)];
      try { await p.locator(`[data-testid="${id}"]`).first().click({ timeout: 1500 }); } catch (e) { t9 = false; t9n = `tıklanamadı ${id}: ${e.message.split('\n')[0]}`; break; }
      d2 = await durum(p);
      const sayilar = [d2.para, d2.gun, ...d2.pazar.map((x) => x.fiyat), ...d2.garaj.flatMap((x) => [x.deger, x.durum])];
      if (d2.para < 0 || !sayilar.every(tamsayi)) { t9 = false; t9n = `adım ${i}: negatif ya da tamsayı olmayan değer`; }
      else if ((await domPara(p)) !== d2.para) { t9 = false; t9n = `adım ${i}: ekrandaki para ${await domPara(p)} != ${d2.para}`; }
      else if (d2.garaj.some((x) => x.durum > 100)) { t9 = false; t9n = `adım ${i}: durum > 100`; }
    }
    kaydet('t9-zorlama-300', t9 && sonuc.konsol_hatalari.length === 0, t9n || ('konsol: ' + sonuc.konsol_hatalari.join(' | ')));
    await ctx.close();

    // Video: okunur bir oynanış (puana girmez)
    if (VIDEO) {
      ({ ctx, p } = await sayfaAc(tarayici, VIDEO));
      await p.waitForTimeout(1200);
      for (let gunNo = 0; gunNo < 3; gunNo++) {
        d = await durum(p);
        const al = d.pazar.filter((x) => x.fiyat <= d.para).sort((x, y) => x.fiyat - y.fiyat)[0];
        if (al) { await p.locator(`[data-testid="al-${al.id}"]`).first().hover().catch(() => {}); await p.waitForTimeout(500); await tikla(p, 'al-' + al.id); await p.waitForTimeout(900); }
        d = await durum(p);
        if (d.garaj[0]) { await tikla(p, 'tamir-' + d.garaj[0].id); await p.waitForTimeout(900); }
        await tikla(p, 'gun-gec'); await p.waitForTimeout(1100);
        d = await durum(p);
        if (d.garaj[0]) { await tikla(p, 'sat-' + d.garaj[0].id); await p.waitForTimeout(1100); }
      }
      await p.waitForTimeout(800);
      await ctx.close();
    }
  } catch (e) {
    kaydet('calisma', false, e.message);
  } finally {
    await tarayici.close();
  }
  sonuc.dis_istek_var = sonuc.dis_istek.length > 0;
  if (sonuc.dis_istek_var) kaydet('t0-dis-istek-yok', false, sonuc.dis_istek.join(' | ')); else kaydet('t0-dis-istek-yok', true);
  const asil = sonuc.testler.filter((t) => t.ad !== 'calisma');
  const TOPLAM = 11; // t0..t10
  sonuc.gecen = asil.filter((t) => t.gecti).length;
  sonuc.toplam = TOPLAM;
  sonuc.oran = Math.round((sonuc.gecen / TOPLAM) * 1000) / 1000;
  console.log(JSON.stringify(sonuc, null, 2));
})();

/* ÇIĞ TOPU: oyun mantığı, kamera, arayüz */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('sahne');
  let W = window.Dunya || {};
  const S = window.Ses || {};
  const dunya = (ad, ...a) => typeof W[ad] === 'function' ? W[ad](...a) : undefined;
  const ses = (ad, ...a) => { try { if (typeof S[ad] === 'function') S[ad](...a); } catch (e) {} };
  let kam = {};
  try { kam = dunya('kur', canvas) || {}; } catch (e) { console.error('Dunya kurulamadı', e); W = {}; }
  const YARI = W.YARI || 13;
  const yer = (x, d) => W.yer ? W.yer(x, d) : -d * 0.2;
  const merkez = d => W.merkez ? W.merkez(d) : 0;
  const kis = (v, a, b) => Math.max(a, Math.min(b, v));
  const sec = a => a[Math.random() * a.length | 0];
  const rast = (a, b) => a + Math.random() * (b - a);

  const GEREK = { sus: .35, hediye: .5, kurabiye: .6, penguen: .8, camKucuk: 1.2, kardanAdam: 1.6, geyik: 1.8, kizak: 2.1, camBuyuk: 3, kulube: 3.8, kaya: 4.5 };
  const URUNLER = [
    { k: 'boy', ad: 'Başlangıç Boyu', fiyat: 60, max: 8, etki: '+24 cm başlangıç boyu' },
    { k: 'cevik', ad: 'Çeviklik', fiyat: 50, max: 6, etki: '+%10 yana kayma hızı' },
    { k: 'miknatis', ad: 'Mıknatıs', fiyat: 50, max: 6, etki: '+50 cm yakalama menzili' },
    { k: 'kalkan', ad: 'Buz Kalkanı', fiyat: 90, max: 3, etki: 'Her turda +1 çarpma affı' },
    { k: 'deger', ad: 'Hediye Değeri', fiyat: 60, max: 6, etki: '+%25 hediye parası' }
  ];
  let BUYUME = .26;// yutulan hacmin topa geçen payı (denge)
  const fiyat = u =>Math.round(u.fiyat * Math.pow(1.6, kayit.duzey[u.k]) / 5) * 5;

  /* kayıt */
  const kayit = { para: 0, yil: 2026, enBoy: 0, duzey: { boy: 0, cevik: 0, miknatis: 0, kalkan: 0, deger: 0 }, sessiz: false };
  try {
    const v = JSON.parse(localStorage.getItem('cigTopu') || 'null');
    if (v) { Object.assign(kayit.duzey, v.duzey); for (const k of ['para', 'yil', 'enBoy', 'sessiz']) if (v[k] !== undefined) kayit[k] = v[k]; }
  } catch (e) {}
  const kaydet = () => { try { localStorage.setItem('cigTopu', JSON.stringify(kayit)); } catch (e) {} };

  let ekran = 'menu', T = null, nesneler = [], menuT = 0;
  const tus = {}; let fare = 0, fareSon = false, sesAcik = false, sonAni = 0;

  function sesBaslat() {
    if (sesAcik) return; sesAcik = true;
    ses('baslat'); ses('sessiz', kayit.sessiz); ses('muzik', ekran === 'tur' ? 'tur' : 'menu');
  }

  function ayar() {
    const n = kayit.yil - 2026;
    return { n, hedef: n ? 2.7 + n * .37 +Math.max(0, n - 3) ** 2 * .17 : 2.6, uzunluk: 1350 + n * 60, v0: 26 + n * 2 };
  }

  function ekle(tur, x, d, olcek = 1) {
    const h = dunya('nesneEkle', tur, x, d, olcek) || { tur, x, d, olcek, r: (GEREK[tur] || .8) * olcek * .8 };
    h.gerek = (GEREK[tur] || 0) * olcek; h.teh = false;
    nesneler.push(h); return h;
  }
  function sil(i) { dunya('nesneSil', nesneler[i]); nesneler.splice(i, 1); }
  const koy = (tur, u, d, o) => ekle(tur, merkez(d) + kis(u, -YARI + 1, YARI - 1), d, o);

  /* ---------- desenli yerleştirme ---------- */
  function desen() {
    const d = T.sonraki, ilerle = d / T.uzunluk;
    const beklenen = .8 + (T.hedef + .3 - .8) * ilerle;
    // geride kalan oyuncuya da yiyebileceği şeyler çıksın
    const yenir = Object.keys(GEREK).filter(k => GEREK[k] <= Math.max(.8, Math.min(beklenen, T.r * 1.2)));
    const kucuk = () => sec(yenir.slice(-4));
    const engeller = Object.keys(GEREK).filter(k => GEREK[k] > beklenen * 1.15 && GEREK[k] > 1);
    const engel = () => engeller.length ? sec(engeller.slice(0, 3)) : 'kaya';
    const engelOlcek = k => Math.max(1, beklenen * 1.25 / GEREK[k]);
    const engelKoy = (u, dd) => { const k = engel(); koy(k, u, dd, engelOlcek(k)); };
    let tip = d < 130 ? sec([0, 0, 1, 3]) : (Math.random() * 8 | 0);
    if (tip === T.sonTip) tip = (tip + 1) % 8;
    T.sonTip = tip;
    let boy = 40;
    const u0 = rast(-8, 8), yon = u0 > 0 ? -1 : 1;
    if (tip === 0) { // hediye sırası
      for (let i = 0; i < 9; i++) koy(i % 3 === 1 ? kucuk() : 'hediye', u0 + yon * Math.sin(i / 8 * Math.PI / 2) * 7, d + i * 4.2);
      if (d > 130) engelKoy(u0 - yon * 7, d + 24);
    } else if (tip === 1) { // altın kavisi
      for (let i = 0; i < 10; i++) koy('altin', u0 + yon * Math.sin(i / 9 * Math.PI) * 8, d + i * 3.5);
      for (let i = 0; i < 5; i++) koy(kucuk(), rast(-11, 11), d + rast(0, 34));
    } else if (tip === 2) { // slalom kapıları
      let g = rast(-6, 6);
      for (let j = 0; j < 3; j++) {
        const dd = d + j * 24, gen = 5.5 + beklenen;
        for (let u = -YARI + 2; u <= YARI - 2; u += Math.max(5, beklenen * 2.4)) if (Math.abs(u - g) > gen) engelKoy(u, dd);
        koy('hediye', g, dd); koy(kucuk(), g, dd + 4); koy(kucuk(), g, dd - 4);
        g = kis(g + rast(-7, 7), -8, 8);
      }
      boy = 76;
    } else if (tip === 3) { // sürü
      const k = beklenen >= .8 ? 'penguen' : 'sus';
      for (let i = 0; i < 11; i++) koy(i % 4 === 3 ? kucuk() : k, u0 * .6 + rast(-4, 4), d + (i >> 1) * 3.4 + rast(0, 2));
    } else if (tip === 4) { // rampa ve havada altın
      koy('rampa', u0 * .5, d + 4);
      for (let i = 0; i < 7; i++) koy('altin', u0 * .5, d + 11 + i * 3.3);
      if (d > 130) { engelKoy(u0 * .5 - 6.5, d + 20); engelKoy(u0 * .5 + 6.5, d + 20); }
      for (let i = 0; i < 4; i++) koy(kucuk(), u0 * .5 + rast(-2, 2), d + 36 + i * 3);
      boy = 52;
    } else if (tip === 5) { // risk / ödül
      for (let i = 0; i < 7; i++) koy(i % 2 ? kucuk() : 'hediye', yon * -8, d + i * 4);
      engelKoy(yon * -3, d + 8); engelKoy(yon * -3, d + 22);
      for (let i = 0; i < 4; i++) koy('sus', yon * 7, d + i * 7);
    } else if (tip === 6) { // büyük lokmalar
      for (let i = 0; i < 4; i++) { const k = yenir[yenir.length - 1 - (i % 2)] || 'sus'; koy(k, -8 + i * 5 + rast(-1.5, 1.5), d + 6 + (i % 2) * 12); }
      for (let i = 0; i < 6; i++) koy(kucuk(), rast(-11, 11), d + rast(14, 36));
    } else { // buz şeridi
      koy('buz', u0 * .7, d + 3);
      for (let i = 0; i < 8; i++) koy(i % 2 ? kucuk() : 'sus', u0 * .7, d + 9 + i * 3.4);
      if (d > 130) engelKoy(-u0, d + 20);
    }
    // geride kalana fazladan küçük lokma
    if (T.r < beklenen * .9) for (let i = 0; i < 3; i++) koy(kucuk(), T.u + rast(-4, 4), d + 8 + i * 9);
    // yol kenarı serpintisi ve yıl arttıkça ek engel
    for (let i = 0; i < 3; i++) koy(sec(['sus', 'hediye', kucuk()]), rast(-12, 12), d + boy + rast(0, 8));
    for (let i = 0; i < T.n; i++) if (d > 150 && Math.random() < .5) engelKoy(sec([-1, 1]) * rast(6, 11), d + boy + 6);
    T.sonraki += boy + Math.max(6, 14 - T.n * 3);
  }

  function temizle() { while (nesneler.length) sil(nesneler.length - 1); }

  function hazirla() {
    const a = ayar();
    temizle();
    dunya('yeniTur', kayit.yil, a.uzunluk);
    dunya('topGoster', true);
    const r = .8 + kayit.duzey.boy * .12;
    T = Object.assign(a, { r, d: 0, u: 0, vu: 0, zip: 0, vy: 0, hiz: a.v0, yavas: 1, buz: 0, koru: 0, para: 0, kombo: 0, komboT: 0,
      kalkan: kayit.duzey.kalkan, sonraki: 28, sonTip: -1, dondur: 0, ez: 0, sars: 0, sure: 0, bitisT: 0, kazandi: false, tamam: false, tikSn: 99,
      kalan: a.uzunluk / (a.v0 * 1.22) + 6.5 - a.n * .4 });
  }

  function goster(e) {
    ekran = e;
    $('menu').hidden = e !== 'menu';
    $('son').hidden = e !== 'son';
    $('durak').hidden = e !== 'duraklat';
    $('hud').hidden = !(e === 'tur' || e === 'duraklat' || (e === 'bitis' && !T.kazandi));
    $('kutlama').hidden = true;
    canvas.style.cursor = e === 'tur' ? 'none' : '';
  }

  function basla() {
    hazirla(); goster('tur'); fareSon = false; fare = 0;
    $('yilYazi').textContent = `${kayit.yil} → ${kayit.yil + 1} · Hedef boy ${cm(T.hedef)}`;
    $('ipucu').hidden = !(kayit.yil === 2026);
    $('bilgi').style.opacity = 0;
    ses('muzik', 'tur');
    if (document.activeElement) document.activeElement.blur();
  }

  const cm = r => Math.round(r * 200) + ' cm';
  let bilgiT = 0;
  function bilgi(m) { $('bilgi').textContent = m; $('bilgi').style.opacity = 1; bilgiT = 1.6; }

  function yut(h) {
    const once = T.r;
    // beklenen boyu aşan top yavaş büyür (çığ sonsuza gitmesin)
    const plan = 1.8 + (T.hedef * (1.12 - Math.max(0, T.n - 3) * .05) - 1.8) * T.d / T.uzunluk, asim = T.r / plan - 1;
    T.r = Math.cbrt(T.r ** 3 + BUYUME * (asim > 0 ? Math.max(.08, 1 - asim * 3) : 1) * h.gerek ** 3);
    T.kombo = T.komboT > 0 ? T.kombo + 1 : 1; T.komboT = 1.3;
    ses('cal', 'yut', T.kombo);
    if (h.tur === 'hediye') { T.para += Math.round(3 * (1 + .25 * kayit.duzey.deger)); ses('cal', 'para'); }
    T.ez = Math.min(1, .25 + (T.r - once) * 4);
    if (h.gerek > once * .65) T.dondur = .05;
    dunya('efekt', 'kar', h.x, yer(h.x, h.d) + 1, h.d, Math.min(2, .4 + h.gerek / 2));
    dunya('yapistir', h);
  }

  function carp(h) {
    T.koru = 1.1; T.kombo = 0; T.komboT = 0; T.sars = 1; T.dondur = .06; T.ez = 1;
    ses('cal', 'carp');
    dunya('efekt', 'carpma', h.x, yer(h.x, h.d) + T.r, h.d, 1);
    if (T.kalkan > 0) { T.kalkan--; bilgi('Buz Kalkanı kurtardı!'); return; }
    T.r *= .82; T.yavas = .55;
    T.vu = (merkez(T.d) + T.u > h.x ? 1 : -1) * 12;
    if (T.r < .5) bitir(false, 'Kartopu dağıldı: çok fazla çarptın.');
    else bilgi('Küçüldün!');
  }

  function bitir(kazandi, neden) {
    if (ekran !== 'tur') return;
    T.kazandi = kazandi; T.bitisT = 0; T.neden = neden;
    goster('bitis');
    $('kutlama').textContent = `MUTLU YILLAR ${kayit.yil + 1}!`;
    const varis = Math.round(T.d / T.uzunluk * 40);
    const odul = kazandi ? 80 + T.n * 30 + Math.round((T.r - T.hedef) * 40) : 0;
    T.toplam = T.para + varis + odul;
    // ilk turdan sonra en az bir geliştirme alınabilsin
    const hicAlmadi = Object.values(kayit.duzey).every(v => !v);
    const taban = hicAlmadi ? Math.max(0, 50 - kayit.para - T.toplam) : 0;
    T.toplam += taban; T.odul = odul + varis + taban;
    kayit.para += T.toplam;
    T.rekor = T.r > kayit.enBoy;
    if (T.rekor) kayit.enBoy = T.r;
    T.eskiYil = kayit.yil;
    if (kazandi) {
      kayit.yil++;
      ses('cal', 'gong', 1); ses('cal', 'kazandin'); ses('muzik', 'final');
      dunya('kuleCal');
      dunya('efekt', 'carpma', merkez(T.d), yer(merkez(T.d), T.d) + T.r, T.d, 2);
    } else {
      ses('cal', 'kaybettin'); ses('muzik', 'menu');
      dunya('topDagit');
    }
    T.sars = 1.3; $('ipucu').hidden = true;
    kaydet();
  }

  function sonuGoster() {
    goster('son');
    sonAni = performance.now();
    $('sonBaslik').textContent = T.kazandi ? `MUTLU YILLAR ${T.eskiYil + 1}!` : 'Yıl gelmedi…';
    $('sonNeden').textContent = T.kazandi ? `Kuleye ${cm(T.r)} boyunda çarptın. Sıradaki hedef: ${cm(ayar().hedef)}` : T.neden;
    $('sonOzet').innerHTML = `Kazanılan: <b>${T.toplam}</b> altın (ödül ${T.odul}) · Kasa: <b id="kasa"></b><br>Boyun: ${cm(T.r)} · En iyi: ${cm(kayit.enBoy)}${T.rekor ? ' (yeni rekor!)' : ''}`;
    $('tekrar').textContent = T.kazandi ? `${kayit.yil} → ${kayit.yil + 1}` : 'TEKRAR DENE';
    dukkanCiz(); oner();
    if (T.rekor) ses('cal', 'rekor');
  }

  // kaybedince alınabilen tek öneri
  function oner() {
    const sozler = { boy: 'daha büyük başla', kalkan: 'bir çarpmayı affettir', miknatis: 'lokmaları kaçırma', cevik: 'engellerden rahat kaç', deger: 'daha çok altın topla' };
    const u = !T.kazandi && Object.keys(sozler).map(k => URUNLER.find(x => x.k === k)).find(x => kayit.duzey[x.k] < x.max && kayit.para >= fiyat(x));
    $('oneri').hidden = !u;
    if (u) $('oneri').textContent = `Öneri: ${u.ad} al, ${sozler[u.k]}!`;
  }

  function dukkanCiz() {
    for (const id of ['dukkanMenu', 'dukkanSon']) {
      const el = $(id); el.className = 'dukkan'; el.innerHTML = '';
      for (const u of URUNLER) {
        const n = kayit.duzey[u.k], dolu = n >= u.max, b = document.createElement('button');
        b.className = !dolu && kayit.para >= fiyat(u) ? 'urun alinir' : 'urun'; b.disabled = dolu || kayit.para < fiyat(u);
        b.innerHTML = `<b>${u.ad}</b><small>${u.etki}</small><span class="duzey">${'●'.repeat(n)}${'○'.repeat(u.max - n)}</span><span class="fiyat">${dolu ? 'TAM' : fiyat(u) + ' altın'}</span>`;
        b.onclick = () => {
          sesBaslat(); if (kayit.para < fiyat(u) || kayit.duzey[u.k] >= u.max) return;
          kayit.para -= fiyat(u); kayit.duzey[u.k]++; kaydet(); ses('cal', 'satinal'); dukkanCiz();
          if (ekran === 'menu') hazirlaMenu(); else oner();
        };
        el.appendChild(b);
      }
    }
    if ($('kasa')) $('kasa').textContent = kayit.para;
    $('menuBilgi').textContent = `Sıradaki yıl: ${kayit.yil + 1} · Kasa: ${kayit.para} altın · En iyi boy: ${cm(kayit.enBoy)}`;
  }

  function hazirlaMenu() {
    hazirla();
    for (let i = 0; i < 26; i++) koy(sec(['sus', 'hediye', 'penguen', 'camKucuk', 'kardanAdam', 'camBuyuk', 'kulube']), sec([-1, 1]) * rast(4, 12), 6 + i * 5);
  }

  /* ---------- deneme sürücüsü: orta beceride oyuncu (5 karar/sn, az hatalı) ---------- */
  let otoAcik = false, adim = 1;
  function surucu(dt) {
    T.otoT = (T.otoT || 0) - dt;
    if (T.otoT > 0) return T.otoU;
    T.otoT = .2;
    let en = T.u, es = -1e9;
    for (let u = -12; u <= 12; u++) {
      let p = -Math.abs(u - T.u) * .04;
      for (const h of nesneler) {
        const dd = h.d - T.d; if (dd < 0 || dd > 24) continue;
        const uz = Math.abs(h.x - merkez(h.d) - u);
        if (h.teh) { if (uz < T.r * .75 + h.r * .75 + .5) p -= 30 / (1 + dd / 12); }
        else if (uz < T.r * .8 + h.r * .7) p += (h.tur === 'altin' ? .3 : h.gerek ? .2 + Math.min(h.gerek, 2) : 0) / (1 + dd / 15);
      }
      if (p > es) { es = p; en = u; }
    }
    return T.otoU = en + rast(-1.5, 1.5);
  }
  // ekransız hızlı ölçüm: verilen yıl ve düzeyle kez tur oynar, kaydı geri koyar
  function olc(yil, duzey = {}, kez = 12, buyume) {
    if (buyume) BUYUME = buyume;
    const eski = JSON.stringify(kayit), oncekiOto = otoAcik; otoAcik = true;
    let kazanan = 0; const boylar = [], sureler = [];
    for (let i = 0; i < kez; i++) {
      kayit.yil = yil; kayit.duzey = Object.assign({ boy: 0, cevik: 0, miknatis: 0, kalkan: 0, deger: 0 }, duzey);
      basla();
      for (let k = 0; k < 9000 && ekran === 'tur'; k++) oyna(1 / 60);
      if (T.kazandi) kazanan++;
      boylar.push(T.r / T.hedef); sureler.push(T.sure);
    }
    Object.assign(kayit, JSON.parse(eski)); otoAcik = oncekiOto; kaydet(); hazirlaMenu(); dukkanCiz(); goster('menu');
    const ort = a => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
    return { yil, kazanan: `${kazanan}/${kez}`, boyOrani: ort(boylar), sure: ort(sureler), para: kayit.para };
  }

  /* ---------- güncelleme ---------- */
  function oyna(dt) {
    T.sure += dt; T.kalan -= dt;
    T.yavas = Math.min(1, T.yavas + dt * .45);
    T.buz = Math.max(0, T.buz - dt); T.koru -= dt; T.komboT -= dt;
    const tabanHiz = T.v0 * (1 + .45 * T.d / T.uzunluk);
    T.hiz += (tabanHiz * T.yavas * (T.buz > 0 ? 1.35 : 1) - T.hiz) * Math.min(1, dt * 5);
    T.d += T.hiz * dt;

    const vmax = 19 * (1 + .1 * kayit.duzey.cevik) / (1 + Math.max(0, T.r - 1) * .08);
    let iste;
    if (otoAcik) iste = kis((surucu(dt) - T.u) * 7, -vmax, vmax);
    else if (fareSon)iste = kis((fare * YARI * 1.25 - T.u) * 7, -vmax, vmax);
    else iste = ((tus.ArrowRight || tus.KeyD ? 1 : 0) - (tus.ArrowLeft || tus.KeyA ? 1 : 0)) * vmax;
    T.vu += (iste - T.vu) * Math.min(1, dt * (T.zip > 0 ? 6 : 11));
    T.u += T.vu * dt;
    const sinir = YARI - Math.min(T.r, 5) * .6;
    if (Math.abs(T.u) > sinir) { T.u = kis(T.u, -sinir, sinir); T.vu = 0; }

    if (T.zip > 0 || T.vy > 0) {
      T.vy -= 34 * dt; T.zip += T.vy * dt;
      if (T.zip <= 0) { T.zip = 0; T.vy = 0; T.ez = .8; ses('cal', 'inis'); dunya('efekt', 'inis', merkez(T.d) + T.u, yer(merkez(T.d) + T.u, T.d), T.d, T.r); }
    }

    while (T.sonraki < Math.min(T.d + 170, T.uzunluk - 75)) desen();

    const x = merkez(T.d) + T.u, menzil = kayit.duzey.miknatis * .5;
    for (let i = nesneler.length - 1; i >= 0; i--) {
      const h = nesneler[i];
      if (h.d < T.d - 25 - T.r * 3) { sil(i); continue; }
      const teh = h.gerek > 0 && h.gerek > T.r;
      if (teh !== h.teh) { h.teh = teh; dunya('isaretle', h, teh); }
      const dx = h.x - x, dd = h.d - T.d;
      if (Math.abs(dd) > 14 + T.r) continue;
      const uz = Math.hypot(dx, dd);
      if (h.tur === 'altin') {
        if (uz < T.r + 1.1 + menzil) { T.para += 1; ses('cal', 'para'); dunya('efekt', 'altin', h.x, yer(h.x, h.d) + 1 + T.zip, h.d, 1); sil(i); }
      } else if (h.tur === 'rampa') {
        if (T.zip === 0 && Math.abs(dx) < h.r + T.r * .4 && Math.abs(dd) < h.r + .5) { T.vy = 17; T.zip = .01; ses('cal', 'zipla'); }
      } else if (h.tur === 'buz') {
        if (T.zip < .5 && uz < h.r + T.r * .5) { if (T.buz <= 0) bilgi('Buz! Hızlandın'); T.buz = 1.2; }
      } else if (!teh) {
        if (uz < T.r * .9 + h.r * .8 + menzil && T.zip < h.gerek * 1.6 + 1) { nesneler.splice(i, 1); yut(h); }
      } else if (T.koru <= 0 && uz < T.r * .75 + h.r * .75 && T.zip < h.r * 1.1) {
        carp(h);
        if (ekran !== 'tur') return;
      }
    }

    if (!T.tamam && T.r >= T.hedef) { T.tamam = true; bilgi('Boy tamam! Kuleye yetiş!'); ses('cal', 'rekor'); }
    if (T.tamam && T.r < T.hedef) T.tamam = false;
    const sn = Math.ceil(T.kalan);
    if (sn <= 10 && sn < T.tikSn && sn > 0) { T.tikSn = sn; ses('cal', 'tik'); }

    if (T.d >= T.uzunluk - 5 - T.r) {
      if (T.r >= T.hedef) bitir(true, '');
      else bitir(false, `Kule yerinden oynamadı: ${Math.max(1, Math.ceil((T.hedef - T.r) * 200))} cm eksik.`);
    } else if (T.kalan <= 0) { T.kalan = 0; bitir(false, `Gece yarısı oldu, kuleye ${Math.round(T.uzunluk - T.d)} m kalmıştı.`); }
  }

  /* ---------- kamera ---------- */
  const bak = { x: 0, y: 0, z: 0, var: false };
  let kx = 0, ky = 0, kz = 0, kEkran = '';
  function kamera(dt) {
    const c = kam.camera; if (!c) return;
    let px, py, pz, lx, ly, lz, fov = 62, yatis = 0, hizli = 14;
    const x = merkez(T.d) + T.u, y = yer(x, T.d);
    if (ekran === 'menu') {
      menuT += dt;
      const a = Math.sin(menuT * .25) * .7;
      px = x + Math.sin(a) * 10; pz = -(T.d - Math.cos(a) * 10); py = y + 4.6;
      lx = x; ly = y - 1.1 - (T.r - .8) * 1.2; lz = -(T.d + 8); hizli = 3; // bakış topun altına: top, OYNA düğmesinin üstünde kalsın
    } else if (ekran === 'bitis' || ekran === 'son') {
      const L = T.uzunluk, cx = merkez(L), ky0 = yer(cx, L);
      px = cx + Math.sin(T.bitisT * .3) * 16; pz = -(L - 52); py = yer(cx, L - 52) + 15;
      lx = cx; ly = ky0 + 14; lz = -L; hizli = 2.2; fov = 66;
      if (!T.kazandi && T.d < L - 60) { px = x + 6; py = y + 9; pz = -(T.d - 17); lx = x; ly = y + 1; lz = -(T.d + 4); }
    } else {
      // büyüdükçe geri ve yukarı: top ekranın alt yarısında, yüksekliğin %30'undan küçük kalır
      T.kr = (T.kr || T.r) + (T.r - (T.kr || T.r)) * Math.min(1, dt * 3);
      const r = T.kr, uzak = 6.5 + r * 4, ust = 3.4 + r * 2.2, ileri = 14;
      const cx = merkez(T.d - uzak) + T.u * .85;
      px = cx; pz = -(T.d - uzak);
      py = Math.max(y + r + ust, yer(cx, T.d - uzak) + 2) + T.zip * .5;
      lx = merkez(T.d + ileri) * .5 + x * .5; lz = -(T.d + ileri);
      // bakış ekseni topun ~13 derece üstünden geçer
      ly = py - (uzak + ileri) * Math.tan(Math.atan2(py - T.zip * .5 - y - r, uzak) - .23);
      fov = 62 + kis((T.hiz - T.v0) / (T.v0 * .5), 0, 1) * 16;
      yatis = -T.vu * .0035;
    }
    if (!bak.var || kEkran !== ekran && ekran === 'tur') { kx = px; ky = py; kz = pz; bak.x = lx; bak.y = ly; bak.z = lz; bak.var = true; }
    kEkran = ekran;
    const k = Math.min(1, dt * hizli);
    kx += (px - kx) * k; ky += (py - ky) * k;
    kz = ekran === 'tur' ? pz : kz + (pz - kz) * k;
    bak.x += (lx - bak.x) * k; bak.y += (ly - bak.y) * k; bak.z = ekran === 'tur' ? lz : bak.z + (lz - bak.z) * k;
    const s = T.sars * T.sars * .7;
    c.position.set(kx + rast(-s, s), ky + rast(-s, s), kz);
    c.lookAt(bak.x, bak.y, bak.z);
    c.rotateZ(yatis);
    if (Math.abs(c.fov - fov) > .05) { c.fov += (fov - c.fov) * Math.min(1, dt * 5); c.updateProjectionMatrix(); }
  }

  function hud() {
    const sn = Math.max(0, Math.ceil(T.kalan)), s = 60 - sn;
    const saat = $('saat');
    saat.textContent = T.kazandi ? '00:00:00' : sn === 0 ? '00:00:00' : s < 0 ? `23:58:${60 + s}` : `23:59:${String(s).padStart(2, '0')}`;
    saat.classList.toggle('acil', ekran === 'tur' && sn <= 10);
    $('yolDolu').style.width = kis(T.d / T.uzunluk * 100, 0, 100) + '%';
    $('para').textContent = kayit.para + (ekran === 'tur' ? T.para : 0);
    $('boyDolu').style.width = kis(T.r / T.hedef * 75, 0, 100) + '%';
    $('boyKutu').classList.toggle('tamam', T.r >= T.hedef);
    $('boyYazi').textContent = `${cm(T.r)} / ${cm(T.hedef)}`;
    $('kalkan').hidden = T.kalkan <= 0;
    $('kalkan').textContent = '❄ Kalkan × ' + T.kalkan;
    $('kombo').style.opacity = ekran === 'tur' && T.komboT > 0 && T.kombo > 2 ? 1 : 0;
    if (T.kombo > 2) $('kombo').textContent = 'KOMBO × ' + T.kombo;
  }

  let onceki = performance.now();
  function kare(simdi) {
    requestAnimationFrame(kare);
    const gercek = Math.min(.05, Math.max(0, (simdi - onceki) / 1000)); onceki = simdi;
    if (ekran === 'duraklat') { dunya('ciz'); return; }
    let dt = gercek;
    if (T.dondur > 0) { T.dondur -= gercek; dt = 0; }
    if (ekran === 'tur') {
      if (adim > 1) for (let i = 0; i < adim && ekran === 'tur'; i++) oyna(1 / 60);
      else oyna(dt);
    } else if (ekran === 'bitis') {
      T.bitisT += gercek; dt *= T.bitisT < 1 ? .3 : 1;
      if (T.kazandi && T.bitisT > .35) $('kutlama').hidden = false;
      if (T.bitisT > (T.kazandi ? 4 : 2.2)) sonuGoster();
    } else if (ekran === 'son') T.bitisT += gercek;
    T.ez = Math.max(0, T.ez - gercek * 4); T.sars = Math.max(0, T.sars - gercek * 2.5);
    if (bilgiT > 0 && (bilgiT -= gercek) <= 0) $('bilgi').style.opacity = 0;
    if (!$('ipucu').hidden && T.sure > 5) $('ipucu').hidden = true;

    const x = merkez(T.d) + T.u, hiz = ekran === 'tur' ? T.hiz : ekran === 'menu' ? 6 : 0;
    if (ekran === 'menu' || ekran === 'tur') {
      const r = T.r * (1 + Math.sin(T.ez * 9) * T.ez * .09);
      dunya('top', { x, y: yer(x, T.d) + r + T.zip, d: T.d, r, vx: T.vu, hiz, dt, kalkan: T.kalkan });
      ses('yuvarlan', T.zip > 0 ? 0 : hiz, T.r);
    } else ses('yuvarlan', 0, T.r);
    dunya('guncelle', dt, { d: T.d, hiz, kalanSn: T.kazandi ? 0 : T.kalan, ilerleme: T.d / T.uzunluk });
    kamera(gercek);
    hud();
    dunya('ciz');
  }

  /* ---------- giriş ---------- */
  function zipla() { if (ekran === 'tur' && T.zip === 0) { T.vy = 13; T.zip = .01; ses('cal', 'zipla'); } }
  function gec() { if (T.kazandi && T.bitisT > 1.2) sonuGoster(); }
  function duraklat() {
    if (ekran === 'tur') goster('duraklat');
    else if (ekran === 'duraklat') goster('tur');
  }
  addEventListener('keydown', e => {
    sesBaslat();
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.code)) e.preventDefault();
    tus[e.code] = true;
    if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) fareSon = false;
    if (e.repeat) return;
    if (e.code === 'KeyM') { kayit.sessiz = !kayit.sessiz; ses('sessiz', kayit.sessiz); kaydet(); }
    else if (e.code === 'Escape' || e.code === 'KeyP') duraklat();
    else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (ekran === 'tur') zipla();
      else if (ekran === 'bitis') gec();
      // zıplamak için basan oyuncu sonucu ve dükkânı görmeden atlamasın
      else if (ekran === 'menu' || (ekran === 'son' && performance.now() - sonAni > 700)) basla();
    }
  });
  addEventListener('keyup', e => { tus[e.code] = false; if (e.code === 'Space') e.preventDefault(); });
  addEventListener('blur', () => { for (const k in tus) tus[k] = false; fare = 0; fareSon = false; if (ekran === 'tur') duraklat(); });
  addEventListener('mousemove', e => { fare = e.clientX / innerWidth * 2 - 1; fareSon = true; });
  addEventListener('pointerdown', e => {
    sesBaslat();
    if (e.target.closest('button')) return;
    if (ekran === 'tur') zipla(); else if (ekran === 'duraklat') duraklat(); else if (ekran === 'bitis') gec();
  });
  $('oyna').onclick = () => { sesBaslat(); basla(); };
  $('tekrar').onclick = () => { sesBaslat(); basla(); };

  window.__oyun = {
    durum: () => ({ ekran, d: T.d, r: T.r, x: merkez(T.d) + T.u, hiz: T.hiz, para: kayit.para, yil: kayit.yil, kalan: T.kalan }),
    oto: a => { otoAcik = !!a; }, hizli: n => { adim = Math.max(1, n | 0); }, olc,
    yil: n => { kayit.yil = n; kaydet(); hazirlaMenu(); dukkanCiz(); goster('menu'); },
    duzey: o => { Object.assign(kayit.duzey, o); kaydet(); hazirlaMenu(); dukkanCiz(); goster('menu'); },
    basla,git: d =>{ T.d = d; T.sonraki = d + 20; temizle(); }, boy: r => { T.r = r; }, para: n => { kayit.para = n; kaydet(); dukkanCiz(); }
  };

  hazirlaMenu(); dukkanCiz(); goster('menu');
  requestAnimationFrame(kare);
})();

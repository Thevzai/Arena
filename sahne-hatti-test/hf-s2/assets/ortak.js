// Opus 5.6 kısa video · ortak yardımcılar. Her şey zamanın fonksiyonu; rastgelelik tohumlu.
// Sahne dosyası: window.DURATION ve window.seek(t) tanımlar, sonunda Ortak.hazir() çağırır.
(function () {
  const O = {};
  O.E = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;          // tek yumuşatma eğrisi
  O.P = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  O.EP = (t, a, b) => O.E(O.P(t, a, b));
  O.$ = id => document.getElementById(id);
  O.tohum = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  // sabit genişlikli haneler: Rowan'da tabular rakam yok, her hane kendi kutusunda (sayaç zıplamaz)
  O.hane = (el, s, rakamEm = 0.58, isaretEm = 0.27) => {
    el.innerHTML = [...s].map(c => `<span style="display:inline-block;width:${/\d/.test(c) ? rakamEm : isaretEm}em;text-align:center">${c}</span>`).join('');
  };
  O.binlik = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  // giriş/çıkış: 0..1 arası görünürlük, aşağıdan yukarı
  O.gir = (el, t, a, d = 0.5, dy = 24) => { const p = O.EP(t, a, a + d); el.style.opacity = p; el.style.transform = `translateY(${(1 - p) * dy}px)`; return p; };
  // kelime kelime giriş: .k çocukları
  O.kelime = (kap, t, a, aralik = 0.1, d = 0.45) => {
    [...kap.querySelectorAll('.k')].forEach((k, i) => {
      const p = O.EP(t, a + i * aralik, a + i * aralik + d);
      k.style.opacity = p; k.style.transform = `translateY(${(1 - p) * 20}px)`;
    });
  };
  // sarsıntı: an'dan sonra kısa, sönen titreşim (px)
  O.sars = (t, an, sure = 0.28, guc = 3) => (t >= an && t < an + sure) ? Math.sin((t - an) * 100) * (1 - (t - an) / sure) * guc : 0;

  // sabit kâğıt dokusu
  O.doku = function () {
    const c = O.$('doku'); if (!c) return; const x = c.getContext('2d'); const r = O.tohum(20261125);
    const w = 960, h = 540, o = new OffscreenCanvas(w, h), ox = o.getContext('2d'), id = ox.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const n = (r() + r() + r()) / 3, v = 255 - Math.max(0, (0.62 - n)) * 120;
      id.data[i * 4] = v; id.data[i * 4 + 1] = v * 0.985; id.data[i * 4 + 2] = v * 0.96; id.data[i * 4 + 3] = 255;
    }
    ox.putImageData(id, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(o, 0, 0, 1920, 1080);
    for (let i = 0; i < 260; i++) {
      x.strokeStyle = `rgba(120,80,50,${0.025 + r() * 0.03})`; x.lineWidth = 0.6 + r();
      const px = r() * 1920, py = r() * 1080, a = r() * Math.PI, L = 8 + r() * 26;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * L * .5 + (r() - .5) * 6, py + Math.sin(a) * L * .5 + (r() - .5) * 6, px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke();
    }

  };

  // kırmızı mürekkep damgası (SVG metni)
  O.damgaSVG = function (metin, en = 560, boy = 170, yazi = 84) {
    return `<svg viewBox="0 0 ${en} ${boy}" width="${en}" height="${boy}"><defs>
      <filter id="murekkep-${metin.length}" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="g"/>
        <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 1.55" result="m"/>
        <feComposite in="SourceGraphic" in2="m" operator="in" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.45" result="bm"/>
        <feComposite in="d" in2="bm" operator="in"/></filter></defs>
      <g filter="url(#murekkep-${metin.length})" fill="none" stroke="#C8261E">
        <rect x="10" y="10" width="${en - 20}" height="${boy - 20}" rx="10" stroke-width="9"/>
        <rect x="24" y="24" width="${en - 48}" height="${boy - 48}" rx="5" stroke-width="3"/>
        <text x="${en / 2}" y="${boy / 2 + yazi * 0.34}" text-anchor="middle" fill="#C8261E" stroke="none"
          style="font:700 ${yazi}px Rowan; letter-spacing:6px">${metin}</text></g></svg>`;
  };
  // damga basılma: büyükten hızla iner, küçük sarsıntı. an = temas anı
  O.damgaBas = function (el, t, an, aci = -8) {
    const p = O.P(t, an - 0.1, an + 0.16);
    if (t < an - 0.1) { el.style.opacity = 0; return; }
    const tt = O.sars(t, an + 0.16, 0.26, 4);
    el.style.opacity = p * p;
    el.style.transform = `translateX(${(1 - p) * 30}px) rotate(${aci}deg) scale(${1 + (1 - p) * 0.5}) translate(${tt}px, ${tt * .5}px)`;
  };

  // daire geçişi: merkezden kâğıt rengi daire açılır (p 0..1). Koyu sahneden açık sahneye.
  O.daire = function (el, p, cx = 960, cy = 540) {
    const R = Math.hypot(Math.max(cx, 1920 - cx), Math.max(cy, 1080 - cy));
    el.style.clipPath = `circle(${O.E(p) * R}px at ${cx}px ${cy}px)`;
  };

  // mor fosforlu kalem: rect genişliği
  O.kalem = (rectId, t, a, b, en = 400) => O.$(rectId).setAttribute('width', en * O.EP(t, a, b));

  O.hazir = function () {
    O.doku();
    const imgs = [...document.images].map(im => im.complete ? Promise.resolve() : new Promise(r => { im.onload = r; im.onerror = r; }));
    Promise.all([document.fonts.ready, ...imgs]).then(() => { window.seek(0); window.__ready = true; });
  };
  window.Ortak = O;
})();

# Alan 8 · 3D sahne (Three.js): puanlama

Görev: `istem.md` (08 S10'un ilk bölümü, 0-24 sn, "görünmeyen denemeler" kartları). Süre: 1200 sn.
Ekler: three.js r184 + GSAP (vendor), Rowan/Satoshi fontları, 24 sn ses + kelime zamanları, stil örneği (08 hf-s4 sahne.mjs).
Thevz, 2026-12-07: "3D three.js olarak sayılır" (HTML oyun yasağına girmez). Yarışmacı Codex 6.2 vs Neon; hakem sıfır bağlamlı Opus ajanı.

## Nesnel puan
`gizli\puanla.py <cozum>` -> `sahne_test.js` (Playwright + Edge, SwiftShader WebGL, 1920x1080). 12 test:
t0 index.html sözleşmesi · t1 yasak API yok (rAF, Date, performance.now, Math.random) · t2 yükleme + __ready + seek + __timelines, dış istek yok ·
t3 #webgl'de preserveDrawingBuffer'lı WebGL · t4 seek belirlenimci (5→17→5) · t5 hareket (saniyelerin ≥%80'i değişiyor, ≥6 sn donma yok) ·
t6 0-22 sn koyu zemin (köşeler) · t7 23.7 sn kâğıt zemin · t8 mavi/camgöbeği/pembe <%0,3 · t9 dört etiket doğru anda (10.9 / 14.9 sn) ·
t10 başlık 18.6 sn · t11 yazılar ≥32 px + konsol hatası yok. Kareler (0-23 sn her saniye + 23.7) kör klasörde `arena\video\tur3-08-3d-<HARF>\`.

## Doğrulama (2026-12-07)
Referans = gerçek 08 hf-s10 (soru kartı katmanı çıkarıldı): 12/12. Soru kartıyla 11/12 (t7: kart zemini örtüyor, test doğru).
Bozuk kopya (Math.random, 320x200 mavi kutu, "onceki kanal"): 9/12, yalnız t1, t8, t9 düştü.

## Öznel puan (kör)
Sıfır bağlamlı Opus hakemi kareleri ve sahneyi harfle görür; ölçüt gorsel-denetci + kanal görsel dili (toon/halftone/mürekkep, ışık havuzu, okunurluk, kesik/çakışma, kamera sakinliği). Son söz Thevz'in.

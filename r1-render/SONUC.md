# R1 · `hyperframes render`'a geçiş denemesi (2026-11-28)

Makine: Ryzen 5 5500, RTX 4060, 64 GB. HyperFrames 0.9.104. Ölçümler sırayla, çakışmadan (`olc.sh`, ham log `olcum.log`).

| Sahne | Kare | Eski hat (5 işçi + ffmpeg) | Yeni, `--workers auto` | Yeni, `--gpu --browser-gpu` | Kat |
| --- | --- | --- | --- | --- | --- |
| v2e köşe kartı (7 sn) | 210 | 198,5 sn (0,95 sn/kare) | 37,0 sn (0,18 sn/kare) | 41,4 sn | 5,4x |
| 3D domino (16 sn, canvas) | 480 | 107,8 sn (0,22 sn/kare) | 33,3 sn (0,07 sn/kare) | 39,3 sn | 3,2x |

- Yeni hattın ~11-13 sn'si açılış payı (tarayıcı, ölçüm); uzun sahnede kat büyür. 67 sn video tahmini 1-2,5 dk (eski ~20 dk). **Tahmin, ölçülmedi.**
- Render özeti: capture `screenshot`, tarayıcı GPU `hardware` (ANGLE, RTX 4060, otomatik bulundu), işçi 6 (v2e) / 4 (domino). `--gpu` (NVENC) kazanç getirmedi, dosya büyüdü: kullanma.
- Çıktı: dördü de 1920x1080, h264 High, yuv420p, 30 fps, kare sayısı tam.
- Görüntü farkı (eskiye göre): domino SSIM 0,9995 / PSNR 46 dB (aynı). v2e ilk denemede kaynak şeridinin yazısı farklıydı: HyperFrames'in tarayıcısı sistem yazı tipini (Consolas) görmüyor, başka mono'ya düşüyor. Consolas dosyası sahnenin `font/` klasörüne konup `@font-face` ile yüklenince birebir oldu (PSNR 42,8 dB; kalan fark kenar yumuşatma).

## Uyarlama tarifi (`seek(t)` sahnesi → HyperFrames)
`hazirla.py` + `uyarla2.py`. Sahnenin kendisi değişmez:
1. Gövde içeriği `<div id="root" data-composition-id="main" data-start="0" data-duration="<sn>" data-width="1920" data-height="1080">` içine sarılır.
2. `vendor/gsap.min.js` yüklenir; `window.__ready` olunca tek bir duraklatılmış GSAP çizelgesi kaydedilir, `onUpdate` içinde `window.seek(tl.time())` çağrılır.
3. Tüm yazı tipleri ve görseller proje klasörüne kopyalanır (dışarıya `../` yolu yok); **sistem yazı tipine güvenilmez**.
4. `requestAnimationFrame` döngüsü (önizleme için olanlar) çıkarılır. `lint` 0 hata.
Komut: `npx hyperframes render --quality looks --workers auto -o out.mp4`.

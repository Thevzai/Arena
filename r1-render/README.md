# r1-render

## Amaç
Eski render hattından (5 işçi + ffmpeg) `hyperframes render` komutuna geçmeyi denemek. Hız ve görüntü aynı mı?

## Nasıl yapıldı
- Makine: Ryzen 5 5500, RTX 4060, 64 GB. HyperFrames 0.9.104.
- İki sahne ölçüldü: köşe kartı `v2e` (7 sn) ve 3D domino `domino` (16 sn, canvas). Her sahne eski ve yeni sürümüyle ve GPU (NVENC) seçeneğiyle render edildi. Ölçüm betiği [olc.sh](olc.sh), ham kayıt [olcum.log](olcum.log).
- Eski sahneyi yeni hatta uyarlayan betikler: [hazirla.py](hazirla.py), [uyarla2.py](uyarla2.py).

## Sonuç
Ayrıntı: [SONUC.md](SONUC.md).

| Sahne | Eski hat | Yeni (otomatik işçi) | Kat |
|---|---|---|---|
| v2e köşe kartı (210 kare) | 198,5 sn | 37,0 sn | 5,4x |
| 3D domino (480 kare) | 107,8 sn | 33,3 sn | 3,2x |

- GPU kodlama (`--gpu`) kazanç getirmedi ve dosya büyüdü: kullanılmadı.
- Domino görüntüsü eskiyle aynı (SSIM 0,9995). v2e ilk denemede farklı yazı tipine düştü, çünkü render tarayıcısı sistem fontunu görmüyor. Font sahne klasörüne konup yüklenince eşleşti.
- 67 saniyelik video için süre tahmini 1-2,5 dk (eski yaklaşık 20 dk). Tahmin, ölçülmedi.

## Görseller
[![Yeni render hattı çıktısı](onizleme/v2e-kare.jpg)](v2e/out/yeni-cpu.mp4)

Üstte v2e köşe kartı, altta domino karşılaştırma karesi:

[![Kontrol karesi](onizleme/kontrol.jpg)](kontrol.png)

## Dosyalar
- [SONUC.md](SONUC.md): sonuç ve uyarlama tarifi.
- `v2e/`, `domino/`: sahneler, eski ve yeni render videoları (`out/`).
- [olc.sh](olc.sh), [olcum.log](olcum.log): ölçüm.

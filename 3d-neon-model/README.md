# 3d-neon-model

## Amaç
Gemini 4 Neon'a, açıklama videosunun önüne saydam katman olarak konacak bir 3D model yazdırmak.

## Nasıl yapıldı
- İstem: [p.md](p.md). Tek HTML dosyası, kütüphanesiz, kendi küçük 3D motoru. İyonik mermer sütun ve üstünde dönen mor kristal, 7 saniyelik döngü. Stil: krem kağıt, mürekkep kontur, 3 tonlu düz gölge.
- Çıktı [model-ham.html](model-ham.html) ve [model.html](model.html). Kareler başsız Chromium ile alındı.
- [ince_nokta_model.py](ince_nokta_model.py): karelere ince nokta (halftone) dokusu ve kağıt greni verir.
- Sonuç video: [ornek-sahne-3d.mp4](ornek-sahne-3d.mp4). Saydam sürümler: [model-saydam.webm](model-saydam.webm), [model-saydam.mov](model-saydam.mov).

## Sonuç
Model, istemdeki determinizm kuralıyla (`seek(t)`, rastgelelik yok) çalıştı ve sahnenin önüne yerleşti. Puan veya kalite notu yok.

## Görseller
Resim videodan alınmış dört kare (1, 3, 5 ve 6,5. saniye). Tıklayınca video açılır.

[![Neon modeli sahnede](onizleme/ornek-sahne-pafta.jpg)](ornek-sahne-3d.mp4)

## Dosyalar
- [p.md](p.md): istem.
- [model.html](model.html), [model-ham.html](model-ham.html): modelin kendisi.
- `kontrol/`: kontrol kareleri (t_0 ... t_6.95).
- [ornek-sahne-3d.mp4](ornek-sahne-3d.mp4): sahneye yerleşmiş hali.

# notrino

## Amaç
"Nötrino: hayalet parçacık" adlı Three.js sahnesi. [gpt63-vs-opus55](../gpt63-vs-opus55/) testindeki ortak istemin ("Bir nötrinonun yolculuğunu anlatan bir Three.js eseri yap", [prompt.md](../gpt63-vs-opus55/prompt.md)) GPT-6.3 Astra çıktısı. Tarih: 2026-12-11.

## Nasıl yapıldı
- Tek `index.html`. Three.js r184 CDN'den gelir (internet gerekir). Fareyle döndürme ve yakınlaşma var, sesler sahne içinde üretiliyor.
- Dosya Astra çıktısı olarak eşleştirildi: metninde "takip etmen için eklendi" notu var ve puan anahtarındaki Astra açıklamasıyla uyuyor. Opus 5.5'in çıktısı bu klasörde yok.

## Sonuç
Bilimsel doğruluk puanı (8 madde, 1 bonus): Astra 7,5 / 8, bonus yok. Opus 5.5 aynı istemde 8,5 aldı (7,5 + 1 bonus, potasyum-40 gürültüsü). Astra nötrinoyu "görünmez" dedi ama takip için parlak çizdi (0,5 puan kaybı). Ayrıntı: [gpt63-vs-opus55](../gpt63-vs-opus55/README.md), [puan anahtarı](../gpt63-vs-opus55/cevap-anahtari-MODELE-VERME.md).

## Görseller
Sahnenin ekran kaydı 333 MB olduğu için repoda yok. Aşağıda GIF önizleme, altında indirme bağlantısı.

![Nötrino sahnesi GIF önizleme](onizleme/notrino.gif)

[Videoyu indir, 333 MB](https://github.com/Thevzai/Arena/releases/download/v1/Notrino-Hayalet-Parcacik.mp4)

## Dosyalar
- [index.html](index.html): canlı sahne.
- `onizleme/notrino.gif`: önizleme.

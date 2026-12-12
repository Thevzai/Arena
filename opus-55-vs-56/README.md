# opus-55-vs-56

## Amaç
Opus 5.5 ile Opus 5.6'yı aynı Three.js istemleriyle karşılaştırmak. Karşılaştırma ölçütü istemde yazılı (yaratıcılık, görsel kalite, hareket, teknik ustalık).

## Nasıl yapıldı
İki istem verildi:
1. **"Bir Fikrin Doğuşu":** 20 saniyelik, kendi kendine oynayan sinematik sahne. İstem: [prompt.md](prompt.md). Kural: tek `index.html`, Three.js r184, rastgelelik yok, `window.renderAt(t)` ile kare alınabilir.
2. **"Bir Şehrin Bir Günü":** 30 saniyede şafaktan geceye geçen, havada asılı minyatür şehir, etkileşimli. İstem: [sehir/prompt.md](sehir/prompt.md).

Opus 5.5 cevapları agy üzerinden alındı.

## Sonuç
- Bu klasörde yalnız Opus 5.5 çıktıları var. Opus 5.6 çıktısı ve karşılaştırma notu yok.
- Fikrin Doğuşu: model fikri bir kristalleşme olarak yorumladı (dağınık parçacıklar bir çekirdek etrafında kristale dönüşüyor). Açıklama: [opus-55-cevap.md](opus-55-cevap.md).
- Şehir: model sahneyi "Lale Adası" adlı, İstanbul esintili bir liman kasabası olarak kurdu (kanaldan dökülen şelaleler, yel değirmenleri, deniz feneri). Açıklama: [sehir/opus-55-cevap.md](sehir/opus-55-cevap.md).
- Sahneler tarayıcıda açılarak denenebilir (Three.js CDN'den yüklenir, internet gerekir). Bu klasörde ekran görüntüsü yok.

## Görseller
Yok. Sahneleri görmek için HTML dosyalarını tarayıcıda aç.

## Dosyalar
- [opus-55.html](opus-55.html), [opus-55-interaktif.html](opus-55-interaktif.html): Fikrin Doğuşu sahnesi.
- [sehir/opus-55.html](sehir/opus-55.html): Şehir sahnesi.
- [prompt.md](prompt.md), [sehir/prompt.md](sehir/prompt.md): istemler.
- [opus-55-cevap.md](opus-55-cevap.md), [sehir/opus-55-cevap.md](sehir/opus-55-cevap.md): modelin tam cevabı.
- `agy_work_opus-55-cevap/`, `sehir/agy_work/`: agy çalışma kopyaları.

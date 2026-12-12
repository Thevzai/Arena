# biyoluminesans

## Amaç
Biyolüminesans canlıları (denizanaları) gösteren etkileşimli bir Three.js sahnesi. Tarih: 2026-12-12.

## Nasıl yapıldı
- Sahne Codex ile üretildi (istem sahibinin notuna göre). Dosyalarda model adı ve sürümü yazmıyor, bu yüzden GPT-6.3 Astra olup olmadığı doğrulanamadı.
- Bu klasörde istem metni yok. Aynı günkü [gpt63-vs-opus55](../gpt63-vs-opus55/) klasöründeki istemlerde bu sahneye ait bir istem bulunmuyor.
- [Biyoluminesans.html](Biyoluminesans.html) tek dosya, çevrimdışı açılır (Three.js içinde gömülü). WebGL 2 gerekir.
- [ThreeJS-Kaynak.zip](ThreeJS-Kaynak.zip) düzenlenebilir kaynağı tutar: `index.html`, `ocean.js` (palet, denizanası konumları, kubbe ve kol kodu), Three.js r184 ve tek dosyaya çeviren `build.cjs`.
- Kontroller: imleç hareketi, tıklayınca ışık dalgası, yön tuşları sahne değiştirir, boşluk duraklatır, M ses, F tam ekran, H arayüz. Ortam sesi Web Audio ile üretilir.

## Sonuç
Sahne başsız Edge'de (yazılım WebGL) hatasız açıldı ve çizildi. Puan veya karşılaştırma notu yok. Sahnenin 15 saniyelik ekran kaydı iki boyutta duruyor.

## Görseller
[![Biyolüminesans sahnesinden bir kare](onizleme/kare.jpg)](Biyoluminesans.mp4)

## Dosyalar
- [Biyoluminesans.html](Biyoluminesans.html): canlı sahne (tek dosya).
- [Biyoluminesans.mp4](Biyoluminesans.mp4): 15 sn, 1280x720 ekran kaydı.
- [Biyoluminesans-1080p.mp4](Biyoluminesans-1080p.mp4): 15 sn, 1920x1080 ekran kaydı.
- [ThreeJS-Kaynak.zip](ThreeJS-Kaynak.zip): düzenlenebilir kaynak.
- `onizleme/`: bu sayfadaki kare.

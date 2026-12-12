# gpt63-vs-opus55

![Test gorseli](onizleme/kart.jpg)

*Temsili cizim: Codex (GPT-6.3 Astra) ile uretildi, test ciktisi degil.*


## Amaç
GPT-6.3 Astra ile Opus 5.5'i ortak istemlerle karşılaştırmak ve Astra'nın çok kipli (görme, dinleme) testlerini puanlamak. Bu klasör istemleri, gizli puan anahtarlarını ve test girdilerini tutar. Astra'nın kendi çıktıları [../astra-calisma/](../astra-calisma/) klasöründe.

## Nasıl yapıldı
- Ortak istem: [prompt.md](prompt.md). "Bir nötrinonun yolculuğu" için tek `index.html`, Three.js ile.
- Astra istemleri (her biri ayrı oturum): [astra-promptlari.md](astra-promptlari.md).
- Test planı ve anahtarlar modele verilmedi: [multimodal-test-plani-MODELE-VERME.md](multimodal-test-plani-MODELE-VERME.md), [cevap-anahtari-MODELE-VERME.md](cevap-anahtari-MODELE-VERME.md), `anahtar/`.
- Test girdileri `girdi/` klasöründe, üretim araçları `araclar/` klasöründe (ffmpeg betikleri, Whisper dökümü).

## Sonuç

### Nötrino sahnesi (bilimsel doğruluk, 8 madde + 1 bonus)
Kaynak: [cevap-anahtari-MODELE-VERME.md](cevap-anahtari-MODELE-VERME.md), puanlar koddan okunarak verildi.

| Model | Puan |
|---|---|
| GPT-6.3 Astra | 7,5 / 8, bonus yok |
| Opus 5.5 | 7,5 / 8 + 1 bonus (potasyum-40 gürültüsü) = 8,5 |

Astra'nın sahnesi [../notrino/](../notrino/) klasöründe (GIF önizleme ve indirme bağlantısıyla). İkisi de nötrinoyu "görünmez" dedi ama takip için parlak çizdi (0,5 puan kaybı). Koni açısı (yaklaşık 42 derece) ve KM3NeT diziliminin doğruluğu 2026-12-12'de kaynaklarla teyit edildi.

### Test 4: gizli kusurlu video
Astra 11 / 11 gizli şeyi buldu, 18,5 / 18,5. Ayrıntı: [anahtar/test4-video-anahtar.md](anahtar/test4-video-anahtar.md). 1 saatlik ilk sürüm kullanılmadı ([KULLANILMADI notu](anahtar/test4-video-anahtar-1saat-KULLANILMADI.md)), 15 dakikalık sürüm kullanıldı.

### Test 5: müzik
Anahtar var ([anahtar/test5-muzik-anahtar.txt](anahtar/test5-muzik-anahtar.txt)): süre 225,4 sn, tempo yaklaşık 129 BPM, bölüm sınırları ölçülmüş. Astra'nın sahnesi için puan notu yok.

### Test 7: ses dinleme
Astra 10 / 10,5. Ayrıntı: [anahtar/test7-ses-anahtar.md](anahtar/test7-ses-anahtar.md). Kaynak ses LibriVox'tan, kamu malı ([LISANS.txt](girdi/test7-ses/LISANS.txt)).

### Test 1 ve Test 6
Test 1 (kanal analizi) ve Test 6 (Blender) için bu klasörde puan yok, çıktılar [../astra-calisma/](../astra-calisma/) içinde.

## Görseller
[![Test 4 gizli kareler](../astra-calisma/onizleme/test4-gizli-kareler.jpg)](../astra-calisma/test4-video/video.mp4)

## Dosyalar
- [prompt.md](prompt.md), [astra-promptlari.md](astra-promptlari.md): istemler.
- `anahtar/`: puanlama anahtarları ve sonuçlar.
- `girdi/`: test girdileri (ses kaydı, video parçaları, metin).
- `araclar/`: girdiyi hazırlayan betikler.
- [cevap-anahtari-MODELE-VERME.md](cevap-anahtari-MODELE-VERME.md), [multimodal-test-plani-MODELE-VERME.md](multimodal-test-plani-MODELE-VERME.md): gizli kalması gereken dosyalar (artık açık).

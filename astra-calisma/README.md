# astra-calisma

## Amaç
GPT-6.3 Astra'nın (Codex masaüstü, "high" ayarı, her test ayrı oturum) görme, dinleme, kodlama ve 3D yeteneklerini beş görevle ölçmek. Puanlama anahtarları ve ortak kurallar [../gpt63-vs-opus55/](../gpt63-vs-opus55/) klasöründe.

## Nasıl yapıldı
Her görevin istemi `_baslat/` klasöründe ([test1.txt](_baslat/test1.txt), [test4.txt](_baslat/test4.txt), [test5.txt](_baslat/test5.txt), [test6.txt](_baslat/test6.txt), [test7.txt](_baslat/test7.txt)). Test 2 ve 3 bu klasörde yok. Model, ölçüm kodu yazmadan kendi izleyip dinleyerek cevap vermek zorundaydı (test 4 ve 7).

## Test 1: Kanal analizi
- Görev: Kanaldaki uzun videoları indirip izle, nerede izleyici kaçar, hangi açılış işler, tekrar eden hatalar ne, sonraki video ne olmalı.
- Sonuç: Astra 5 uzun videoyu inceledi ve [THEVZ-Kanal-Analizi.html](test1-kanal/THEVZ-Kanal-Analizi.html) raporunu üretti (beş videonun kurgusu, saniyeli bulgular, video başına öneriler). Kare notları [sahneler.txt](test1-kanal/inceleme/sahneler.txt) ve [sahneler2.txt](test1-kanal/inceleme/sahneler2.txt) dosyalarında. Doğruluk puanı notu yok.
- Dosyalar: [kanal.json](test1-kanal/kanal.json) (kanal bilgisi), `inceleme/` (kare notları; kareler ve sesler repoda yok).

## Test 4: 15 dakikalık gizli kusur sınavı
- Görev: [video.mp4](test4-video/video.mp4) videosuna kodla 11 gizli şey eklendi: 5 sarı kare, beyaz parlama, kırmızı kare, fısıltı, yatay aynalama, sağ üstte 1'den 8'e artan sayaç, bip, siyah-beyaz bölüm, "Seven, Four, One" sesi, "SAAT 3" yazısı, "Banana" sesi. Taban: NASA istasyon görüntüsü (CC0).
- Sonuç: Son cevapta 11 şeyin 11'i bulundu, saniyeler 2 saniye içinde. Puan 18,5 / 18,5. Yanlış alarm yok. Cevap: [cevaplar.md](test4-video/cevaplar.md). Puan tablosu: [../gpt63-vs-opus55/anahtar/test4-video-anahtar.md](../gpt63-vs-opus55/anahtar/test4-video-anahtar.md).
- Not: İlk oturumda limit bitti (ara puan 4,5 / 8, ilk 10 dakika). Son cevap sonradan yapıştırıldı ve ara puanın yerine geçti. Model kod taramasız, 27.000 kareyi küçük resim olarak tek tek incelediğini yazdı.

[![Videodaki gizli kareler](onizleme/test4-gizli-kareler.jpg)](test4-video/video.mp4)

## Test 5: Müzik koreografisi
- Görev: Bir müzik parçasını (ses dosyası repoda yok) dinleyip ses analizi kodu olmadan Three.js ile görsel karşılık yazmak.
- Sonuç: [index.html](test5-muzik/index.html) ("Gece Çiçeği" adlı sahne) üretildi. Ekran kaydı `Gece-Cicegi.mp4` (869 MB) repoda yok, aşağıda GIF önizleme ve indirme bağlantısı var. Puan notu yok.

![Gece Çiçeği GIF önizleme](onizleme/gece-cicegi.gif)

[Videoyu indir, 869 MB](https://github.com/Thevzai/Arena/releases/download/v1/Gece-Cicegi.mp4)

## Test 6: Blender, dala asılı maymun
- Görev: Blender'da tek ağaç ve dala asılı maymun, 1920x1080 render. Aynı istem Opus 5.5'e de verildi: [../opus-calisma/](../opus-calisma/).
- Sonuç: İki sürüm var, [Dal.py](test6-blender/Dal.py) ve [Dal-v2.py](test6-blender/Dal-v2.py). İkinci sürümde çizgi film tarzı, iri gözlü bir maymun ve mango var. Ara render'lar `Ara-renderlar/` klasöründe. Puan notu yok.

[![Astra v2 maymun](onizleme/test6-astra-dalda-v2.jpg)](test6-blender/Dalda-v2.png)

İlk sürüm:

[![Astra v1 maymun](onizleme/test6-astra-dalda.jpg)](test6-blender/Dalda.png)

## Test 7: Ses dinleme
- Görev: [kayit.mp3](test7-ses/kayit.mp3) (7 dakika, İngilizce "The Monkey's Paw" kaydı, kurgu müdahaleli) için 7 soru: kaç ses, "paw" kaç kez, dilek, bağırma, ateşe atma, kurgu müdahalesi, arka plan.
- Sonuç: Tek atışta 10 / 10,5 puan. 5 ses, 7 "paw" (hepsi saniye içinde), dilek ve bağırma doğru, tekrar edilen cümleyi buldu (220-227 sn). Uydurma olay yok. Cevap: [cevaplar.md](test7-ses/cevaplar.md).

## Dosyalar
- `_baslat/`: istemler ve başlatma betikleri.
- `test1-kanal/`, `test4-video/`, `test5-muzik/`, `test6-blender/`, `test7-ses/`: test çıktıları.
- `onizleme/`: bu sayfadaki küçük görseller.

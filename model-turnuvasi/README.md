# model-turnuvasi

## Amaç
Codex 6.2, Gemini 4 Neon ve Opus'u aynı görevlerde, kör hakemle karşılaştırmak. Tarih: 2026-12-07 ve 2026-12-08. Ana kaynak: [sonuc/DURUM.md](sonuc/DURUM.md).

## Nasıl yapıldı
- Her görevin istemi [gorevler/](gorevler/) altında, gizli test ve puan betiği her görevin `gizli/` klasöründe. Koşu aracı [arac/kos.py](arac/kos.py), puan tabloları `sonuc/`.
- Yarışmacılar koşulara A, B gibi harflerle körlenerek verildi (`kor/`). Eşleşme anahtarı `kor-anahtar/`.
- Eşit ayar: yarışmacılar "high" düşünme ayarında ve paralel çalıştı. Tur 1'de üçer koşu, sonraki turlarda birer koşu alındı. Görevlerde modelin tarayıcısı yoktu, sayfayı açıp bakamadan yazdı (Tur 3).
- Yeni turlarda hakem, sıfırdan başlayan ayrı bir Opus ajanıydı.
- Kural: HTML oyun görevi arenadan çıkarıldı. Three.js görevi HTML oyun sayılmadı, kaldı.

## Sonuç

### Tur 1: araç yazma ve hata avı
- Görev: [06-arac](gorevler/06-arac/istem.md) (bölüm ve altyazı aracı, 26 kontrol) ve [05-hata-avi](gorevler/05-hata-avi/istem.md) (sayıyı Türkçe yazıya çeviren koddaki hataları bulma, 2179 kontrol).
- Sonuç: Codex 6.2, Neon ve Opus üçü de %100. Fark hızda: Opus 121 / 92 sn, Codex 220 / 113 sn, Neon 464 / 352 sn (06-arac / hata avı ortalaması).
- Kazanan: yok (doğrulukta eşit). Hızda Opus önde.
- Çekince: ilk 02-oyun (HTML oyun) koşuları yarım kaldı ve arenadan çıkarıldı.

### Tur 2: Godot "Arı Kovanı"
- Görev: 8x8 tarlada nektar topla, kovana dön, enerjiyi yönet. Godot 4.7.2, 9 gizli test.
- Sonuç: ikisi de 9/9. Süre: Codex 460 sn, Neon 517 sn.
- Kazanan: Neon, nesnel değil öznel (Thevz oynadı: "Neon daha iyiydi"). Gerekçe: daha oyunumsu, açık temalı, çimen dokusu çeşitli, yeniden deneme ekranı var. Codex'te sağ panel güzel ama genel görünüm koyu ve kapalı.
- Çekince: tek koşu. Not: "menzil uyarısı" hangi oyunda çıktığı ilk notta karışmıştı, video öncesi bir kez bakılması önerilmiş.

[![Tur 2: soldaki Codex, sağdaki Neon](onizleme/tur2-godot.jpg)](sonuc/tur2-07-godot-ekran/)

### Tur 3: Three.js 3D sahne
- Görev: kanalın bir videosundaki 24 saniyelik "görünmeyen denemeler" sahnesi, Three.js, kanal stili. 12 gizli test.
- Sonuç: ikisi 12/12. Süre: Neon 786 sn, Codex 1200 sn sınırına dayandı (zaman aşımı ama dosyalar tamam).
- Kazanan: Codex. Kör hakem (6 ölçüt, 60 üzerinden): Codex 52, Neon 37.
- Çekince: Codex bu koşuda kendi hafıza dosyasını okudu (benzer bir sahne notu vardı, kod dosyası açılmadı), Neon'da hafıza yok. Sonuç "çekinceli". Sonradan Codex koşularında hafıza kapatıldı, sonra Thevz isteğiyle geri açıldı.

[![Tur 3: soldaki Codex, sağdaki Neon](onizleme/tur3-3d.jpg)](sonuc/tur3-08-3d.md)

### Tur 4: video izleme
- Görev: 49 saniyelik bir sahneye 8 kusur gömüldü (ani zoom, mavi kutu, 0,3 sn yazı, kesik kadraj, çakışma, ses kayması, boş alana iniş, kesik kelime) ve 2 tuzak. Modelden kusurları bulması istendi.
- Sonuç: ikisi 8/8, yanlış alarm yok, zaman hatası 0 sn. Süre: Codex 352 sn, Neon 942 sn.
- Kazanan: yok. Görev fazla kolay çıktı (kusurlar keskin sınırlı, kare farkıyla bulunuyor).
- Çekince: ilk Codex koşusu geçersiz sayıldı, çünkü diski tarayıp orijinal videoyu buldu. Düzeltilip yeniden koşuldu.

[![Tur 4: sahneye gömülen mavi kutu kusuru](onizleme/tur4-izleme.jpg)](gorevler/09-izleme/istem.md)

### Tur 5: ses dinleme (iptal)
Görev kuruldu, koşular yaklaşık 4 dakika sonra durduruldu ve puanlanmadı. Thevz: "testi ses kısmını yapmayalım".

### Tur 6: "Bulutların Üstünde" gemi
- Görev: bulutların üstünde giden bir gemi, gece ve gündüz döngüsü (30 sn'de bir gün), canlı Three.js sayfası. 12 gizli test.
- Sonuç: ikisi 12/12. Süre: Codex 895 sn, Neon 956 sn.
- Kazanan: Neon. Kör hakem (5 ölçüt, 50 üzerinden): Neon 37, Codex 32. Neon: sinematik dönen kamera, gün batımında yelkenlere vuran ışık, kuşlar. Kusur: köşeli bulutlar, fazla parlak gece. Codex: en ayrıntılı gemi modeli ve en güzel gece karesi, kusur: neredeyse sabit kamera.
- Çekince: tek koşu. Hakem ve DURUM.md'yi yazan göz aynı yönde, öznel son söz Thevz'de.

[![Tur 6: üstte gün batımı, altta gece. Solda Codex, sağda Neon](onizleme/tur6-gemi.jpg)](kor/tur6/11-gemi/)

Canlı açmak: [Codex gemisi](kor/tur6/11-gemi/A/index.html) ve [Neon gemisi](kor/tur6/11-gemi/B/index.html) (Three.js klasörlerinde yerel, internet gerekmez; GitHub Pages üzerinden açılır).

## Görseller
Bu sayfadaki dört görsel `onizleme/` klasöründe. Tur 3 ve Tur 6 kareleri `video/` klasöründeki saniye kareleri, Tur 2 görüntüleri `sonuc/tur2-07-godot-ekran/`.

## Yerelde oynamak için
[sonuc/oyna-codex62.bat](sonuc/oyna-codex62.bat), [oyna-neon.bat](sonuc/oyna-neon.bat) (Godot oyunları), [oyna-gemi-codex.bat](sonuc/oyna-gemi-codex.bat) ve [oyna-gemi-neon.bat](sonuc/oyna-gemi-neon.bat) (gemi sayfaları, yerel sunucu açar). Bu .bat dosyaları yazarın kendi bilgisayarındaki klasör yollarını içerir, başka bilgisayarda yolu değiştirmek gerekir. Gemi sayfaları ayrıca klasörde yerel sunucuyla (`python -m http.server`) açılabilir, çift tıklamayla modül yüklenmez.

## Dosyalar
- [sonuc/DURUM.md](sonuc/DURUM.md): tur tur kayıt (ana kaynak). `sonuc/*.md`, `*-puan.json`: tablolar.
- `gorevler/`: istemler, gizli testler, puan betikleri.
- `kor/`, `kor-anahtar/`: körlenmiş yarışmacı çıktıları ve eşleşme anahtarı.
- `kosular/`: ham koşular. `video/`: Tur 1 oyun kayıtları ve Tur 3 ile Tur 6 saniye kareleri.
- `arac/`: koşu ve puan betikleri. `arastirma/`: bir kuru deneme. `bekci.log`: koşu bekçisi kaydı.

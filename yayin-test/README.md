# yayin-test

## Amaç
Yayın paketi aracını denemek: video bitince başlık, açıklama, etiket ve bölüm saatlerini (chapter) hazırlayan betik doğru çalışıyor mu, hatalı girdide uyarıyor mu?

## Nasıl yapıldı
- Paket taslağı 06 numaralı video için üretildi: [yayin-paketi.md](yayin-paketi.md), [aciklama.txt](aciklama.txt). Birkaç deneme sürümü: `b3/`, `b4/`, `b5/`, `b6/`, `yt/` ve ".2" dosyaları.
- Bölüm saatleri: [bolumler-06.json](bolumler-06.json) sahne videolarının sürelerinden saat hesaplar (geçiş payı 0,3 sn). [log-bulunur.txt](log-bulunur.txt): sahne dosyaları varken çıkan saatler (toplam 429,97 sn). [log-yok.txt](log-yok.txt): dosyalar yokken aynı saatler.
- Bilerek hatalı açıklama: [sahte-aciklama.txt](sahte-aciklama.txt) (HTML etiketi, çok kısa bölüm süreleri, eksik alanlar). Aracın bunu yakalaması beklenir.
- [sahte-kapak-buyuk.jpg](sahte-kapak-buyuk.jpg): büyük boyutlu (yaklaşık 2,3 MB) bir deneme kapağı; kapak boyutu kontrolü için olduğu tahmin.
- [yt/yuklenen.txt](yt/yuklenen.txt): yükleme sonrası kayıt dosyası.

## Sonuç
- Paket "hazır değil" durumunu yer tutucular ve teslim kapısı çalışmadıysa doğru olarak yazdı.
- Bölüm saatleri toplam 429,97 sn ile 7:10 final süresiyle uyumlu.
- Aracın yakaladığı hata sayısı için yazılı kayıt yok.

## Görseller
Büyük deneme kapağı:

[![Sahte kapak](onizleme/sahte-kapak.jpg)](sahte-kapak-buyuk.jpg)

## Dosyalar
- [yayin-paketi.md](yayin-paketi.md), [aciklama.txt](aciklama.txt): ana taslak.
- `b3/` ... `b6/`, `yt/`: denemeler.
- [bolumler-06.json](bolumler-06.json), [log-bulunur.txt](log-bulunur.txt), [log-yok.txt](log-yok.txt): bölüm saatleri.
- [sahte-aciklama.txt](sahte-aciklama.txt), [sahte-kapak-buyuk.jpg](sahte-kapak-buyuk.jpg): hatalı girdi denemeleri.

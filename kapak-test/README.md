# kapak-test

## Amaç
Kapak (thumbnail) hattının çıktılarını kontrol etmek: telefonda küçük görünümde okunuyor mu, yükleme dosyası boyutu uygun mu, ve kapağın köşelerindeki çerçeve işareti sorun mu?

## Nasıl yapıldı
Üç kapak üzerinde çalışıldı: 03 ("Ajan ordusu?"), 06 ("Opus 5.6?" iki aday: a ve b2) ve bir "Hazır mısın?" kapağı (k3). Her kapak için üç dosya:
- `-1280.jpg`: 1280 piksel sürüm,
- `-pafta.png`: küçük (mobil) önizleme paftası,
- `-yukleme.jpg`: yükleme dosyası.

k3 için üç sürüm var: çerçeveli, çerçevesiz ve eski orijinal (her biri tam boyut, 1280 ve küçük). [k3-fark-yanyana.png](k3-fark-yanyana.png) çerçevesiz ve çerçeveli sürümü yan yana gösterir.

## Sonuç
- Kapak istemleri sonra açılan [../test-20x-kapak/ORTAK.txt](../test-20x-kapak/ORTAK.txt) kuralında köşe işareti, çerçeve ve parantez işaretini açıkça yasaklıyor. Bu, k3 karşılaştırmasından sonraki kural gibi duruyor (not yok, çıkarım).
- Yazılı bir sonuç notu bu klasörde yok.

## Görseller
Çerçevesiz (solda) ve çerçeveli (sağda):

[![Çerçevesiz ve çerçeveli](onizleme/k3-fark-yanyana.jpg)](k3-fark-yanyana.png)

Kapak 03:

[![Kapak 03](onizleme/kapak-03.jpg)](03-final-1280.jpg)

Kapak 06 (a ve b2):

[![Kapak 06 a](onizleme/kapak-06a.jpg)](06-kapak-a-1280.jpg)
[![Kapak 06 b2](onizleme/kapak-06b2.jpg)](06-kapak-b2-1280.jpg)

## Dosyalar
- `03-final-*`, `06-kapak-a-*`, `06-kapak-b2-*`: kapak dosyaları (1280, paftası, yükleme).
- `k3-*`: çerçeve karşılaştırması.

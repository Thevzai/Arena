# avenox-bench

## Amaç
Türkçe isimler, aynı anlama gelen farklı cümleler, cevabı olmayan sorular ve proje sınırı olmak üzere dört boyutta, mevcut kelime araması ile yerel bir melez aramayı (BM25F + karakter n-gram, RRF ile birleşik) karşılaştırmak.

## Nasıl yapıldı
- Tek betik: [eval_i1106_hybrid.py](eval_i1106_hybrid.py). Çevrimdışı, rastgelesiz, yalnız standart kütüphane, tüm veriler uydurma (kurgusal isimler).
- Sistemler: kelime araması (katı ve gevşek), yalnız BM25F, yalnız n-gram, RRF melez, RRF melez ve "cevap yok" eşiği.
- Yerel yüklü gömme (embedding) modeli yok, bu yüzden gömme sistemi ölçülmedi.

## Sonuç
Çıktı veya sonuç notu klasörde yok. Betiği çalıştırınca sonuç üretir.

## Görseller
Yok.

## Dosyalar
- [eval_i1106_hybrid.py](eval_i1106_hybrid.py): değerlendirme betiği.

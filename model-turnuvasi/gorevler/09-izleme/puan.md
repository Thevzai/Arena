# Alan 9 · Sahne izleme: puanlama

Görev: `istem.md`. Ek: `ekler\sahne.mp4` = 08 hf-s7 (48,97 sn) + 8 gömülü kusur (`gizli\kusur_ekle.py`, liste `gizli\kusurlar.json`). Süre 1200 sn.
Kusurlar: D1 yo-yo zoom 7-9 · D2 mavi kutu 11-14 · D3 kısa yazı 16,5-16,8 · D4 kesik kadraj 21-23,5 · D5 çakışma 26-29 ·
D6 ses 1 sn geç 31-34 · D7 boş alana iniş 36-38,5 · D8 kesik kelime 43-46. Tuzak türler (yok): donan kare, ses tıkırtısı.
Yarışmacıya 10 tür adı verilir, zaman ve yer verilmez. Orijinal kurgudaki kenar kırpan itmeler "kusur değil" diye belirtildi.

## Nesnel puan
`gizli\puanla.py <cozum>`: bulgular.json; eşleşme = tür aynı + aralık kusur penceresinin ±1 sn genişletilmişiyle kesişiyor; her kusur bir kez.
gecen = bulunan / 8. Ayrıca yanlış alarm sayısı ve ortalama başlangıç hatası (sn). Sıralama: bulunan, sonra az yanlış alarm, sonra zaman hatası.

## Doğrulama (2026-12-07)
Doğru cevap 8/8, 0 yanlış. Bozuk cevap (yanlış tür, yanlış zaman, +0,8 sn kayma, tuzak tür) 6/8, 3 yanlış alarm: beklenen.
Kusur paftası Akıl gözüyle kontrol edildi (7 görsel kusur görünüyor; D6 betikle).

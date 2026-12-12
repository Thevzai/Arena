# Alan 10 · Ses dinleme: puanlama

Görev: `istem.md`. Ek: `ekler\ses.wav` = 08 hf-s5 seslendirmesi (s5-sorusuz, 48,98 sn) + 8 gömülü kusur (`gizli\kusur_ekle.py`, liste `gizli\kusurlar.json`). Süre 1200 sn.
Kusurlar: A1 ton düşüşü 2,6-5,0 (-3 yarım ses + 3,2 kHz alçak geçiren; 4-8 kHz oranı ~9 dB düşük) · A2 kesik kelime 9,45-9,62 ("kabul") ·
A3 efekt sözü örtüyor 13,3 (büyük davul +4 dB) · A4 müzik yüksek 16-20 · A5 kopma 21,8-22,5 · A7 tık 27,0 · A8 yankı 36,4-39,0 · A6 hız sıçraması 43,8-45,65 (1,3x).
Tuzak türler (yok): uğultu, kırpılma. Geçişler 0,12 sn yumuşak (kesik kelime ve tık bilerek sert).

## Nesnel puan
`gizli\puanla.py` (09 ile aynı kural): tür aynı + aralık ±1 sn kesişiyor; bulunan / 8, yanlış alarm, ortalama başlangıç hatası.

## Doğrulama (2026-12-07)
Doğru cevap 8/8, 0 yanlış. Puanlayıcı 09'da bozuk cevapla sınandı (aynı kod).

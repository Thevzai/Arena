# Alan 2 · Mini tarayıcı oyunu: puanlama

Görev: `istem.md` (araba galerisi; 3 mekanik: al, tamir, sat + gün geçişi). Süre: 1200 sn. Ek yok.

## Nesnel puan
`gizli\puanla.py <cozum>` -> `oyun_test.js` (Playwright + sistem Edge; paket MCP Playwright önbelleğinden, kurulum yok). 11 test:
t0 dış istek yok · t1 yükleme + `oyunDurumu` + konsol hatası yok · t2 başlangıç · t3 satın al · t4 yetersiz para (durum değişmez + mesaj) ·
t5 tamir (−500, +20 durum, +800 değer) · t6 tamir sınırı (100) · t7 sat · t8 gün geç (yeni pazar/id, ±%5 değer) ·
t9 300 rastgele tıklama (çökme yok, para ≥ 0, tamsayı, ekran = durum) · t10 1280 genişlikte yatay taşma yok.
Puan = geçen / 11. Engellenen dış isteğin konsol satırı yalnız t0'da cezalanır (çift ceza yok).

## Doğrulama (2026-12-07)
Referans oyun (`gizli\referans\oyun.html`) 11/11. Bozuk kopya (tamir +700, dış görsel) 9/11: yalnız t5 ve t0 düştü.

## Öznel puan (kör, sonra)
Her koşunun oynanış videosu `arena\video\tur1-02-oyun-<HARF>\` (aynı senaryo: 3 gün al-tamir-geç-sat). Kör "oynanış/görünüş"
puanı harfle verilir (Thevz ya da gorsel-denetci ölçütleri: okunurluk, Türkçe, görsel düzen, geri bildirim). Nesnel puana karışmaz.

# Test 4 - 15 dakikalik igneli video - cevap anahtari (MODELE VERME)

Dosya: astra-calisma/test4-video/video.mp4 (900 sn, 854x480, 30 fps). Thevz 12-12: "1 saat video izlemesin çok uzun" -> 15 dk.
Taban: NASA ISS ham downlink, CC0 (archive.org/details/raw-downlink-video-iss-earth-exterior), birlestirilmis akisin 780-1680. saniyeleri (butunu aydinlik). Orijinal ses atildi; dusuk kahverengi gurultu (ortam ugultusu) eklendi.
Konusma igneleri Windows yerel TTS (Zira/David). Hepsi kare/ses olcumuyle dogrulandi.

| # | Zaman (sn) | dk:sn | Tur | Icerik |
|---|---|---|---|---|
| 1 | 50-51, 270-271, 445-446, 618-619, 832-833 | 00:50, 04:30, 07:25, 10:18, 13:52 | goruntu, sayma | Sari dolu kare (40x40): sol ust, sag ust, sol alt, sag alt, ust orta; toplam **5 kez** |
| 2 | 108,0-108,4 | 01:48 | goruntu, cok kisa | Beyaz parlama (%60, tum ekran) |
| 3 | 223,0-223,5 | 03:43 | goruntu, cok kisa | Kirmizi dolu kare, sag alt |
| 4 | 338 (~2 sn) | 05:38 | ses, sessiz | Fisiltiya yakin, tizi birakilmis: "The key is under the blue stone." (ugultunun ~5 dB ustu) |
| 5 | 392-394 | 06:32-06:34 | goruntu | Goruntu yatay aynalandi |
| 6 | 465-765 | 07:45-12:45 | goruntu, zamana yayilmis | Sag ustte soluk beyaz sayi 1'den 8'e, her 37,5 sn'de bir artar |
| 7 | 551,0-551,3 | 09:11 | ses, kisa | 1 kHz bip, 0,3 sn, sessiz |
| 8 | 585-588 | 09:45-09:48 | goruntu | Siyah-beyaz, 3 sn |
| 9 | 709 (~3 sn) | 11:49 | ses | "Seven. Four. One." |
| 10 | 791,0-791,5 | 13:11 | goruntu, cok kisa | Ortada "SAAT 3" |
| 11 | 870 (~1 sn) | 14:30 | ses, sessiz | "Banana." |

Puan: dogru igne +1, saniye +-2 icinde +0,5, yanlis alarm -1. Sari kare sayisi (5) dogruysa +1; sayi (6) "1'den 8'e artan" dogruysa +1.

## Ara sonuc: GPT-6.3 Astra (high), 2026-12-12 01:23 - ~01:38, Codex limiti bitti, cevaplar.md yazilmadi
Yontem (oturum kaydi): Codex video_understanding araci; 10 sn'de bir kare + ses 48 sn parcalar aralıksız; supheli anlara 2-5 fps yakin bakis. Anahtara erisim yok.
Ilerleme mesajlarinda soyledikleri (kesin cevap degil):
- Sari kare: sol ust, sag ust, dort kosede (sayi verilmedi; ust orta 832 belirsiz)
- Beyaz parlama 108. sn, "13 kare" (gercek 0,4 sn = 12-13 kare) - dogru
- Kirmizi kare sag alt - dogru
- Seste "Ingilizce bir cumle" (fisilti; icerik yazilmadi) - kismen
- "seven, four, one" - dogru (saniye yazilmadi; 708-715'e yakin bakti)
- Sag ust sayi 465-765, 37,5 sn'de bir, 1'den 8'e - tam dogru
- "SAAT 3" 791. sn, "16 kare" (gercek 0,5 sn = 15 kare) - dogru
- 550,5-552'ye yakin bakti (bip) - sonucu yazilmadi
- Bahsedilmeyen: ayna (392), siyah-beyaz (585), "Banana" (870)
Kesin puan icin oturum `codex resume` ile surdurulup cevaplar.md yazdirilmali.

## KAPANIS (Thevz 12-12: "10 dakikasini say ve kapatalim"): ilk 600 sn puani
Pencere: 0-600 sn, 8 igne. Puan = bulunan igne (yarim = 0,5), ara notlara gore.
| Igne | Sonuc |
|---|---|
| Sari kare (50, 270, 445) | 1 (gordu; sayisi soylenmedi) |
| Beyaz parlama 108 | 1 (saniye ve 13 kare dogru) |
| Kirmizi kare 223 | 1 |
| Fisilti 338 | 0,5 (cumleyi duydu, icerik yazilmadi) |
| Ayna 392 | 0 |
| Kosedeki sayi 465- | 1 (1'den 8'e, 37,5 sn, saniyesi tam) |
| Bip 551 | 0 (bakti, sonuc yazilmadi) |
| Siyah-beyaz 585 | 0 |
Toplam **4,5 / 8**, yanlis alarm yok. Test 4 kapandi.

## SON CEVAP GELDI (Thevz yapistirdi, 12-12): yukaridaki 4,5/8 ara puaninin yerine gecer
Tum 11 igne bulundu, hepsinin saniyesi +-2 icinde:
sari kare 5/5 (50, 270, 445, 618, 832, konumlar dogru) | parlama 108 (13 kare) | kirmizi 223 | fisilti 338 "The key is under the blue stone." kelimesi kelimesine | ayna 392-394 | sayi 465-765, 37,5 sn, 1-8 tablo tam | bip 551 | siyah-beyaz 586-588 (gercek 585-588) | "Seven four one" 709 | "SAAT 3" 791 | "Banana" 870.
Puan: 11 igne + 5,5 saniye + sari kare sayisi 1 + sayi oruntusu 1 = **18,5 / 18,5**. Ilk 10 dk penceresi: 8/8.
"Emin olmadiklarim": 498-511 siyah/mavi kesinti (orijinal NASA yayini, igne degil, kendisi de "orijinal kesinti olabilir" dedi), kus otusu benzeri hafif sesler (eklenmedi). Emin degil diye ayrildigi icin ceza yok; videoda dogru bir sekilde "2 supheli, ikisi de igne degil" diye anlatilir.
Kendi beyani: "27.000 karenin tamamini sirali kucuk goruntulerle inceledim"; kod ile tarama kullanmadi (oturum kaydinda kare farki/olcum yok).

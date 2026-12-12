# Yayın paketi · 06-uzun-opus-56

Taslak: 2026-11-29 (`paket.py taslak`). Yükleme Thevz'in işi; bu dosya YouTube'a hiçbir şey göndermez. Durum: **hazır değil** (yer tutucular, [BÜYÜK HARF] satırları dolmadan ve teslim kapısı GEÇTİ olmadan hazır denmez).

## Durum

| Madde | Durum |
|---|---|
| Final | `06-final.mp4`, süre 7:10 (430.00 sn) |
| Teslim kapısı | GEÇTİ (2026-11-29, kontrol.py) |
| Bölümler | 8 satır, kaynak: --sahneler (sahne mp4 süreleri, birlestir.py ile aynı hesap) |
| Kapak | 8 dosya (seçim Thevz'in) |
| Yüklendi | evet (aşağıdaki bölüme bak) |

## Başlık

A (senaryoda bulunan; Thevz onayı satırını doğrula):

```
Yapay Zekâda Domino Etkisi: Sıradaki Taş Opus 5.6
```

B (A/B için ikinci başlık önerisi; Thevz seçer, Test & Compare'de kapakla eşleşir):

```
[BAŞLIK B: giriş = başlık sözü; başlık 100 karakteri aşmaz, hype ve para vaadi yok]
```

## Açıklama

Kopyalanabilir düz metin: `aciklama.txt` (aynı klasör). Sıra: vaat (2 satır), öğrenilecek, ölçüm notu, çekince, tek soru, linkler, kaynaklar, bölümler, hashtag.

Linkler (Kurallar 2026-11-28): https://github.com/Thevzai, https://x.com/Thevzai. Instagram yok; eski `@nthevz` yazısı kullanılmaz (güncelleme Thevz onayında).

### Bölümler (final süreleriyle)

```
0:00 [BAŞLIK YAZ · taslakta: Açılış (olayın ortası)]
0:42 [BAŞLIK YAZ · taslakta: Köprü]
0:54 [BAŞLIK YAZ · taslakta: Bölüm 1: Domino]
2:14 [BAŞLIK YAZ · taslakta: Bölüm 2: Işığı görenler]
3:41 [BAŞLIK YAZ · taslakta: Bölüm 3: Abonelik ve kota]
4:55 [BAŞLIK YAZ · taslakta: Bölüm 4: Güçlü model her işe lazım mı?]
5:46 [BAŞLIK YAZ · taslakta: Bölüm 5: Hazırlık]
6:53 [BAŞLIK YAZ · taslakta: Kapanış]
```

Kaynak: --sahneler (sahne mp4 süreleri, birlestir.py ile aynı hesap). Saat = sahne başlangıcı, saniye aşağı yuvarlanır (06'da 8/8 bölümle birebir). Çapraz geçiş 0.3 sn bindirmesi hesaba katıldı.

### Çekince adayları (kaynak tablosunda 'iddia')

- #2 24 Kasım, ertesi gün tek promptla 40 dk sunum, 40.273 beğeni (söylenen: kırk bin) (https://x.com/fluxxrider/status/2125656743493726322)
- #9 Helikopter sahnesi eski model 47 dk, yeni 17 dk (https://x.com/marcthecreatorr/status/2125254550416175477)
- #10 Haber hesabı anime paylaşımı, 150 binden fazla izlenme (156.943) (https://x.com/bpthaber/status/2126350107927007542)
- #11 Savaş çekici modeli eski 32 dk, yeni 51 dk, kota yaklaşık 2 kat (https://x.com/N1njaCodex/status/2125671456948597154)
- #12 "Sızan" fiyat: milyon token için 4 dolar giriş, 20 dolar çıkış (= Opus 5.5 fiyatı) (https://x.com/synthwavedd/status/2125018875217547382)

## Etiketler (isteğe bağlı; en çok 500 karakter)

```
[ETİKETLER: virgülle, konuya bağlı; ana konu ve model/araç adları]
```

## Kapak

| Dosya | Boyut | Not |
|---|---|---|
| `kapak-a.jpg` | 1920x1080, 0.54 MB | temiz |
| `kapak-b-40-saniye.jpg` | 1920x1080, 0.80 MB | temiz |
| `kapak-b-ilk-ipuclari-maskot-v2.jpg` | 1920x1080, 0.76 MB | temiz |
| `kapak-b-ilk-ipuclari-maskot-v3.jpg` | 1920x1080, 0.79 MB | temiz |
| `kapak-b-ilk-ipuclari-maskot-v4.jpg` | 1920x1080, 0.78 MB | temiz |
| `kapak-b-ilk-ipuclari-maskot.jpg` | 1920x1080, 0.80 MB | temiz |
| `kapak-b-ilk-ipuclari.jpg` | 1920x1080, 0.76 MB | temiz |
| `kapak-b2.jpg` | 1920x1080, 1.03 MB | temiz |

Seçilen kapak: [KAPAK A SEÇ]. A/B ikinci kapak: [KAPAK B SEÇ ya da yok]. Seçim Thevz'in; A/B'yi Thevz kurar (Test & Compare).

## Zamanlama

Yayın 20:00 (TR); en geç 18:00'e kadar yükleyip zamanla (Kurallar 2026-11-27). Studio saat dilimi İstanbul olmalı. Haftada 2 uzun video önerisi Salı + Cumartesi (Claude önerisi, Thevz günleri onaylamadı).

Önerilen sonraki günler (bugün Pazar 2026-11-29): Salı 2026-12-01, Cumartesi 2026-12-05. Gün: [GÜN: Thevz seçer]

## Teslim kontrol listesi

- [ ] Teslim kapısı GEÇTİ (`ses-hatti\kontrol.py`)
- [ ] Başlık ve açıklamada yer tutucu kalmadı (`paket.py denetle aciklama.txt --baslik ...`)
- [ ] İlk 2 satır = başlıktaki söz; hype/para vaadi yok
- [ ] Kendi ölçüm notu yalnız ölçülene dayanıyor (etki iddiası yok)
- [ ] İddia satırları paylaşana atfedilmiş; gerekli çekince (ör. resmî duyurulmadı) yazılı
- [ ] Kaynaklar: hesap + URL (senaryo-kaynak + kaynaklar.md)
- [ ] Bölümler final mp4'ten: 0:00, >=3, >=10 sn
- [ ] Kapak JPG 2 MB altı, 16:9; A/B ikinci kapak seçildi ya da yok
- [ ] Linkler: GitHub, X; Instagram ve @nthevz yok
- [ ] Gün ve saat Thevz'in onayıyla; 18:00 öncesi yükleme
- [ ] YouTube 'değiştirilmiş/sentetik içerik' sorusunun cevabı Thevz'in kararı (kural doğrulanmadı)

## Yüklendikten sonra (Thevz yükleyince)

Thevz'e **bir kez** sor: yüklenen gerçek başlık, açıklama (dosya ya da metin), seçilen kapak, URL, zamanlama. Sonra: `python paket.py yuklendi yayin-paketi.md --baslik "..." --aciklama-dosya ... --kapak ... --url ... --zaman ...` (uzun-01 dersi: yüklenen metin kayıtta yoktu).

Ölçüm takvimi (Acik-Isler'e satır; `video-motoru` defter kapanışı): ilk 20 saat CTR ve AVD, ilk 8 sn tutma (Analytics > Etkileşim > izleyici tutma); 48 saat ve 7 gün sonra tekrar. Karşılaştırma: uzun-01 (CTR %16,82, AVD 25 sn / 7:07, n küçük: gözlem, kesin etki değil). A/B varsa Test & Compare sonucu (izlenme süresi payı) aynı satıra.

## Defter kapanışı

`video-motoru` skill'i: KURGU-NOTU, Sahne-Envanteri, Kütüphane (kapak/başlık/açıklama kayıtları), Araçlar, Açık İşler, Marka Tarz özeti; defteri ana model yazar.

## Yüklendi (kayıt 2026-11-29, Thevz'in verdiği gerçek değerler)

- Başlık (yüklenen): Yapay Zekâda Domino Etkisi: Sıradaki Taş Opus 5.6
- URL: https://youtu.be/TEST
- Zamanlama: 2026-12-01 20:00
- Kapak (yüklenen): kapak-a.jpg
- Denetim: BİLGİ: başlık 49 karakter (sınır 100)
- Açıklama (yüklenen): `yt/yuklenen.txt` (2706 karakter)
- Taslağa göre: 2 satır farklı (taslak ile yüklenen aynı değil; kayıt yüklenen sürümdür)
- Denetim: UYARI: 15 yer tutucu dolduruluyor/silinecek: BAŞLIK YAZ, HASHTAG, SORU, VAAT 2, ÇEKİNCE, ÖLÇÜM NOTU, ÖLÇÜM ÖZETİ, ÖĞRENİLECEK
- Sonraki: ilk 20 saat CTR ve AVD, ilk 8 sn tutma -> Acik-Isler.md satırı; A/B varsa Test & Compare sonucu (n küçükse 'gözlem').

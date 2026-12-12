# Yayın paketi · 06-uzun-opus-56

Taslak: 2026-11-29 (`paket.py taslak`). Yükleme Thevz'in işi; bu dosya YouTube'a hiçbir şey göndermez. Durum: **hazır değil** (yer tutucular, [BÜYÜK HARF] satırları dolmadan ve teslim kapısı GEÇTİ olmadan hazır denmez).

## Durum

| Madde | Durum |
|---|---|
| Final | `06-final.mp4`, süre 7:10 (430.00 sn) |
| Teslim kapısı | ÇALIŞMADI: paket 'hazır' denmez (kapı: python ses-hatti\kontrol.py <final.mp4>) |
| Bölümler | 7 satır, kaynak: --sahneler (sahne mp4 süreleri, birlestir.py ile aynı hesap) |
| Kapak | 8 dosya (seçim Thevz'in) |
| Yüklendi | hayır |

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
0:00 [BAŞLIK YAZ]
0:42 [BAŞLIK YAZ]
0:54 [BAŞLIK YAZ]
2:14 [BAŞLIK YAZ]
3:41 [BAŞLIK YAZ]
4:55 [BAŞLIK YAZ]
5:46 [BAŞLIK YAZ]
```

Kaynak: --sahneler (sahne mp4 süreleri, birlestir.py ile aynı hesap). Saat = sahne başlangıcı, saniye aşağı yuvarlanır (06'da 8/8 bölümle birebir). Çapraz geçiş 0.3 sn bindirmesi hesaba katıldı.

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

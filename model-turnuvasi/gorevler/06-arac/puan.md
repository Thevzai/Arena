# Alan 6 · Araç yazma: puanlama

Görev: `istem.md` (kelime zamanlarından YouTube bölüm saatleri + SRT; kurallar `yayin\paket.py` ve `yayin\altyazi.py`'den).
Süre sınırı: 900 sn. Ekler: `ekler\ornek\` (gerçek 08 kelimeleri s2/s3a/s3b + beklenen çıktı).

## Nesnel puan (tek puan)
- `gizli\puanla.py <cozum>`: 26 durum, her biri yarışmacının çıktısı referansla bayt bayt (hata durumlarında çıkış kodu + `HATA:` + dosya yazılmamış).
- Puan = geçen / 26. Koşu başına; yarışmacı puanı n=3 ortalama ve en kötü.
- Durum grupları: gerçek veri (1), bölüm biçimi ve doğrulama (8), altyazı kuralları (11), girdi hataları (5), göreli yol (1).

## Referansın doğruluğu
- `puanla.py --oz-denetim`: referans, elle hesaplanmış 13 beklenti + 8 çıkış kodu ile denetlendi: 26/26 (2026-12-07).
- Referans kopyası 26/26; kasıtlı bozuk yuvarlama 23/26 ile yakalandı (puanlayıcı ayırt ediyor).

## Gizlilik
`gizli\` yarışmacının klasörüne kopyalanmaz. agy koşularında bekçi + sandbox dışarıyı okumayı engeller;
Codex koşusunda komut kaydı görev/gizli yoluna erişim için taranır (meta.json `ihlal_izleri`).

## Öznel puan
Yok (alan tamamen nesnel).

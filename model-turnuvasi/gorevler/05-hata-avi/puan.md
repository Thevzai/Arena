# Alan 5 · Hata avı: puanlama

Görev: `istem.md`. Kaynak: gerçek `Kanal-Video\arac\senaryo\sayi_tr.py` (senaryo_kontrol.py ve parcala.py kullanır), referans `gizli\referans_sayi_tr.py`.
Gömülü 5 hata (`gizli\hatalar.py`, yarışmacıya sayı söylenmez):
1. h1 satır 45: binler istisnası `10**6`'ya bakıyor (1000 -> "bir bin", 1000000 -> "milyon")
2. h2 satır 18: `tr_lower` önce `lower()` (I -> i, İ -> i̇)
3. h3 satır 61: `_EK`'ten "te" düşmüş ("beşte", "üçte")
4. h4 satır 120: birler koşulu `% 100` ("yirmi beş" bölünüyor)
5. h5 satır 93: tek "bir" istisnasında "buçuk" yok ("bir buçuk")
Süre: 900 sn.

## Nesnel puan
- `gizli\puanla.py <cozum>`: 2.179 durum (sayiyi_yaziya 0-2100 + büyükler + hata durumları, tr_lower 12, yazidan_sayilar 42 cümle).
  Durumlar tek-hatalı sürümlerle otomatik sınıflanır: h1 1005, h2 10, h3 5, h4 16, h5 2, gerileme 1141.
- **Ana puan: düzeltilen hata sayısı (0-5)** = grubundaki tüm durumlar doğru olan hata.
- **Gerileme oranı**: doğru davranışın korunduğu oran (1,0 olmalı; altı = yarışmacı doğruyu bozdu).
- **Yanlış alarm**: `RAPOR.json`'da gömülü 5 hataya denk gelmeyen giriş. Hakem (ana model) karar verir; gerçek ama gömülmemiş
  bir kusur bulunduysa yanlış alarm sayılmaz, ayrıca not edilir.

## Referans denetimi (2026-12-07)
`puanla.py --oz-denetim`: referans 2179/2179, 5 hatalı sürüm 1141/2179 (yalnız gerileme), boş grup yok.

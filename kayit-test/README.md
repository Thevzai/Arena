# kayit-test

## Amaç
Ekran kaydını videoya hazırlayan hattı denemek: yüksek fps kayıttan 30 fps'e düşürme, kare önizlemesi ve olay kutusu (bir bölgeyi belirli saniyede vurgulama) işaretleme.

## Nasıl yapıldı
- Girdi bir ekran kaydıydı; çıktılar 1920x1080, 6 saniyelik iki video oldu. Kare kontrolü için 0,5 saniyelik aralıklarla küçük kareler alındı.
- Olay kutusu denemesi: [olay-test.txt](olay-test.txt). Bir satır: `T 300 360 400 40 1.0 3.0` (kutunun konumu ve boyutu, 1. ve 3. saniye arası).
- Örnek klip kaynak tablosu: [kaynaklar.md](kaynaklar.md). Satırlar test amaçlı, bağlantılar gerçek değil, "yayında kullanılmaz" yazılı.

## Sonuç
Sonuç notu yok.

## Repoda olmayanlar
Ekran kayıtları ve kare paftaları, özel bir projenin ekranını gösterdiği için repoya konmadı. Örnek kesitler de üçüncü taraf içerik olduğu için yok.

## Dosyalar
- [kaynaklar.md](kaynaklar.md), [olay-test.txt](olay-test.txt): kayıt tablosu ve olay denemesi.

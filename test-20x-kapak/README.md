# test-20x-kapak

## Amaç
"Aynı mobil oyunu 20 kez art arda yeniledim, birinci sürüm kötüydü, 20. sürüm iyiydi" videosu (test konusu) için kapak adaylarını üretmek ve her adayı kurallara göre kontrol etmek.

## Nasıl yapıldı
- Ortak kurallar: [ORTAK.txt](ORTAK.txt). Maskot kimliği ve stil iki referans resimle verilir ([ref-maskot.png](ref-maskot.png), [ref-stil.png](ref-stil.png)). Kurallar: yazı yok (yazı sonradan kodla eklenir), her elde 5 parmak, saç kesilmesin, mavi/camgöbeği/pembe yok, sağ alt köşe süre rozeti için boş.
- Yedi aday: `S1`...`S4` (standart) ve `O1`...`O3` (özgün). Her klasörde istem ([istem.md](S1/istem.md)), üretim günlüğü, rapor ([rapor.md](S1/rapor.md)), yazısız 1920 sürüm, 1280 sürüm, küçük pafta ve yükleme dosyası var.
- Üretim: Codex'in yerleşik görsel üreticisi, aday başına bir üretim ve gerekirse tek tekrar.
- Yazı sürümleri: `yazi-v2/`. Referans: [yayindaki-kapaklar.png](yayindaki-kapaklar.png).

## Sonuç
Seçim notu yok. Raporlardaki bulgular:
- **S1 "20 KEZ DÜZELTTİM":** Telefon tutan elde 4 parmak ve başparmak görünüyor. Yerleşim sorunu yüzünden tek tekrar kullanıldı.
- **S2 "İLKİ ÇÖPTÜ":** Kalkık elde 5 parmak görünüyor, saç tam. Sol omuz ve ışığı yazı alanına biraz giriyor ([rapor](S2/rapor.md)).
- **S3 "BİR TUR DAHA":** Kumandayı tutan ellerde beş parmak doğrulanamadı. Sol omuz yazı alanına, sağ kol süre rozeti alanına taşıyor. Tek tekrar kullanıldı ([rapor](S3/rapor.md)).
- **S4 "20 KAT CİLA":** İlk çıktı başlık alanına taştı ve saçı kesti, tekrar kullanıldı. İkinci sürümde (S4-v2) keskinin boyutu ve eller düzeltildi, sağ omuz kenar payı 43 piksel.
- **O1 "1X / 20X":** Tekrar kullanıldı. Merkez ayrımı keskin, ama bir eldeki başparmak doğrulanamadı.
- **O2 "1X'TEN 20X'E":** Hedef 20 basamak, sonuçta zirve dahil 18 görünüyor. Maskot hedeften büyük (tuval yüksekliğinin yüzde 31'i, hedef yaklaşık yüzde 22).
- **O3 "BİTTİ Mİ?":** Her elde 5 parmak, saç ve sandaletler kadrajda. Sol sandal yazı alanına hafif taşıyor. Tek tekrar kullanıldı ([rapor](O3/rapor.md)).
- Tekrar eden zorluklar: başparmak doğrulanamıyor, köşe payı, pembeye kayan mor vurgular.

## Görseller
Soldan sağa, yukarıdan aşağıya: S1, S2, S3, S4, O1, O2, O3 ve kanalın yayındaki kapakları.

[![Yedi kapak adayı](onizleme/yedi-aday.jpg)](pafta-ham.png)

## Dosyalar
- [ORTAK.txt](ORTAK.txt): ortak istem ve kurallar.
- `S1`...`S4`, `O1`...`O3`: adaylar (istem, rapor, görseller, günlük).
- `yazi-v2/`: yazı denemeleri.
- [pafta-ham.png](pafta-ham.png): aday paftası.
- `O1/log.txt` gibi günlükler Codex oturum kayıtlarıdır (uzun).

# sahne-hatti-test

## Amaç
Bir videonun sahnelerini paralel çalışan yardımcılara (Codex) ortak brifle yazdırmak ve hattın çalışıp çalışmadığını görmek.

## Nasıl yapıldı
- Ortak brif: [calisma/BRIF-ORTAK.md](calisma/BRIF-ORTAK.md) (tüm sahneler için aynı kurallar, kontrol listesi, kalite çıtası). Sahne brifi: [calisma/BRIF-SAHNE.md](calisma/BRIF-SAHNE.md). Çalışana verilen istem: [calisma/istem-T.md](calisma/istem-T.md).
- Her sahne klasöründe hazır iskelet var: yazı tipleri, ortak CSS ve JS, sahne sesi, kelime zamanları.
- Sahneler: `hf-s2` (dolu ve render edilmiş), `calisma/hf-s3`, `calisma/hf-s4` ve `bos-s3` (üçü de hala boş iskelet; çalışanın yazdığı sahne bu klasörde yok).
- Sahne sayacı: [video-deneme/KURGU-NOTU.md](video-deneme/KURGU-NOTU.md).

## Sonuç
- `hf-s2` render edildi (11,8 sn). Çıkan sahne: "Hız" ve "Abonelik" etiketleri, sonra bir domino taşı.
- Sayaç: s3 için bir tekrar render (40 sn); s4 için kayıt yok. Brif→rapor süreleri tabloda "-" (ölçülmemiş).
- Sahnelerin kalitesi için yazılı not yok.

## Görseller
[![s2 sahnesi](onizleme/s2-pafta.jpg)](hf-s2/out/s2.mp4)

Temas kağıdı (başlangıç, orta, son): [hf-s2/out/snap/contact-sheet.jpg](hf-s2/out/snap/contact-sheet.jpg)

## Dosyalar
- `calisma/`: brifler, istem ve çalışanın sahneleri.
- `hf-s2/`, `bos-s3/`: sahne projeleri.
- `video-deneme/`: kurgu notu ve sayaç.

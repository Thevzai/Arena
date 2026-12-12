# render-hizlandirma-2026-12-10

## Amaç
Render kuyruğunu akıllı yapmak: render etmeden önce hızlı kontrol, değişmeyen sahneyi atlama, kontrolü geçemeyen sahneyi durdurma.

## Nasıl yapıldı
- Üç sahne: `V/hf-s14`, `V/hf-s16`, `V/hf-s17` (HyperFrames 0.9.104).
- Kuyruk günlüğü: [V/out/render-kuyruk.log](V/out/render-kuyruk.log). Süre kaydı: [V/out/sure-kaydi.csv](V/out/sure-kaydi.csv) (kontrol ve render süreleri).
- `sahte/sahte.mjs`: ön kontrolü sahte HyperFrames ile (çöp çıktı, takılma, hata) denemek için küçük araç.
- `mjs-sahne/`, `mjs-bozuk/`: `.mjs` modülüyle yazılmış sahne ve bilerek bozulmuş sürümü.

## Sonuç
- Ön kontrol yaklaşık 25-28 sn sürdü. s16 ve s14 kontrolden geçip render edildi (s16 yaklaşık 40-55 sn, s14 72,8 sn).
- Değişmeyen s16, tekrar istendiğinde 0,6 sn'de "değişmedi, atlandı" ile geçildi.
- s17, `Rowan-Bold.woff2` fontu sahne klasöründe olmadığı için iki kez kontrolde kaldı ve render edilmedi. Kuyruk günlüğünde "KALAN SAHNELER" olarak listelendi.
- s16 kontrolü 13 uyarı verdi (ses süresi ve yazı boyutu gibi), hata yok.

## Görseller
s14 sahnesinden dört kare:

[![s14 sahnesi](onizleme/s14-pafta.jpg)](V/hf-s14/out/s14.mp4)

## Dosyalar
- `V/`: kuyruktaki sahneler ve çıktıları.
- [V/out/sure-kaydi.csv](V/out/sure-kaydi.csv), [V/out/render-kuyruk.log](V/out/render-kuyruk.log): kayıtlar.
- `sahte/`, `mjs-sahne/`, `mjs-bozuk/`: ön kontrol deneyleri.

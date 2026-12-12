# paralel-render-2026-12-10

## Amaç
İki sahneyi aynı anda render etmek toplam süreyi kısaltır mı?

## Nasıl yapıldı
- Sahneler: `hf-s9` (72,6 sn video) ve `hf-s10` (62,1 sn video), HyperFrames 0.9.104, kalite "looks", işçi sayısı otomatik.
- [olc.sh](olc.sh): önce iki sahne sırayla, sonra iki sahne aynı anda, ama her işe ayrı geçici (TEMP) klasör verilir ve HyperFrames'in kendi kilidi kapatılır.
- [naif.sh](naif.sh): iki render aynı anda, hiçbir ek ayar yok (ortak geçici klasör, kilit açık).
- Ham ölçümler: [olcum.tsv](olcum.tsv), [olcum-tur1.tsv](olcum-tur1.tsv), [naif.out](naif.out), [olc.out](olc.out).

## Sonuç

| Yöntem | s9 | s10 | Toplam |
|---|---|---|---|
| Sıralı (ikinci tur) | 165 sn | 142 sn | 308 sn |
| Paralel, ayrı geçici klasör | 201 sn | 206 sn | 206 sn |
| Paralel, ayarsız (naif) | 303 sn | 143 sn | 303 sn |
| Sıralı (ilk tur) | 209 sn | 157 sn | 366 sn |
| Paralel ayrı klasör (ilk tur) | 228 sn | 216 sn | 229 sn |

- Ayrı geçici klasörle paralel yaklaşık 1,5 kat daha hızlı (308 → 206 sn). Her sahne tek başınayken olduğundan yavaş biter, ama toplam kısalır.
- Ayarsız paralelde kazanç yok (303 sn, sıralı 308 sn). Ortak geçici klasör ve kilit işi kilitliyor.
- Çıktılar aynı boyutta (s9 37,0 MB, s10 22,8 MB).

## Görseller
Sahnelerden birer kare (tıklayınca render videosu açılır):

[![s9 sahnesi](onizleme/s9-kare.jpg)](hf-s9/out/naif-s9.mp4)

[![s10 sahnesi](onizleme/s10-kare.jpg)](hf-s10/out/naif-s10.mp4)

## Dosyalar
- `hf-s9/`, `hf-s10/`: sahne projeleri ve render çıktıları (`out/`).
- [olc.sh](olc.sh), [naif.sh](naif.sh): ölçüm betikleri.
- [olcum.tsv](olcum.tsv), [olcum-tur1.tsv](olcum-tur1.tsv): ölçüm tabloları.

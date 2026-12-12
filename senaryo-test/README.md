# senaryo-test

![Test gorseli](onizleme/kart.jpg)

*Temsili cizim: Codex (GPT-6.3 Astra) ile uretildi, test ciktisi degil.*


## Amaç
Senaryo hattının iki betiğini denemek: bilerek hatalı yazılmış bir metinde kalıpları yakalayan kontrol ve uzun senaryoyu ses parçalarına bölen araç.

## Nasıl yapıldı
- [pozitif-kontrol.md](pozitif-kontrol.md): kalıpların bilerek içeride bırakıldığı kısa bir test metni (dolgu cümleleri, "Ben yaptım, ben denedim" tekrarları, üçlü sayımlar, "Abone ol, beğen" kapanışı). Kontrol betiği bunları yakalamalı.
- `ses/`: 06 numaralı videonun ikinci senaryo taslağından üretilen parçalama çıktıları:
  - [ses/parcala-rapor.md](ses/parcala-rapor.md): parça tablosu.
  - [ses/sahne-plani-iskelet.md](ses/sahne-plani-iskelet.md): sahne planı iskeleti.
  - [ses/ses-plan.json](ses/ses-plan.json): ses ayarları ve boşluk kuralları.
  - `ses/metin/`: parça metinleri (s1a ... s8b). `.eski1`, `.eski2` dosyaları önceki çalıştırmaların yedekleri.

## Sonuç
- Parçalama: 8 sahne, 24 parça, 1188 kelime. Rakamlar yazıyla çevrildi, çözülemeyen yok. Tahmini süre 7:07 (dakikada 174 kelime, tahmin).
- Boşluk kuralı: sahne başı ve paragraf arası 0,4 sn, duraktan sonra 0,9 sn.
- Ses ayarı: ElevenLabs `eleven_v4`, stability 0,2, style 0,6, hız 1,1.
- Pozitif kontrolün yakaladığı sayıya dair kayıt yok.

## Görseller
Yok.

## Dosyalar
- [pozitif-kontrol.md](pozitif-kontrol.md)
- `ses/`: parça metinleri, rapor, plan.

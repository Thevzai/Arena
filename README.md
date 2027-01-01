# Arena

Tarayıcıda görselli hali: https://thevzai.github.io/Arena/

Bu repo, Thevz kanalının (Thevzai) yapay zeka araçlarını ve modellerini denediği testlerin ham kayıtları. Her klasör tek bir testtir: istem, çıktı, ölçüm ve bulunan sonuç yan yana durur.

Kanal yapay zeka ajanlarıyla her gün çalışır ve bunun ne kadar işe yaradığını ölçer. Arena, bu ölçümlerin açık hali. İki tür test var:

- **Model karşılaştırmaları:** Aynı istek iki modele verilir, çıktı gizli anahtarla puanlanır (GPT-6.3 Astra, Opus 5.5, Gemini 4 Neon ve diğerleri).
- **Üretim hattı testleri:** Videonun kapak, ses, sahne, render ve yayın adımları tek tek denenir. Hangi araç hızlı, hangisi bozuk, hangisi kurala uyuyor diye bakılır.

## Testler nasıl yapıldı

1. Aynı istem (prompt) dosyası her modele aynen verilir. İstemler klasörlerde durur.
2. Puanlama anahtarı (gizlenen şeyler, doğru cevaplar) modele verilmez. Anahtar dosyaları sadece puanlama için klasörde durur.
3. Test girdileri (örneğin gizli kusurlu video) kodla hazırlanır. Böylece her kusurun saniyesi bellidir.
4. Sonuçlar not dosyalarına yazılır. Not yoksa klasörün README'sinde "not yok" yazar.

Süreler ve puanlar notlardan alındı. Tahmin olan yerde "tahmin" yazar. Tarihler dosya tarihlerinden ve notlardan çıkarıldı, birkaç gün sapabilir.

## Testler

| Test | Ne denendi | Sonuç | Tarih |
|---|---|---|---|
| [ekip-kur](ekip-kur/) | 19. videodaki hazır metin: Claude Code kendi uzman ekibini kuruyor. | Hedefini yaz, kopyala. [Sayfayı aç](https://thevzai.github.io/Arena/ekip-kur/) | 2027-01-01 |
| [bos-klasor](bos-klasor/) | 17. videodaki üç dosyalık not klasörünün boş hali. | İndirilip doldurulur. [Sayfayı aç](https://thevzai.github.io/Arena/bos-klasor/) | 2026-12-28 |
| [swarm-akvaryum](swarm-akvaryum/) | Aynı Three.js akvaryum istemi: 30 Gemini Helium ajanı, 3 Gemini Carbon ajanına karşı (Antigravity swarm). | Kazanan Helium (elle deneme). Carbon 15:08'de kotaya takıldı. [Helium](https://thevzai.github.io/Arena/swarm-akvaryum/helium/) · [Carbon](https://thevzai.github.io/Arena/swarm-akvaryum/carbon/) | 2026-12-19 |
| [Miskin Sokak](miskin-sokak/) | Three.js ile tekir kedi oyunu. | Takım kurma, kovalamaca ve Kara Pati kapışması oynandı. [Oyunu aç](https://thevzai.github.io/Arena/miskin-sokak/) | 2026-12-13 |
| [biyoluminesans](biyoluminesans/) | Codex ile biyolüminesans denizanaları Three.js sahnesi (tek dosya HTML, iki ekran kaydı, kaynak zip). | Sahne hatasız çiziliyor. Puan notu yok. | 2026-12-12 |
| [opus-55-vs-56](opus-55-vs-56/) | Three.js için iki istem: "Bir Fikrin Doğuşu" ve "Bir Şehrin Bir Günü". | Klasörde yalnız Opus 5.5 çıktıları var. Karşılaştırma notu yok. | 2026-12-12 |
| [opus-calisma](opus-calisma/) | Opus 5.5'e Blender'da dala asılı maymun görevi. | Tek render ve .blend üretildi. Astra'nın çıktısıyla yan yana bakılabilir. | 2026-12-12 |
| [notrino](notrino/) | "Nötrino: hayalet parçacık" Three.js sahnesi (GPT-6.3 Astra çıktısı). | Bilimsel doğrulukta Astra 7,5 / 8, Opus 5.5 8,5. Video 333 MB, GIF önizleme ve indirme bağlantısı var. | 2026-12-11 |
| [astra-calisma](astra-calisma/) | GPT-6.3 Astra'ya 5 görev: kanal analizi, 15 dakikalık video sınavı, müzik, Blender, ses dinleme. | Video sınavında 11 gizli şeyin 11'ini buldu (18,5 / 18,5). Ses sınavında 10 / 10,5. | 2026-12-11 |
| [gpt63-test5-muzik](gpt63-test5-muzik/) | Gemini 4 Neon'a müziği dinletip bölüm listesi istemek. | Bölüm sınırları ölçüme yakın, birkaç saniye erken. Tempo 135 tahmin, ölçüm 129. | 2026-12-11 |
| [gpt63-vs-opus55](gpt63-vs-opus55/) | GPT-6.3 Astra ile Opus 5.5 için ortak test seti ve gizli puan anahtarları. | Nötrino sahnesinde Astra 7,5 / 8, Opus 5.5 8,5 (7,5 + 1 bonus). | 2026-12-11 |
| [paralel-render-2026-12-10](paralel-render-2026-12-10/) | İki sahneyi aynı anda render etmek hızlı mı? | Ayrı geçici klasörle paralel 206 sn, sıralı 308 sn. Ayarsız paralel 303 sn, kazanç yok. | 2026-12-10 |
| [render-hizlandirma-2026-12-10](render-hizlandirma-2026-12-10/) | Ön kontrol, değişmeyen sahneyi atlama ve render kuyruğu. | Kuyruk çalıştı. Eksik font bulunan sahne render edilmeden durduruldu. | 2026-12-10 |
| [ses-lufs-ornek](ses-lufs-ornek/) | Ses işleme zincirinin eski ve yeni halinin üç örneği. | Üç ses dosyası var, yazılı sonuç yok. | 2026-12-10 |
| [test-20x-kapak](test-20x-kapak/) | "Aynı oyunu 20 kez yeniledim" videosu için 7 kapak adayı. | 7 aday üretildi, her adayın sorunu raporda yazılı. Seçim notu yok. | 2026-12-10 |
| [model-turnuvasi](model-turnuvasi/) | Codex 6.2, Gemini 4 Neon ve Opus arasında kör hakemli turnuva: araç, Godot, 3D, video izleme, gemi sahnesi. | Doğrulukta çoğu tur eşit (%100). 3D'de Codex 52 / Neon 37, gemide Neon 37 / Codex 32, Godot'ta Neon (öznel). | 2026-12-07 ve 08 |
| [07-ayni-istek](07-ayni-istek/) | Aynı sahne istemi, bir kez stil dosyasız, bir kez stil dosyalı. | Stil dosyasız çıktı koyu neon görünüme gitti. Stil dosyalı çıktı krem kağıt stiline uydu. | 2026-12 |
| [kapak-test](kapak-test/) | Kapak hattının çıktıları ve çerçeveli / çerçevesiz karşılaştırma. | Çerçeve işaretleri sonraki testte "yasak" kurala girdi. | 2026-11-29 |
| [sahne-hatti-test](sahne-hatti-test/) | Sahne yazma işini ortak brifle çalışanlara dağıtma. | Sahneler kuruldu. Brif ve sayaç dosyaları var, kalite notu yok. | 2026-11-29 |
| [senaryo-test](senaryo-test/) | Senaryo kontrol betiği ve metni ses parçalarına bölme. | 8 sahne, 24 parça, 1188 kelime, tahmini 7:07. | 2026-11-29 |
| [r1-render](r1-render/) | Eski render hattından `hyperframes render` komutuna geçiş. | İki sahnede 5,4 kat ve 3,2 kat hızlanma. Görüntü aynı. | 2026-11-28 |
| [three-domino-06](three-domino-06/) | Aynı domino sahnesi 2D canvas ve Three.js ile. | İkisi de benzer görüntü verdi. GPU ve yazılım çizimi piksel olarak aynı. | 2026-11-28 |
| [3d-neon-model](3d-neon-model/) | Gemini 4 Neon'dan videonun önüne konacak saydam 3D model (sütun ve kristal). | Model HTML olarak üretildi, videoya saydam katman olarak yerleşti. Puan notu yok. | 2026-11-27 |
| [neon-bench](neon-bench/) | Gemini 4 Neon için 4 testlik ölçüm seti ve 3 kademeli iş testi. | Kod, Türkçe ve hata bulmada Opus 4.6 ile yakın. Aramada 35 / 35 çağrıyı buldu. | 2026-11-20 |

## Öne çıkan testler

### Aynı istek, stil dosyası var mı yok mu
Aynı 8 saniyelik sahne istemi iki kez verildi. İkinci seferde kısa bir stil dosyası eklendi (krem kağıt, tek mor, parlama yasak). Üstte stil dosyasız, altta stil dosyalı sonuç. Stil dosyası görünümü tamamen değiştirdi. [Ayrıntı](07-ayni-istek/).

[![Stil dosyasız ve stil dosyalı çıktı](07-ayni-istek/onizleme/pafta-AB.jpg)](07-ayni-istek/)

### Yedi kapak adayı
"Aynı mobil oyunu 20 kez yeniden yaptım" videosu için yedi kapak yazısız üretildi, yazı sonradan kodla eklendi. Her aday için parmak sayısı, kesik saç ve yasak renk kontrol edilip rapora yazıldı. Sağ altta kanalın yayındaki kapakları. [Ayrıntı](test-20x-kapak/).

[![Yedi kapak adayı](test-20x-kapak/onizleme/yedi-aday.jpg)](test-20x-kapak/)

### GPT-6.3 Astra: 15 dakikalık gizli kusur sınavı
Bir uzay istasyonu videosuna 11 gizli şey eklendi: sarı kareler, beyaz parlama, aynalama, fısıltı, bip. Astra hepsini en fazla 2 saniye sapmayla buldu. Resimde dört gizli an: sarı kare, beyaz parlama, kırmızı kare, "SAAT 3" yazısı. [Ayrıntı](astra-calisma/).

[![Gizli kareler](astra-calisma/onizleme/test4-gizli-kareler.jpg)](astra-calisma/test4-video/video.mp4)

### Blender: dala asılı maymun
Aynı istem iki modele verildi. Önce GPT-6.3 Astra, sonra Opus 5.5 çıktısı. Puan notu yok, görsel olarak karşılaştırılabilir. [Astra klasörü](astra-calisma/), [Opus klasörü](opus-calisma/).

[![Astra maymun](astra-calisma/onizleme/test6-astra-dalda-v2.jpg)](astra-calisma/test6-blender/)

[![Opus maymun](opus-calisma/onizleme/test6-opus-maymun.jpg)](opus-calisma/test6-blender/)

### Domino: canvas mı Three.js mi
Aynı 6 saniyelik domino sahnesi iki yöntemle çizildi. Üstte 2D canvas, altta Three.js. Render süreleri benzer (15-21 sn). [Ayrıntı](three-domino-06/).

[![Canvas ve Three.js domino](three-domino-06/onizleme/karsilastirma.jpg)](three-domino-06/)

### İki render aynı anda
İki sahneyi aynı anda render etmek, ayrı geçici klasör verilmedikçe hızlanma getirmedi. [Ayrıntı](paralel-render-2026-12-10/).

[![Paralel render sahnesi](paralel-render-2026-12-10/onizleme/s9-kare.jpg)](paralel-render-2026-12-10/hf-s9/out/naif-s9.mp4)

## Repoda olmayanlar

Bazı dosyalar bilerek repoya konmadı:

- **Üçüncü taraf kesitler ve stok video:** Başkasının hesabından alınan örnek klipler ve telifli stok görüntüler telif nedeniyle çıkarıldı.
- **Fontlar:** Lisans nedeniyle yok. Sahne HTML'leri fontları yerel klasörden bekler. Bu repoda yeniden render etmek için kendi fontunu koymak gerekir.
- **Önbellek ve ara kareler:** İndirme önbelleği, geçici render kareleri ve benzeri ara dosyalar yok.
- **Kanalın kendi YouTube videolarının kopyaları:** Videolar YouTube'da zaten yayında.
- **Büyük videolar:** Gece Çiçeği müzik videosu (869 MB, [astra-calisma](astra-calisma/)) ve Nötrino sahne videosu (333 MB, [notrino](notrino/)) repoda yok. İkisi [Releases sayfasında](https://github.com/Thevzai/Arena/releases/tag/v1), her klasörde GIF önizleme ve indirme bağlantısı var.

Videolar GitHub sayfasında oynamaz. Bu yüzden videolu testlerde bir kare gösterilir. Karenin üstüne tıklayınca video dosyası açılır (indirmek gerekebilir).

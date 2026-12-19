# Swarm akvaryum · 30 Helium, 3 Carbon'a karşı

[**Helium akvaryumunu aç (30 ajan, kazanan)**](https://thevzai.github.io/Arena/swarm-akvaryum/helium/) · [**Carbon akvaryumunu aç (3 ajan)**](https://thevzai.github.io/Arena/swarm-akvaryum/carbon/)

| 30 Helium | 3 Carbon |
|---|---|
| [![Helium akvaryumu](onizleme/helium.jpg)](https://thevzai.github.io/Arena/swarm-akvaryum/helium/) | [![Carbon akvaryumu](onizleme/carbon.jpg)](https://thevzai.github.io/Arena/swarm-akvaryum/carbon/) |

Aynı akvaryum işi Antigravity'nin swarm özelliğiyle iki Gemini takımına verildi. Bir tarafta en ucuz plandaki Helium modelinden 30 worker, öbür tarafta yalnız en üst planda olan Carbon modelinden 3 worker. İstem kelimesi kelimesine aynı, tek fark worker sayısı. Boş klasör, 60 dakika sınırı, koda elle dokunmak yok; takılırsa yalnız "devam et" yazıldı.

## Kontroller

Fareyle sürükle: kamerayı döndür. Tekerlek: yaklaş. Akvaryuma tıkla: yem at.
WebGL destekli güncel bir tarayıcı gerekir; Three.js CDN'den yüklenir. İlk açılış birkaç saniye sürebilir.

## Sonuç

| | 30 Helium | 3 Carbon |
|---|---|---|
| Süre | 44 dk 17 sn | 40 dk 28 sn etkin (35 dk kota beklemesi hariç) |
| Kota | Koşu ortasında hesap değişti, tek sayı yok | 15:08'de 5 saatlik kota bitti, 15:43'te ikinci hesapla devam edildi |
| Müdahale | 14:40'ta "uygun bir yerde bitir" mesajı | 15:02'de efor medium mesajı, 1 "devam et" + 2 mesaj |
| Seçilen | Kazanan | |

Kazanan Thevzai'nin kendi elle denemesiyle seçildi, model puanı kullanılmadı. Helium'da çeşitlilik ve dokular daha iyi: yosun, kaya, akvaryumun dışında zemin, yem yukarıdan düşüyor. Carbon'da balık gözlerinin arkası boş kalmış ve yem farenin olduğu yerde beliriyor.

Helium'un 30 worker'ı işi parçalara böldü: kaya, yosun, dört balık türü ayrı worker'larda, birleştirme ve denetim ayrı worker'larda. Parçalar tek `index.html` içinde birleşti.

## İstem

> /swarm Tam olarak N worker kullan. Tek bir index.html içinde Three.js ile tarayıcıda çalışan, gerçekçi görünümlü bir akvaryum yap. İçinde olsun: en az 3 tür ve toplam en az 100 balık, sürü halinde yüzsün (ayrılma, hizalanma, birleşme; balıklar birbirine ve camlara çarpmasın); kum zemin, kayalar ve dalgalanan yosunlar; yükselen kabarcıklar; yüzeyden süzülen ışık huzmeleri ve zeminde su ışığı deseni (caustics); fareyle kamerayı döndürme ve yaklaştırma; tıklanan yere yem düşsün, balıklar oraya yönelsin. Harici model ya da doku dosyası indirme yok, her şey kodla üretilsin (Three.js CDN'den yüklenebilir). 1920x1080'de akıcı çalışsın (hedef 60 fps), tarayıcıda hatasız açılsın. Bitince neyi yapıp neyi yapamadığını listele.

N: Helium'da 30, Carbon'da 3. Modeller: gemini-helium-high ve gemini-4-carbon-high, Antigravity CLI. Tarih: 19 Aralık 2026. Dosyalar modellerin yazdığı gibi, değiştirilmedi.

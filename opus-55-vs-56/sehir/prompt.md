# Görev: "Bir Şehrin Bir Günü": 30 saniyelik prosedürel minyatür şehir (Three.js)

Tek bir HTML dosyası yaz. Tarayıcıda açılınca, havada asılı duran bir ada üzerinde minyatür (tilt-shift hissi veren) bir şehir göstersin. Şehirde 30 saniyede bir tam gün geçsin: şafak, öğle, gün batımı ve gece. Şehir tamamen kodla, prosedürel olarak üretilecek. Her "Yeniden oluştur" tıklamasında başka bir şehir çıkacak.

Neyin yaşayacağına sen karar ver. Örnek olarak trafik, yayalar, trenler, deniz ya da nehir, kuşlar, bulutlar, vinçler, pencerelerde tek tek yanan ışıklar, sokak lambaları, yağmur, havai fişek sayılabilir. Sadece kutu binalar dizip bırakma. Bu şehrin bir karakteri ve küçük sürprizleri olsun. İzleyen kişi yakınlaştırıp detaylara bakmak istesin.

## Ölçüt
Bu sahne başka bir modelin aynı görevdeki çıktısıyla yan yana gösterilecek ve izleyiciler de oynayacak. Puanlama:
1. **Yaratıcılık ve karakter (%30):** Şehrin kimliği, mimari çeşitlilik, beklenmedik detaylar.
2. **Görsel kalite (%30):** Işık ve gölge, gün içindeki renk geçişleri, gece ışıklandırması, malzeme ve kompozisyon. Her saat dilimi ekran görüntüsü olarak güzel durmalı.
3. **Canlılık (%25):** Hareket eden şeylerin inandırıcılığı ve çeşitliliği, gün ile gecenin davranış farkı (ör. gece trafik azalır, ışıklar yanar).
4. **Etkileşim ve teknik ustalık (%15):** Kontrollerin işe yaraması, akıcı performans, hatasız çalışma, temiz kod.

## Teknik kurallar (zorunlu)
- **Tek dosya:** `index.html`. Harici model, doku, görsel, ses ya da font dosyası yok. Her şey prosedürel üretilecek.
- **Three.js r184**, import map ile:
  ```html
  <script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.184.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.184.0/examples/jsm/"}}</script>
  ```
  `three/addons` (OrbitControls, lil-gui, postprocessing vb.) serbest. Başka kütüphane yok.
- **Deterministik:** Tohumlu bir PRNG kullan, `Math.random()` yok. Aynı tohum ve aynı `t` her seferinde birebir aynı kareyi vermeli. Hareketler yalnız `t` (saniye) ve tohumun fonksiyonu olsun. Simülasyon gerekiyorsa analitik formül ya da sabit adımla yeniden hesaplama kullan.
- **Video yakalama modu:** `window.renderAt(t)` fonksiyonunu dışa aç. Bu fonksiyon sahneyi `t` anına (0–30) getirip tek kare çizsin. URL'de `?t=12.5` varsa arayüz ve kontroller hiç oluşmasın, yalnız o kare çizilsin. `?seed=123` tohumu belirlesin. Bu modda kamera, gün boyunca şehrin etrafında yavaşça dönen sinematik bir yol izlesin.
- **Etkileşimli mod (`?t=` yoksa):**
  - Gerçek zamanlı oynasın ve 30 saniyede bir döngüye girsin.
  - Fare ya da dokunmayla döndürme ve yakınlaştırma (OrbitControls). Kullanıcı sürükleyince sinematik kamera dursun. Bir buton kamerayı sinematik akışa geri döndürsün.
  - lil-gui paneli, etiketler Türkçe: Yeniden oluştur (yeni tohum), tohum alanı, şehir büyüklüğü, bina yoğunluğu, araç ve yaya sayısı, gün hızı, Oynat/Duraklat, günün saati kaydırıcısı, gölgeler açık/kapalı. Kendi seçtiğin 2-3 kontrol daha ekleyebilirsin (ör. hava durumu).
  - Sol alt köşede küçük ve soluk bir yazı: "Sahne: <senin model adın>".
- **Ekran:** Pencereyi kaplasın, telefonda da çalışsın. Video modunda 1920×1080'de net olsun.
- **Performans:** Orta seviye bir ekran kartında (RTX 4060) 1080p'de en az 60 fps, varsayılan ayarlarda. Tekrar eden nesneler için InstancedMesh kullan. Yeniden oluşturma 1 saniyeden kısa sürsün ve eski geometriler serbest bırakılsın.
- Konsolda hata ya da uyarı olmasın.

## Çıktı
- Önce en çok 6 satırla anlat: şehrin karakteri ne, gün boyunca neler değişiyor, hangi sürprizler var?
- Sonra `index.html` dosyasının **tamamını** tek bir kod bloğunda ver. Kısaltma, "..." ya da "buraya ekle" yok. Dosya kopyalanıp açıldığında çalışmalı.

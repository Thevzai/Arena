# Görev: "Bir Fikrin Doğuşu" — 20 saniyelik sinematik Three.js sahnesi

Tek bir HTML dosyası yaz. Bu dosya tarayıcıda açılınca 20 saniyelik, kendi kendine oynayan, sinematik bir 3D kısa film göstersin. Konu: **bir fikrin doğuşu**. Bu konuyu nasıl yorumlayacağın tamamen sana kalmış. Bir kıvılcım, bir tohum, bir nöron, bir yıldız, soyut bir form ya da benim hiç aklıma gelmeyecek bir şey olabilir. Klişeden kaçın. İzleyen kişi ilk 2 saniyede "bu ne?" diye merak etsin, son saniyede "vay" desin.

## Ölçüt
Bu sahne başka bir modelin aynı görevdeki çıktısıyla yan yana gösterilecek. Puanlama şöyle:
1. **Yaratıcı fikir (%35):** Konuyu özgün ve akılda kalan bir görsel metafora çevirmek.
2. **Görsel kalite (%30):** Işık, renk, malzeme, kompozisyon, derinlik. Ekran görüntüsü alınsa poster olacak kadar güzel olmalı.
3. **Hareket ve anlatı (%25):** Başı, gelişmesi ve doruğu olan bir akış. Kamera hareketi bilinçli olmalı. Zamanlama ve easing akıcı olmalı.
4. **Teknik ustalık (%10):** Temiz kod, sağlam performans, hatasız çalışma.

## Teknik kurallar (zorunlu)
- **Tek dosya:** `index.html`. Harici model, doku, görsel, ses ya da font dosyası yok. Her şey prosedürel üretilecek: geometri, shader, gürültü, parçacık.
- **Three.js r184**, import map ile:
  ```html
  <script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.184.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.184.0/examples/jsm/"}}</script>
  ```
  `three/addons` (EffectComposer, bloom vb.) serbest. Başka kütüphane yok.
- **Çözünürlük:** Tuval 1920×1080 oranında (16:9), pencereye sığacak. Kenarlarda siyah bant olabilir.
- **Süre:** Tam 20 saniye. Sonra son karede donsun, döngüye girmesin.
- **Deterministik zaman:** Sahnedeki her şey yalnız `t` (saniye, 0–20) değerinin fonksiyonu olsun. `Math.random()` yok, tohumlu bir PRNG kullan. Global olarak `window.renderAt(t)` fonksiyonunu dışa aç. Bu fonksiyon sahneyi tam o ana getirip tek kare çizsin. Kareler video için tek tek yakalanacak. Aynı `t` değeri her seferinde birebir aynı kareyi vermeli. Simülasyon gerekiyorsa sabit adımla `t`'ye kadar yeniden hesapla ya da analitik formül kullan.
- **Normal oynatma:** `?t=` parametresi yoksa `requestAnimationFrame` ile gerçek zamanlı oynasın. `?t=7.5` verilirse yalnız o kareyi çizip dursun.
- **Performans:** Orta seviye bir ekran kartında (RTX 4060) 1080p'de en az 60 fps.
- **Arayüz yok:** Buton, yazı, logo, filigran yok. Sahne kendi başına anlatsın. İstersen tek bir kısa başlığı sahnenin içine 3D/prosedürel olarak yerleştirebilirsin. Bu isteğe bağlı.
- Konsolda hata ya da uyarı olmasın.

## Çıktı
- Önce en çok 5 satırla fikrini anlat: metafor ne, 20 saniye hangi bölümlere ayrılıyor (ör. 0–4 s ..., 4–12 s ...)?
- Sonra `index.html` dosyasının **tamamını** tek bir kod bloğunda ver. Kısaltma, "..." ya da "buraya ekle" yok. Dosya kopyalanıp açıldığında çalışmalı.

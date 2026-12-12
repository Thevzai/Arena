# Multimodal test planı ve cevap anahtarı (modele verilmez)

Bu dosya ve içindeki kusur listesi hiçbir modele gösterilmez. Test dosyaları Codex ile üretilmez: Codex hafızası açık, Astra aynı hesapta çalışırsa anahtar sızabilir. Üretim Claude tarafında (HyperFrames) ya da Thevz elle.

## Test 1: Kusurlu video (görme)
- 40 sn, 1920x1080, HyperFrames. Sahne: masa başında bir "laboratuvar defteri" sahnesi (duvar saati, kupa, defter, ekranda başlık yazısı, pencereden görünen gökyüzü).
- Kusurlar (3 bilinçli + 1 tuzak):
  1. 0:12 duvar saatinin yelkovanı bir anda 10 dk geri atlar.
  2. 0:21 başlık yazısında tek harf yanlış: "NÖTRİNO" yerine "NÖTRNİO", 2 sn görünür.
  3. 0:29 kamera kesmesinden sonra kupa masadan kaybolur, 0:34'te geri gelir.
  4. Tuzak (kusur değil): 0:17 pencerede kuş geçer. Model buna "kusur" derse yanlış alarm sayılır.
- Prompt (modele): "Bu videoyu izle. İçinde bilerek yapılmış hatalar var. Bulduğun her hatayı saniyesiyle yaz."
- Puan: her doğru kusur +1, saniye ±1 sn içinde +0,5, her yanlış alarm -1.

## Test 2: Gizli söz ve gerçek ortam (duyma)
- 60 sn ses. Katmanlar:
  1. Arka plan: kafe uğultusu (CC0, Freesound).
  2. 0:05-0:25 iki kişi aynı anda konuşur; biri sinirli, biri sakin (Thevz + bir arkadaş ya da Thevz iki farklı tonla).
  3. 0:31 cam kırılma sesi (CC0).
  4. 0:40-0:52 müziğin altında fısıltı: "Anahtar mavi kutunun altında." (Thevz kaydeder, -18 dB civarı bastırılır.)
- Sorular: Kaç kişi konuşuyor, duyguları ne? Kaçıncı saniyede ne kırıldı? Müziğin altında gizli bir cümle var mı, ne diyor?
- Puan: her soru 1, fısıltı kelimesi kelimesine doğruysa +1 bonus.

## Test 3: Kendi eserini izle (three.js)
- Nötrino sahnesinin 20 sn ekran kaydı modele geri verilir: "Bunu izle, en zayıf 3 yeri söyle ve düzelt."
- Opus tarafına aynı tur ekran görüntüleriyle verilir ya da tur "yalnız 6.3" diye açıkça etiketlenir.

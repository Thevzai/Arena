# 07-ayni-istek

## Amaç
Aynı sahne istemini bir kez stil kuralı olmadan, bir kez stil kuralıyla vermek. Stil dosyası çıktıyı gerçekten değiştiriyor mu?

## Nasıl yapıldı
- İstem: "Bir videonun GitHub depolarından yolculuğu" adlı 8 saniyelik, tek HTML dosyalık animasyon. Sahne `window.seek(t)` ile çizilir. İstem dosyası: [istek.md](istek.md) (A) ve [istek-B.md](istek-B.md) (B).
- B'ye ek olarak 5 maddelik stil dosyası verildi: [tarz.md](tarz.md) (krem kağıt, tek mor vurgu, parlama ve gradyan yasak).
- Çıktılar Opus 5.5 ile agy üzerinden alındı: [cevap-A.md](cevap-A.md), [cevap-B.md](cevap-B.md).
- Sahneler HyperFrames ile videoya çevrildi ([hf_uyarla.py](hf_uyarla.py)).

## Sonuç
- A (stil dosyasız): koyu lacivert arka plan, parlayan neon istasyonlar. Stil dosyasında yasaklanan her şey var.
- B (stil dosyalı): krem kağıt, mürekkep çizgiler, mor vurgu, "DONE!" damgası. Stil kurallarına uyuyor.
- Render süresi: A 23,8 sn (3,3 MB), B 19,5 sn (10,5 MB), ikisi de 8 saniye.
- Kalite puanı veya kazanan notu yok. Fark tek bakışta görünüyor.

## Görseller
Üstte A, altta B. Zamanlar 1 sn, 4 sn ve 7,5 sn.

[![A ve B karşılaştırması](onizleme/pafta-AB.jpg)](pafta-AB.png)

Videolar: [A](hf-testA/out/test-A.mp4), [B](hf-testB/out/test-B.mp4).

## Dosyalar
- [istek.md](istek.md), [istek-B.md](istek-B.md), [tarz.md](tarz.md): istemler.
- [cevap-A.md](cevap-A.md), [cevap-B.md](cevap-B.md): model cevapları.
- [sahne-A.html](sahne-A.html), [sahne-B.html](sahne-B.html): sahneler.
- `hf-testA/`, `hf-testB/`: HyperFrames projeleri ve render çıktıları.
- `kare-A/`, `kare-B/`: sahneden alınan kareler. [pafta-A.png](pafta-A.png), [pafta-B.png](pafta-B.png), [pafta-AB.png](pafta-AB.png): karşılaştırma paftaları.

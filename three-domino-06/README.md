# three-domino-06

## Amaç
Videonun domino sahnesini iki yöntemle yapmak ve karşılaştırmak: 2D canvas ve Three.js. Ayrıca Three.js sahnesinin GPU ile ve yazılımla çizildiğinde aynı kareyi verip vermediğini ölçmek.

## Nasıl yapıldı
- Sahne: GPT-3'ten Opus 5.6'ya doğru büyüyen domino taşları, sırayla devriliyor, 6 saniye, 1920x1080.
- `canvas/`: 2D canvas sürümü. `three/`: Three.js sürümü ([domino.mjs](three/domino.mjs), [referans.mjs](three/referans.mjs)). İkisi de `seek(t)` ile kare kare çizilir ve HyperFrames ile render edilir.
- [denetle.mjs](denetle.mjs): Three.js sahnesini hem GPU (RTX 4060) hem yazılım (SwiftShader) modunda açıp seçili karelerde aynı karenin tekrar ve taze çiziminin aynı çıkıp çıkmadığını, köşenin saydam kalıp kalmadığını denetler.
- "Tek işçi" ve normal render süreleri günlüklerde.

## Sonuç
- İki yöntem görsel olarak yakın. Canvas sürümünde kalın kontur ve düz gri kenar, Three.js sürümünde ince kontur ve taralı kenar var.
- Render süreleri (6 sn sahne): canvas 14,5-18,2 sn (1,6 MB), Three.js 15,0-20,8 sn (3,2 MB).
- Denetim ([hardware/rapor.json](three/out/hardware/rapor.json), [software/rapor.json](three/out/software/rapor.json)): 4 karede (15, 63, 126, 177) hem GPU hem yazılımda tekrar ve taze çizim eşleşti, köşe saydam. GPU ve yazılım arasında opak piksel sayısı birkaç yüz piksel farklı (ör. kare 15: 276.449 ve 275.514), yani birebir aynı değil, yakın.
- Hangisinin seçildiğine dair not yok.

## Görseller
Üstte canvas, altta Three.js, 4 zaman (başlangıç, devrilme başlangıcı, orta, son):

[![Canvas ve Three.js](onizleme/karsilastirma.jpg)](three/out/domino.mp4)

4. saniyede yan yana (solda canvas, sağda Three.js). Videolar: [canvas](canvas/out/domino.mp4), [three](three/out/domino.mp4).

[![Yan yana](onizleme/canvas-uc-boyut.jpg)](canvas/out/domino.mp4)

## Dosyalar
- `canvas/`, `three/`: iki sürümün kaynağı ve çıktıları (`out/`).
- [denetle.mjs](denetle.mjs): GPU ve yazılım denetimi.
- [karsilastirma.png](karsilastirma.png), [saydamlik.png](saydamlik.png): karşılaştırma ve saydamlık resimleri.

# opus-calisma

## Amaç
Astra'ya verilen Blender testini (dala asılı maymun) aynı istemle Opus 5.5'e vermek.

## Nasıl yapıldı
- İstem: [_baslat/test6.txt](_baslat/test6.txt) (Astra'nın istemiyle aynı, bkz. [../astra-calisma/](../astra-calisma/)). Blender'ı betikle arka planda çalıştırma izni ve "dışarıdan hazır model, doku, HDRI yok" kuralı var.
- Çıktılar: [monkey_tree.py](test6-blender/monkey_tree.py) (sahne betiği), [maymun_agac.blend](test6-blender/maymun_agac.blend) ve [maymun_agac_render.png](test6-blender/maymun_agac_render.png) (1920x1080 render).

## Sonuç
Tek render alındı: uzun dallı bir ağaç, dalda iki kolla asılı tüylü bir maymun, akşam gökyüzü ve tepeler. Puan veya kalite notu yok. Astra'nın sürümüyle yan yana bakılabilir.

## Görseller
[![Opus 5.5 maymun](onizleme/test6-opus-maymun.jpg)](test6-blender/maymun_agac_render.png)

## Dosyalar
- `_baslat/`: istem ve başlatma betiği.
- `test6-blender/`: betik, .blend ve render.

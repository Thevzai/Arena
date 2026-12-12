"""3D model karelerine maskot dokusu verir: ince halftone nokta + kagit greni (2026-11-27).

Kullanim: python -I ince_nokta_model.py GIRIS_KLASORU CIKIS_KLASORU
- Giris: model.html'den alinan saydam (RGBA) kareler. Cikis: ayni adla RGBA kareler.
- Nokta izgarasi ekran pikseline sabit (45 derece, hucre 3,2 px = maskotun nokta-4'u): model donse de desen kaymaz.
- Golge: duz tonun ustune, konturlara yakin yerler daha koyu (el cizimi tarama hissi) + sabit hafif leke.
- Kontur (koyu murekkep) ve yari saydam temas golgesi noktalanmaz.
"""
import sys
from pathlib import Path
import numpy as np
import cv2
from PIL import Image

GIR, CIK = Path(sys.argv[1]), Path(sys.argv[2])
CIK.mkdir(parents=True, exist_ok=True)
kareler = sorted(GIR.glob("*.png"))
CELL = 3.2

H, W = 1080, 1920
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
ang = np.deg2rad(45.0)
u = (xx * np.cos(ang) + yy * np.sin(ang)) / CELL
v = (-xx * np.sin(ang) + yy * np.cos(ang)) / CELL
DIST = np.sqrt((u - np.round(u)) ** 2 + (v - np.round(v)) ** 2)  # 0 merkez .. ~0.7 kose

rng = np.random.default_rng(27)  # tohumlu: her karede ayni doku
leke = cv2.GaussianBlur(rng.random((H, W), dtype=np.float32), (0, 0), 18)
leke = (leke - leke.mean()) / (leke.std() + 1e-6)          # yumusak lekeler
gren = cv2.GaussianBlur(rng.random((H, W), dtype=np.float32), (0, 0), 0.8)
gren = (gren - gren.mean()) / (gren.std() + 1e-6)          # ince kagit greni

for f in kareler:
    rgba = np.asarray(Image.open(f).convert("RGBA")).astype(np.float32)
    rgb, a = rgba[..., :3], rgba[..., 3]
    R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    L = 0.299 * R + 0.587 * G + 0.114 * B
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1)
    opak = a > 200
    ink = opak & (L < 55)
    renkli = opak & ~ink & (sat > 0.3)          # kristal, halka
    mermer = opak & ~ink & ~renkli

    # tonun kendisi: acik ton az, koyu ton cok nokta
    s = np.zeros_like(L)
    s[mermer] = np.clip((214 - L[mermer]) / 100, 0, 1) * 0.6
    s[renkli] = np.clip((120 - L[renkli]) / 110, 0, 1) * 0.45 + 0.02
    # konturlara yakin yerler koyulasir (tarama hissi), sabit leke hafif oynatir
    yakin = cv2.GaussianBlur(ink.astype(np.float32), (0, 0), 4.0)
    s = np.clip(s + 0.4 * yakin + 0.04 * leke, 0, 0.8)

    # nokta: yaricap golgeyle buyur
    nokta = (DIST < 0.62 * np.sqrt(s)) & (mermer | renkli)
    out = rgb.copy()
    koyu_m = np.array([88, 86, 92], np.float32)
    out[nokta & mermer] = koyu_m
    out[nokta & renkli] = rgb[nokta & renkli] * 0.55
    # kagit greni: tum opak alanda hafif
    out = out * (1 + 0.045 * gren[..., None] * (a[..., None] > 0))
    res = np.dstack([np.clip(out, 0, 255), a]).astype(np.uint8)
    Image.fromarray(res, "RGBA").save(CIK / f.name)
print("islendi", len(kareler))

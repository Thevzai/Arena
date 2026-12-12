"""Alan 11 puanlayıcı sarmalı (08 kopyası) (Thevzai, 2026-12-07). Gizli.
  python -I puanla.py <cozum-klasoru> [--kare KLASOR]
cozum\\index.html'i gemi_test.js ile (Playwright + Edge, SwiftShader WebGL) test eder, JSON basar.
Kör klasörden geliyorsa (arena\\kor\\turN\\alan\\HARF) kareler arena\\video\\turN-alan-HARF altına yazılır.
"""
import json
import os
import subprocess
import sys

BURASI = os.path.dirname(os.path.abspath(__file__))
PW = r"C:\Users\kullanici\AppData\Local\npm-cache\_npx\8399c221d38f6d1b\node_modules"  # MCP Playwright paketi (kurulum yok)
ARENA = os.path.dirname(os.path.dirname(os.path.dirname(BURASI)))
TOPLAM = 12


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    cozum = os.path.abspath(sys.argv[1])
    kare = None
    if "--kare" in sys.argv:
        kare = os.path.abspath(sys.argv[sys.argv.index("--kare") + 1])
    else:
        parca = cozum.split(os.sep)
        if "kor" in parca:
            i = parca.index("kor")
            kare = os.path.join(ARENA, "video", "-".join(parca[i + 1:]))
    if not os.path.isfile(os.path.join(cozum, "index.html")):
        print(json.dumps({"gecen": 0, "toplam": TOPLAM, "oran": 0.0, "not_": "index.html yok"}, ensure_ascii=False)); return
    arg = ["node", os.path.join(BURASI, "gemi_test.js"), PW, cozum] + ([kare] if kare else [])
    try:
        r = subprocess.run(arg, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=900)
        s = json.loads(r.stdout)
    except subprocess.TimeoutExpired:
        s = {"gecen": 0, "toplam": TOPLAM, "oran": 0.0, "not_": "test 900 sn'de bitmedi"}
    except json.JSONDecodeError:
        s = {"gecen": 0, "toplam": TOPLAM, "oran": 0.0, "not_": (r.stdout + r.stderr)[-600:]}
    if kare and os.path.isdir(kare):
        s["kareler"] = kare
    print(json.dumps(s, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

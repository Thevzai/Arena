"""Alan 2 puanlayıcı sarmalı (Thevzai, 2026-12-07). Gizli.
  python -I puanla.py <cozum-klasoru> [--video KLASOR]
cozum\\oyun.html'i oyun_test.js ile (Playwright + Edge) test eder, JSON basar. Video verilmezse cozum yanında 'video' klasörü yok;
sonuc.py çağrısında video arena\\video\\<kor-yolu> altına alınır.
"""
import json
import os
import subprocess
import sys

BURASI = os.path.dirname(os.path.abspath(__file__))
PW = r"C:\Users\kullanici\AppData\Local\npm-cache\_npx\8399c221d38f6d1b\node_modules"  # MCP Playwright'ın indirdiği paket (kurulum yok)
ARENA = os.path.dirname(os.path.dirname(os.path.dirname(BURASI)))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    cozum = os.path.abspath(sys.argv[1])
    video = None
    if "--video" in sys.argv:
        video = os.path.abspath(sys.argv[sys.argv.index("--video") + 1])
    else:  # kör klasörden geliyorsa (arena\kor\turN\alan\HARF) videoyu arena\video\turN-alan-HARF altına koy
        parca = cozum.split(os.sep)
        if "kor" in parca:
            i = parca.index("kor")
            video = os.path.join(ARENA, "video", "-".join(parca[i + 1:]))
    oyun = os.path.join(cozum, "oyun.html")
    if not os.path.isfile(oyun):
        print(json.dumps({"gecen": 0, "toplam": 11, "oran": 0.0, "not_": "oyun.html yok"}, ensure_ascii=False)); return
    if not os.path.isdir(PW):
        print(json.dumps({"gecen": 0, "toplam": 11, "oran": 0.0, "not_": f"Playwright paketi yok: {PW}"}, ensure_ascii=False)); return
    arg = ["node", os.path.join(BURASI, "oyun_test.js"), PW, oyun] + ([video] if video else [])
    r = subprocess.run(arg, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600)
    try:
        s = json.loads(r.stdout)
    except json.JSONDecodeError:
        s = {"gecen": 0, "toplam": 11, "oran": 0.0, "not_": (r.stdout + r.stderr)[-600:]}
    if video and os.path.isdir(video):
        s["video"] = video
    print(json.dumps(s, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

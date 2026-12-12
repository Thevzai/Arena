"""Alan 7 puanlayıcı (Thevzai, 2026-12-07). Gizli.
  python -I puanla.py <cozum-klasoru>
Çözümü geçici klasöre kopyalar, arena_test.gd'yi ekler, Godot 4.7.2 headless çalıştırır, JSON basar.
t1 ayrıca Godot çıktısında SCRIPT ERROR / Parse Error varsa düşer.
"""
import json, os, re, shutil, subprocess, sys, tempfile

GODOT = r"C:\Users\kullanici\OneDrive\Desktop\Godot_v4.7.2-stable_win64.exe"
BURASI = os.path.dirname(os.path.abspath(__file__))
TOPLAM = 9


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    cozum = os.path.abspath(sys.argv[1])
    if not os.path.isfile(os.path.join(cozum, "project.godot")):
        print(json.dumps({"gecen": 0, "toplam": TOPLAM, "oran": 0.0, "not_": "project.godot yok"})); return
    gec = tempfile.mkdtemp(prefix="arena7_")
    proje = os.path.join(gec, "p")
    shutil.copytree(cozum, proje, ignore=shutil.ignore_patterns(".godot", ".agents", "agy_work_*"))
    shutil.copy(os.path.join(BURASI, "arena_test.gd"), proje)
    subprocess.run([GODOT, "--headless", "--path", proje, "--import"], capture_output=True, timeout=180)
    try:
        r = subprocess.run([GODOT, "--headless", "--path", proje, "--script", "res://arena_test.gd"],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
        cikti = (r.stdout or "") + (r.stderr or "")
    except subprocess.TimeoutExpired:
        cikti = "ZAMAN ASIMI"
    shutil.rmtree(gec, ignore_errors=True)
    m = re.search(r"ARENA_SONUC:(\{.*\})", cikti)
    hatalar = [s.strip()[:200] for s in cikti.splitlines() if re.search(r"SCRIPT ERROR|Parse Error|Failed to load script", s)]
    if not m:
        print(json.dumps({"gecen": 0, "toplam": TOPLAM, "oran": 0.0, "not_": cikti[-800:], "hatalar": hatalar[:10]}, ensure_ascii=False, indent=2)); return
    s = json.loads(m.group(1))
    tl = s["testler"]
    if hatalar and tl and tl[0]["gecti"]:
        tl[0] = {"ad": tl[0]["ad"], "gecti": False, "neden": "betik hatası: " + hatalar[0]}
    gecen = sum(1 for t in tl if t["gecti"])
    print(json.dumps({"gecen": gecen, "toplam": TOPLAM, "oran": round(gecen / TOPLAM, 3), "durumlar": tl,
                      "hatalar": hatalar[:10]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

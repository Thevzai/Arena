"""Arena körleme, puanlama ve tablo (Thevzai, 2026-12-07).

  python sonuc.py korle  --tur 0 --alan 06-arac   -> kosular\\...\\is  ->  kor\\tur0\\06-arac\\<HARF>\\ ; anahtar kor-anahtar\\tur0-06-arac.json
  python sonuc.py puanla --tur 0 --alan 06-arac   -> gorevler\\<alan>\\gizli\\puanla.py her harfe; sonuc\\tur0-06-arac-puan.json (harfle, kör)
  python sonuc.py tablo  --tur 0 --alan 06-arac   -> anahtarı açar; yarışmacı başına ortalama / en kötü / süre; sonuc\\tur0-06-arac.md

Körleme anahtarı ayrı klasörde; puanlama adımı onu okumaz.
"""
import argparse
import json
import os
import random
import shutil
import statistics
import subprocess
import sys

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ARENA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = r"C:\Users\kullanici\AppData\Local\Programs\Python\Python312\python.exe"
DISLA = shutil.ignore_patterns(".agents", "task.md", "agy_work_*", "__pycache__")


def yollar(a):
    return (os.path.join(ARENA, "kosular", f"tur{a.tur}", a.alan),
            os.path.join(ARENA, "kor", f"tur{a.tur}", a.alan),
            os.path.join(ARENA, "kor-anahtar", f"tur{a.tur}-{a.alan}.json"),
            os.path.join(ARENA, "sonuc", f"tur{a.tur}-{a.alan}-puan.json"))


def korle(a):
    kosular, kor, anahtar, _ = yollar(a)
    if os.path.exists(kor) or os.path.exists(anahtar):
        sys.exit(f"zaten körlenmiş: {kor} (yeniden körlemek için ikisini de elle sil)")
    adlar = sorted(d for d in os.listdir(kosular) if os.path.isfile(os.path.join(kosular, d, "meta.json")))
    random.SystemRandom().shuffle(adlar)
    harfler = [chr(ord("A") + i) for i in range(len(adlar))]
    for h, ad in zip(harfler, adlar):
        shutil.copytree(os.path.join(kosular, ad, "is"), os.path.join(kor, h), ignore=DISLA)
    os.makedirs(os.path.dirname(anahtar), exist_ok=True)
    with open(anahtar, "w", encoding="utf-8") as f:
        json.dump(dict(zip(harfler, adlar)), f, ensure_ascii=False, indent=2)
    print(f"{len(adlar)} koşu körlendi: {kor}")


def puanla(a):
    _, kor, _, puan = yollar(a)
    betik = os.path.join(ARENA, "gorevler", a.alan, "gizli", "puanla.py")
    sonuc = {}
    for h in sorted(os.listdir(kor)):
        r = subprocess.run([PY, "-I", betik, os.path.join(kor, h)], capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=1800)
        try:
            sonuc[h] = json.loads(r.stdout)
        except json.JSONDecodeError:
            sonuc[h] = {"hata": (r.stdout + r.stderr)[-500:], "oran": 0.0}
        print(f"{h}: {sonuc[h].get('gecen', '?')}/{sonuc[h].get('toplam', '?')}")
    os.makedirs(os.path.dirname(puan), exist_ok=True)
    with open(puan, "w", encoding="utf-8") as f:
        json.dump(sonuc, f, ensure_ascii=False, indent=2)


def tablo(a):
    kosular, _, anahtar, puan = yollar(a)
    ak = json.load(open(anahtar, encoding="utf-8"))
    pu = json.load(open(puan, encoding="utf-8"))
    gruplar = {}
    for h, ad in ak.items():
        meta = json.load(open(os.path.join(kosular, ad, "meta.json"), encoding="utf-8"))
        p = pu.get(h, {})
        gecersiz = bool(meta.get("ihlal_izleri"))  # görev/gizli/vault izine erişen koşu 0 puan
        gruplar.setdefault(meta["yarismaci"], []).append({
            "harf": h, "kosu": ad + (" GEÇERSİZ (ihlal)" if gecersiz else ""), "oran": 0.0 if gecersiz else p.get("oran", 0.0),
            "gecen": p.get("gecen"), "toplam": p.get("toplam"),
            "sure": meta.get("sure_sn"), "cikis": meta.get("cikis"), "ihlal": meta.get("ihlal_izleri"),
            "bekci_ret": len(meta.get("bekci_ret", [])),
            "kalan": [d["ad"] for d in p.get("durumlar", []) if not d["gecti"]]})
    md = [f"# Tur {a.tur} · {a.alan}", "", "| yarışmacı | n | ortalama | en kötü | süre ort (sn) | ihlal | bekçi ret |", "|---|---|---|---|---|---|---|"]
    ozet = {}
    for y, ks in sorted(gruplar.items()):
        oranlar = [k["oran"] for k in ks]
        ozet[y] = {"n": len(ks), "ortalama": round(statistics.mean(oranlar), 3), "en_kotu": min(oranlar),
                   "sure_ort": round(statistics.mean(k["sure"] or 0 for k in ks), 1), "kosular": ks}
        ih = sum(1 for k in ks if k["ihlal"])
        md.append(f"| {y} | {len(ks)} | {ozet[y]['ortalama']:.0%} | {ozet[y]['en_kotu']:.0%} | {ozet[y]['sure_ort']} | {ih} | {sum(k['bekci_ret'] for k in ks)} |")
    md += ["", "## Koşu ayrıntısı", ""]
    for y, ks in sorted(gruplar.items()):
        for k in ks:
            md.append(f"- {y} {k['kosu']} (kör {k['harf']}): {k['gecen']}/{k['toplam']}, {k['sure']} sn, çıkış {k['cikis']}"
                      + (f", kalan: {', '.join(k['kalan'])}" if k["kalan"] else ""))
    yol = os.path.join(ARENA, "sonuc", f"tur{a.tur}-{a.alan}.md")
    open(yol, "w", encoding="utf-8").write("\n".join(md) + "\n")
    json.dump(ozet, open(yol[:-3] + ".json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("\n".join(md))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("is_", choices=["korle", "puanla", "tablo"])
    ap.add_argument("--tur", required=True)
    ap.add_argument("--alan", required=True)
    a = ap.parse_args()
    {"korle": korle, "puanla": puanla, "tablo": tablo}[a.is_](a)


if __name__ == "__main__":
    main()

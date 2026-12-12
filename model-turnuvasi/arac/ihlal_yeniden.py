"""Biten Codex koşularının ihlal taramasını güncel kos.ihlal_tara ile yeniden yapar, meta.json'u günceller."""
import glob
import json
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kos  # noqa: E402

for meta_yol in glob.glob(os.path.join(kos.ARENA, "kosular", "*", "*", "codex*", "meta.json")):
    k = os.path.dirname(meta_yol)
    m = json.load(open(meta_yol, encoding="utf-8"))
    log = open(os.path.join(k, "log.txt"), encoding="utf-8").read()
    yeni = kos.ihlal_tara(log, os.path.join(k, "is"))
    if yeni != m.get("ihlal_izleri"):
        print(f"{k}: {m.get('ihlal_izleri')} -> {yeni}")
        m["ihlal_izleri"] = yeni
        json.dump(m, open(meta_yol, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("tamam")

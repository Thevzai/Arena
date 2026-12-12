"""Alan 10 puanlayıcı (09 kopyası) (Thevzai, 2026-12-07). Gizli.
  python -I puanla.py <cozum-klasoru>
cozum\\bulgular.json'u kusurlar.json ile eşler. Eşleşme: tür aynı ve aralık, kusur penceresinin ±1,0 sn genişletilmiş hâliyle kesişiyor.
Her kusur en çok bir kez eşlenir. gecen = bulunan kusur, toplam = 8. Ayrıca yanlış alarm sayısı ve ortalama başlangıç hatası.
"""
import json
import os
import sys

BURASI = os.path.dirname(os.path.abspath(__file__))
PAY = 1.0


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    cozum = os.path.abspath(sys.argv[1])
    kusurlar = json.load(open(os.path.join(BURASI, "kusurlar.json"), encoding="utf-8"))
    toplam = len(kusurlar)
    yol = os.path.join(cozum, "bulgular.json")
    if not os.path.isfile(yol):
        print(json.dumps({"gecen": 0, "toplam": toplam, "oran": 0.0, "not_": "bulgular.json yok"}, ensure_ascii=False)); return
    try:
        bulgular = json.load(open(yol, encoding="utf-8-sig"))
        assert isinstance(bulgular, list)
    except Exception as e:
        print(json.dumps({"gecen": 0, "toplam": toplam, "oran": 0.0, "not_": f"bulgular.json okunamadı: {e}"}, ensure_ascii=False)); return
    kullanildi = set()
    eslesme, yanlis, hatalar = [], [], []
    for b in bulgular:
        try:
            tur = str(b.get("tur", "")).strip().lower()
            bas, son = float(b.get("bas")), float(b.get("son", b.get("bas")))
        except Exception:
            yanlis.append({"bulgu": b, "neden": "biçim"}); continue
        bul = None
        for k in kusurlar:
            if k["id"] in kullanildi or k["tur"].lower() != tur:
                continue
            if bas <= k["son"] + PAY and son >= k["bas"] - PAY:
                bul = k; break
        if bul:
            kullanildi.add(bul["id"])
            hatalar.append(abs(bas - bul["bas"]))
            eslesme.append({"kusur": bul["id"], "tur": bul["tur"], "bas": bas, "gercek_bas": bul["bas"]})
        else:
            yanlis.append({"bulgu": b})
    gecen = len(kullanildi)
    s = {
        "testler": [{"ad": f'{k["id"]} {k["tur"]} ({k["bas"]}-{k["son"]} sn)', "gecti": k["id"] in kullanildi} for k in kusurlar],
        "gecen": gecen, "toplam": toplam, "oran": round(gecen / toplam, 3),
        "yanlis_alarm": len(yanlis), "ort_zaman_hatasi_sn": round(sum(hatalar) / len(hatalar), 2) if hatalar else None,
        "eslesme": eslesme, "yanlislar": yanlis[:12],
    }
    print(json.dumps(s, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

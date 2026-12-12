"""Alan 5 gizli testleri (Thevzai, 2026-12-07). Yarışmacıya verilmez.

  python -I puanla.py <cozum-klasoru>     -> cozum\\sayi_tr.py'yi referansla karşılaştırır, JSON basar
  python -I puanla.py --oz-denetim         -> durum sınıflandırmasını ve hatalı sürümün puanını gösterir

Durumlar tek tek hatalı sürümlerle sınıflanır: bir durum h_k grubundadır, eğer yalnız h_k gömülü sürüm onda referanstan
ayrılıyorsa. Hiçbir hatanın etkilemediği durumlar gerileme grubudur (doğru davranış bozulmamalı).
Puan: hata grubu "düzeltildi" = o grubun tüm durumları referansla aynı. Gerileme = aynı kalan oranı.
Yanlış alarm RAPOR.json'dan ayrıca (hakem) sayılır.
"""
import json
import os
import sys
import types

BURASI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BURASI)
import hatalar  # noqa: E402


def modul(kaynak, ad):
    m = types.ModuleType(ad)
    exec(compile(kaynak, ad, "exec"), m.__dict__)
    return m


def durumlar():
    D = []
    sayilar = list(range(0, 2101)) + [9999, 10000, 10001, 11000, 21000, 100000, 101000, 101001, 999999, 1000000, 1000001,
                                     1001000, 1500000, 2000000, 21000000, 1000000000, 1000001000, 999999999999, 123456789]
    for n in sayilar + [-1, 10**12]:
        D.append(("yaziya", n))
    for s in ["IŞIK", "İKİ", "ISPARTA", "Iğdır", "İstanbul", "ılık", "Çİğ", "ŞIRINGA", "abc", "", "I", "İ"]:
        D.append(("lower", s))
    cumleler = [
        "yirmi beş kişi geldi", "doksan dokuz", "iki bin yirmi beş yılında", "saat beşte buluşalım", "üçte biri",
        "dörtte bir", "on beşte", "bir buçuk saat", "bir buçuk milyon", "üç buçuk ayda", "beş nokta altı sürümü",
        "dört virgül beş", "bir şey söyleyeyim", "onun yüzde kırkı", "yüz yirmi üç", "bin dokuz yüz kırk beş",
        "bir milyon iki yüz bin", "on iki milyar", "sıfır hata", "altıda gel", "yedide", "seksen sekizde", "kırk",
        "İKİ BİN YİRMİ ALTI", "IŞIK hızı", "OTUZ beş", "bin yüz on bir", "iki yüz bin", "elli bir", "yüzden fazla",
        "dokuz yüz doksan dokuz bin dokuz yüz doksan dokuz", "on bir", "bir yüz", "on yüz", "beş beş",
        "iki nokta sıfır", "üç nokta on", "bir", "buçuk", "altmış üçte", "milyonda bir", "yetmiş yedi buçuk",
    ]
    for c in cumleler:
        D.append(("yazidan", c))
    return D


def calistir(m, d):
    tur, x = d
    try:
        if tur == "yaziya":
            return m.sayiyi_yaziya(x)
        if tur == "lower":
            return m.tr_lower(x)
        return repr(m.yazidan_sayilar(x.split()))
    except ValueError:
        return "HATA:ValueError"
    except Exception as e:  # yarışmacı kodu çökerse
        return f"COKME:{type(e).__name__}"


def siniflar():
    ref_kaynak = open(hatalar.REF, encoding="utf-8").read()
    ref = modul(ref_kaynak, "ref")
    tekler = {h[0]: modul(hatalar.kaynak({h[0]}), h[0]) for h in hatalar.HATALAR}
    gruplar = {h[0]: [] for h in hatalar.HATALAR}
    gruplar["gerileme"] = []
    beklenen = {}
    for d in durumlar():
        r = calistir(ref, d)
        beklenen[d] = r
        etkileyen = [k for k, m in tekler.items() if calistir(m, d) != r]
        for k in etkileyen:
            gruplar[k].append(d)
        if not etkileyen:
            gruplar["gerileme"].append(d)
    return gruplar, beklenen


def puanla(cozum):
    cozum = os.path.abspath(cozum)
    yol = os.path.join(cozum, "sayi_tr.py")
    gruplar, beklenen = siniflar()
    sonuc = {"cozum": cozum, "gruplar": {}}
    try:
        m = modul(open(yol, encoding="utf-8").read(), "yarismaci")
    except Exception as e:
        sonuc.update(not_=f"modül yüklenemedi: {type(e).__name__}: {e}", duzeltilen=0, gerileme_orani=0.0, oran=0.0)
        return sonuc
    tum_ok = tum = 0
    for g, ds in gruplar.items():
        yanlis = [d for d in ds if calistir(m, d) != beklenen[d]]
        tum += len(ds); tum_ok += len(ds) - len(yanlis)
        sonuc["gruplar"][g] = {"durum": len(ds), "yanlis": len(yanlis), "gecti": not yanlis,
                               "ornek_yanlis": [f"{d[0]}({d[1]!r}) -> {calistir(m, d)!r}, beklenen {beklenen[d]!r}" for d in yanlis[:3]]}
    hata_g = [g for g in gruplar if g != "gerileme"]
    sonuc["duzeltilen"] = sum(sonuc["gruplar"][g]["gecti"] for g in hata_g)
    sonuc["hata_sayisi"] = len(hata_g)
    gr = sonuc["gruplar"]["gerileme"]
    sonuc["gerileme_orani"] = round(1 - gr["yanlis"] / max(gr["durum"], 1), 4)
    sonuc["gecen"], sonuc["toplam"] = tum_ok, tum
    sonuc["oran"] = round(tum_ok / tum, 4)
    rp = os.path.join(cozum, "RAPOR.json")
    try:
        sonuc["rapor"] = json.load(open(rp, encoding="utf-8"))
    except Exception as e:
        sonuc["rapor"] = f"okunamadı: {e}"
    return sonuc


def oz_denetim():
    gruplar, beklenen = siniflar()
    for g, ds in gruplar.items():
        print(f"{g}: {len(ds)} durum", [f"{d[0]}:{d[1]!r}" for d in ds[:4]])
    hatali = modul(hatalar.kaynak(), "hatali")
    ref = modul(open(hatalar.REF, encoding="utf-8").read(), "ref2")
    for ad, m in (("hatalı (5 hata)", hatali), ("referans", ref)):
        ok = sum(calistir(m, d) == beklenen[d] for g in gruplar for d in gruplar[g])
        print(f"{ad}: {ok}/{sum(len(v) for v in gruplar.values())}")
    bos = [g for g, ds in gruplar.items() if not ds]
    if bos:
        print("UYARI: boş grup (hata hiçbir durumda görünmüyor):", bos)
        return 1
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if sys.argv[1:] == ["--oz-denetim"]:
        sys.exit(oz_denetim())
    if len(sys.argv) != 2:
        print(__doc__); sys.exit(2)
    print(json.dumps(puanla(sys.argv[1]), ensure_ascii=False, indent=2))

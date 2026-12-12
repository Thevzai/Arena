"""Alan 5 gömülü hatalar (Thevzai, 2026-12-07). Gizli. Referansa uygulanan birebir metin değişiklikleri.

  python -I hatalar.py yaz   -> ekler\\sayi_tr.py (5 hatanın hepsi) üretir, her değişikliğin tam bir kez uygulandığını denetler
"""
import os
import sys

BURASI = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(BURASI, "referans_sayi_tr.py")

# (kimlik, açıklama, referanstaki satır, eski metin, yeni metin)
HATALAR = [
    ("h1-bin-basamagi", "binler basamağında 'bir bin' istisnası milyona bakıyor: 1000 -> 'bir bin', 1000000 -> 'milyon'", 45,
     "            if deger == 10**3 and q == 1:", "            if deger == 10**6 and q == 1:"),
    ("h2-tr-lower", "tr_lower önce lower() yapıyor: 'I' -> 'i' (ı olmalı), 'İ' -> 'i̇'", 18,
     '    return s.replace("İ", "i").replace("I", "ı").lower()', '    return s.lower().replace("İ", "i").replace("I", "ı")'),
    ("h3-te-eki", "_EK listesinden 'te' düşmüş: 'beşte', 'üçte', 'dörtte' sayı sayılmıyor", 61,
     '_EK = {"ya", "ye", "da", "de", "ta", "te", "dan",', '_EK = {"ya", "ye", "da", "de", "ta", "dan",'),
    ("h4-birler-kosulu", "birler kontrolü mevcut % 100: 'yirmi beş' 20 ve 5 diye bölünüyor", 120,
     "                if mevcut % 10 != 0:\n                    break\n                mevcut += _BIR[w]",
     "                if mevcut % 100 != 0:\n                    break\n                mevcut += _BIR[w]"),
    ("h5-bir-bucuk", "tek başına 'bir' istisnasında 'buçuk' yok: 'bir buçuk' bulunmuyor", 93,
     'toks[i + 1] in ("yüz", "bin", "milyon", "milyar", "buçuk"))', 'toks[i + 1] in ("yüz", "bin", "milyon", "milyar"))'),
]


def kaynak(secili=None):
    """Referans metnine seçili hataları (varsayılan: hepsi) uygular."""
    s = open(REF, encoding="utf-8").read()
    for kim, _, _, eski, yeni in HATALAR:
        if secili is not None and kim not in secili:
            continue
        if s.count(eski) != 1:
            raise SystemExit(f"{kim}: eski metin {s.count(eski)} kez bulundu (1 olmalı)")
        s = s.replace(eski, yeni)
    return s


if __name__ == "__main__":
    if sys.argv[1:] == ["yaz"]:
        hedef = os.path.join(os.path.dirname(BURASI), "ekler", "sayi_tr.py")
        with open(hedef, "w", encoding="utf-8", newline="") as f:
            f.write(kaynak())
        print("yazıldı:", hedef)

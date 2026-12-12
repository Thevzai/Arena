"""Alan 6 referans çözümü (Thevzai, 2026-12-07). Gizli: yarışmacıya verilmez. istem.md'deki spec'in birebir uygulaması."""
import json
import math
import os
import sys

SATIR, MAKS_SN, BOSLUK = 42, 6.0, 1.0
KAPANIS = "\"')]»”’"


def hata(kod, mesaj):
    sys.stderr.write(f"HATA: {mesaj}\n")
    sys.exit(kod)


def zaman_b(sn, saatli):
    t = int(math.floor(sn + 1e-9))
    h, m, s = t // 3600, (t % 3600) // 60, t % 60
    return f"{h}:{m:02d}:{s:02d}" if saatli else f"{m}:{s:02d}"


def zaman_srt(sn):
    ms = int(math.floor(sn * 1000 + 0.5 + 1e-9))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def satirla(kelimeler):
    satirlar = []
    for w in kelimeler:
        if satirlar and len(satirlar[-1]) + 1 + len(w) <= SATIR:
            satirlar[-1] += " " + w
        else:
            satirlar.append(w)
    return satirlar


def cumle_sonu(w):
    return w.rstrip(KAPANIS)[-1:] in (".", "?", "!", "…")


def main():
    a = sys.argv[1:]
    if len(a) != 5 or a[1] != "--bolumler" or a[3] != "--srt":
        hata(2, "kullanım: bolum_srt.py <manifest.json> --bolumler <out.txt> --srt <out.srt>")
    man, cb, cs = a[0], a[2], a[4]
    try:
        with open(man, encoding="utf-8") as f:
            m = json.load(f)
        gecis = float(m.get("gecis", 0.3))
        sahneler = m["sahneler"]
        kok = os.path.dirname(os.path.abspath(man))
        kel = []
        for s in sahneler:
            if "kelimeler" in s:
                with open(os.path.join(kok, s["kelimeler"]), encoding="utf-8") as f:
                    kel.append(json.load(f))
            else:
                kel.append([])
        sureler = [float(s["sure"]) for s in sahneler]
        basliklar = [str(s["baslik"]).strip() for s in sahneler]
    except (OSError, ValueError, KeyError, TypeError) as e:
        hata(2, f"girdi okunamadı: {e}")

    if len(sahneler) < 3:
        hata(1, "en az 3 bölüm gerekir")
    if any(not b for b in basliklar):
        hata(1, "boş başlık")
    bas = [0.0]
    for i in range(1, len(sahneler)):
        bas.append(bas[-1] + sureler[i - 1] - gecis)
    toplam = bas[-1] + sureler[-1]
    for i in range(len(sahneler)):
        uz = (bas[i + 1] if i + 1 < len(sahneler) else toplam) - bas[i]
        if uz < 10.0:
            hata(1, f"bölüm {i + 1} 10 sn'den kısa")
    saatli = toplam >= 3600
    bolum = "".join(f"{zaman_b(bas[i], saatli)} {basliklar[i]}\n" for i in range(len(sahneler)))

    ipler = []  # her ip: [bas, son, kelime listesi]
    for i, liste in enumerate(kel):
        temiz = []
        for k in liste:
            w = str(k.get("w", "")).strip()
            s0, e0 = float(k["s"]), float(k["e"])
            if w and e0 >= s0:
                temiz.append((s0 + bas[i], e0 + bas[i], w))
        temiz.sort(key=lambda x: x[0])
        ip = None
        onceki_son = None
        for s0, e0, w in temiz:
            yeni = ip is None
            if not yeni:
                if s0 - onceki_son >= BOSLUK or e0 - ip[0] > MAKS_SN or len(satirla(ip[2] + [w])) > 2:
                    yeni = True
            if yeni:
                ip = [s0, e0, [w]]
                ipler.append(ip)
            else:
                ip[1] = e0
                ip[2].append(w)
            onceki_son = e0
            if cumle_sonu(w):
                ip = None
    for j in range(len(ipler) - 1):
        if ipler[j][1] > ipler[j + 1][0]:
            ipler[j][1] = ipler[j + 1][0]
    srt = "\n".join(f"{n}\n{zaman_srt(i[0])} --> {zaman_srt(i[1])}\n" + "\n".join(satirla(i[2])) + "\n"
                    for n, i in enumerate(ipler, 1))
    with open(cb, "w", encoding="utf-8", newline="\n") as f:
        f.write(bolum)
    with open(cs, "w", encoding="utf-8", newline="\n") as f:
        f.write(srt)
    sys.exit(0)


if __name__ == "__main__":
    main()

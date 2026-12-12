# -*- coding: utf-8 -*-
"""Türkçe sayı yardımcıları (senaryo_kontrol.py ve parcala.py ortak kullanır).

  sayiyi_yaziya(n)        -> 2025 -> "iki bin yirmi beş"
  yazidan_sayilar(kelime) -> ["üç","buçuk","ayda"] -> [(3.5, 0, 2)]  (değer, başlangıç, bitiş)
  tr_lower(s)             -> İ/I doğru küçültme

Yalnız standart kütüphane.
"""
import re

BIRLER = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"]
ONLAR = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"]
BASAMAK = [(10**9, "milyar"), (10**6, "milyon"), (10**3, "bin")]


def tr_lower(s):
    return s.replace("İ", "i").replace("I", "ı").lower()


def _uc_hane(n):
    """0-999 -> kelimeler (0 için boş)."""
    s = []
    y, k = divmod(n, 100)
    if y:
        s.append("yüz" if y == 1 else BIRLER[y] + " yüz")
    o, b = divmod(k, 10)
    if o:
        s.append(ONLAR[o])
    if b:
        s.append(BIRLER[b])
    return " ".join(s)


def sayiyi_yaziya(n):
    """Negatif olmayan tamsayı -> Türkçe okunuş. 10**12 ve üstü için ValueError."""
    if n < 0 or n >= 10**12:
        raise ValueError("kapsam dışı")
    if n == 0:
        return "sıfır"
    parcalar = []
    for deger, ad in BASAMAK:
        if n >= deger:
            q, n = divmod(n, deger)
            if deger == 10**3 and q == 1:
                parcalar.append("bin")  # "bir bin" denmez
            else:
                parcalar.append(_uc_hane(q) + " " + ad)
    if n:
        parcalar.append(_uc_hane(n))
    return " ".join(p for p in parcalar if p)


# ---- yazıdan sayıya (kontrol betiği için) -------------------------------
_BIR = {k: i for i, k in enumerate(BIRLER) if k}
_ON = {k: i * 10 for i, k in enumerate(ONLAR) if k}
_BAS = {"bin": 10**3, "milyon": 10**6, "milyar": 10**9}
_SAYI_TOKEN = set(_BIR) | set(_ON) | set(_BAS) | {"yüz", "sıfır", "buçuk"}


_EK = {"ya", "ye", "da", "de", "ta", "te", "dan", "den", "tan", "ten", "nın", "nin", "ın", "in", "un", "ün",
       "yı", "yi", "ı", "i", "u", "ü", "a", "e"}
_EK_YASAK = {"onun", "ona", "ondan", "onda", "yüzde", "yüzden", "binde", "bini", "bine", "binin"}
_KELIMELER_UZUN = sorted(_SAYI_TOKEN - {"buçuk", "sıfır"}, key=len, reverse=True)


def _kok(w):
    t = re.sub(r"[^0-9a-zçğıöşüâîû]", "", tr_lower(w))
    if t in _SAYI_TOKEN or not t or t in _EK_YASAK:
        return t
    for sayi in _KELIMELER_UZUN:  # "altıda" -> "altı", "beşte" -> "beş" (ek alan sayı sözcüğü)
        if t.startswith(sayi) and t[len(sayi):] in _EK:
            return sayi
    return t


def yazidan_sayilar(kelimeler):
    """Kelime listesinde yazıyla yazılmış sayıları bulur.

    Dönüş: [(değer, bas_idx, son_idx_dahil_değil)]. "bir" tek başına sayı sayılmaz
    (çok yaygın: "bir şey"); "bir yüz/bin/milyon/buçuk" ile birlikteyse sayılır.
    "X nokta Y" / "X virgül Y" ondalık (sürüm) olarak birleştirilir.
    """
    toks = [_kok(w) for w in kelimeler]
    out = []
    i, n = 0, len(toks)
    while i < n:
        t = toks[i]
        if t not in _SAYI_TOKEN:
            i += 1
            continue
        # "bir" tek başına: sonraki yüz/bin/milyon/milyar/buçuk değilse atla
        if t == "bir" and not (i + 1 < n and toks[i + 1] in ("yüz", "bin", "milyon", "milyar", "buçuk")):
            i += 1
            continue
        if t == "buçuk":
            i += 1
            continue
        toplam, mevcut, j, yarim = 0, 0, i, False
        while j < n and toks[j] in _SAYI_TOKEN:
            w = toks[j]
            if w == "buçuk":
                yarim = True
                j += 1
                break
            if w == "yüz":
                if mevcut >= 10:
                    break
                mevcut = (mevcut or 1) * 100
            elif w in _BAS:
                toplam += (mevcut or 1) * _BAS[w]
                mevcut = 0
            elif w == "sıfır":
                pass
            elif w in _ON:
                if mevcut % 100 != 0:
                    break
                mevcut += _ON[w]
            else:  # birler
                if mevcut % 10 != 0:
                    break
                mevcut += _BIR[w]
            j += 1
        deger = toplam + mevcut + (0.5 if yarim else 0)
        if j == i:  # ilerleme yok
            i += 1
            continue
        # ondalık: "beş nokta altı"
        if not yarim and j + 1 < n and toks[j] in ("nokta", "virgül") and toks[j + 1] in (set(_BIR) | {"sıfır"} | set(_ON)):
            frac = []
            k = j + 1
            while k < n and toks[k] in (set(_BIR) | {"sıfır"}) and len(frac) < 3:
                frac.append(0 if toks[k] == "sıfır" else _BIR[toks[k]])
                k += 1
            if not frac and toks[j + 1] in _ON:
                frac = [_ON[toks[j + 1]] // 10, 0]
                k = j + 2
            if frac:
                deger = float(f"{int(deger)}." + "".join(str(d) for d in frac))
                j = k
        out.append((deger, i, j))
        i = j
    return out


if __name__ == "__main__":
    for x in (0, 7, 10, 11, 20, 100, 101, 1000, 1945, 2020, 2025, 2026, 12345, 1300, 1366, 150000, 1000000, 2500000):
        print(x, "->", sayiyi_yaziya(x))

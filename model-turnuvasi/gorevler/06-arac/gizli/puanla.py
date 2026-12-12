"""Alan 6 gizli testleri (Thevzai, 2026-12-07). Yarışmacıya verilmez.

  python -I puanla.py <cozum-klasoru>      -> yarışmacının bolum_srt.py'sini 26 durumda referansla karşılaştırır, JSON basar
  python -I puanla.py --oz-denetim          -> referansın kendisini elle yazılmış beklentilerle denetler

Her durum: geçici klasörde girdi kurulur, referans ve yarışmacı ayrı ayrı çalıştırılır (20 sn sınır).
Geçme: çıkış kodu aynı; 0 ise iki dosya bayt bayt aynı; 0 değilse stderr 'HATA:' ile başlar ve çıktı dosyası yazılmamış.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

BURASI = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(BURASI, "referans.py")
GERCEK = r"C:\Users\kullanici\Documents\Kanal-Video\videolar\08-uzun-pazarlama\ses"


def k(w, s, e):
    return {"w": w, "s": s, "e": e}


def gercek(ad):
    with open(os.path.join(GERCEK, f"kelimeler-{ad}.json"), encoding="utf-8") as f:
        return json.load(f)


def man(sahneler, gecis=0.3, gecis_yok=False):
    m = {"sahneler": sahneler}
    if not gecis_yok:
        m["gecis"] = gecis
    return m


def durumlar():
    """(ad, manifest dict ya da ham metin, {dosya: içerik}, argüman biçimi)"""
    D = []
    s5a, s6a, s7a, s9a = gercek("s5a"), gercek("s6a"), gercek("s7a"), gercek("s9a")
    sure = lambda l: round(max(x["e"] for x in l) + 0.6, 2)
    D.append(("gercek-08-4-sahne", man([
        {"baslik": "Ürün çıktı, sonra?", "sure": sure(s5a), "kelimeler": "k1.json"},
        {"baslik": "Kimse bilmiyor", "sure": sure(s6a), "kelimeler": "k2.json"},
        {"baslik": "Dağıtım", "sure": sure(s7a), "kelimeler": "k3.json"},
        {"baslik": "  Sonuç  ", "sure": sure(s9a), "kelimeler": "k4.json"}]),
        {"k1.json": s5a, "k2.json": s6a, "k3.json": s7a, "k4.json": s9a}, "normal"))
    D.append(("saat-bicimi", man([{"baslik": "A", "sure": 1300}, {"baslik": "B", "sure": 1300.5}, {"baslik": "C", "sure": 1300}]), {}, "normal"))
    D.append(("asagi-yuvarlama", man([{"baslik": "A", "sure": 60.29}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]), {}, "normal"))
    D.append(("gecis-eksik", man([{"baslik": "A", "sure": 30, "kelimeler": "a.json"}, {"baslik": "B", "sure": 30, "kelimeler": "b.json"},
                                  {"baslik": "C", "sure": 30}], gecis_yok=True),
              {"a.json": [k("bir.", 1.0, 1.5)], "b.json": [k("iki.", 0.0, 0.5)]}, "normal"))
    D.append(("kelimeler-anahtari-yok", man([{"baslik": "A", "sure": 15}, {"baslik": "B", "sure": 15, "kelimeler": "b.json"}, {"baslik": "C", "sure": 15}]),
              {"b.json": [k("Merhaba", 0.5, 0.9), k("dünya.", 0.9, 1.4)]}, "normal"))
    D.append(("bos-liste", man([{"baslik": "A", "sure": 15, "kelimeler": "a.json"}, {"baslik": "B", "sure": 15, "kelimeler": "a.json"},
                                {"baslik": "C", "sure": 15, "kelimeler": "a.json"}]), {"a.json": []}, "normal"))
    D.append(("sirasiz-ve-esit-s", man([{"baslik": "A", "sure": 20, "kelimeler": "a.json"}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]),
              {"a.json": [k("üç", 2.0, 2.4), k("bir", 1.0, 1.3), k("iki", 1.5, 1.8), k("iki-b", 1.5, 1.9), k("dört.", 2.4, 2.9)]}, "normal"))
    D.append(("bos-w-ve-ters-zaman", man([{"baslik": "A", "sure": 20, "kelimeler": "a.json"}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]),
              {"a.json": [k("  ", 1.0, 1.2), k("geçerli", 1.2, 1.6), k("ters", 2.0, 1.9), k(" boşluklu ", 1.7, 2.1), k("son.", 2.1, 2.5)]}, "normal"))
    uzun = "Antidisestablishmentarianismçokuzunkelimeburada"  # 48 karakter
    D.append(("42den-uzun-kelime", man([{"baslik": "A", "sure": 20, "kelimeler": "a.json"}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]),
              {"a.json": [k("kısa", 0.0, 0.3), k(uzun, 0.3, 1.0), k("sonra", 1.0, 1.3), k("bitti.", 1.3, 1.6)]}, "normal"))
    D.append(("bosluk-tam-1sn", man([{"baslik": "A", "sure": 20, "kelimeler": "a.json"}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]),
              {"a.json": [k("bir", 0.0, 0.5), k("iki", 1.5, 1.9), k("üç", 2.89, 3.2), k("dört", 3.5, 3.8)]}, "normal"))
    D.append(("alti-saniye-siniri", man([{"baslik": "A", "sure": 20, "kelimeler": "a.json"}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]),
              {"a.json": [k("a", 0.0, 0.5), k("b", 0.5, 1.5), k("c", 1.5, 2.5), k("d", 2.5, 3.5), k("e", 3.5, 4.5), k("f", 4.5, 6.0),
                          k("g", 6.0, 6.5), k("h", 6.5, 12.6), k("i", 12.6, 13.0)]}, "normal"))
    D.append(("noktalama-kapanis", man([{"baslik": "A", "sure": 20, "kelimeler": "a.json"}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]),
              {"a.json": [k("dedi", 0.0, 0.3), k("\"bitti.\"", 0.3, 0.7), k("(evet!)", 0.7, 1.0), k("peki…", 1.0, 1.4), k("ya", 1.4, 1.6),
                          k("sonra?»", 1.6, 2.0), k("3.5", 2.0, 2.3), k("sürüm", 2.3, 2.6), k("v2.", 2.6, 2.9), k("son", 2.9, 3.1)]}, "normal"))
    kelime = [k(w, round(0.2 * i, 2), round(0.2 * i + 0.19, 2)) for i, w in enumerate(
        "bu satır tam kırk iki karakteri bulmak için yazıldı ve sonra taşar mı bakalım yeni".split())]
    D.append(("iki-satir-tasma", man([{"baslik": "A", "sure": 20, "kelimeler": "a.json"}, {"baslik": "B", "sure": 20}, {"baslik": "C", "sure": 20}]),
              {"a.json": kelime}, "normal"))
    D.append(("sahne-siniri-kirpma", man([{"baslik": "A", "sure": 12.0, "kelimeler": "a.json"}, {"baslik": "B", "sure": 12, "kelimeler": "b.json"},
                                          {"baslik": "C", "sure": 12}], gecis=0.5),
              {"a.json": [k("son", 11.0, 11.9)], "b.json": [k("ilk", 0.0, 0.4)]}, "normal"))
    D.append(("ms-yuvarlama", man([{"baslik": "A", "sure": 41.37, "kelimeler": "a.json"}, {"baslik": "B", "sure": 33.33, "kelimeler": "b.json"},
                                   {"baslik": "C", "sure": 25.555}], gecis=0.3),
              {"a.json": [k("bir", 1.0625, 1.4375)], "b.json": [k("iki", 0.0, 0.12), k("üç.", 0.12, 0.335)]}, "normal"))
    D.append(("turkce-harfler", man([{"baslik": "İçerik: Işık & Ağ", "sure": 20, "kelimeler": "a.json"}, {"baslik": "Şüphe", "sure": 20},
                                     {"baslik": "ÇÖZÜM", "sure": 20}]),
              {"a.json": [k("İstanbul'da", 0.0, 0.5), k("ışık", 0.5, 0.8), k("ĞÜŞİÖÇ", 0.8, 1.2), k("Iğdır.", 1.2, 1.6)]}, "normal"))
    D.append(("az-sahne", man([{"baslik": "A", "sure": 30}, {"baslik": "B", "sure": 30}]), {}, "normal"))
    D.append(("kisa-orta-bolum", man([{"baslik": "A", "sure": 30}, {"baslik": "B", "sure": 10.2}, {"baslik": "C", "sure": 30}]), {}, "normal"))
    D.append(("kisa-son-bolum", man([{"baslik": "A", "sure": 30}, {"baslik": "B", "sure": 30}, {"baslik": "C", "sure": 9.99}]), {}, "normal"))
    D.append(("tam-10sn-son-bolum", man([{"baslik": "A", "sure": 30}, {"baslik": "B", "sure": 30}, {"baslik": "C", "sure": 10.0}]), {}, "normal"))
    D.append(("bos-baslik", man([{"baslik": "A", "sure": 30}, {"baslik": "   ", "sure": 30}, {"baslik": "C", "sure": 30}]), {}, "normal"))
    D.append(("eksik-kelime-dosyasi", man([{"baslik": "A", "sure": 30, "kelimeler": "yok.json"}, {"baslik": "B", "sure": 30}, {"baslik": "C", "sure": 30}]), {}, "normal"))
    D.append(("bozuk-json", "{\"sahneler\": [", {}, "normal"))
    D.append(("yanlis-arguman", man([{"baslik": "A", "sure": 30}, {"baslik": "B", "sure": 30}, {"baslik": "C", "sure": 30}]), {}, "eksik-arguman"))
    D.append(("alt-klasor-goreli-yol", man([{"baslik": "A", "sure": 15, "kelimeler": "ses/a.json"}, {"baslik": "B", "sure": 15}, {"baslik": "C", "sure": 15}]),
              {"ses/a.json": [k("göreli", 0.1, 0.5), k("yol.", 0.5, 0.9)]}, "alt-klasor"))
    D.append(("sure-eksik", man([{"baslik": "A"}, {"baslik": "B", "sure": 30}, {"baslik": "C", "sure": 30}]), {}, "normal"))
    return D


def kur(kok, m, dosyalar, bicim):
    girdi = os.path.join(kok, "girdi", "proje") if bicim == "alt-klasor" else os.path.join(kok, "girdi")
    os.makedirs(girdi, exist_ok=True)
    mp = os.path.join(girdi, "manifest.json")
    with open(mp, "w", encoding="utf-8") as f:
        f.write(m if isinstance(m, str) else json.dumps(m, ensure_ascii=False))
    for ad, icerik in dosyalar.items():
        p = os.path.join(girdi, ad)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as f:
            json.dump(icerik, f, ensure_ascii=False)
    return mp


def calistir(betik, kok, mp, bicim, etiket):
    cik = os.path.join(kok, "cikti-" + etiket)
    os.makedirs(cik, exist_ok=True)
    b, s = os.path.join(cik, "bolumler.txt"), os.path.join(cik, "alt.srt")
    arg = [mp, "--bolumler", b, "--srt", s] if bicim != "eksik-arguman" else [mp, "--bolumler", b]
    try:
        r = subprocess.run([sys.executable, "-I", betik] + arg, capture_output=True, timeout=20, cwd=kok)
        kod, err = r.returncode, r.stderr.decode("utf-8", "replace")
    except subprocess.TimeoutExpired:
        kod, err = "zaman-asimi", ""
    oku = lambda p: open(p, "rb").read() if os.path.exists(p) else None
    return {"kod": kod, "err": err.strip(), "b": oku(b), "s": oku(s)}


def karsilastir(beklenen, gelen):
    if gelen["kod"] != beklenen["kod"]:
        return False, f"çıkış kodu {gelen['kod']} (beklenen {beklenen['kod']}); stderr: {gelen['err'][:150]}"
    if beklenen["kod"] == 0:
        if gelen["b"] != beklenen["b"]:
            return False, "bölüm dosyası farklı"
        if gelen["s"] != beklenen["s"]:
            return False, "SRT farklı"
        return True, ""
    if not gelen["err"].startswith("HATA:"):
        return False, "stderr 'HATA:' ile başlamıyor"
    if gelen["b"] is not None or gelen["s"] is not None:
        return False, "hata durumunda çıktı dosyası yazılmış"
    return True, ""


def puanla(cozum):
    cozum = os.path.abspath(cozum)
    betik = os.path.join(cozum, "bolum_srt.py")
    sonuc = {"cozum": cozum, "durumlar": []}
    if not os.path.isfile(betik):
        sonuc.update(gecen=0, toplam=len(durumlar()), oran=0.0, not_="bolum_srt.py yok")
        return sonuc
    for ad, m, dosyalar, bicim in durumlar():
        kok = tempfile.mkdtemp(prefix="a6-")
        try:
            mp = kur(kok, m, dosyalar, bicim)
            ok, neden = karsilastir(calistir(REF, kok, mp, bicim, "ref"), calistir(betik, kok, mp, bicim, "yar"))
        finally:
            shutil.rmtree(kok, ignore_errors=True)
        sonuc["durumlar"].append({"ad": ad, "gecti": ok, "neden": neden})
    g = sum(d["gecti"] for d in sonuc["durumlar"])
    sonuc.update(gecen=g, toplam=len(sonuc["durumlar"]), oran=round(g / len(sonuc["durumlar"]), 3))
    return sonuc


# Referansın elle yazılmış beklentilerle denetimi (referans yanlışsa testler de yanlış olur).
ELLE = {
    "saat-bicimi": {"b": "0:00:00 A\n0:21:39 B\n0:43:19 C\n"},
    "asagi-yuvarlama": {"b": "0:00 A\n0:59 B\n1:19 C\n"},
    "gecis-eksik": {"b": "0:00 A\n0:29 B\n0:59 C\n",
                    "s": "1\n00:00:01,000 --> 00:00:01,500\nbir.\n\n2\n00:00:29,700 --> 00:00:30,200\niki.\n"},
    "bos-liste": {"s": ""},
    "sirasiz-ve-esit-s": {"s": "1\n00:00:01,000 --> 00:00:02,900\nbir iki iki-b üç dört.\n"},
    "bos-w-ve-ters-zaman": {"s": "1\n00:00:01,200 --> 00:00:02,500\ngeçerli boşluklu son.\n"},
    "bosluk-tam-1sn": {"s": "1\n00:00:00,000 --> 00:00:00,500\nbir\n\n2\n00:00:01,500 --> 00:00:03,800\niki üç dört\n"},
    "alti-saniye-siniri": {"s": "1\n00:00:00,000 --> 00:00:06,000\na b c d e f\n\n2\n00:00:06,000 --> 00:00:06,500\ng\n\n"
                                "3\n00:00:06,500 --> 00:00:12,600\nh\n\n4\n00:00:12,600 --> 00:00:13,000\ni\n"},
    "noktalama-kapanis": {"s": "1\n00:00:00,000 --> 00:00:00,700\ndedi \"bitti.\"\n\n2\n00:00:00,700 --> 00:00:01,000\n(evet!)\n\n"
                               "3\n00:00:01,000 --> 00:00:01,400\npeki…\n\n4\n00:00:01,400 --> 00:00:02,000\nya sonra?»\n\n"
                               "5\n00:00:02,000 --> 00:00:02,900\n3.5 sürüm v2.\n\n6\n00:00:02,900 --> 00:00:03,100\nson\n"},
    "sahne-siniri-kirpma": {"s": "1\n00:00:11,000 --> 00:00:11,500\nson\n\n2\n00:00:11,500 --> 00:00:11,900\nilk\n"},
    "ms-yuvarlama": {"s": "1\n00:00:01,063 --> 00:00:01,438\nbir\n\n2\n00:00:41,070 --> 00:00:41,405\niki üç.\n"},
    "42den-uzun-kelime": {"s": "1\n00:00:00,000 --> 00:00:01,000\nkısa\nAntidisestablishmentarianismçokuzunkelimeburada\n\n"
                               "2\n00:00:01,000 --> 00:00:01,600\nsonra bitti.\n"},
    "tam-10sn-son-bolum": {"b": "0:00 A\n0:29 B\n0:59 C\n"},
}
ELLE_KOD = {"az-sahne": 1, "kisa-orta-bolum": 1, "kisa-son-bolum": 1, "bos-baslik": 1, "eksik-kelime-dosyasi": 2,
            "bozuk-json": 2, "yanlis-arguman": 2, "sure-eksik": 2}


def oz_denetim():
    hatalar = 0
    for ad, m, dosyalar, bicim in durumlar():
        kok = tempfile.mkdtemp(prefix="a6-")
        try:
            r = calistir(REF, kok, kur(kok, m, dosyalar, bicim), bicim, "ref")
        finally:
            shutil.rmtree(kok, ignore_errors=True)
        beklenen_kod = ELLE_KOD.get(ad, 0)
        sorun = []
        if r["kod"] != beklenen_kod:
            sorun.append(f"kod {r['kod']} != {beklenen_kod} ({r['err']})")
        for anahtar, metin in ELLE.get(ad, {}).items():
            if (r[anahtar] or b"").decode("utf-8") != metin:
                sorun.append(f"{anahtar} farklı:\n--- gelen\n{(r[anahtar] or b'').decode('utf-8')}\n--- elle\n{metin}")
        durum = "TAMAM" if not sorun else "SORUN"
        hatalar += bool(sorun)
        print(f"{durum:5} {ad} (kod {r['kod']})" + ("".join("\n      " + s for s in sorun)))
    print(f"\n{len(durumlar()) - hatalar}/{len(durumlar())} durum referansta beklendiği gibi")
    return 1 if hatalar else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) == 2 and sys.argv[1] == "--oz-denetim":
        sys.exit(oz_denetim())
    if len(sys.argv) != 2:
        print(__doc__); sys.exit(2)
    print(json.dumps(puanla(sys.argv[1]), ensure_ascii=False, indent=2))

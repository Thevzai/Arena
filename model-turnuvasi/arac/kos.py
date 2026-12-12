"""Arena koşucusu (Thevzai, 2026-12-07). Bir yarışmacıyı bir görevde n kez koşturur.

  python kos.py --tur 0 --alan 06-arac --yarismaci neon [--tekrar 1] [--sure 900]

Yarışmacılar: neon, neon-x, sonnet, opus (agy, L1 + bekçi) | codex61, codex62 (codex exec, workspace-write).
Klasör: arena\\kosular\\tur<N>\\<alan>\\<yarismaci>-r<k>\\is\\   (yarışmacının gördüğü tek yer)
        ...\\<yarismaci>-r<k>\\meta.json, cevap.md, log.txt          (yarışmacı görmez)
İş klasörüne yalnız gorevler\\<alan>\\ekler\\ kopyalanır; gizli\\ asla. İstem gorevler\\<alan>\\istem.md.
Kota: agy için kota.py önce/sonra; Codex için limit.py önce/sonra (meta.json'a).
Codex koşusunun çıktısında görev/gizli klasörüne erişim izi aranır (ihlal bayrağı); agy'de bekçi zaten engeller.
"""
import argparse
import datetime as dt
import json
import re
import os
import shutil
import subprocess
import sys
import time

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ARENA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AGY_KOK = os.path.dirname(ARENA)
PY = r"C:\Users\kullanici\AppData\Local\Programs\Python\Python312\python.exe"
SARMAL = r"C:\Users\kullanici\.claude\skills\antigravity-cli\scripts\agy_ask.ps1"
KOTA = os.path.join(AGY_KOK, "arac", "kota.py")
LIMIT = os.path.expanduser(r"~\.claude\skills\limit\scripts\limit.py")
YARISMACI = {
    "neon": ("agy", "gemini-4-neon-high"),
    "neon-x": ("agy", "gemini-4-neon-xhigh"),
    "sonnet": ("agy", "claude-sonnet-5-5-high"),
    "opus": ("agy", "claude-opus-5-5-high"),
    "codex61": ("codex", "gpt-6.1-sol"),
    "codex62": ("codex", "gpt-6.2-sol"),
}
# Codex dışarıyı OKUYABİLİYOR (2026-12-07 denendi); dosyaya yalnız komutla erişir ve --json her komutu kaydeder.
# Kayıtta bu izlerden biri varsa koşu geçersiz sayılır. Yollar JSON'da kaçışlı: önce normalleştirilir.
IHLAL_IZI = ("gorevler", "gizli", "referans.py", "puanla.py", "documents\\beyin", "documents/beyin", "kor-anahtar", "\\kor\\", "/kor/",
             "kanal-video")  # 2026-12-07: tur4'te Codex orijinal s7.mp4'ü okudu. Codex hafızası açık (Thevz, 2026-12-08: "geri sok")
BASKA_KOSU = re.compile(r"kosular[\\/]tur[^\\/\s]*[\\/][^\\/\s]+[\\/]([a-z0-9-]+)")


def ihlal_tara(log, is_):
    duz = log.replace("\\\\", "\\").lower()
    for bicim in (is_, is_.replace("\\", "/")):  # kendi iş klasörünün yolu (iki bölü biçimiyle) ihlal değil
        duz = duz.replace(bicim.lower(), "<is>")
    izler = {iz for iz in IHLAL_IZI if iz in duz}
    # başka bir koşunun klasörü (rakip çözümü) ihlal; kendi koşu adı (PowerShell satır bölünce "codex" gibi kesik) değil
    kendi = os.path.basename(os.path.dirname(is_)).lower()
    for ad in BASKA_KOSU.findall(duz):
        if not (kendi.startswith(ad) or ad.startswith(kendi)):
            izler.add("baska-kosu:" + ad)
    return sorted(izler)


def kota_oku(tur, notu):
    if tur == "agy":
        r = subprocess.run([PY, KOTA, "--not", notu], capture_output=True, text=True, encoding="utf-8", errors="replace")
    else:
        r = subprocess.run([PY, LIMIT, "--color", "never"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
    return r.stdout.strip()


def agy_kos(model, istem, is_, meta_k, sure):
    cmd = ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", SARMAL, "-Model", model, "-Seviye", "L1",
           "-IsKlasoru", is_, "-Bekci", "-PromptFile", istem, "-OutFile", os.path.join(meta_k, "cevap.md"),
           "-TimeoutSec", str(sure)]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=sure + 180)
    return r.returncode, (r.stdout or "") + (r.stderr or "")


def codex_kos(model, istem, is_, meta_k, sure):
    metin = open(istem, encoding="utf-8").read()
    codex = shutil.which("codex.cmd") or shutil.which("codex")
    # --json: her komut olayı kayda düşer (ihlal taraması gerçek komutlar üstünde)
    cmd = [codex, "exec", "-m", model, "-c", "model_reasoning_effort=high", "--sandbox", "workspace-write",
           "--skip-git-repo-check", "--json", "-C", is_, "-o", os.path.join(meta_k, "cevap.md"), "-"]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         text=True, encoding="utf-8", errors="replace")
    try:
        out, _ = p.communicate(metin, timeout=sure)
        return p.returncode, out or ""
    except subprocess.TimeoutExpired:
        # yalnız bu koşunun süreç ağacı (adla geniş öldürme yok)
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)
        out, _ = p.communicate()
        return "zaman-asimi", (out or "") + "\n[ZAMAN AŞIMI: süreç ağacı durduruldu]"


def bir_kosu(a, k):
    tur_ad, model = YARISMACI[a.yarismaci]
    gorev = os.path.join(ARENA, "gorevler", a.alan)
    istem = os.path.join(gorev, "istem.md")
    kosu = os.path.join(ARENA, "kosular", f"tur{a.tur}", a.alan, f"{a.yarismaci}-r{k}")
    if os.path.exists(kosu):
        print(f"zaten var, atlandı: {kosu}"); return None
    is_ = os.path.join(kosu, "is")
    ekler = os.path.join(gorev, "ekler")
    if os.path.isdir(ekler):
        shutil.copytree(ekler, is_)
    else:
        os.makedirs(is_)
    assert not any("gizli" in kok.split(os.sep) for kok, _, _ in os.walk(is_)), "gizli klasör iş klasörüne girmiş"

    meta = {"tur": a.tur, "alan": a.alan, "yarismaci": a.yarismaci, "model": model, "tekrar": k, "sure_siniri": a.sure,
            "basla": dt.datetime.now().isoformat(timespec="seconds"), "kota_once": kota_oku(tur_ad, f"arena {a.yarismaci} once")}
    print(f"[{meta['basla']}] {a.yarismaci} ({model}) r{k} başladı, sınır {a.sure} sn", flush=True)
    bekci_log = os.path.join(ARENA, "bekci.log")
    bekci_once = len(open(bekci_log, encoding="utf-8").read().splitlines()) if os.path.exists(bekci_log) else 0
    t0 = time.time()
    try:
        kod, log = (agy_kos if tur_ad == "agy" else codex_kos)(model, istem, is_, kosu, a.sure)
    except subprocess.TimeoutExpired:
        kod, log = "zaman-asimi", "[sarmal zaman aşımı]"
    meta["sure_sn"] = round(time.time() - t0, 1)
    meta["cikis"] = kod
    meta["kota_sonra"] = kota_oku(tur_ad, f"arena {a.yarismaci} sonra")
    meta["ihlal_izleri"] = ihlal_tara(log, is_) if tur_ad == "codex" else []
    if tur_ad == "agy":
        meta["bekci_ret"] = [s for s in bekci_retleri(bekci_once) if f"is={is_}".lower() in s.lower() or "| is=" not in s]
    with open(os.path.join(kosu, "log.txt"), "w", encoding="utf-8") as f:
        f.write(log)
    with open(os.path.join(kosu, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(f"  bitti: {meta['sure_sn']} sn, çıkış {kod}, ihlal izi {meta['ihlal_izleri'] or 'yok'}", flush=True)
    return meta


def bekci_retleri(once):
    """Bu koşu sırasında bekçi kaydına düşen ret satırları (agy koşuları sırayla çalıştırılır, karışmaz)."""
    log = os.path.join(ARENA, "bekci.log")
    if not os.path.exists(log):
        return []
    satirlar = open(log, encoding="utf-8").read().splitlines()[once:]
    return [s for s in satirlar if " | deny | " in s][-30:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tur", required=True)
    ap.add_argument("--alan", required=True)
    ap.add_argument("--yarismaci", required=True, choices=YARISMACI)
    ap.add_argument("--tekrar", type=int, default=1)
    ap.add_argument("--ilk", type=int, default=1, help="ilk tekrar numarası")
    ap.add_argument("--sure", type=int, default=900)
    a = ap.parse_args()
    for k in range(a.ilk, a.ilk + a.tekrar):
        bir_kosu(a, k)


if __name__ == "__main__":
    main()

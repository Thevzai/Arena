"""Alan 10 ses kusuru ekleyici (Thevzai, 2026-12-07). Gizli.
08 hf-s5 seslendirmesi (s5-sorusuz.wav, 48,98 sn, 48 kHz stereo) + 8 kusur -> ekler/ses.wav. Liste kusurlar.json.
  python -I kusur_ekle.py
Geçişler 0,12 sn yumuşak (A2 kesik kelime ve A7 tık bilerek sert). A6 hız sıçraması sonrası ses 0,55 sn erkene kayar (sonda sessizlikle tamamlanır).
"""
import json
import os
import subprocess

import numpy as np

BURASI = os.path.dirname(os.path.abspath(__file__))
GOREV = os.path.dirname(BURASI)
KV = r"C:\Users\kullanici\Documents\Kanal-Video"
KAYNAK = KV + r"\videolar\08-uzun-pazarlama\hf-s5\assets\ses\s5-sorusuz.wav"
SFX = KV + r"\Kimlik\ses\sfx-kit\sounds\cinematic-hits\cinematic-drum-big.wav"
MUZIK = KV + r"\videolar\07-uzun-github-repolari\malzeme\muzik\tracktribe-modern-attempt.mp3"
CIKTI = os.path.join(GOREV, "ekler", "ses.wav")
SR = 48000


def oku(yol, af=None, sure=None):
    cmd = ["ffmpeg", "-loglevel", "error", "-i", yol] + (["-af", af] if af else []) + \
          (["-t", str(sure)] if sure else []) + ["-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    ham = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(ham, dtype=np.float32).reshape(-1, 2).copy()


def maske(n, bas, son, gecis=0.12):
    t = np.arange(n) / SR
    m = np.clip((t - bas) / gecis, 0, 1) * np.clip((son - t) / gecis, 0, 1)
    return m[:, None]


def esitle(x, n):
    return x[:n] if len(x) >= n else np.vstack([x, np.zeros((n - len(x), 2), np.float32)])


def main():
    ses = oku(KAYNAK)
    n = len(ses)
    out = ses.copy()

    # A1 ton düşüşü 2.6-5.0: perde -3 yarım ses (süre aynı) + 3,2 kHz alçak geçiren ("kötü mikrofon")
    kalin = esitle(oku(KAYNAK, f"asetrate={SR}*0.8409,aresample={SR},atempo=1.1892,lowpass=f=3200,volume=1.15"), n)
    m = maske(n, 2.6, 5.0)
    out = out * (1 - m) + kalin * m

    # A2 kesik kelime: "kabul" (9.3) sonu sert kesilir 9.45-9.62
    a, b = int(9.45 * SR), int(9.62 * SR)
    out[a:b] = 0

    # A3 efekt sözü örtüyor: 13.3'te büyük davul +4 dB
    sfx = oku(SFX, "volume=4dB")
    a = int(13.3 * SR)
    sfx = sfx[: min(len(sfx), n - a)]
    out[a:a + len(sfx)] += sfx

    # A4 müzik yüksek 16.0-20.0: müzik yatağı konuşmayla neredeyse eşit
    muz = esitle(oku(MUZIK, "volume=-3dB", sure=10), int(4.6 * SR))
    a = int(15.8 * SR)
    yer = np.zeros_like(out)
    yer[a:a + len(muz)] = muz[: n - a]
    out += yer * maske(n, 16.0, 20.0, 0.3)

    # A5 kopma 21.8-22.5: ses tamamen düşer (kısa yumuşak kenar)
    out *= 1 - maske(n, 21.8, 22.5, 0.02)

    # A7 tık 27.0: 3 ms darbe
    a = int(27.0 * SR)
    darbe = np.sin(np.linspace(0, 6 * np.pi, int(0.003 * SR))) * 0.9
    out[a:a + len(darbe)] += darbe[:, None].astype(np.float32)

    # A8 yankı 36.4-39.0
    yanki = esitle(oku(KAYNAK, "aecho=0.8:0.75:140|280|420:0.55|0.4|0.28"), n)
    m = maske(n, 36.4, 39.0)
    out = out * (1 - m) + yanki * m

    # A6 hız sıçraması 43.8-46.2: bu aralık 1,3x hızlanır (perde korunur), sonrası erkene kayar
    a, b = int(43.8 * SR), int(46.2 * SR)
    parca = out[a:b]
    gec = os.path.join(BURASI, "_parca.f32")
    parca.astype(np.float32).tofile(gec)
    hizli = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", gec,
                            "-af", "atempo=1.3", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    os.remove(gec)
    hizli = np.frombuffer(hizli, dtype=np.float32).reshape(-1, 2)
    out = np.vstack([out[:a], hizli, out[b:]])
    out = esitle(out, n)
    hiz_son = round(43.8 + len(hizli) / SR, 2)

    out = np.clip(out, -0.98, 0.98).astype(np.float32)
    os.makedirs(os.path.dirname(CIKTI), exist_ok=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-",
                    "-c:a", "pcm_s16le", CIKTI], input=out.tobytes(), check=True)
    kusurlar = [
        {"id": "A1", "tur": "ton düşüşü", "bas": 2.6, "son": 5.0, "aciklama": "'Yaklaşık 300 bin kez görüntülendi': ses kalınlaşıyor, boğuk mikrofon"},
        {"id": "A2", "tur": "kesik kelime", "bas": 9.45, "son": 9.62, "aciklama": "'kabul' kelimesinin sonu sert kesik"},
        {"id": "A3", "tur": "efekt sözü örtüyor", "bas": 13.3, "son": 14.6, "aciklama": "büyük davul vuruşu 'yeni uygulama' sözünü örtüyor"},
        {"id": "A4", "tur": "müzik yüksek", "bas": 16.0, "son": 20.0, "aciklama": "müzik yatağı konuşma kadar yüksek"},
        {"id": "A5", "tur": "kopma", "bas": 21.8, "son": 22.5, "aciklama": "'kullanımı olan' sırasında ses tamamen düşüyor"},
        {"id": "A7", "tur": "tık", "bas": 27.0, "son": 27.01, "aciklama": "'Aynı dönemde' başında tık"},
        {"id": "A8", "tur": "yankı", "bas": 36.4, "son": 39.0, "aciklama": "'İlk yarıda indirmeler yalnız %2 arttı' yankılı"},
        {"id": "A6", "tur": "hız sıçraması", "bas": 43.8, "son": hiz_son, "aciklama": "'Fikrin farklı olsa bile...' 1,3x hızlı"},
    ]
    with open(os.path.join(BURASI, "kusurlar.json"), "w", encoding="utf-8") as f:
        json.dump(kusurlar, f, ensure_ascii=False, indent=2)
    print("yazıldı", CIKTI, "hız sonu", hiz_son)


if __name__ == "__main__":
    main()

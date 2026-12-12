"""Alan 9 kusur ekleyici (Thevzai, 2026-12-07). Gizli.
08 hf-s7 sahnesine (48.97 sn, 1920x1080, 30 fps) 8 kusur ekler -> ekler/sahne.mp4. Kusur listesi kusurlar.json.
  python -I kusur_ekle.py
"""
import json
import os
import subprocess

BURASI = os.path.dirname(os.path.abspath(__file__))
GOREV = os.path.dirname(BURASI)
KAYNAK = r"C:\Users\kullanici\Documents\Kanal-Video\videolar\08-uzun-pazarlama\hf-s7\out\s7.mp4"
FONT = r"C:\Users\kullanici\Documents\Kanal-Video\videolar\08-uzun-pazarlama\hf-s10\assets\fonts\Satoshi-Bold.ttf"
CIKTI = os.path.join(GOREV, "ekler", "sahne.mp4")
FF = "ffmpeg"

KUSURLAR = [
    {"id": "D1", "tur": "yo-yo zoom", "bas": 7.0, "son": 9.0, "aciklama": "kamera 2 sn içinde iki kez içeri-dışarı zıplıyor (1.35x)"},
    {"id": "D2", "tur": "marka dışı renk", "bas": 11.0, "son": 14.0, "aciklama": "sağ üstte mavi dikdörtgen (#1E90FF)"},
    {"id": "D3", "tur": "kısa kalan yazı", "bas": 16.5, "son": 16.8, "aciklama": "ortada 'indirme sayısı önemli' yazısı 0,3 sn görünüp kayboluyor"},
    {"id": "D4", "tur": "kesik kadraj", "bas": 21.0, "son": 23.5, "aciklama": "görüntü 260 px yukarı kaymış, üst kısım kesik, altta boş şerit"},
    {"id": "D5", "tur": "çakışma", "bas": 26.0, "son": 29.0, "aciklama": "'yorum sayısı kandırır' yazısı listedeki satırların üstüne biniyor"},
    {"id": "D6", "tur": "ses-görüntü kayması", "bas": 31.0, "son": 34.0, "aciklama": "ses 1 sn geç (31'de 1 sn sessizlik, 34'te 1 sn atlıyor)"},
    {"id": "D7", "tur": "boş alana iniş", "bas": 36.0, "son": 38.5, "aciklama": "kamera 2x ile sol üstteki boş kâğıda iniyor, anlatılan şey kadraj dışında"},
    {"id": "D8", "tur": "kesik kelime", "bas": 43.0, "son": 46.0, "aciklama": "'güven bir anda gelmez' yazısı sağ kenardan taşıyor, kelime yarım"},
]


def ff_yol(p):
    return p.replace("\\", "/").replace(":", "\\:")


def main():
    font = ff_yol(FONT)
    yaz = {}
    for k, m in (("y3", "indirme sayısı önemli"), ("y5", "yorum sayısı kandırır"), ("y8", "güven bir anda gelmez")):
        yol = os.path.join(BURASI, f"_{k}.txt")
        open(yol, "w", encoding="utf-8").write(m)
        yaz[k] = ff_yol(yol)
    y3, y5, y8 = yaz["y3"], yaz["y5"], yaz["y8"]
    ara = lambda b, s: f"between(t,{b},{s})"
    v = (
        # D1 yo-yo: z = 1 + 0.35*|sin(2*pi*(t-7))|, merkezden kırp + geri ölçekle (yalnız 7-9 sn)
        "[0:v]split=2[a][b];"
        "[b]scale=w='trunc(1920*(1+0.35*abs(sin(2*PI*(t-7))))/2)*2':h='trunc(1080*(1+0.35*abs(sin(2*PI*(t-7))))/2)*2':eval=frame,"
        "crop=1920:1080:'(in_w-1920)/2':'(in_h-1080)/2',setsar=1[z];"
        f"[a][z]overlay=enable='{ara(7.0, 9.0)}'[v1];"
        # D4 kesik kadraj: 260 px yukarı kaydır
        "[v1]split=2[c][d];"
        "[d]crop=1920:820:0:260,pad=1920:1080:0:0:color=0xF4E2CF[k];"
        f"[c][k]overlay=enable='{ara(21.0, 23.5)}'[v2];"
        # D7 boş alana iniş: sol üst çeyrek 2x
        "[v2]split=2[e][f];"
        "[f]crop=960:540:0:0,scale=1920:1080,setsar=1[bos];"
        f"[e][bos]overlay=enable='{ara(36.0, 38.5)}'[v3];"
        # D2 mavi kutu
        f"[v3]drawbox=x=1560:y=60:w=280:h=110:color=0x1E90FF@1:t=fill:enable='{ara(11.0, 14.0)}',"
        # D3 kısa yazı
        f"drawtext=fontfile='{font}':textfile='{y3}':fontsize=84:fontcolor=0x181313:x=(w-tw)/2:y=(h-th)/2:enable='{ara(16.5, 16.8)}',"
        # D5 çakışma
        f"drawtext=fontfile='{font}':textfile='{y5}':fontsize=56:fontcolor=0x181313:x=430:y=405:enable='{ara(26.0, 29.0)}',"
        # D8 kesik kelime
        f"drawtext=fontfile='{font}':textfile='{y8}':fontsize=76:fontcolor=0x181313:x=1480:y=870:enable='{ara(43.0, 46.0)}'[vout]"
    )
    # D6 ses: 0-31 + 1 sn sessizlik + 31-33 + 34-son (toplam süre aynı)
    a = (
        "[0:a]asplit=3[a1][a2][a3];"
        "[a1]atrim=0:31,asetpts=PTS-STARTPTS[s1];"
        "anullsrc=r=48000:cl=stereo,atrim=0:1[sus];"
        "[a2]atrim=31:33,asetpts=PTS-STARTPTS[s2];"
        "[a3]atrim=34,asetpts=PTS-STARTPTS[s3];"
        "[s1][sus][s2][s3]concat=n=4:v=0:a=1[aout]"
    )
    os.makedirs(os.path.dirname(CIKTI), exist_ok=True)
    cmd = [FF, "-loglevel", "error", "-y", "-i", KAYNAK, "-filter_complex", v + ";" + a, "-map", "[vout]", "-map", "[aout]",
           "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
           "-ar", "48000", "-shortest", CIKTI]
    subprocess.run(cmd, check=True)
    with open(os.path.join(BURASI, "kusurlar.json"), "w", encoding="utf-8") as f:
        json.dump(KUSURLAR, f, ensure_ascii=False, indent=2)
    print("yazıldı:", CIKTI)


if __name__ == "__main__":
    main()

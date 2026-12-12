"""Test sahnelerini (agy Opus 5.5 çıktısı, seek(t) canvas) HyperFrames projesine sarar.
Sahnenin çizim kodu değişmez: yalnız kök div, GSAP saati, fontların proje içinden yüklenmesi,
canlı önizleme döngüsünün durdurulması. Kullanım: python hf_uyarla.py
"""
import pathlib, re, shutil

R = pathlib.Path(__file__).parent
GSAP = pathlib.Path(r"C:\Users\kullanici\Documents\Kanal-Video\videolar\01-gozlem-short\hf\assets\vendor\gsap.min.js")
WF = pathlib.Path(r"C:\Windows\Fonts")
ROWAN = pathlib.Path(r"C:\Users\kullanici\Documents\Kanal-Video\Kimlik\font\rowan")
SURE = 8

FONTS = {
    "A": [("Segoe UI", WF / "segoeui.ttf", 400), ("Segoe UI", WF / "seguisb.ttf", 600),
          ("Segoe UI", WF / "segoeuib.ttf", 700), ("Consolas", WF / "consola.ttf", 400),
          ("Consolas", WF / "consolab.ttf", 700)],
    # B'nin tarz dosyası Rowan istedi; Edge ekran görüntüsünde Rowan kurulu olmadığı için yedeğe düşmüştü.
    "B": [("Rowan", ROWAN / "Rowan-Bold.ttf", 700), ("Rowan", ROWAN / "Rowan-Bold.ttf", 800),
          ("Century Gothic", WF / "GOTHIC.TTF", 400), ("Century Gothic", WF / "GOTHICB.TTF", 700)],
}
# canlı önizleme döngüsünü başlatan satırlar (sahneye göre)
DONGU = {"A": "window.seek(0);manual=false;", "B": "render(0);\nrequestAnimationFrame(loop);"}
DONGU_YENI = {"A": "window.seek(0);manual=true;", "B": "playing=false;render(0);"}

for k in "AB":
    d = R / f"hf-test{k}"
    (d / "vendor").mkdir(parents=True, exist_ok=True)
    (d / "font").mkdir(exist_ok=True)
    shutil.copy(GSAP, d / "vendor/gsap.min.js")
    h = (R / f"sahne-{k}.html").read_text(encoding="utf-8")
    assert h.count(DONGU[k]) == 1, k
    h = h.replace(DONGU[k], DONGU_YENI[k])
    # önizleme döngüsünü tümüyle çıkar (lint: performance.now / requestAnimationFrame)
    if k == "A":
        h, n = re.subn(r"/\* -+ real-time preview.*?requestAnimationFrame\(tick\);\n\}\nrequestAnimationFrame\(tick\);\n", "", h, flags=re.S)
    else:
        h, n = re.subn(r"function loop\(now\)\{.*?requestAnimationFrame\(loop\);\n\}\n", "", h, flags=re.S)
    assert n == 1, (k, n)
    ff, yukle = [], []
    for ad, src, w in FONTS[k]:
        shutil.copy(src, d / "font" / src.name)
        ff.append(f'@font-face{{font-family:"{ad}";src:url("font/{src.name}");font-weight:{w};}}')
        yukle.append(f'document.fonts.load("{w} 40px \\"{ad}\\"")')
    h = h.replace("</head>", "<style>" + "".join(ff) + "</style>\n"
                  '<script src="vendor/gsap.min.js"></script>\n</head>', 1)
    body_ac = re.search(r"<body[^>]*>", h)
    h = h[:body_ac.end()] + (f'\n<div id="root" data-composition-id="main" data-start="0" '
                             f'data-duration="{SURE}" data-width="1920" data-height="1080">') + h[body_ac.end():]
    saat = f"""<script>
window.__timelines = window.__timelines || {{}};
Promise.all([{",".join(yukle)}]).then(() => {{
  window.seek(0);
  const tl = gsap.timeline({{ paused: true }});
  tl.to({{ v: 0 }}, {{ v: 1, duration: {SURE}, ease: "none", onUpdate() {{ window.seek(tl.time()); }} }}, 0);
  window.__timelines["main"] = tl;
}});
</script>
"""
    h = h.replace("</body>", "</div>\n" + saat + "</body>", 1)
    (d / "index.html").write_text(h, encoding="utf-8")
    print(k, "tamam", d)

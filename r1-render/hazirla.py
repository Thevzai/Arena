# R1: iki ornek sahneyi HyperFrames projesine en kucuk uyarlamayla kopyalar. Kaynaklara dokunmaz.
import re, shutil, pathlib
K = pathlib.Path(r"C:\Users\kullanici\Documents\Kanal-Video")
R = K / "deneme" / "r1-render"
FONT = {"Rowan-Bold.woff2": K/"Kimlik/font/rowan/Rowan-Bold.woff2",
        "Satoshi-Medium.ttf": K/"Kimlik/font/etiket-adaylari/satoshi/Satoshi-Medium.ttf",
        "Satoshi-Bold.ttf": K/"Kimlik/font/etiket-adaylari/satoshi/Satoshi-Bold.ttf"}

def proje(ad, kaynak, sure, resimler=()):
    d = R / ad; (d/"font").mkdir(parents=True, exist_ok=True)
    for n, p in FONT.items(): shutil.copy(p, d/"font"/n)
    for r in resimler:
        (d/pathlib.Path(r).parent).mkdir(parents=True, exist_ok=True); shutil.copy(kaynak.parent/r, d/r)
    h = kaynak.read_text(encoding="utf-8")
    h = re.sub(r'url\("[^"]*/(Rowan-Bold\.woff2|Satoshi-Medium\.ttf|Satoshi-Bold\.ttf)"\)', r'url("font/\1")', h)
    # eski hat icin: DURATION her iki sayfada da olsun
    h = h.replace("</head>", f"<script>window.DURATION = window.DURATION || {sure};</script>\n</head>", 1)
    (d/"eski.html").write_text(h, encoding="utf-8")       # eski hat (capture.mjs) bunu ceker
    # HyperFrames: govde icerigi kok kompozisyona sarilir, hf-seek -> window.seek
    h2 = re.sub(r"<body>", f'<body>\n<div id="root" data-composition-id="main" data-start="0" data-duration="{sure}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden">', h, 1)
    h2 = h2.replace("</body>", """</div>
<script>
window.addEventListener("hf-seek", (e) => { if (window.seek) window.seek(e.detail.time); });
</script>
</body>""", 1)
    (d/"index.html").write_text(h2, encoding="utf-8")
    shutil.copy(K/"ornek-kalite/capture.mjs", d/"capture.mjs")
    shutil.copy(K/"ornek-kalite/render_paralel.ps1", d/"render_paralel.ps1")

proje("v2e", K/"ornek-kalite/index-v2e.html", 7, ["gorsel/isaret-ince.png"])
proje("domino", K/"videolar/06-uzun-opus-56/malzeme/3d/domino.html", 16)
print("tamam")

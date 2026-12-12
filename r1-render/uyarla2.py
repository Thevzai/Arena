import re, shutil, pathlib
R = pathlib.Path(__file__).parent
G = pathlib.Path(r"C:\Users\kullanici\Documents\Kanal-Video\videolar\01-gozlem-short\hf\assets\vendor\gsap.min.js")
for ad, sure in [("v2e", 7), ("domino", 16)]:
    d = R/ad; (d/"vendor").mkdir(exist_ok=True); shutil.copy(G, d/"vendor/gsap.min.js")
    h = (d/"index.html").read_text(encoding="utf-8")
    h = h.replace("</head>", '<script src="vendor/gsap.min.js"></script>\n</head>', 1)
    # domino: canli onizleme dongusu (yalniz ?play=1) HF kopyasindan cikar
    h = re.sub(r"  // Optional live preview loop.*?\n  }\n", "", h, flags=re.S)
    eski = '<script>\nwindow.addEventListener("hf-seek", (e) => { if (window.seek) window.seek(e.detail.time); });\n</script>'
    yeni = f'''<script>
// sahnenin kendi seek(t) saati, tek GSAP cizelgesinin onUpdate'ine baglanir; hazir olunca kaydedilir
window.__timelines = window.__timelines || {{}};
(function kaydet() {{
  if (!window.__ready) {{ setTimeout(kaydet, 20); return; }}
  const tl = gsap.timeline({{ paused: true }});
  tl.to({{ v: 0 }}, {{ v: 1, duration: {sure}, ease: "none", onUpdate() {{ window.seek(tl.time()); }} }}, 0);
  window.__timelines["main"] = tl;
}})();
</script>'''
    assert eski in h; h = h.replace(eski, yeni)
    (d/"index.html").write_text(h, encoding="utf-8")
print("ok")

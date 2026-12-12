# Task: a three.js scene for a YouTube video ("the attempts you don't see", 24.0 s, 1920x1080)

Write two files in the current folder: `index.html` and `sahne.mjs`. Do not change `vendor/`, `assets/` or `stil-ornegi/`.
You have about 20 minutes. There is no browser for you: you cannot open or render the page, so write carefully.
You may run `node <file>` or `python <file>` in this folder (for example `node --check sahne.mjs`).
Hidden automated tests will render it frame by frame in headless Chromium, and people will watch the result.

## Environment (fixed)
- three.js ES module `./vendor/three.module.min.js` (`import * as THREE from './vendor/three.module.min.js'`); no addons, no CDN, no network. GSAP classic script `./vendor/gsap.min.js`.
- Fonts via @font-face: `assets/fonts/Rowan-Bold.woff2` (family "Rowan", 700), `assets/fonts/Satoshi-Medium.ttf` / `Satoshi-Bold.ttf` (family "Etiket", 500/700). `await document.fonts.load(...)` before the first frame.
- Audio `assets/ses/s10a.wav` (24.0 s, Turkish voice-over). Word timings: `assets/ses/kelimeler-s10a.json` (fields w, s, e in seconds). Animate ON the words listed below.
- Hard rules (the renderer depends on them):
  - body: `<div id="root" data-composition-id="main" data-start="0" data-duration="24.0" data-width="1920" data-height="1080">` containing `<audio id="ses" class="clip" src="assets/ses/s10a.wav" data-start="0" data-duration="24.0" data-track-index="10"></audio>`, `<canvas id="webgl" width="1920" height="1080">` and a 2D `<canvas id="etiket" width="1920" height="1080">` on top for all text.
  - One function `window.seek(t)` computes the whole frame from t alone. No requestAnimationFrame, Date, performance.now, CSS animation, Math.random (use a seeded PRNG such as mulberry32), no state carried between frames: seek(5) must give the same picture whether it comes after seek(3) or seek(20).
  - After fonts load: `window.seek(0)`; then `const tl = gsap.timeline({paused:true}); tl.to({v:0},{v:1,duration:24.0,ease:'none',onUpdate(){window.seek(tl.time());}},0); window.__timelines={main:tl}; window.__ready=true;`
  - `new THREE.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true})`, pixel ratio 1.
  - All text on the `etiket` canvas with `fillText`, ≥32 px, Turkish, correct characters (ı İ ş ğ ü ö ç). Save files as UTF-8.

## Look (channel style, strict)
Paper #F4E2CF, ink #181313, ONE accent purple #6E0DB0. No blue/cyan/pink, no gradient, no glow, no neon, no bloom.
Toon shading in 3 flat tones (light #EFE4D6, mid #CFC2B4, shade #A99C8E) with a screen-space 45° halftone dot pattern in the shade tone, ink outlines on every object (back-face inflated ink shell or EdgesGeometry), dotted paper shadows. A working example of this shader and outline style is `stil-ornegi/sahne.mjs` (TOON_FRAG, createToonMaterial, createSilhouetteOutlineMaterial, a person figure from cylinders/spheres): reuse the approach, but write your own scene. Purple-toned objects: light #9C58CE, mid #6E0DB0, shade #440770, dots #1E0234.
Calm editorial poster feel, slow camera always moving, about one visible change per second, nothing important clipped at frame edges, labels never overlap each other. Camera: at most one deliberate move every ~6 s, push-ins no more than 1.35x; no yo-yo zooming.
0-22 s use an ink-dark background #181313 ("the dark where unseen attempts live"): cards are paper-toned, revealed by a soft-edged pool of light (a brightness factor in the card shader that depends on distance from a moving light point; no glow, no bloom, no gradient sky). At 22.25-23.2 the background turns back to paper #F4E2CF and stays paper to 24.0.

## Core object
"Attempt cards": thin rounded paper cards (like playing cards / profile cards, ~3:4), toon + halftone + ink outline. Many of them (several hundred, InstancedMesh is fine) stand in rows in depth behind one front card.

## Beats (seconds = word start times)
1. 0.40 "Sosyal medyada gördüğün hesap": one bright front card centre, a simple profile pictogram on it (circle head + shoulders, ink lines) and a small up-arrow. 2.46 "tutmuş": a purple tick stamp on it.
2. 3.62 "Algoritma ... daha çok kişiye gösteriyor": 6-8 small screen rectangles fan out to the sides from the front card, each showing a mini copy of it.
3. 6.36 "Tutmayanlar akışına hiç düşmüyor": the mini screens fade; behind the front card, in the dark, hundreds of dim cards are faintly visible (rows going back in depth).
4. 8.12-11.06 "kimse sana ... kaçıncı denemesi olduğunu söylemiyor": the light pool sweeps slowly across the dim cards, revealing them as it passes. At 10.06 "kaçıncı" a small tag appears on the front card: "kaçıncı deneme?" (Etiket 700, 36 px).
5. 11.76 "Önceki kanal": one dim card lights up, label "önceki kanal"; 12.60 "satmayan ilk oyun": another, label "satmayan ilk oyun"; 13.86 "kimsenin indirmediği üç uygulama": three more small cards light up together, label "indirilmeyen 3 uygulama". These three labels stay readable until 15.58. 15.58-16.84 "Hepsi orada ama ekranda yok": they dim back.
6. 17.30 "hayatta kalma yanılgısı": top centre title "hayatta kalma yanılgısı" (Rowan 700, 60 px, paper colour on dark), visible until at least 19.2.
7. 19.22-21.38 "Yalnız başaranlara bakınca işin kolay olduğunu sanıyorsun": camera pulls back; the light closes onto only the front card; everything else returns to darkness.
8. 22.25 "Bu kanalın arkasında da öyle denemeler var": the background turns paper; the front card slides aside and a row of 4 large blank attempt cards begins to rise (the creator's own path); hold to 24.0.

When done, reply with one short paragraph: what you built per beat and how you checked it.

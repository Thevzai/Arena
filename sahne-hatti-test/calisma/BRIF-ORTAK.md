# Shared brief · {{VIDEO_ADI}} scenes (read fully before the scene brief)

<!-- AKIL: {{...}} alanlarini doldur, bu yorum satirini ve altindaki ipuclarini sil. Dilini koru (Ingilizce; Codex isci).
     Dolduracaklarin: VIDEO_ADI, VIDEO_BASLIGI, ORTAK_KLASOR (isciye gorunen calisma klasoru), REFERANS_SAHNE (onayli index.html mutlak yolu),
     KAVRAM_SOZLUGU (video boyunca sabit nesneler). Bu dosya her sahne icin AYNI kalir; sahneye ozgu her sey BRIF-SAHNE.md'de.
     Gorunum kurallari Marka.md/Gorsel-Dil.md'den gelir; Thevz yeni bir gorunum kurali soylediyse once buraya, sonra Dersler.md'ye yaz. -->

You build ONE scene (or the scenes listed in your scene brief) of the Turkish YouTube video "{{VIDEO_BASLIGI}}" (channel Thevzai) as a HyperFrames composition: an HTML page rendered to 1920x1080 30 fps video by seeking a paused timeline frame by frame. The voiceover is already recorded; you get its word timings. Your job: visuals that move with the words, in our house style. Quality bar: hand-made editorial explainer (think high-end motion design), not slides. Every scene is its own design: reuse the pipeline and the style rules, never copy another scene's layout.

## Folder and files
- Your scene folder already contains the scaffold: `vendor/gsap.min.js`, `assets/fonts/` (Rowan-Bold.woff2, Satoshi-Medium.ttf, Satoshi-Bold.ttf, consola.ttf), `assets/ortak.css`, `assets/ortak.js`, `assets/sfx/*.wav`, `assets/img/*`, `assets/klip/*`, `assets/ses/<scene>.wav` (voice), `assets/ses/kelimeler-<scene>.json` (word timings, scene-local seconds), `assets/ses/<scene>-zaman.txt` (readable list). Write `index.html` in the scene folder. Extra files only inside the scene folder; no `../` paths, no network.
- **Read this working reference first** (same pattern, already approved by the owner): `{{REFERANS_SAHNE}}`. Copy its structure:
  - `<div id="root" data-composition-id="main" data-start="0" data-duration="<scene seconds>" data-width="1920" data-height="1080">`
  - one `const C = {...}` cue table in seconds (every timing lives there, with a comment quoting the spoken word it hits),
  - `window.seek = function(t){...}`: sets every visual purely from `t` (opacity/transform/attributes). Deterministic: no `Math.random()` (use `Ortak.tohum(seed)`), no `Date`, no timers, no `requestAnimationFrame`, no CSS animations/transitions.
  - at the end: `document.fonts.ready.then(()=>{ seek(0); const tl=gsap.timeline({paused:true}); tl.to({v:0},{v:1,duration:C.son,ease:"none",onUpdate(){window.seek(tl.time())}},0); window.__timelines=window.__timelines||{}; window.__timelines["main"]=tl; });`
  - audio: `<audio id="ses" class="clip" src="assets/ses/<scene>.wav" data-start="0" data-duration="<voice seconds>" data-volume="1" data-track-index="10"></audio>`; sfx the same way, each with its own `id`, `data-volume` 0.3-0.5, `data-track-index` 11-14. Never trim or cut the voice.
  - video clips: `<video class="clip" muted playsinline src="assets/klip/<file>.mp4" data-start data-duration data-media-start data-playback-rate>` (local files only). The brief gives the clip range and the crop for each clip; use exactly that.
- Fonts via `@font-face`: `Rowan` 700 = `assets/fonts/Rowan-Bold.woff2` (headings, big numbers; Rowan digits are not tabular: use `Ortak.hane()` for counters so they don't jump); `Etiket` 500/700 = Satoshi (labels, body); `Kaynakmono` = consola.ttf (source strip only). **Every font is loaded from the scene folder; a system font does not exist in the renderer** (06: system Consolas vanished and the text changed). No system fonts, no `font-family` that is not declared above.
- Kit `assets/ortak.js` (`window.Ortak`): `E` (the one easing curve), `P`, `EP(t,a,b)`, `$`, `tohum`, `hane`, `binlik`, `gir`, `kelime`, `sars`, `doku()` (draws the fixed paper texture into `canvas#doku`), `damgaSVG(text)` + `damgaBas(el,t,at)` (red rubber stamp), `daire`, `kalem`. `assets/ortak.css`: `.kart` (cream card, no outline, soft shadow), `.hap` (pill label with purple icon dot), `.baslik`, `.govde`, `.rakam`, `#doku`. Call `Ortak.doku()` once at load. **`clip-path` (also `Ortak.daire`) may be used on paper-only scenes; NEVER put `clip-path` on or over a `<video>`: the render leaves black corners in the shape's bounding box (06 S1). Circle reveals over footage are a `border-radius:50%` layer + `scale`.**

## Look (house style; the owner checks these)
- Paper background `#F4E2CF`, fixed paper texture `canvas#doku` on top of everything (z-index high, multiply, opacity .38), never flickers or moves with the camera.
- Ink `#181313`. Cream cards `#FBF4EA`. **One** accent: purple `#6E0DB0`, at most ~10% of the frame: marker underline, small dots, a thin tab, an icon; not big fills. Red `#C8261E` only for rubber stamps. **No blue, no cyan, no pink, no gradients, no glow, no drop-shadow on text.**
- Drawings are our own ink illustrations in inline SVG: thick ink strokes (3-5 px, round joins), flat cream/paper fills, shading with halftone dot patterns (SVG `<pattern>` of small ink dots), never gradients. Objects carry the concepts (see the concept dictionary below).
- **Real examples are real media.** A social-media post, a screenshot, a recording, a product page is shown as the real clip/screenshot given in the brief (short cut, silent, on a paper card, with its source strip), never redrawn in ink. Ink drawings are only for concepts that have no footage (a catalogue, an A/B test, a price tag). If the brief lists no media for an example, do not invent one: report it as a missing asset.
- Purple highlighter ("mor fosfor kalem"): a 9-11 px purple stroke that draws left→right under the key word **exactly when that word is spoken** (scaleX 0→1 over ~0.5 s, `transform-origin:left`, slightly skewed polygon like the reference scene's `.kalem`).
- Source strip when showing a real fact/screenshot/clip: small mono text, e.g. `Kaynak: metr.org · 20 Kas 2026` (handle + date from the brief), bottom-left inside the safe area, ink at 60%. Show only handles, dates and numbers the brief gives; if one is missing, show none.
- Banned: top-left stage/progress bar, star/burst badges ("!" alone is fine), outlined mono "luggage tag" labels, phone motifs, stock photos, emoji.
- Text on screen is Turkish, short (a key noun, number or 2-5 word label); the voice carries the sentence. Correct Turkish letters (ç ğ ı İ ö ş ü Ç Ş Ğ Ö Ü). Min font size 28 px. Everything inside the 96 px title-safe margin. Every number on screen comes from a source named in the brief.

## Motion rules
- Something is always moving: slow camera drift (scale 1.00→1.03 over a beat) on a `#kam` wrapper.
- Emphasis = zoom in on the spoken keyword, then zoom out (≈0.8 s in, hold, ≈0.8 s out).
- Nothing pops in or out in one frame: enter = rise ~24 px + fade (`Ortak.gir`), exit = fade/slide. One easing curve (`Ortak.E`).
- Every visual change lands on its word (use the word timings: put the cue at the word's start time, minus ~0.1 s).
- Beats change by **transforming** a shared element (a domino becomes a step, a light becomes an hourglass). Where nothing is shared, use one of: circle reveal of a new paper colour (a `border-radius:50%` div scaled up), diagonal wipe with a dotted edge, or a paper sheet sliding over. Not the same transition twice in a row.
- The scene starts on plain paper (the previous scene hands over on paper) unless the scene brief gives another start state, and ends in the end state the brief names (the next scene starts from it). The voice tail is never cut: leave the last word's tail and a quiet hold; the final mix puts an ambience bed under it.
- Concept dictionary (whole video, fixed): {{KAVRAM_SOZLUGU}}

## Check before reporting (mandatory)
Use the launcher from the project folder (`{{HF_LAUNCHER}}`, CLI version {{HF_SURUM}}) inside the scene folder.
1. `node {{HF_LAUNCHER}} --cli-version {{HF_SURUM}} check --json`: fix every error (overlap, text below floor, off-frame). Warnings `negative_z_index`, `film_silent` may stay.
2. `node {{HF_LAUNCHER}} --cli-version {{HF_SURUM}} snapshot --at <first frame, the busiest moment, 4-8 key cue times, last frame> --no-end -o out/snap` and look at the PNGs; fix anything ugly, overlapping, cut off, or off-style.
3. Do NOT run a full render. Do not touch files outside your scene folder.
4. **If a check cannot run in your sandbox (Chromium, ffprobe, npm package), do not fake it and do not skip silently: name the exact check that did not run and the error text in the report.** The main session re-runs check and snapshot anyway; your job is to say what was and was not verified.

## Report (short)
- Tool: launcher + CLI version actually used (or "could not start" + error).
- Cue table summary (time → what appears, which word), sfx used.
- Check result (errors/warnings) and the checks that did NOT run, by name.
- Snapshot times you looked at (list the PNG paths) and what you fixed.
- Missing assets (anything the brief promised that was not in the folder), open issues, and the cut times: the second the scene's first and last visible frame change (for the neighbour-cut check).

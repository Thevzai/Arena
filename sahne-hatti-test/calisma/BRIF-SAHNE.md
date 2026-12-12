# Scene brief · {{SAHNE_ID}} ({{SAHNE_ADI}})

<!-- AKIL: bu bir iskelet; sahne basina bir kopya (ya da birbirine bagli kisa sahneler icin tek dosya, 06'daki gibi S2+S3).
     {{...}} alanlarini doldur, yorumlari sil. Isci icin: "deftere bak" yazma; ilgili dersleri, renk/font kodlarini, kaynak yollarini, klip araligini ve kadraji buraya yaz.
     Gorunumu kalıplastirma: vuruslar (beats) ne GOSTERILECEGINI ve hangi SOZCUKTE soyler, nasil cizilecegini isciye birakir. -->

Read `BRIF-ORTAK.md` first. Build `{{SAHNE_KLASORU}}\` (scaffold already there). Owner of this scene: you (one owner per scene; do not touch other scenes).
Voice `assets/ses/{{SAHNE_ID}}.wav`; word timings `assets/ses/kelimeler-{{SAHNE_ID}}.json` (scene-local seconds, fields w/s/e/parca) and readable `assets/ses/{{SAHNE_ID}}-zaman.txt` (first line = scene length; `# <parca> başlar <sn>` marks paragraphs). Narration text (what is said): {{METIN_YOLLARI}}. Whisper writes numbers as digits ("2020", "3.5") and may misspell; match by meaning. Scene length: {{SURE}} s.

## Facts and sources (only these; a number or handle not listed here is not shown)
{{OLGULAR_VE_KAYNAKLAR}}
<!-- ornek: Olgu · "Pro $20/ay" · kaynak dosya + tarih; hesap adi + tarih + gorunen metin. Dogrulanmamis sayi yazma. -->

## Real media for the examples (given, not drawn)
| Example (spoken at) | File in the scene folder | Source on screen | Clip range | Crop / framing |
|---|---|---|---|---|
| {{ORNEK}} | `assets/klip/{{DOSYA}}` | `Kaynak: {{hesap/site}} · {{tarih}}` | `data-media-start={{BAS}}` for {{SURE_KLIP}} s, silent | {{KADRAJ: x,y,w,h ya da "tam kare"; kartta nerede}} |
<!-- Her ornek icin gercek medya + kaynak + klip araligi + kadraj BASTAN verilir. Medya yoksa satiri "YOK: cizilmez, eksik varlik olarak raporla" yaz. Sosyal medya ornekleri cizilmez. -->

## Concept dictionary for this scene
{{SAHNEYE_OZGU_KAVRAMLAR}}  <!-- video kavram sozlugunun bu sahnede gecen kismi -->

## Start state → end state
- Start: {{BASLANGIC}}  <!-- varsayilan: duz kagit. Onceki sahnenin bitis halini yaz. -->
- End: {{BITIS}}  <!-- sonraki sahne bundan baslar; tek cümleyle nesne ve konum. -->

## Beats (hit the listed words)
1. **{{parca}} "{{soz}}"**: {{ne gorunur, hangi sozcukte; paylasilan oge neye donusur; vurgu}}
2. **{{parca}} "{{soz}}"**: {{...}}
<!-- Her vurus bir sozcuge baglanir (kelime zamani). Neyin nasil cizilecegini sinirli tut: isci kendi cizimini yapar. -->

## Sfx
{{SFX_LISTESI}}  <!-- yalniz assets/sfx/ icindeki dosyalar (Kimlik\ses\sfx-kit kaynakli); ornek: whoosh-fast-medium kartlar, swish-soft isaretleyici, impact-heavy-firm damga (0.4) -->

## Changeable vs fixed
- Free to design: layout, drawings, easing details, secondary motion.
- Fixed: the cue words, the facts above, the end state, palette and fonts, the voice file (never trimmed).

## Output
Only inside `{{SAHNE_KLASORU}}\`. Final file: `index.html`; snapshots in `out/snap`. Report as described in BRIF-ORTAK.md, one section for this scene.

Write ONE self-contained HTML file (no external libraries, no CDN, no network, no images) that renders an animated 3D model. Output ONLY the HTML file in a single ```html code block, nothing else.

PURPOSE: a transparent overlay rendered frame-by-frame by headless Chromium and composited IN FRONT of a 1920x1080 explainer video.

VISUAL STYLE of the video (must match): hand-drawn ink poster illustration on cream paper. Palette: cream paper #F4E2CF, ink night indigo #0F0C43 (outlines, nearly black), vivid purple #6E0DB0 (accent), periwinkle #575CDA (secondary), marble = light lilac-grey #E9E4EE with a cooler shadow #B9B3C9. The mascot is a white marble Greek statue with a purple sash. No gradients that look glossy/plastic; flat cel shading in 3 tones + thick ink outlines + sparse halftone-dot shading in the shadow tone.

THE MODEL: a classical marble Ionic pedestal (short fluted column, square base and square top slab, ~8-12 flutes, simple volute hint on the top is optional) with a faceted purple crystal (icosahedron, slightly elongated vertically) floating above it. The crystal: purple #6E0DB0 lit faces, periwinkle #575CDA mid faces, indigo #0F0C43 dark faces, ink outline on every visible edge. A soft flat ellipse contact shadow under the pedestal (indigo at ~18% alpha).

ANIMATION (7.0 s, must loop seamlessly at t=0 and t=7):
- Crystal: full 360-degree rotation around its vertical axis over 7 s, plus a vertical bob (sine, 2 cycles in 7 s, amplitude ~4% of model height), plus a slight tilt wobble.
- Pedestal: slow turntable swing of +/-18 degrees (sine, one cycle in 7 s), camera slightly above (about 15 degrees elevation).
- A thin purple ring (torus or just a 3D circle drawn as projected ellipse polyline) orbiting the crystal once in 7 s, passing correctly in front of and behind the crystal (depth-correct).

RENDERER: write a tiny 3D engine in plain JS on a 2D canvas: mesh vertices, rotation matrices, perspective projection, back-face culling, painter's algorithm sort by face depth, Lambert shading quantized to 3 tones from one fixed key light (upper left front), ink outlines (lineWidth ~3.5px at 1080p, lineJoin round, color #0F0C43). Halftone: on faces in the darkest tone, clip to the face polygon and draw small dots (radius ~1.6px, grid 7px) in indigo at 35% alpha.

CANVAS & LAYOUT: canvas 1920x1080 CSS and pixels, html/body background transparent, margin 0, overflow hidden. The model total height ~300 px, its center at x=1250, y=880 (bottom of pedestal around y=1030). Everything else transparent.

DETERMINISM CONTRACT (critical): no requestAnimationFrame auto-play while being captured, no Math.random, no Date. Expose:
  window.seek = function(t) { /* draw the frame for time t seconds, synchronously */ };
  window.__duration = 7;
  window.__ready = true;  // set after setup
Also: if URL has ?play=1 then loop playback with requestAnimationFrame for preview. Call seek(0) on load.

Keep code clean and under ~350 lines.

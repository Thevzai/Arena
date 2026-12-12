# Task: "Bulutların Üstünde" – a live three.js web page

Build a beautiful real-time three.js scene that people will open from a link in a YouTube video description and simply watch.
Write `index.html` and `sahne.mjs` in the current folder (more .mjs/.js files are fine). Do not change `vendor/`.
You have about 20 minutes. There is no browser for you: you cannot open or render the page, so write carefully.
You may run `node <file>` or `python <file>` in this folder (for example `node --check sahne.mjs`).
Hidden automated tests will open it in headless Chromium, and a judge plus real viewers will watch it.

## The scene
A ship sails above a sea of clouds. Art direction is yours (a wooden sailing ship with sails, a sky galleon, a fantasy airship...),
but it must clearly read as a ship, moving forward, gently rising and falling, with life on it (sails/flags moving, lanterns, a wake or
trail through the clouds...). The clouds are a soft, deep layer below and around it, drifting past to sell the motion.
The camera moves slowly and cinematically around/along the ship; no jerky moves.

A full day passes every 30 seconds and loops seamlessly (t = 30 looks like t = 0):
- 0-5 s dawn (warm low sun), 5-13 s full day (bright sky, white clouds), 13-18 s sunset (orange/pink/purple light, long shadows),
  18-27 s night (dark sky, stars, a moon, the ship's lanterns glowing, clouds lit by moonlight), 27-30 s back to dawn.
Light, sky colour, cloud colour and fog must all change with the time of day. Make it look good: this is the showpiece.

## Environment and hard rules
- three.js ES module `./vendor/three.module.min.js` (`import * as THREE from './vendor/three.module.min.js'`), addons are NOT available,
  no CDN, no network, no external images/fonts/models: build everything in code (geometry, shaders, canvas textures).
- The page fills the whole browser window (any size), canvas `<canvas id="webgl">`, no scrollbars, no visible text required.
  `new THREE.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true})`.
- One function `window.seek(t)` (t in seconds, any value ≥ 0; the day repeats every 30 s) computes and renders the whole frame from t alone:
  no state carried between frames, no Math.random (use a seeded PRNG such as mulberry32). seek(5) must give the same picture whether it
  comes after seek(3) or seek(25).
- Normal visit: the page plays by itself in real time, forever, by calling `window.seek(elapsedSeconds)` from a requestAnimationFrame loop.
- Test mode: if the URL contains `?test=1`, do NOT start the loop; just call `window.seek(0)` once.
- When everything is ready (after the first frame is drawn) set `window.__ready = true`.
- Keep it smooth on an ordinary laptop (aim for 60 fps; avoid huge particle counts or heavy per-frame allocations).

When done, reply with one short paragraph: what you built and how you checked it.

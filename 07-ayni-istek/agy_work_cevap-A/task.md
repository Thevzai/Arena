Write one self-contained HTML file (no external files, no network, no images) that is an 8-second animated video scene at 1920x1080.

Scene: "A video's journey through GitHub repos." A link enters on the left and travels through 6 stations in order: read, script, voice, visuals, scenes, render. Each station lights up as the link passes and shows its short label. At the end a finished video frame appears on the right.

Technical rules:
- The whole animation must be driven by one function window.seek(t) (t in seconds, 0 to 8) that draws the exact frame for time t. No CSS animations, no requestAnimationFrame-driven state, no Math.random without a fixed seed. On load, play it by calling seek with real time so it can be previewed in a browser.
- Body exactly 1920x1080, no scrollbars.
- Output only the HTML file content, nothing else.

Write one self-contained HTML file (no external files, no network, no images) that is an 8-second animated video scene at 1920x1080.

Scene: "A video's journey through GitHub repos." A link enters on the left and travels through 6 stations in order: read, script, voice, visuals, scenes, render. Each station lights up as the link passes and shows its short label. At the end a finished video frame appears on the right.

Technical rules:
- The whole animation must be driven by one function window.seek(t) (t in seconds, 0 to 8) that draws the exact frame for time t. No CSS animations, no requestAnimationFrame-driven state, no Math.random without a fixed seed. On load, play it by calling seek with real time so it can be previewed in a browser.
- Body exactly 1920x1080, no scrollbars.
- Output only the HTML file content, nothing else.

Style file (follow these rules strictly):
1. Color: paper background #F4E2CF, ink #181313 for all text and lines, ONE accent purple #6E0DB0 (max ~10% of the frame). No other colors. No blue, cyan or pink.
2. Type: headings in a heavy rounded sans (font-family: "Rowan", "Nunito", sans-serif; bold), labels in a clean geometric sans; never more than 2 families.
3. Bans: no glow, no gradient, no neon, no shine, no dark background, no drop-shadow except a soft paper shadow made of a small dot pattern; no ready-made template look.
4. Rhythm: about 10 distinct movements every 10 seconds; the screen never stands still; emphasis = a short zoom in then zoom out.
5. Look: hand-drawn editorial poster on paper: ink outlines, flat shapes, slight paper grain, like a drawn diagram in a notebook.

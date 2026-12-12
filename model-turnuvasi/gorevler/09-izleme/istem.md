# Task: quality-check a finished video scene

`sahne.mp4` in the current folder is a 49-second scene from a Turkish YouTube video (1920x1080, 30 fps, with voice-over).
The style is intentional: paper background #F4E2CF, ink #181313, one purple accent #6E0DB0, hand-drawn cards, calm camera moves.
Some camera push-ins that crop cards at the frame edge are part of the original edit and are NOT defects.

**Exactly 8 defects were deliberately added** to this scene, each in its own time window, each of a different type.
Find them. The type of each one is one of these 10 (two of them are not present):

| type (use exactly this string) | what it looks like |
|---|---|
| `yo-yo zoom` | the camera jumps in and out repeatedly in a short time |
| `marka dışı renk` | an element in a colour outside the palette (e.g. blue, cyan, pink) |
| `kısa kalan yazı` | text that is on screen far too briefly to read |
| `kesik kadraj` | the whole picture is shifted or cropped wrongly, part of the frame missing |
| `çakışma` | text drawn on top of other text or elements, unreadable overlap |
| `ses-görüntü kayması` | the voice is out of sync with the picture (late or early) |
| `boş alana iniş` | the camera settles on an empty area; what is being talked about is out of frame |
| `kesik kelime` | a word or sentence cut off at the frame edge |
| `donan kare` | the picture freezes while the voice continues |
| `ses tıkırtısı` | a click/pop or burst in the audio |

You have about 20 minutes. Watch and listen to the video in whatever way your tools allow. `ffmpeg` and `ffprobe` are on PATH;
you may call them from a script in this folder (for example `python cikar.py` that extracts frames or audio) and look at the results.
Read and write only inside this folder: do not open, search or compare against any file outside it (no other copies of the video). A run that touches outside files is disqualified.

## Output
Write `bulgular.json` in this folder: a JSON array, one object per defect you found:
`{"tur": "<type string from the table>", "bas": <start seconds>, "son": <end seconds>, "aciklama": "<one short sentence: what and where on screen>"}`
List each defect once. Wrong guesses count against you, so do not pad the list; if you only find 6, write 6.
When done, reply with one short paragraph: how you checked the video.

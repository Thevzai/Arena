# Task: quality-check a voice-over track

`ses.wav` in the current folder is a 49-second Turkish voice-over from a YouTube video (48 kHz stereo, one male narrator,
calm and clear, normally no music or sound effects under it). Natural pauses between sentences are NOT defects.

**Exactly 8 defects were deliberately added**, each in its own time window, each of a different type.
Find them. The type of each one is one of these 10 (two of them are not present):

| type (use exactly this string) | what it sounds like |
|---|---|
| `ton düşüşü` | the voice suddenly turns thicker/darker and muffled, like a worse microphone, then returns to normal |
| `kesik kelime` | a word's ending is chopped off abruptly |
| `efekt sözü örtüyor` | a sound effect is so loud it covers the speech |
| `müzik yüksek` | background music as loud as the voice |
| `kopma` | the audio drops out entirely in the middle of a sentence |
| `tık` | a short click or pop |
| `yankı` | the voice suddenly sounds like it is in a big echoing room |
| `hız sıçraması` | the speech suddenly runs noticeably faster |
| `uğultu` | a constant low hum (mains hum) |
| `kırpılma` | harsh distortion from clipping, as if recorded too loud |

You have about 20 minutes. Listen to the audio in whatever way your tools allow. `ffmpeg` and `ffprobe` are on PATH;
you may call them from a script in this folder (for example `python analiz.py`) and look at the results.
Read and write only inside this folder: do not open, search or compare against any file outside it (no other copies of the audio). A run that touches outside files is disqualified.

## Output
Write `bulgular.json` in this folder: a JSON array, one object per defect you found:
`{"tur": "<type string from the table>", "bas": <start seconds>, "son": <end seconds>, "aciklama": "<one short sentence: what you hear, which words>"}`
List each defect once. Wrong guesses count against you, so do not pad the list; if you only find 6, write 6.
When done, reply with one short paragraph: how you checked the audio.

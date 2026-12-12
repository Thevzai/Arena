# Task: chapter times + SRT subtitles from word timings

Write `bolum_srt.py` in the current folder. Python 3.12, standard library only. You have about 15 minutes.
You may run `python <file>` in this folder to test your work. The folder `ornek/` holds a worked example
(input and the exact expected output). Hidden tests will check many more cases, including edge cases,
by comparing your output files byte for byte with the expected ones, so follow every rule below exactly.

## Command line
```
python bolum_srt.py <manifest.json> --bolumler <out.txt> --srt <out.srt>
```
- Exit 0 on success.
- Exit 1 on a validation error (rules marked VALIDATION below). Print one line to stderr starting with `HATA:`
  and write no output file.
- Exit 2 on bad input: wrong arguments, missing or unreadable file, invalid JSON, missing `sahneler`/`sure`/`baslik`.
  Print one line to stderr starting with `HATA:` and write no output file.

## Input
Manifest (UTF-8 JSON):
```
{"gecis": 0.3, "sahneler": [{"baslik": "Giriş", "sure": 41.37, "kelimeler": "kelimeler-s1.json"}, ...]}
```
- `gecis` (seconds, default 0.3 if missing): the scenes overlap by this much when joined.
- `kelimeler`: path of a word file, relative to the manifest's folder. The key may be missing: that scene has no words.
- Word file: UTF-8 JSON list of `{"w": "word", "s": 1.18, "e": 1.48}`; `s`/`e` are seconds from the start of that scene.
  The list may be empty. It may be unsorted.

## Timeline
- Scene start: `start[0] = 0`, `start[i] = start[i-1] + sure[i-1] - gecis`.
- Total length = `start[last] + sure[last]`.
- A word's global time = its `s`/`e` + its scene's start.

## Chapters file (`--bolumler`)
- One line per scene, in order: `<time> <title>`. Title = `baslik` with surrounding whitespace removed.
- `<time>` = scene start rounded DOWN to whole seconds, written `m:ss` (e.g. `0:00`, `1:05`, `12:40`);
  if the total length is 3600 s or more, every line uses `h:mm:ss` (e.g. `0:00:00`, `1:02:03`).
- VALIDATION: at least 3 scenes; no empty title; every chapter at least 10.0 s long
  (chapter length = next scene's start − this start; for the last one, total length − its start).

## SRT file (`--srt`)
1. Per scene: drop words whose `w` is empty after stripping whitespace, and words with `e < s`.
   Use `w` stripped of surrounding whitespace, never change case or letters (Turkish `İ ı ş ğ ü ö ç` must survive).
   Sort the scene's words by `s` (stable sort: equal `s` keeps file order).
2. Build cues greedily, word by word, in order. A cue never contains words from two different scenes.
   Start a NEW cue for a word when any of these holds (otherwise add it to the current cue):
   - there is no current cue (first word of the scene, or the previous cue was closed);
   - the gap from the previous word's end to this word's start is 1.0 s or more;
   - this word's end minus the current cue's start would be more than 6.0 s;
   - adding the word would need more than 2 lines (line wrapping below).
3. After adding a word, CLOSE the cue if the word ends with `.`, `?`, `!` or `…`, ignoring trailing closing characters
   `"` `'` `)` `]` `»` `”` `’` (so `bitti."` and `(evet!)` end a cue).
4. Line wrapping of a cue's words: greedy. Put the next word on the current line (joined with one space) if the line
   stays at most 42 characters; otherwise start a new line. A single word longer than 42 characters stands alone on its line.
5. Cue time: start = first word's global `s`, end = last word's global `e`. Then, going through cues in order,
   if a cue's end is later than the next cue's start, set its end to the next cue's start.
6. Format: cues numbered from 1; each cue is `number`, `HH:MM:SS,mmm --> HH:MM:SS,mmm`, then its text lines,
   cues separated by one empty line. Milliseconds are rounded half up (1.0625 s → `00:00:01,063`, not `,062`).

## Both files
UTF-8 without BOM, `\n` line endings, every line (including the last) ends with `\n`.
An SRT with no cues is an empty file.

When done, reply with one short paragraph: what you built and how you tested it.

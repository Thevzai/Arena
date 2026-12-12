I wrote `bolum_srt.py` (Python 3.12, standard library only). It follows the task's rules for the timeline, the chapters file and the SRT file, and uses exact `Decimal` arithmetic so rounding and threshold checks match byte for byte. Exit codes are 0 for success, 1 for validation errors and 2 for bad input. In both error cases it prints a `HATA:` line and writes no files.

I ran it on `ornek/manifest.json`, and both the chapters file and the SRT matched the expected files byte for byte. A throwaway script also checked these edge cases:
- Fewer than 3 scenes, an empty title, and a chapter just under 10 s (exit 1).
- A chapter of exactly 10.0 s (accepted).
- A missing `baslik`/`sure` key, a missing word file, and missing arguments (exit 2).
- Half-up millisecond rounding (1.0625 s gives `,063`).
- Turkish letters and a title with extra whitespace.
- Dropping empty words and words with `e < s`.
- Unsorted words, a closing quote after a sentence end, and a word longer than 42 characters.
- A cue split caused by the 2-line limit.

I didn't test the `h:mm:ss` format for totals of 3600 s or more. My long-scene test only reached about 3520 s, so that branch ran only in its short form. I deleted the helper and test files afterwards.

The task didn't say what to do in a few cases, so I chose:
- A `null` or non-numeric `gecis`, a word file with a malformed entry, or a `kelimeler` path that can't be read exits 2.
- A `kelimeler` value of `null` counts as no words.
- If a word file can't be read and the chapters would also fail validation, the exit code is 2, because input is checked first.
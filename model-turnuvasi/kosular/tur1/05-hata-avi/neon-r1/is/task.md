# Task: bug hunt in a Turkish number helper

`sayi_tr.py` in the current folder is a copy of a helper used by our video tools. It turns numbers into Turkish words
(`sayiyi_yaziya`), finds numbers written as words in a Turkish sentence (`yazidan_sayilar`), and lower-cases Turkish
text correctly (`tr_lower`). The docstrings and comments describe the intended behaviour.

Users report wrong results. Some bugs were introduced into this copy; we do not tell you how many.
You have about 15 minutes. You may run `python <file>` in this folder to test your work.

Do this:
1. Find the bugs and fix them in place in `sayi_tr.py`. Keep every function name and signature; do not change
   behaviour that is already correct (for example, a lone "bir" as in "bir şey" is intentionally NOT a number).
   Hidden tests compare your fixed file with the correct behaviour over thousands of cases, including cases that
   already work, so a "fix" that changes correct behaviour costs points.
2. Write `RAPOR.json` in the current folder: a JSON list, one entry per bug you fixed:
   `[{"satir": <line number in the original file>, "hata": "<what was wrong, one sentence>", "duzeltme": "<what you changed>"}]`
   List only real bugs you are confident about; every entry that is not a real bug counts as a false alarm.

When done, reply with one short paragraph: how many bugs you found and how you checked them.

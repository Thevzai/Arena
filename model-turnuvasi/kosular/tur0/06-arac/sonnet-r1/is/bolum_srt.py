#!/usr/bin/env python3
"""Chapter times + SRT subtitles from per-scene word timings (stdlib only)."""
import json
import os
import sys
from decimal import Decimal, ROUND_FLOOR

MAX_LINE = 42
MAX_LINES = 2
MAX_CUE = Decimal("6.0")
MAX_GAP = Decimal("1.0")
MIN_CHAPTER = Decimal("10.0")
CLOSERS = "\"')]»”’"
TERMINATORS = (".", "?", "!", "…")


class BadInput(Exception):
    pass


class Invalid(Exception):
    pass


def _bad_const(name):
    raise ValueError("bad constant " + name)


def load_json(path):
    try:
        with open(path, "rb") as f:
            raw = f.read()
        text = raw.decode("utf-8-sig")
        return json.loads(text, parse_float=Decimal, parse_constant=_bad_const)
    except (OSError, ValueError, UnicodeError, RecursionError) as exc:
        raise BadInput("cannot read JSON %s: %s" % (path, exc))


def is_num(x):
    return isinstance(x, (int, Decimal)) and not isinstance(x, bool)


def parse_args(argv):
    manifest = None
    bol = None
    srt = None
    i = 0
    n = len(argv)
    while i < n:
        a = argv[i]
        if a in ("--bolumler", "--srt"):
            if i + 1 >= n:
                raise BadInput("missing value for " + a)
            val = argv[i + 1]
            i += 2
        elif a.startswith("--bolumler=") or a.startswith("--srt="):
            a, val = a.split("=", 1)
            i += 1
        elif a.startswith("--"):
            raise BadInput("unknown argument " + a)
        else:
            if manifest is not None:
                raise BadInput("too many positional arguments")
            manifest = a
            i += 1
            continue
        if a == "--bolumler":
            if bol is not None:
                raise BadInput("duplicate --bolumler")
            bol = val
        else:
            if srt is not None:
                raise BadInput("duplicate --srt")
            srt = val
    if manifest is None or bol is None or srt is None:
        raise BadInput("usage: bolum_srt.py <manifest.json> --bolumler <out.txt> --srt <out.srt>")
    return manifest, bol, srt


def load_words(path):
    data = load_json(path)
    if not isinstance(data, list):
        raise BadInput("word file is not a list: " + path)
    words = []
    for item in data:
        if not isinstance(item, dict):
            raise BadInput("bad word entry in " + path)
        w, s, e = item.get("w"), item.get("s"), item.get("e")
        if not isinstance(w, str) or not is_num(s) or not is_num(e):
            raise BadInput("bad word entry in " + path)
        words.append((w, Decimal(s), Decimal(e)))
    return words


def load_manifest(path):
    man = load_json(path)
    if not isinstance(man, dict):
        raise BadInput("manifest is not an object")
    if "gecis" in man:
        g = man["gecis"]
        if not is_num(g):
            raise BadInput("bad gecis")
        gecis = Decimal(g)
    else:
        gecis = Decimal("0.3")
    scenes_raw = man.get("sahneler")
    if not isinstance(scenes_raw, list):
        raise BadInput("missing sahneler")
    base = os.path.dirname(os.path.abspath(path))
    scenes = []
    for sc in scenes_raw:
        if not isinstance(sc, dict):
            raise BadInput("bad scene")
        if "baslik" not in sc or "sure" not in sc:
            raise BadInput("scene missing baslik/sure")
        title, sure = sc["baslik"], sc["sure"]
        if not isinstance(title, str) or not is_num(sure):
            raise BadInput("bad baslik/sure")
        kel = sc.get("kelimeler")
        words = []
        if kel is not None:
            if not isinstance(kel, str):
                raise BadInput("bad kelimeler")
            words = load_words(os.path.join(base, kel))
        scenes.append((title.strip(), Decimal(sure), words))
    return gecis, scenes


def fmt_chapter(start, hours):
    sec = int(start.to_integral_value(rounding=ROUND_FLOOR))
    h, rem = divmod(sec, 3600)
    m, s = divmod(rem, 60)
    if hours:
        return "%d:%02d:%02d" % (h, m, s)
    return "%d:%02d" % (sec // 60, s)


def build_chapters(gecis, scenes):
    if len(scenes) < 3:
        raise Invalid("en az 3 sahne gerekli")
    starts = []
    cur = Decimal(0)
    for i, (_, sure, _) in enumerate(scenes):
        if i == 0:
            cur = Decimal(0)
        else:
            cur = starts[-1] + scenes[i - 1][1] - gecis
        starts.append(cur)
    total = starts[-1] + scenes[-1][1]
    for i, (title, _, _) in enumerate(scenes):
        if not title:
            raise Invalid("bos baslik (sahne %d)" % (i + 1))
    for i in range(len(scenes)):
        end = starts[i + 1] if i + 1 < len(scenes) else total
        if end - starts[i] < MIN_CHAPTER:
            raise Invalid("bolum %d 10 saniyeden kisa" % (i + 1))
    hours = total >= 3600
    lines = ["%s %s" % (fmt_chapter(starts[i], hours), scenes[i][0]) for i in range(len(scenes))]
    return starts, "\n".join(lines) + "\n"


def wrap(words):
    lines = []
    cur = ""
    for w in words:
        if not cur:
            cur = w
        elif len(cur) + 1 + len(w) <= MAX_LINE:
            cur += " " + w
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def closes(word):
    t = word.rstrip(CLOSERS)
    return t.endswith(TERMINATORS)


def fmt_time(x):
    ms = int((x * 1000 + Decimal("0.5")).to_integral_value(rounding=ROUND_FLOOR))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return "%02d:%02d:%02d,%03d" % (h, m, s, ms)


def build_srt(starts, scenes):
    cues = []  # [start, end, lines]
    for idx, (_, _, raw) in enumerate(scenes):
        off = starts[idx]
        words = []
        for w, s, e in raw:
            w = w.strip()
            if not w or e < s:
                continue
            words.append((w, s, e))
        words.sort(key=lambda t: t[1])
        cue_words = None
        cue_start = None
        prev_end = None
        for w, s, e in words:
            new = False
            if cue_words is None:
                new = True
            elif s - prev_end >= MAX_GAP:
                new = True
            elif e - cue_start > MAX_CUE:
                new = True
            elif len(wrap(cue_words + [w])) > MAX_LINES:
                new = True
            if new:
                cue_words = [w]
                cue_start = s
                cues.append([s + off, e + off, cue_words])
            else:
                cue_words.append(w)
                cues[-1][1] = e + off
            prev_end = e
            if closes(w):
                cue_words = None
    for i in range(len(cues) - 1):
        if cues[i][1] > cues[i + 1][0]:
            cues[i][1] = cues[i + 1][0]
    blocks = []
    for n, (s, e, ws) in enumerate(cues, 1):
        blocks.append("%d\n%s --> %s\n%s\n" % (n, fmt_time(s), fmt_time(e), "\n".join(wrap(ws))))
    return "\n".join(blocks)


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def main(argv):
    try:
        manifest, bol_path, srt_path = parse_args(argv)
        gecis, scenes = load_manifest(manifest)
        starts, chapters = build_chapters(gecis, scenes)
        srt = build_srt(starts, scenes)
        try:
            write(bol_path, chapters)
            write(srt_path, srt)
        except OSError as exc:
            raise BadInput("cannot write output: %s" % exc)
    except BadInput as exc:
        print("HATA: " + str(exc).replace("\n", " "), file=sys.stderr)
        return 2
    except Invalid as exc:
        print("HATA: " + str(exc).replace("\n", " "), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

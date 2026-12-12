#!/usr/bin/env python3
"""Chapter times + SRT subtitles from word timings (standard library only)."""
import json
import os
import sys
from decimal import Decimal, ROUND_FLOOR, ROUND_HALF_UP

MAX_LINE = 42
MAX_LINES = 2
GAP_LIMIT = Decimal("1.0")
CUE_MAX = Decimal("6.0")
MIN_CHAPTER = Decimal("10.0")
DEFAULT_GECIS = Decimal("0.3")
END_PUNCT = (".", "?", "!", "\u2026")
CLOSERS = "\"')]\u00bb\u201d\u2019"


class BadInput(Exception):
    pass


class ValidationError(Exception):
    pass


def fail(code, msg):
    msg = " ".join(str(msg).split())
    try:
        sys.stderr.reconfigure(errors="backslashreplace")
    except (AttributeError, ValueError):
        pass
    sys.stderr.write("HATA: " + msg + "\n")
    sys.stderr.flush()
    sys.exit(code)


def parse_args(argv):
    manifest = bolumler = srt = None
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in ("--bolumler", "--srt"):
            if i + 1 >= len(argv):
                raise BadInput("%s icin deger eksik" % a)
            val = argv[i + 1]
            if a == "--bolumler":
                if bolumler is not None:
                    raise BadInput("--bolumler birden fazla verildi")
                bolumler = val
            else:
                if srt is not None:
                    raise BadInput("--srt birden fazla verildi")
                srt = val
            i += 2
            continue
        if a.startswith("--bolumler="):
            if bolumler is not None:
                raise BadInput("--bolumler birden fazla verildi")
            bolumler = a[len("--bolumler="):]
        elif a.startswith("--srt="):
            if srt is not None:
                raise BadInput("--srt birden fazla verildi")
            srt = a[len("--srt="):]
        elif a.startswith("-") and a != "-":
            raise BadInput("bilinmeyen secenek: %s" % a)
        else:
            if manifest is not None:
                raise BadInput("fazla arguman: %s" % a)
            manifest = a
        i += 1
    if manifest is None or bolumler is None or srt is None:
        raise BadInput(
            "kullanim: python bolum_srt.py <manifest.json> --bolumler <out.txt> --srt <out.srt>")
    if not manifest or not bolumler or not srt:
        raise BadInput("bos dosya yolu")
    return manifest, bolumler, srt


def _bad_constant(name):
    raise ValueError("gecersiz sayi: %s" % name)


def load_json(path, what):
    try:
        with open(path, "rb") as fh:
            raw = fh.read()
    except OSError as exc:
        raise BadInput("%s okunamadi: %s (%s)" % (what, path, exc.strerror or exc))
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise BadInput("%s UTF-8 degil: %s" % (what, path))
    try:
        return json.loads(text, parse_float=Decimal, parse_constant=_bad_constant)
    except (ValueError, RecursionError) as exc:
        raise BadInput("%s gecersiz JSON: %s (%s)" % (what, path, exc))


def to_num(v, what):
    if isinstance(v, bool) or not isinstance(v, (int, Decimal)):
        raise BadInput("%s sayi olmali" % what)
    d = Decimal(v)
    if not d.is_finite():
        raise BadInput("%s gecersiz sayi" % what)
    return d


def load_manifest(path):
    data = load_json(path, "manifest")
    if not isinstance(data, dict):
        raise BadInput("manifest bir JSON nesnesi olmali")
    if "sahneler" not in data:
        raise BadInput("manifest'te 'sahneler' yok")
    sahneler = data["sahneler"]
    if not isinstance(sahneler, list):
        raise BadInput("'sahneler' bir liste olmali")
    gecis = data.get("gecis")
    gecis = DEFAULT_GECIS if gecis is None else to_num(gecis, "'gecis'")

    base = os.path.dirname(os.path.abspath(path))
    scenes = []
    for idx, sc in enumerate(sahneler, 1):
        if not isinstance(sc, dict):
            raise BadInput("sahne %d bir nesne olmali" % idx)
        if "sure" not in sc:
            raise BadInput("sahne %d: 'sure' yok" % idx)
        if "baslik" not in sc:
            raise BadInput("sahne %d: 'baslik' yok" % idx)
        sure = to_num(sc["sure"], "sahne %d 'sure'" % idx)
        baslik = sc["baslik"]
        if baslik is None:
            baslik = ""
        if not isinstance(baslik, str):
            raise BadInput("sahne %d: 'baslik' metin olmali" % idx)
        words = []
        kel = sc.get("kelimeler")
        if kel is not None:
            if not isinstance(kel, str):
                raise BadInput("sahne %d: 'kelimeler' metin olmali" % idx)
            wpath = os.path.join(base, kel)
            wdata = load_json(wpath, "kelime dosyasi")
            if not isinstance(wdata, list):
                raise BadInput("kelime dosyasi bir liste olmali: %s" % kel)
            for j, w in enumerate(wdata, 1):
                if not isinstance(w, dict):
                    raise BadInput("%s: kelime %d bir nesne olmali" % (kel, j))
                for key in ("w", "s", "e"):
                    if key not in w:
                        raise BadInput("%s: kelime %d '%s' yok" % (kel, j, key))
                text = w["w"]
                if text is None:
                    text = ""
                if not isinstance(text, str):
                    raise BadInput("%s: kelime %d 'w' metin olmali" % (kel, j))
                s = to_num(w["s"], "%s: kelime %d 's'" % (kel, j))
                e = to_num(w["e"], "%s: kelime %d 'e'" % (kel, j))
                words.append((text, s, e))
        scenes.append({"baslik": baslik.strip(), "sure": sure, "words": words})
    return gecis, scenes


def compute_starts(gecis, scenes):
    starts = []
    for i, sc in enumerate(scenes):
        if i == 0:
            starts.append(Decimal(0))
        else:
            starts.append(starts[i - 1] + scenes[i - 1]["sure"] - gecis)
    total = starts[-1] + scenes[-1]["sure"] if scenes else Decimal(0)
    return starts, total


def validate(scenes, starts, total):
    if len(scenes) < 3:
        raise ValidationError("en az 3 sahne gerekli (%d var)" % len(scenes))
    for i, sc in enumerate(scenes):
        if not sc["baslik"]:
            raise ValidationError("sahne %d: baslik bos" % (i + 1))
    for i in range(len(scenes)):
        end = starts[i + 1] if i + 1 < len(scenes) else total
        length = end - starts[i]
        if length < MIN_CHAPTER:
            raise ValidationError(
                "sahne %d (%s): bolum %s sn, en az 10.0 sn olmali"
                % (i + 1, scenes[i]["baslik"], length))


def chapter_time(t, long_fmt):
    secs = int(t.to_integral_value(rounding=ROUND_FLOOR))
    neg = secs < 0
    secs = abs(secs)
    h, rem = divmod(secs, 3600)
    m, s = divmod(rem, 60)
    if long_fmt:
        out = "%d:%02d:%02d" % (h, m, s)
    else:
        out = "%d:%02d" % (secs // 60, s)
    return ("-" + out) if neg else out


def build_chapters(scenes, starts, total):
    long_fmt = total >= 3600
    lines = []
    for sc, st in zip(scenes, starts):
        lines.append("%s %s\n" % (chapter_time(st, long_fmt), sc["baslik"]))
    return "".join(lines)


def wrap(words):
    lines = []
    cur = None
    for w in words:
        if cur is None:
            cur = w
        elif len(cur) + 1 + len(w) <= MAX_LINE:
            cur = cur + " " + w
        else:
            lines.append(cur)
            cur = w
    if cur is not None:
        lines.append(cur)
    return lines


def ends_cue(word):
    core = word.rstrip(CLOSERS)
    return core.endswith(END_PUNCT)


def build_cues(scenes, starts):
    cues = []  # each: [start, end, [words]]
    for sc, off in zip(scenes, starts):
        words = []
        for text, s, e in sc["words"]:
            t = text.strip()
            if not t or e < s:
                continue
            words.append((t, s + off, e + off))
        words.sort(key=lambda x: x[1])  # stable
        cur = None
        prev_end = None
        for t, s, e in words:
            new = False
            if cur is None:
                new = True
            elif s - prev_end >= GAP_LIMIT:
                new = True
            elif e - cur[0] > CUE_MAX:
                new = True
            elif len(wrap(cur[2] + [t])) > MAX_LINES:
                new = True
            if new:
                cur = [s, e, [t]]
                cues.append(cur)
            else:
                cur[2].append(t)
                cur[1] = e
            prev_end = e
            if ends_cue(t):
                cur = None
    for i in range(len(cues) - 1):
        if cues[i][1] > cues[i + 1][0]:
            cues[i][1] = cues[i + 1][0]
    return cues


def srt_time(t):
    ms = int(t.quantize(Decimal("0.001"), rounding=ROUND_HALF_UP) * 1000)
    neg = ms < 0
    ms = abs(ms)
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    out = "%02d:%02d:%02d,%03d" % (h, m, s, ms)
    return ("-" + out) if neg else out


def build_srt(cues):
    blocks = []
    for n, (s, e, words) in enumerate(cues, 1):
        lines = [str(n), "%s --> %s" % (srt_time(s), srt_time(e))] + wrap(words)
        blocks.append("".join(l + "\n" for l in lines))
    return "\n".join(blocks)


def write_out(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def main(argv):
    try:
        manifest, out_bol, out_srt = parse_args(argv)
        gecis, scenes = load_manifest(manifest)
    except BadInput as exc:
        fail(2, exc)
    starts, total = compute_starts(gecis, scenes)
    try:
        validate(scenes, starts, total)
    except ValidationError as exc:
        fail(1, exc)
    chapters = build_chapters(scenes, starts, total)
    srt = build_srt(build_cues(scenes, starts))
    try:
        write_out(out_bol, chapters)
        write_out(out_srt, srt)
    except OSError as exc:
        fail(2, "cikti yazilamadi: %s" % (exc.strerror or exc))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

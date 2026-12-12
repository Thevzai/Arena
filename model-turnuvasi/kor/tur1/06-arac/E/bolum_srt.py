import json
import os
import sys
from decimal import Decimal, ROUND_HALF_UP, ROUND_FLOOR


class BadInput(Exception):
    pass


class Invalid(Exception):
    pass


MAX_LINE = 42
MAX_LINES = 2
GAP = Decimal("1.0")
MAX_DUR = Decimal("6.0")
MIN_CHAPTER = Decimal("10.0")
END_PUNCT = (".", "?", "!", "\u2026")
CLOSERS = "\"')]\u00bb\u201d\u2019"


def fail(code, msg):
    sys.stderr.write("HATA: " + msg.replace("\n", " ") + "\n")
    sys.exit(code)


def parse_args(argv):
    manifest = bolumler = srt = None
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in ("--bolumler", "--srt"):
            if i + 1 >= len(argv):
                raise BadInput("eksik arguman degeri: " + a)
            v = argv[i + 1]
            if a == "--bolumler":
                if bolumler is not None:
                    raise BadInput("--bolumler birden fazla verildi")
                bolumler = v
            else:
                if srt is not None:
                    raise BadInput("--srt birden fazla verildi")
                srt = v
            i += 2
            continue
        if a.startswith("--"):
            raise BadInput("bilinmeyen arguman: " + a)
        if manifest is not None:
            raise BadInput("fazla arguman: " + a)
        manifest = a
        i += 1
    if manifest is None or bolumler is None or srt is None:
        raise BadInput("kullanim: bolum_srt.py <manifest.json> --bolumler <out.txt> --srt <out.srt>")
    return manifest, bolumler, srt


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8-sig") as f:
            text = f.read()
    except (OSError, UnicodeDecodeError) as e:
        raise BadInput("dosya okunamadi: %s (%s)" % (path, e))
    try:
        return json.loads(text, parse_float=Decimal)
    except (ValueError, RecursionError) as e:
        raise BadInput("gecersiz JSON: %s (%s)" % (path, e))


def num(v, what):
    if isinstance(v, bool) or not isinstance(v, (int, Decimal)):
        raise BadInput("sayi degil: " + what)
    return Decimal(v)


def load(manifest_path):
    m = load_json(manifest_path)
    if not isinstance(m, dict):
        raise BadInput("manifest bir nesne degil")
    if "sahneler" not in m:
        raise BadInput("'sahneler' eksik")
    sahneler = m["sahneler"]
    if not isinstance(sahneler, list):
        raise BadInput("'sahneler' bir liste degil")
    gecis = Decimal("0.3")
    if "gecis" in m and m["gecis"] is not None:
        gecis = num(m["gecis"], "gecis")
    base = os.path.dirname(os.path.abspath(manifest_path))
    scenes = []
    for idx, sc in enumerate(sahneler):
        if not isinstance(sc, dict):
            raise BadInput("sahne %d bir nesne degil" % (idx + 1))
        if "sure" not in sc:
            raise BadInput("sahne %d: 'sure' eksik" % (idx + 1))
        if "baslik" not in sc:
            raise BadInput("sahne %d: 'baslik' eksik" % (idx + 1))
        sure = num(sc["sure"], "sahne %d sure" % (idx + 1))
        baslik = sc["baslik"]
        if baslik is None:
            baslik = ""
        if not isinstance(baslik, str):
            raise BadInput("sahne %d: 'baslik' metin degil" % (idx + 1))
        words = []
        k = sc.get("kelimeler")
        if k is not None:
            if not isinstance(k, str):
                raise BadInput("sahne %d: 'kelimeler' metin degil" % (idx + 1))
            data = load_json(os.path.join(base, k))
            if not isinstance(data, list):
                raise BadInput("kelime dosyasi liste degil: " + k)
            for w in data:
                if not isinstance(w, dict) or "w" not in w or "s" not in w or "e" not in w:
                    raise BadInput("gecersiz kelime kaydi: " + k)
                text = w["w"]
                if text is None:
                    text = ""
                if not isinstance(text, str):
                    raise BadInput("kelime metin degil: " + k)
                s = num(w["s"], "kelime s")
                e = num(w["e"], "kelime e")
                words.append((text, s, e))
        scenes.append({"baslik": baslik.strip(), "sure": sure, "words": words})
    return gecis, scenes


def fmt_chapter(t, long):
    sec = int(t.to_integral_value(rounding=ROUND_FLOOR))
    if sec < 0:
        sec = 0
    h, rem = divmod(sec, 3600)
    mm, ss = divmod(rem, 60)
    if long:
        return "%d:%02d:%02d" % (h, mm, ss)
    return "%d:%02d" % (sec // 60, ss)


def fmt_srt(t):
    ms = int((t * 1000).quantize(Decimal(1), rounding=ROUND_HALF_UP))
    if ms < 0:
        ms = 0
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return "%02d:%02d:%02d,%03d" % (h, m, s, ms)


def wrap(words):
    lines = []
    for w in words:
        if lines and len(lines[-1]) + 1 + len(w) <= MAX_LINE:
            lines[-1] = lines[-1] + " " + w
        else:
            lines.append(w)
    return lines


def ends_sentence(w):
    return w.rstrip(CLOSERS).endswith(END_PUNCT)


def build_cues(scenes, starts):
    cues = []  # each: [texts, start, end] global
    for sc, st in zip(scenes, starts):
        ws = []
        for text, s, e in sc["words"]:
            t = text.strip()
            if not t or e < s:
                continue
            ws.append((t, s, e))
        ws.sort(key=lambda x: x[1])
        cur = None  # [texts, local_start, prev_end, local_end]
        for t, s, e in ws:
            new = False
            if cur is None:
                new = True
            elif s - cur[2] >= GAP:
                new = True
            elif e - cur[1] > MAX_DUR:
                new = True
            elif len(wrap(cur[0] + [t])) > MAX_LINES:
                new = True
            if new:
                cur = [[t], s, e, e]
                cues.append((cur, st))
            else:
                cur[0].append(t)
                cur[2] = e
                cur[3] = e
            if ends_sentence(t):
                cur = None
    out = []
    for c, st in cues:
        out.append([c[0], c[1] + st, c[3] + st])
    for i in range(len(out) - 1):
        if out[i][2] > out[i + 1][1]:
            out[i][2] = out[i + 1][1]
    return out


def main():
    try:
        manifest, out_b, out_s = parse_args(sys.argv[1:])
        gecis, scenes = load(manifest)
    except BadInput as e:
        fail(2, str(e))

    try:
        n = len(scenes)
        if n < 3:
            raise Invalid("en az 3 sahne gerekli (%d var)" % n)
        starts = [Decimal(0)]
        for i in range(1, n):
            starts.append(starts[i - 1] + scenes[i - 1]["sure"] - gecis)
        total = starts[-1] + scenes[-1]["sure"]
        for i, sc in enumerate(scenes):
            if not sc["baslik"]:
                raise Invalid("sahne %d: bos baslik" % (i + 1))
        for i in range(n):
            end = starts[i + 1] if i + 1 < n else total
            if end - starts[i] < MIN_CHAPTER:
                raise Invalid("bolum %d 10 saniyeden kisa (%s s)" % (i + 1, end - starts[i]))
    except Invalid as e:
        fail(1, str(e))

    long = total >= 3600
    chap = "".join("%s %s\n" % (fmt_chapter(st, long), sc["baslik"]) for st, sc in zip(starts, scenes))

    cues = build_cues(scenes, starts)
    blocks = []
    for i, (texts, s, e) in enumerate(cues, 1):
        lines = [str(i), "%s --> %s" % (fmt_srt(s), fmt_srt(e))] + wrap(texts)
        blocks.append("\n".join(lines) + "\n")
    srt = "\n".join(blocks)

    try:
        with open(out_b, "w", encoding="utf-8", newline="") as f:
            f.write(chap)
        with open(out_s, "w", encoding="utf-8", newline="") as f:
            f.write(srt)
    except OSError as e:
        fail(2, "dosya yazilamadi: %s" % e)
    return 0


if __name__ == "__main__":
    sys.exit(main())

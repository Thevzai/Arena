#!/usr/bin/env python3
"""Chapter times + SRT subtitles from word timings (standard library only)."""
import json
import math
import os
import sys
from decimal import Decimal, ROUND_HALF_UP

MAX_LINE = 42
MAX_LINES = 2
GAP = Decimal("1.0")
MAX_DUR = Decimal("6.0")
MIN_CHAPTER = Decimal("10.0")
END_PUNCT = (".", "?", "!", "\u2026")
CLOSERS = "\"')]\u00bb\u201d\u2019"


class InputError(Exception):
    pass


class ValidationError(Exception):
    pass


def fail(code, msg):
    try:
        sys.stderr.reconfigure(errors="replace")
    except Exception:
        pass
    msg = " ".join(str(msg).split())
    sys.stderr.write("HATA: " + msg + "\n")
    sys.stderr.flush()
    sys.exit(code)


def _bad_constant(name):
    raise ValueError("gecersiz sayi: " + name)


def load_json(path, what):
    try:
        with open(path, "rb") as f:
            raw = f.read()
    except OSError as e:
        raise InputError(f"{what} okunamadi: {path} ({e.strerror or e})")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise InputError(f"{what} UTF-8 degil: {path}")
    try:
        return json.loads(text, parse_float=Decimal, parse_int=Decimal,
                          parse_constant=_bad_constant)
    except (ValueError, RecursionError) as e:
        raise InputError(f"{what} gecersiz JSON: {path} ({e})")


def is_num(v):
    return isinstance(v, Decimal) and v.is_finite()


def parse_args(argv):
    manifest = bolumler = srt = None
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in ("--bolumler", "--srt"):
            if i + 1 >= len(argv):
                raise InputError(f"{a} icin deger eksik")
            val = argv[i + 1]
            i += 2
        elif a.startswith("--bolumler=") or a.startswith("--srt="):
            a, val = a.split("=", 1)
            i += 1
        elif a.startswith("-") and a != "-":
            raise InputError(f"bilinmeyen arguman: {a}")
        else:
            if manifest is not None:
                raise InputError(f"fazla arguman: {a}")
            manifest = a
            i += 1
            continue
        if val == "":
            raise InputError(f"{a} icin deger bos")
        if a == "--bolumler":
            if bolumler is not None:
                raise InputError("--bolumler birden fazla verildi")
            bolumler = val
        else:
            if srt is not None:
                raise InputError("--srt birden fazla verildi")
            srt = val
    if manifest is None or bolumler is None or srt is None:
        raise InputError(
            "kullanim: python bolum_srt.py <manifest.json> --bolumler <out.txt> --srt <out.srt>")
    return manifest, bolumler, srt


def load_input(manifest_path):
    data = load_json(manifest_path, "manifest")
    if not isinstance(data, dict):
        raise InputError("manifest bir JSON nesnesi olmali")
    gecis = data.get("gecis")
    if gecis is None:
        gecis = Decimal("0.3")
    elif not is_num(gecis):
        raise InputError("'gecis' sayi olmali")
    if "sahneler" not in data:
        raise InputError("'sahneler' eksik")
    sahneler = data["sahneler"]
    if not isinstance(sahneler, list):
        raise InputError("'sahneler' bir liste olmali")
    base = os.path.dirname(os.path.abspath(manifest_path))
    scenes = []
    for idx, sc in enumerate(sahneler, 1):
        if not isinstance(sc, dict):
            raise InputError(f"sahne {idx} bir nesne olmali")
        if "baslik" not in sc:
            raise InputError(f"sahne {idx}: 'baslik' eksik")
        if "sure" not in sc:
            raise InputError(f"sahne {idx}: 'sure' eksik")
        baslik = sc["baslik"]
        sure = sc["sure"]
        if not isinstance(baslik, str):
            raise InputError(f"sahne {idx}: 'baslik' metin olmali")
        if not is_num(sure):
            raise InputError(f"sahne {idx}: 'sure' sayi olmali")
        words = []
        kel = sc.get("kelimeler")
        if kel is not None:
            if not isinstance(kel, str):
                raise InputError(f"sahne {idx}: 'kelimeler' metin olmali")
            wpath = os.path.join(base, kel)
            wdata = load_json(wpath, "kelime dosyasi")
            if not isinstance(wdata, list):
                raise InputError(f"kelime dosyasi liste olmali: {wpath}")
            for j, wd in enumerate(wdata, 1):
                if not isinstance(wd, dict):
                    raise InputError(f"{wpath}: kelime {j} nesne olmali")
                for k in ("w", "s", "e"):
                    if k not in wd:
                        raise InputError(f"{wpath}: kelime {j} '{k}' eksik")
                w, s, e = wd["w"], wd["s"], wd["e"]
                if not isinstance(w, str):
                    raise InputError(f"{wpath}: kelime {j} 'w' metin olmali")
                if not is_num(s) or not is_num(e):
                    raise InputError(f"{wpath}: kelime {j} 's'/'e' sayi olmali")
                words.append((w, s, e))
        scenes.append({"baslik": baslik, "sure": sure, "words": words})
    return gecis, scenes


def fmt_chapter(sec, long_fmt):
    t = math.floor(sec)
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    if long_fmt:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{h * 60 + m}:{s:02d}"


def fmt_srt_time(sec):
    ms = int((sec * 1000).quantize(Decimal(1), rounding=ROUND_HALF_UP))
    neg = ms < 0
    ms = abs(ms)
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{'-' if neg else ''}{h:02d}:{m:02d}:{s:02d},{ms:03d}"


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


def ends_cue(w):
    t = w.rstrip(CLOSERS)
    return t.endswith(END_PUNCT)


def build_cues(scene_words, start):
    words = []
    for w, s, e in scene_words:
        w2 = w.strip()
        if not w2 or e < s:
            continue
        words.append((w2, s, e))
    words.sort(key=lambda x: x[1])  # stable
    cues = []
    cur = None  # dict: words, start, end, last_end
    for w, s, e in words:
        new = False
        if cur is None:
            new = True
        elif s - cur["last_end"] >= GAP:
            new = True
        elif e - cur["start"] > MAX_DUR:
            new = True
        elif len(wrap(cur["words"] + [w])) > MAX_LINES:
            new = True
        if new:
            cur = {"words": [w], "start": s, "end": e, "last_end": e}
            cues.append(cur)
        else:
            cur["words"].append(w)
            cur["end"] = e
            cur["last_end"] = e
        if ends_cue(w):
            cur = None
    return [(c["start"] + start, c["end"] + start, wrap(c["words"])) for c in cues]


def main(argv):
    try:
        manifest, out_bol, out_srt = parse_args(argv)
        gecis, scenes = load_input(manifest)
    except InputError as e:
        fail(2, e)

    try:
        n = len(scenes)
        if n < 3:
            raise ValidationError(f"en az 3 sahne gerekli (bulunan: {n})")
        starts = []
        for i, sc in enumerate(scenes):
            if i == 0:
                starts.append(Decimal(0))
            else:
                starts.append(starts[-1] + scenes[i - 1]["sure"] - gecis)
        total = starts[-1] + scenes[-1]["sure"]
        titles = []
        for i, sc in enumerate(scenes):
            t = sc["baslik"].strip()
            if not t:
                raise ValidationError(f"sahne {i + 1}: baslik bos")
            titles.append(t)
        for i in range(n):
            end = starts[i + 1] if i + 1 < n else total
            length = end - starts[i]
            if length < MIN_CHAPTER:
                raise ValidationError(
                    f"bolum {i + 1} ({titles[i]}) 10 saniyeden kisa: {length}")
    except ValidationError as e:
        fail(1, e)

    long_fmt = total >= 3600
    bol_text = "".join(f"{fmt_chapter(starts[i], long_fmt)} {titles[i]}\n" for i in range(n))

    cues = []
    for i, sc in enumerate(scenes):
        cues.extend(build_cues(sc["words"], starts[i]))
    fixed = []
    for k, (s, e, lines) in enumerate(cues):
        if k + 1 < len(cues) and e > cues[k + 1][0]:
            e = cues[k + 1][0]
        fixed.append((s, e, lines))
    blocks = []
    for k, (s, e, lines) in enumerate(fixed, 1):
        blocks.append(f"{k}\n{fmt_srt_time(s)} --> {fmt_srt_time(e)}\n" + "".join(l + "\n" for l in lines))
    srt_text = "\n".join(blocks)

    try:
        with open(out_bol, "wb") as f:
            f.write(bol_text.encode("utf-8"))
        with open(out_srt, "wb") as f:
            f.write(srt_text.encode("utf-8"))
    except OSError as e:
        for p in (out_bol, out_srt):
            try:
                os.remove(p)
            except OSError:
                pass
        fail(2, f"cikti yazilamadi: {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

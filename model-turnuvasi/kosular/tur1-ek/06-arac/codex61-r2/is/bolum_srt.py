#!/usr/bin/env python3
"""Create chapter timestamps and SRT subtitles from scene word timings."""

import argparse
from dataclasses import dataclass
from decimal import Decimal
from fractions import Fraction
import json
import os
from pathlib import Path
import sys
import tempfile


class InputError(Exception):
    """Malformed arguments, files, or input data (exit status 2)."""


class ValidationError(Exception):
    """Chapter requirements were not met (exit status 1)."""


class ArgumentParser(argparse.ArgumentParser):
    def error(self, message):
        raise InputError(message)


@dataclass
class Word:
    text: str
    start: Fraction
    end: Fraction


@dataclass
class Scene:
    title: str
    duration: Fraction
    start: Fraction
    words: list[Word]


@dataclass
class Cue:
    start: Fraction
    end: Fraction
    lines: list[str]


def invalid_constant(value):
    raise InputError(f"Geçersiz JSON sayısı: {value}")


def read_json(path):
    with path.open("r", encoding="utf-8") as source:
        return json.load(source, parse_float=Decimal,
                         parse_constant=invalid_constant)


def number(value, field):
    # JSON decimals stay exact, including at rounding and cue boundaries.
    if isinstance(value, bool) or not isinstance(value, (int, Decimal)):
        raise InputError(f"{field} bir sayı olmalı")
    if isinstance(value, Decimal) and not value.is_finite():
        raise InputError(f"{field} sonlu bir sayı olmalı")
    return Fraction(value)


def read_words(path):
    data = read_json(path)
    if not isinstance(data, list):
        raise InputError(f"Kelime dosyası bir liste olmalı: {path}")
    words = []
    for item in data:
        if (not isinstance(item, dict)
                or not all(key in item for key in ("w", "s", "e"))
                or not isinstance(item["w"], str)):
            raise InputError(f"Geçersiz kelime kaydı: {path}")
        text = item["w"].strip()
        start = number(item["s"], "s")
        end = number(item["e"], "e")
        if text and end >= start:
            words.append(Word(text, start, end))
    words.sort(key=lambda word: word.start)  # Python's sort is stable.
    return words


def read_manifest(path):
    data = read_json(path)
    if not isinstance(data, dict) or "sahneler" not in data:
        raise InputError("Manifest sahneler alanını içermeli")
    if not isinstance(data["sahneler"], list):
        raise InputError("sahneler bir liste olmalı")
    overlap = number(data.get("gecis", Decimal("0.3")), "gecis")
    scenes = []
    start = Fraction(0)
    for item in data["sahneler"]:
        if (not isinstance(item, dict)
                or "sure" not in item or "baslik" not in item):
            raise InputError("Her sahne sure ve baslik alanlarını içermeli")
        if not isinstance(item["baslik"], str):
            raise InputError("baslik bir metin olmalı")
        duration = number(item["sure"], "sure")
        words = []
        if "kelimeler" in item:
            if not isinstance(item["kelimeler"], str):
                raise InputError("kelimeler bir dosya yolu olmalı")
            words = read_words(path.parent / item["kelimeler"])
        scenes.append(Scene(item["baslik"].strip(), duration, start, words))
        start += duration - overlap
    return scenes


def validate(scenes):
    if len(scenes) < 3:
        raise ValidationError("En az 3 sahne gerekli")
    total = scenes[-1].start + scenes[-1].duration
    for index, scene in enumerate(scenes):
        if not scene.title:
            raise ValidationError("Bölüm başlığı boş olamaz")
        end = scenes[index + 1].start if index + 1 < len(scenes) else total
        if end - scene.start < 10:
            raise ValidationError("Her bölüm en az 10.0 saniye olmalı")
    return total


def chapter_text(scenes, total):
    lines = []
    for scene in scenes:
        seconds = scene.start.numerator // scene.start.denominator
        minutes, seconds = divmod(seconds, 60)
        if total >= 3600:
            hours, minutes = divmod(minutes, 60)
            timestamp = f"{hours}:{minutes:02d}:{seconds:02d}"
        else:
            timestamp = f"{minutes}:{seconds:02d}"
        lines.append(f"{timestamp} {scene.title}\n")
    return "".join(lines)


def append_wrapped(lines, word):
    """Return the greedy wrapping after adding one word, without mutation."""
    if lines and len(lines[-1]) + 1 + len(word) <= 42:
        return lines[:-1] + [lines[-1] + " " + word]
    return lines + [word]


def build_cues(scenes):
    cues = []
    closing = "\"')]»”’"
    for scene in scenes:
        current = None
        previous_end = None
        for word in scene.words:
            start = scene.start + word.start
            end = scene.start + word.end
            lines = append_wrapped(current.lines if current else [], word.text)
            if (current is None
                    or word.start - previous_end >= 1
                    or end - current.start > 6
                    or len(lines) > 2):
                current = Cue(start, end, [word.text])
                cues.append(current)
            else:
                current.end = end
                current.lines = lines
            previous_end = word.end
            if word.text.rstrip(closing).endswith((".", "?", "!", "…")):
                current = None
    for cue, following in zip(cues, cues[1:]):
        if cue.end > following.start:
            cue.end = following.start
    return cues


def srt_time(seconds):
    # Round half up using integer arithmetic, then carry across all units.
    scaled = abs(seconds) * 1000
    millis, remainder = divmod(scaled.numerator, scaled.denominator)
    if remainder * 2 >= scaled.denominator:
        millis += 1
    sign = "-" if seconds < 0 and millis else ""
    seconds, millis = divmod(millis, 1000)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{sign}{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}"


def srt_text(cues):
    blocks = []
    for index, cue in enumerate(cues, 1):
        blocks.append(f"{index}\n{srt_time(cue.start)} --> {srt_time(cue.end)}\n"
                      + "\n".join(cue.lines))
    return "\n\n".join(blocks) + ("\n" if blocks else "")


def write_outputs(chapter_path, chapters, srt_path, subtitles):
    if chapter_path.resolve() == srt_path.resolve():
        raise InputError("Çıktı dosyalarının yolları farklı olmalı")
    outputs = ((chapter_path, chapters), (srt_path, subtitles))
    for path, _ in outputs:
        if path.is_dir():
            raise InputError(f"Çıktı yolu bir klasör: {path}")
    staged = []
    try:
        # Finish reading, validating, encoding, and staging both files before
        # replacing either destination. In particular an input error writes none.
        encoded = [(path, content.encode("utf-8")) for path, content in outputs]
        for path, content in encoded:
            with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
                staged.append((Path(temp.name), path))
                temp.write(content)
        for temporary, path in staged:
            os.replace(temporary, path)
    finally:
        for temporary, _ in staged:
            temporary.unlink(missing_ok=True)


def main(argv=None):
    try:
        parser = ArgumentParser(description=__doc__, allow_abbrev=False)
        parser.add_argument("manifest", type=Path)
        parser.add_argument("--bolumler", type=Path, required=True)
        parser.add_argument("--srt", type=Path, required=True)
        args = parser.parse_args(argv)
        scenes = read_manifest(args.manifest)
        total = validate(scenes)
        chapters = chapter_text(scenes, total)
        subtitles = srt_text(build_cues(scenes))
        write_outputs(args.bolumler, chapters, args.srt, subtitles)
        return 0
    except ValidationError as error:
        code = 1
        message = str(error)
    except (InputError, OSError, ValueError, TypeError, OverflowError,
            RecursionError) as error:
        code = 2
        message = str(error)
    # Even filenames and JSON errors containing newlines produce just one line.
    message = " ".join(message.split())
    print(f"HATA: {message}", file=sys.stderr)
    return code


if __name__ == "__main__":
    sys.exit(main())

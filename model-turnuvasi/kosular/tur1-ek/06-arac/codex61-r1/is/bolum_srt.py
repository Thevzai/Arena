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


class BadInput(Exception):
    pass


class ValidationError(Exception):
    pass


class ArgumentParser(argparse.ArgumentParser):
    def error(self, message):
        raise BadInput(message)


@dataclass
class Word:
    text: str
    start: Fraction
    end: Fraction


@dataclass
class Scene:
    title: str
    duration: Fraction
    words: list[Word]


@dataclass
class Cue:
    start: Fraction
    end: Fraction
    lines: list[str]


def reject_constant(value):
    raise BadInput(f"Geçersiz JSON sayısı: {value}")


def read_json(path):
    with path.open("r", encoding="utf-8") as stream:
        return json.load(stream, parse_float=Decimal,
                         parse_constant=reject_constant)


def number(value, field):
    if (isinstance(value, bool)
            or not isinstance(value, (int, Decimal))
            or (isinstance(value, Decimal) and not value.is_finite())):
        raise BadInput(f"{field} sonlu bir sayı olmalı")
    return Fraction(value)


def read_words(path):
    data = read_json(path)
    if not isinstance(data, list):
        raise BadInput(f"Kelime dosyası bir liste olmalı: {path}")
    words = []
    for item in data:
        if not isinstance(item, dict) or not all(k in item for k in ("w", "s", "e")):
            raise BadInput(f"Kelime kaydında w, s ve e gerekli: {path}")
        if not isinstance(item["w"], str):
            raise BadInput("w bir metin olmalı")
        text = item["w"].strip()
        start = number(item["s"], "s")
        end = number(item["e"], "e")
        if text and end >= start:
            words.append(Word(text, start, end))
    # Python's sort is stable, preserving file order for equal starts.
    words.sort(key=lambda word: word.start)
    return words


def read_manifest(path):
    data = read_json(path)
    if not isinstance(data, dict) or "sahneler" not in data:
        raise BadInput("Manifestte sahneler gerekli")
    if not isinstance(data["sahneler"], list):
        raise BadInput("sahneler bir liste olmalı")
    overlap = number(data.get("gecis", Decimal("0.3")), "gecis")
    scenes = []
    for item in data["sahneler"]:
        if not isinstance(item, dict) or "sure" not in item or "baslik" not in item:
            raise BadInput("Her sahnede sure ve baslik gerekli")
        if not isinstance(item["baslik"], str):
            raise BadInput("baslik bir metin olmalı")
        duration = number(item["sure"], "sure")
        words = []
        if "kelimeler" in item:
            if not isinstance(item["kelimeler"], str):
                raise BadInput("kelimeler bir dosya yolu olmalı")
            words = read_words(path.parent / item["kelimeler"])
        scenes.append(Scene(item["baslik"].strip(), duration, words))
    return scenes, overlap


def timeline(scenes, overlap):
    if len(scenes) < 3:
        raise ValidationError("En az 3 sahne gerekli")
    starts = []
    position = Fraction(0)
    for scene in scenes:
        if not scene.title:
            raise ValidationError("Bölüm başlığı boş olamaz")
        starts.append(position)
        position += scene.duration - overlap
    total = starts[-1] + scenes[-1].duration
    for start, end in zip(starts, starts[1:] + [total]):
        if end - start < 10:
            raise ValidationError("Her bölüm en az 10.0 saniye olmalı")
    return starts, total


def chapters_text(scenes, starts, total):
    lines = []
    for scene, start in zip(scenes, starts):
        seconds = start.numerator // start.denominator
        minutes, seconds = divmod(seconds, 60)
        if total >= 3600:
            hours, minutes = divmod(minutes, 60)
            stamp = f"{hours}:{minutes:02d}:{seconds:02d}"
        else:
            stamp = f"{minutes}:{seconds:02d}"
        lines.append(f"{stamp} {scene.title}\n")
    return "".join(lines)


def wrap_words(words):
    lines = []
    for word in words:
        if lines and len(lines[-1]) + 1 + len(word.text) <= 42:
            lines[-1] += " " + word.text
        else:
            lines.append(word.text)
    return lines


def build_cues(scenes, starts):
    cues = []
    for scene, offset in zip(scenes, starts):
        current = []

        def close_cue():
            if current:
                cues.append(Cue(offset + current[0].start,
                                offset + current[-1].end,
                                wrap_words(current)))
                current.clear()

        for word in scene.words:
            if current and (
                word.start - current[-1].end >= 1
                or word.end - current[0].start > 6
                or len(wrap_words(current + [word])) > 2
            ):
                close_cue()
            current.append(word)
            if word.text.rstrip("\"')]»”’").endswith((".", "?", "!", "…")):
                close_cue()
        close_cue()
    for cue, following in zip(cues, cues[1:]):
        if cue.end > following.start:
            cue.end = following.start
    return cues


def srt_time(seconds):
    # Exact round-half-up, including carries into the next second/hour.
    magnitude = (abs(seconds.numerator) * 2000 + seconds.denominator) // (
        2 * seconds.denominator
    )
    milliseconds = -magnitude if seconds < 0 else magnitude
    hours, remainder = divmod(milliseconds, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    seconds_part, milliseconds = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{seconds_part:02d},{milliseconds:03d}"


def srt_text(cues):
    blocks = []
    for index, cue in enumerate(cues, 1):
        timing = f"{srt_time(cue.start)} --> {srt_time(cue.end)}"
        blocks.append("\n".join([str(index), timing, *cue.lines]))
    return "\n\n".join(blocks) + ("\n" if blocks else "")


def write_outputs(outputs):
    # Stage both complete files before changing either destination. In particular,
    # an invalid second destination must not leave a first output behind.
    paths = [path.resolve() for path, _ in outputs]
    if paths[0] == paths[1]:
        raise BadInput("Çıktı dosyaları farklı olmalı")
    for path in paths:
        if path.exists() and not path.is_file():
            raise BadInput(f"Çıktı yolu bir dosya olmalı: {path}")
    staged = []
    try:
        for path, content in outputs:
            with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
                temporary = Path(stream.name)
                staged.append((temporary, path))
                stream.write(content.encode("utf-8"))
        for temporary, path in staged:
            os.replace(temporary, path)
    finally:
        for temporary, _ in staged:
            temporary.unlink(missing_ok=True)


def main(argv=None):
    try:
        parser = ArgumentParser(add_help=False, allow_abbrev=False)
        parser.add_argument("manifest", type=Path)
        parser.add_argument("--bolumler", required=True, type=Path)
        parser.add_argument("--srt", required=True, type=Path)
        args = parser.parse_args(argv)
        scenes, overlap = read_manifest(args.manifest)
        starts, total = timeline(scenes, overlap)
        chapters = chapters_text(scenes, starts, total)
        subtitles = srt_text(build_cues(scenes, starts))
        write_outputs([(args.bolumler, chapters), (args.srt, subtitles)])
        return 0
    except ValidationError as error:
        code = 1
        message = str(error)
    except (BadInput, OSError, ValueError, TypeError, ArithmeticError,
            RecursionError) as error:
        code = 2
        message = str(error)
    print("HATA: " + " ".join(message.split()), file=sys.stderr)
    return code


if __name__ == "__main__":
    sys.exit(main())

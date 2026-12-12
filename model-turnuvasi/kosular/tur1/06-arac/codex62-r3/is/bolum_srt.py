"""Build chapter timestamps and SRT subtitles from a scene manifest."""

import argparse
import json
import sys
from dataclasses import dataclass
from fractions import Fraction
from itertools import pairwise
from math import floor
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import NamedTuple


class ValidationError(Exception):
    pass


class ArgumentParser(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError(message)


class Word(NamedTuple):
    text: str
    start: Fraction
    end: Fraction


class Scene(NamedTuple):
    title: str
    duration: Fraction
    words: list[Word]


@dataclass
class Cue:
    start: Fraction
    end: Fraction
    lines: list[str]


def reject_constant(value):
    raise ValueError(f"Geçersiz JSON değeri: {value}")


def read_json(path):
    with path.open(encoding="utf-8") as source:
        return json.load(source, parse_float=Fraction, parse_constant=reject_constant)


def read_seconds(value, field):
    if isinstance(value, bool) or not isinstance(value, (int, Fraction)):
        raise ValueError(f"{field} bir sayı olmalı")
    return Fraction(value)


def read_words(path):
    records = read_json(path)
    if not isinstance(records, list):
        raise ValueError(f"Kelime dosyası bir liste olmalı: {path}")

    words = []
    for record in records:
        text = record["w"].strip()
        start = read_seconds(record["s"], "s")
        end = read_seconds(record["e"], "e")
        if text and end >= start:
            words.append(Word(text, start, end))
    words.sort(key=lambda word: word.start)
    return words


def read_manifest(path):
    manifest = read_json(path)
    overlap = read_seconds(manifest.get("gecis", Fraction(3, 10)), "gecis")
    records = manifest["sahneler"]
    if not isinstance(records, list):
        raise ValueError("sahneler bir liste olmalı")

    scenes = []
    for record in records:
        title = record["baslik"].strip()
        duration = read_seconds(record["sure"], "sure")
        words = read_words(path.parent / record["kelimeler"]) if "kelimeler" in record else []
        scenes.append(Scene(title, duration, words))
    return overlap, scenes


def build_timeline(overlap, scenes):
    if len(scenes) < 3:
        raise ValidationError("En az üç sahne olmalı")

    starts = [Fraction(0)]
    for index, scene in enumerate(scenes, 1):
        if not scene.title:
            raise ValidationError(f"{index}. sahnenin başlığı boş")
        chapter_length = scene.duration
        if index < len(scenes):
            chapter_length -= overlap
        if chapter_length < 10:
            raise ValidationError(f"{index}. bölüm 10 saniyeden kısa")
        starts.append(starts[-1] + chapter_length)

    total = starts.pop()
    return starts, total


def format_chapters(scenes, starts, total):
    lines = []
    for scene, start in zip(scenes, starts):
        minutes, seconds = divmod(floor(start), 60)
        if total >= 3600:
            hours, minutes = divmod(minutes, 60)
            timestamp = f"{hours}:{minutes:02d}:{seconds:02d}"
        else:
            timestamp = f"{minutes}:{seconds:02d}"
        lines.append(f"{timestamp} {scene.title}\n")
    return "".join(lines)


def build_cues(scenes, starts):
    cues = []
    for scene, offset in zip(scenes, starts):
        cue = None
        for word in scene.words:
            start = offset + word.start
            end = offset + word.end
            if cue is not None:
                needs_new_line = len(cue.lines[-1]) + 1 + len(word.text) > 42
                if (
                    start - cue.end >= 1
                    or end - cue.start > 6
                    or (needs_new_line and len(cue.lines) == 2)
                ):
                    cue = None

            if cue is None:
                cue = Cue(start, end, [word.text])
                cues.append(cue)
            else:
                if needs_new_line:
                    cue.lines.append(word.text)
                else:
                    cue.lines[-1] += " " + word.text
                cue.end = end

            if word.text.rstrip("\"')]»”’").endswith((".", "?", "!", "…")):
                cue = None

    for cue, next_cue in pairwise(cues):
        cue.end = min(cue.end, next_cue.start)
    return cues


def srt_timestamp(seconds):
    milliseconds = floor(abs(seconds) * 1000 + Fraction(1, 2))
    sign = "-" if seconds < 0 and milliseconds else ""
    whole_seconds, milliseconds = divmod(milliseconds, 1000)
    minutes, whole_seconds = divmod(whole_seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{sign}{hours:02d}:{minutes:02d}:{whole_seconds:02d},{milliseconds:03d}"


def format_srt(cues):
    blocks = []
    for number, cue in enumerate(cues, 1):
        timestamp = f"{srt_timestamp(cue.start)} --> {srt_timestamp(cue.end)}"
        blocks.append("\n".join([str(number), timestamp, *cue.lines]) + "\n")
    return "\n".join(blocks)


def write_outputs(chapters_path, chapters, srt_path, srt):
    if chapters_path.resolve() == srt_path.resolve():
        raise ValueError("Çıktı dosyalarının yolları farklı olmalı")

    # Prepare both files before replacing either destination.
    staged = []
    try:
        for path, content in ((chapters_path, chapters), (srt_path, srt)):
            if path.is_dir():
                raise IsADirectoryError(path)
            with NamedTemporaryFile(dir=path.parent, delete=False) as output:
                staged.append((Path(output.name), path))
                output.write(content.encode("utf-8"))
        for temporary_path, path in staged:
            temporary_path.replace(path)
    finally:
        for temporary_path, _ in staged:
            temporary_path.unlink(missing_ok=True)


def main():
    parser = ArgumentParser(add_help=False, allow_abbrev=False)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--bolumler", required=True, type=Path)
    parser.add_argument("--srt", required=True, type=Path)
    try:
        args = parser.parse_args()
        overlap, scenes = read_manifest(args.manifest)
        starts, total = build_timeline(overlap, scenes)
        chapters = format_chapters(scenes, starts, total)
        srt = format_srt(build_cues(scenes, starts))
        write_outputs(args.bolumler, chapters, args.srt, srt)
    except ValidationError as error:
        print(f"HATA: {error}", file=sys.stderr)
        return 1
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError) as error:
        message = " ".join(str(error).splitlines())
        print(f"HATA: {message}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

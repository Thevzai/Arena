import argparse
import json
import sys
from dataclasses import dataclass
from fractions import Fraction
from math import floor
from operator import itemgetter
from pathlib import Path
from typing import NoReturn


type Seconds = int | Fraction

LINE_LIMIT = 42
CLOSING_CHARACTERS = "\"')]»”’"
SENTENCE_ENDINGS = (".", "?", "!", "…")


class InputError(Exception):
    pass


class ValidationError(Exception):
    pass


class ArgumentParser(argparse.ArgumentParser):
    def error(self, message: str) -> NoReturn:
        raise InputError(message)


@dataclass
class Scene:
    title: str
    duration: Seconds
    word_file: Path | None


@dataclass
class Cue:
    start: Seconds
    end: Seconds
    lines: list[str]


def reject_json_constant(value: str) -> NoReturn:
    raise InputError(f"Invalid JSON number: {value}")


def read_json(path: Path):
    return json.loads(
        path.read_text(encoding="utf-8"),
        parse_float=Fraction,
        parse_constant=reject_json_constant,
    )


def read_seconds(value: object, field: str) -> Seconds:
    if isinstance(value, bool) or not isinstance(value, (int, Fraction)):
        raise InputError(f"{field} must be a number")
    return value


def read_manifest(path: Path) -> tuple[list[Scene], Seconds]:
    manifest = read_json(path)
    if not isinstance(manifest, dict) or not isinstance(manifest.get("sahneler"), list):
        raise InputError("sahneler must be a list")

    overlap = read_seconds(manifest.get("gecis", Fraction(3, 10)), "gecis")
    scenes = []
    for entry in manifest["sahneler"]:
        if not isinstance(entry, dict) or not isinstance(entry.get("baslik"), str):
            raise InputError("Each scene must have a baslik string")
        duration = read_seconds(entry.get("sure"), "sure")

        word_file = None
        if "kelimeler" in entry:
            if not isinstance(entry["kelimeler"], str):
                raise InputError("kelimeler must be a file path")
            word_file = path.parent / entry["kelimeler"]

        scenes.append(Scene(entry["baslik"].strip(), duration, word_file))
    return scenes, overlap


def build_timeline(scenes: list[Scene], overlap: Seconds) -> tuple[list[Seconds], Seconds]:
    if len(scenes) < 3:
        raise ValidationError("At least 3 scenes are required")

    starts = []
    start: Seconds = 0
    for index, scene in enumerate(scenes):
        if not scene.title:
            raise ValidationError(f"Scene {index + 1} has an empty title")

        chapter_length = scene.duration
        if index < len(scenes) - 1:
            chapter_length -= overlap
        if chapter_length < 10:
            raise ValidationError(f"Chapter {index + 1} is shorter than 10 seconds")

        starts.append(start)
        start += chapter_length
    return starts, start


def format_chapters(scenes: list[Scene], starts: list[Seconds], total: Seconds) -> str:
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


def read_words(path: Path) -> list[tuple[Seconds, Seconds, str]]:
    entries = read_json(path)
    if not isinstance(entries, list):
        raise InputError(f"Word file must contain a list: {path}")

    words = []
    for entry in entries:
        if not isinstance(entry, dict) or not isinstance(entry.get("w"), str):
            raise InputError(f"Each word must have a w string: {path}")
        word = entry["w"].strip()
        if not word:
            continue

        start = read_seconds(entry.get("s"), "s")
        end = read_seconds(entry.get("e"), "e")
        if end >= start:
            words.append((start, end, word))

    words.sort(key=itemgetter(0))
    return words


def build_cues(scenes: list[Scene], starts: list[Seconds]) -> list[Cue]:
    cues = []
    for scene, scene_start in zip(scenes, starts):
        if scene.word_file is None:
            continue

        current = None
        for word_start, word_end, word in read_words(scene.word_file):
            start = scene_start + word_start
            end = scene_start + word_end

            if current is not None:
                needs_line = len(current.lines[-1]) + 1 + len(word) > LINE_LIMIT
                if (
                    start - current.end >= 1
                    or end - current.start > 6
                    or (needs_line and len(current.lines) == 2)
                ):
                    current = None
                elif needs_line:
                    current.lines.append(word)
                else:
                    current.lines[-1] += " " + word

            if current is None:
                current = Cue(start, end, [word])
                cues.append(current)
            current.end = end

            if word.rstrip(CLOSING_CHARACTERS).endswith(SENTENCE_ENDINGS):
                current = None
    return cues


def format_srt_time(time: Seconds) -> str:
    milliseconds = floor(abs(time) * 1000 + Fraction(1, 2))
    sign = "-" if time < 0 and milliseconds else ""
    seconds, milliseconds = divmod(milliseconds, 1000)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{sign}{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"


def format_srt(cues: list[Cue]) -> str:
    blocks = []
    for number, cue in enumerate(cues, start=1):
        end = cue.end
        if number < len(cues):
            end = min(end, cues[number].start)
        times = f"{format_srt_time(cue.start)} --> {format_srt_time(end)}"
        blocks.append("\n".join([str(number), times, *cue.lines]) + "\n")
    return "\n".join(blocks)


def main() -> int:
    parser = ArgumentParser(allow_abbrev=False, add_help=False)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--bolumler", type=Path, required=True, action="append")
    parser.add_argument("--srt", type=Path, required=True, action="append")

    try:
        args = parser.parse_args()
        if len(args.bolumler) != 1 or len(args.srt) != 1:
            raise InputError("Provide --bolumler and --srt once each")
        chapters_path, srt_path = args.bolumler[0], args.srt[0]
        if chapters_path.resolve() == srt_path.resolve():
            raise InputError("The output files must have different paths")
        for path in (chapters_path, srt_path):
            if not path.parent.is_dir() or path.is_dir():
                raise InputError(f"Invalid output path: {path}")

        scenes, overlap = read_manifest(args.manifest)
        starts, total = build_timeline(scenes, overlap)
        chapters = format_chapters(scenes, starts, total).encode("utf-8")
        srt = format_srt(build_cues(scenes, starts)).encode("utf-8")

        chapters_path.write_bytes(chapters)
        srt_path.write_bytes(srt)
        return 0
    except ValidationError as error:
        exit_code = 1
        message = str(error)
    except (InputError, OSError, ValueError) as error:
        exit_code = 2
        message = str(error)

    print("HATA: " + " ".join(message.splitlines()), file=sys.stderr)
    return exit_code


if __name__ == "__main__":
    sys.exit(main())

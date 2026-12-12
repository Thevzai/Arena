import argparse
import json
import sys
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from tempfile import NamedTemporaryFile


LINE_LIMIT = 42
CLOSING_CHARACTERS = "\"')]»”’"
SENTENCE_ENDINGS = (".", "?", "!", "…")


class ValidationError(Exception):
    pass


class ArgumentParser(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError(message)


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


def reject_json_constant(value):
    raise ValueError(f"Geçersiz JSON sayısı: {value}")


def read_json(path):
    return json.loads(
        path.read_text(encoding="utf-8"),
        parse_float=Fraction,
        parse_constant=reject_json_constant,
    )


def as_seconds(value, field):
    if isinstance(value, Fraction) or type(value) is int:
        return Fraction(value)
    raise ValueError(f"{field} bir sayı olmalı")


def read_words(path):
    entries = read_json(path)
    if not isinstance(entries, list):
        raise ValueError(f"{path} bir kelime listesi içermeli")

    words = []
    for entry in entries:
        if not isinstance(entry, dict) or not isinstance(entry.get("w"), str):
            raise ValueError(f"{path} içinde geçersiz kelime kaydı")
        text = entry["w"].strip()
        start = as_seconds(entry["s"], "s")
        end = as_seconds(entry["e"], "e")
        if text and end >= start:
            words.append(Word(text, start, end))

    words.sort(key=lambda word: word.start)
    return words


def read_manifest(path):
    manifest = read_json(path)
    if not isinstance(manifest, dict) or not isinstance(manifest.get("sahneler"), list):
        raise ValueError("sahneler bir liste olmalı")

    overlap = as_seconds(manifest.get("gecis", Fraction("0.3")), "gecis")
    scenes = []
    for entry in manifest["sahneler"]:
        if not isinstance(entry, dict) or not isinstance(entry.get("baslik"), str):
            raise ValueError("baslik bir metin olmalı")
        title = entry["baslik"].strip()
        duration = as_seconds(entry["sure"], "sure")
        words = []
        if "kelimeler" in entry:
            filename = entry["kelimeler"]
            if not isinstance(filename, str):
                raise ValueError("kelimeler bir dosya yolu olmalı")
            words = read_words(path.parent / filename)
        scenes.append(Scene(title, duration, words))

    return scenes, overlap


def chapter_timeline(scenes, overlap):
    if len(scenes) < 3:
        raise ValidationError("En az 3 sahne gerekli")

    starts = []
    position = Fraction(0)
    for index, scene in enumerate(scenes, start=1):
        if not scene.title:
            raise ValidationError(f"{index}. sahnenin başlığı boş")
        length = scene.duration
        if index < len(scenes):
            length -= overlap
        if length < 10:
            raise ValidationError(f"{index}. bölüm 10 saniyeden kısa")
        starts.append(position)
        position += length

    return starts, position


def format_chapters(scenes, starts, total):
    lines = []
    for scene, start in zip(scenes, starts):
        minutes, seconds = divmod(start // 1, 60)
        if total >= 3600:
            hours, minutes = divmod(minutes, 60)
            time = f"{hours}:{minutes:02d}:{seconds:02d}"
        else:
            time = f"{minutes}:{seconds:02d}"
        lines.append(f"{time} {scene.title}\n")
    return "".join(lines)


def scene_cues(words, offset):
    cues = []
    cue = None
    for word in words:
        start = offset + word.start
        end = offset + word.end
        wraps = cue is not None and len(cue.lines[-1]) + 1 + len(word.text) > LINE_LIMIT

        if (
            cue is None
            or start - cue.end >= 1
            or end - cue.start > 6
            or (wraps and len(cue.lines) == 2)
        ):
            cue = Cue(start, end, [word.text])
            cues.append(cue)
        else:
            if wraps:
                cue.lines.append(word.text)
            else:
                cue.lines[-1] += " " + word.text
            cue.end = end

        if word.text.rstrip(CLOSING_CHARACTERS).endswith(SENTENCE_ENDINGS):
            cue = None

    return cues


def srt_time(seconds):
    milliseconds = int(abs(seconds) * 1000 + Fraction(1, 2))
    sign = "-" if seconds < 0 and milliseconds else ""
    whole_seconds, milliseconds = divmod(milliseconds, 1000)
    minutes, whole_seconds = divmod(whole_seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{sign}{hours:02d}:{minutes:02d}:{whole_seconds:02d},{milliseconds:03d}"


def format_srt(scenes, starts):
    cues = []
    for scene, start in zip(scenes, starts):
        cues.extend(scene_cues(scene.words, start))

    blocks = []
    for index, cue in enumerate(cues, start=1):
        end = cue.end
        if index < len(cues):
            end = min(end, cues[index].start)
        timing = f"{srt_time(cue.start)} --> {srt_time(end)}"
        blocks.append("\n".join([str(index), timing, *cue.lines]) + "\n")
    return "\n".join(blocks)


def write_outputs(chapters_path, chapters, srt_path, subtitles):
    chapters_path = chapters_path.resolve()
    srt_path = srt_path.resolve()
    if chapters_path == srt_path:
        raise ValueError("Çıktı dosyalarının yolları farklı olmalı")
    if chapters_path.is_dir() or srt_path.is_dir():
        raise ValueError("Çıktı yolu bir klasör olamaz")

    with (
        NamedTemporaryFile(dir=chapters_path.parent, delete_on_close=False) as chapter_file,
        NamedTemporaryFile(dir=srt_path.parent, delete_on_close=False) as srt_file,
    ):
        chapter_file.write(chapters)
        srt_file.write(subtitles)
        chapter_file.close()
        srt_file.close()
        Path(chapter_file.name).replace(chapters_path)
        Path(srt_file.name).replace(srt_path)


def main():
    parser = ArgumentParser(allow_abbrev=False)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--bolumler", required=True, type=Path)
    parser.add_argument("--srt", required=True, type=Path)

    try:
        args = parser.parse_args()
        scenes, overlap = read_manifest(args.manifest)
        starts, total = chapter_timeline(scenes, overlap)
        chapters = format_chapters(scenes, starts, total).encode("utf-8")
        subtitles = format_srt(scenes, starts).encode("utf-8")
        write_outputs(args.bolumler, chapters, args.srt, subtitles)
    except ValidationError as error:
        print(f"HATA: {error}", file=sys.stderr)
        return 1
    except (KeyError, OSError, ValueError) as error:
        message = " ".join(str(error).splitlines())
        print(f"HATA: {message}", file=sys.stderr)
        return 2

    return 0


if __name__ == "__main__":
    sys.exit(main())

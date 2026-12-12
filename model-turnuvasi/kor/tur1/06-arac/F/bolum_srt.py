#!/usr/bin/env python3
"""Generate chapter timestamps and SRT subtitles from a scene manifest and word timings."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from decimal import Decimal, ROUND_FLOOR, ROUND_HALF_UP
import json
from pathlib import Path
import sys
from typing import Any, NoReturn

DEFAULT_GECIS = Decimal("0.3")
MIN_SCENES = 3
MIN_CHAPTER_DURATION = Decimal("10.0")
HOURS_THRESHOLD = Decimal("3600")
MAX_GAP = Decimal("1.0")
MAX_CUE_DURATION = Decimal("6.0")
MAX_LINE_LENGTH = 42
MAX_LINES = 2
SENTENCE_ENDERS = (".", "?", "!", "\u2026")
TRAILING_CLOSERS = "\"')]\u00bb\u201d\u2019"


@dataclass
class Word:
    text: str
    s: Decimal
    e: Decimal
    global_s: Decimal
    global_e: Decimal


@dataclass
class Cue:
    start: Decimal
    end: Decimal
    lines: list[str]


def fail(code: int, message: str) -> NoReturn:
    clean = " ".join(str(message).splitlines()).strip()
    if not clean:
        clean = "Bilinmeyen hata"
    sys.stderr.write(f"HATA: {clean}\n")
    sys.exit(code)


class StrictArgumentParser(argparse.ArgumentParser):
    def error(self, message: str) -> NoReturn:
        fail(2, message)


def reject_json_constant(value: str) -> NoReturn:
    raise ValueError(f"Gecersiz JSON sabiti: {value}")


def load_json_file(path: Path) -> Any:
    try:
        raw = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as exc:
        fail(2, f"Dosya okunamadi ({path}): {exc}")
    try:
        return json.loads(
            raw,
            parse_float=Decimal,
            parse_int=Decimal,
            parse_constant=reject_json_constant,
        )
    except (json.JSONDecodeError, ValueError) as exc:
        fail(2, f"Gecersiz JSON ({path}): {exc}")


def require_decimal(value: Any, label: str) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, Decimal) or not value.is_finite():
        fail(2, f"Sayisal deger bekleniyordu: {label}")
    return value


def wrap_lines(words: list[str]) -> list[str]:
    lines: list[str] = []
    for word in words:
        if not lines:
            lines.append(word)
        elif len(lines[-1]) + 1 + len(word) <= MAX_LINE_LENGTH:
            lines[-1] = f"{lines[-1]} {word}"
        else:
            lines.append(word)
    return lines


def closes_cue(word: str) -> bool:
    core = word.rstrip(TRAILING_CLOSERS)
    return core.endswith(SENTENCE_ENDERS)


def format_chapter_time(seconds: Decimal, use_hours: bool) -> str:
    whole = int(seconds.to_integral_value(rounding=ROUND_FLOOR))
    if use_hours:
        h = whole // 3600
        m = (whole % 3600) // 60
        s = whole % 60
        return f"{h}:{m:02d}:{s:02d}"
    m = whole // 60
    s = whole % 60
    return f"{m}:{s:02d}"


def format_srt_time(seconds: Decimal) -> str:
    total_ms = int((seconds * Decimal(1000)).to_integral_value(rounding=ROUND_HALF_UP))
    ms = total_ms % 1000
    total_s = total_ms // 1000
    s = total_s % 60
    m = (total_s // 60) % 60
    h = total_s // 3600
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def parse_manifest(manifest_path: Path) -> tuple[Decimal, list[tuple[str, Decimal, str | None]]]:
    data = load_json_file(manifest_path)
    if not isinstance(data, dict):
        fail(2, "Manifest bir JSON nesnesi olmali")

    if "gecis" in data:
        gecis = require_decimal(data["gecis"], "gecis")
    else:
        gecis = DEFAULT_GECIS

    if "sahneler" not in data or not isinstance(data["sahneler"], list):
        fail(2, "Manifest icinde gecerli bir 'sahneler' listesi yok")

    scenes: list[tuple[str, Decimal, str | None]] = []
    for idx, scene in enumerate(data["sahneler"]):
        if not isinstance(scene, dict):
            fail(2, f"Sahne {idx} bir JSON nesnesi olmali")
        if "baslik" not in scene or not isinstance(scene["baslik"], str):
            fail(2, f"Sahne {idx} icinde gecerli 'baslik' yok")
        if "sure" not in scene:
            fail(2, f"Sahne {idx} icinde 'sure' yok")
        sure = require_decimal(scene["sure"], f"sahneler[{idx}].sure")

        kelimeler: str | None = None
        if "kelimeler" in scene and scene["kelimeler"] is not None:
            if not isinstance(scene["kelimeler"], str):
                fail(2, f"Sahne {idx} icinde 'kelimeler' metin olmali")
            kelimeler = scene["kelimeler"]

        scenes.append((scene["baslik"], sure, kelimeler))

    return gecis, scenes


def load_scene_words(words_path: Path, scene_start: Decimal) -> list[Word]:
    data = load_json_file(words_path)
    if not isinstance(data, list):
        fail(2, f"Kelime dosyasi bir JSON listesi olmali ({words_path})")

    words: list[Word] = []
    for idx, item in enumerate(data):
        if not isinstance(item, dict):
            fail(2, f"Kelime {idx} bir JSON nesnesi olmali ({words_path})")
        if "w" not in item or not isinstance(item["w"], str):
            fail(2, f"Kelime {idx} icinde gecerli 'w' yok ({words_path})")
        if "s" not in item or "e" not in item:
            fail(2, f"Kelime {idx} icinde 's' veya 'e' yok ({words_path})")
        s = require_decimal(item["s"], f"{words_path}[{idx}].s")
        e = require_decimal(item["e"], f"{words_path}[{idx}].e")

        text = item["w"].strip()
        if not text or e < s:
            continue
        words.append(Word(text=text, s=s, e=e, global_s=s + scene_start, global_e=e + scene_start))

    words.sort(key=lambda w: w.s)
    return words


def build_scene_cues(words: list[Word]) -> list[Cue]:
    cues: list[Cue] = []
    current_words: list[Word] = []
    current_lines: list[str] = []

    def flush() -> None:
        nonlocal current_words, current_lines
        if current_words:
            cues.append(
                Cue(
                    start=current_words[0].global_s,
                    end=current_words[-1].global_e,
                    lines=current_lines,
                )
            )
            current_words = []
            current_lines = []

    for word in words:
        if not current_words:
            current_words = [word]
            current_lines = wrap_lines([word.text])
        else:
            gap = word.s - current_words[-1].e
            duration = word.e - current_words[0].s
            candidate_lines = wrap_lines([w.text for w in current_words] + [word.text])
            if gap >= MAX_GAP or duration > MAX_CUE_DURATION or len(candidate_lines) > MAX_LINES:
                flush()
                current_words = [word]
                current_lines = wrap_lines([word.text])
            else:
                current_words.append(word)
                current_lines = candidate_lines

        if closes_cue(word.text):
            flush()

    flush()
    return cues


def build_outputs(manifest_path: Path) -> tuple[str, str]:
    gecis, scenes = parse_manifest(manifest_path)

    # Validation checks (exit 1)
    if len(scenes) < MIN_SCENES:
        fail(1, f"En az {MIN_SCENES} sahne gerekli (bulunan: {len(scenes)})")

    titles: list[str] = []
    starts: list[Decimal] = []
    for idx, (raw_title, sure, _) in enumerate(scenes):
        title = raw_title.strip()
        if not title:
            fail(1, f"Sahne {idx} basligi bos olamaz")
        titles.append(title)
        if idx == 0:
            starts.append(Decimal(0))
        else:
            prev_sure = scenes[idx - 1][1]
            starts.append(starts[idx - 1] + prev_sure - gecis)

    total_length = starts[-1] + scenes[-1][1]

    for idx in range(len(scenes)):
        if idx + 1 < len(scenes):
            chapter_len = starts[idx + 1] - starts[idx]
        else:
            chapter_len = total_length - starts[idx]
        if chapter_len < MIN_CHAPTER_DURATION:
            fail(1, f"Bolum {idx} suresi en az 10.0 sn olmali (bulunan: {chapter_len})")

    # Load words and build SRT cues
    manifest_dir = manifest_path.parent
    all_cues: list[Cue] = []
    for idx, (_, _, kelimeler) in enumerate(scenes):
        if kelimeler is None:
            continue
        words_path = manifest_dir / kelimeler
        scene_words = load_scene_words(words_path, starts[idx])
        all_cues.extend(build_scene_cues(scene_words))

    # Clamp overlapping cue end times
    for i in range(len(all_cues) - 1):
        if all_cues[i].end > all_cues[i + 1].start:
            all_cues[i].end = all_cues[i + 1].start

    # Format chapters file
    use_hours = total_length >= HOURS_THRESHOLD
    chapter_lines = [
        f"{format_chapter_time(starts[i], use_hours)} {titles[i]}"
        for i in range(len(scenes))
    ]
    chapters_text = "\n".join(chapter_lines) + "\n"

    # Format SRT file
    if not all_cues:
        srt_text = ""
    else:
        blocks = [
            f"{idx}\n{format_srt_time(cue.start)} --> {format_srt_time(cue.end)}\n"
            + "\n".join(cue.lines)
            for idx, cue in enumerate(all_cues, start=1)
        ]
        srt_text = "\n\n".join(blocks) + "\n"

    return chapters_text, srt_text


def write_output_file(path: Path, content: str) -> None:
    try:
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(content)
    except OSError as exc:
        fail(2, f"Cikti dosyasi yazilamadi ({path}): {exc}")


def main(argv: list[str] | None = None) -> None:
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    parser = StrictArgumentParser(add_help=False)
    parser.add_argument("manifest")
    parser.add_argument("--bolumler", required=True)
    parser.add_argument("--srt", required=True)
    args = parser.parse_args(argv)

    manifest_path = Path(args.manifest)
    bolumler_path = Path(args.bolumler)
    srt_path = Path(args.srt)

    chapters_text, srt_text = build_outputs(manifest_path)

    for out_path in (bolumler_path, srt_path):
        if out_path.is_dir():
            fail(2, f"Cikti yolu bir klasor olamaz ({out_path})")
        if not out_path.parent.exists():
            fail(2, f"Cikti klasoru bulunamadi ({out_path.parent})")

    write_output_file(bolumler_path, chapters_text)
    write_output_file(srt_path, srt_text)


if __name__ == "__main__":
    main()

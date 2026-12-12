#!/usr/bin/env python3
"""Generate chapter timestamps and SRT subtitles from a manifest and word timings."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from decimal import Decimal, ROUND_FLOOR, ROUND_HALF_UP
import json
from pathlib import Path
import sys
from typing import Any, NoReturn

CLOSING_CHARS = "\"')]»”’"
SENTENCE_END_CHARS = (".", "?", "!", "…")
MAX_LINE_LEN = 42
MAX_CUE_LINES = 2
MIN_SCENES = 3
MIN_CHAPTER_LEN = Decimal("10")
DEFAULT_GECIS = Decimal("0.3")
HOUR_THRESHOLD = Decimal("3600")
MAX_GAP = Decimal("1")
MAX_CUE_DURATION = Decimal("6")
MS_FACTOR = Decimal("1000")


@dataclass
class Word:
    w: str
    s: Decimal
    e: Decimal


@dataclass
class Cue:
    start: Decimal
    end: Decimal
    lines: list[str]


def fail(code: int, message: str) -> NoReturn:
    clean = " ".join(str(message).splitlines()).strip()
    sys.stderr.write(f"HATA: {clean}\n")
    sys.exit(code)


class StrictArgumentParser(argparse.ArgumentParser):
    def error(self, message: str) -> NoReturn:
        fail(2, message)


def reject_json_constant(val: str) -> NoReturn:
    raise ValueError(f"Geçersiz JSON sabiti: {val}")


def load_json_file(path: Path, label: str) -> Any:
    try:
        text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as exc:
        fail(2, f"{label} okunamadı ({path}): {exc}")
    try:
        return json.loads(
            text,
            parse_float=Decimal,
            parse_constant=reject_json_constant,
        )
    except (json.JSONDecodeError, ValueError) as exc:
        fail(2, f"{label} geçersiz JSON ({path}): {exc}")


def parse_number(value: Any, field_name: str) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, Decimal)):
        fail(2, f"'{field_name}' sayısal olmalıdır")
    num = value if isinstance(value, Decimal) else Decimal(value)
    if not num.is_finite():
        fail(2, f"'{field_name}' sonlu bir sayı olmalıdır")
    return num


def parse_words(word_path: Path) -> list[Word]:
    raw = load_json_file(word_path, "Kelime dosyası")
    if not isinstance(raw, list):
        fail(2, f"Kelime dosyası liste olmalıdır: {word_path}")

    words: list[Word] = []
    for idx, item in enumerate(raw):
        if not isinstance(item, dict):
            fail(2, f"Kelime öğesi nesne olmalıdır ({word_path}, indeks {idx})")
        for key in ("w", "s", "e"):
            if key not in item:
                fail(2, f"Kelime öğesinde '{key}' eksik ({word_path}, indeks {idx})")
        raw_w = item["w"]
        if not isinstance(raw_w, str):
            fail(2, f"Kelime öğesinde 'w' metin olmalıdır ({word_path}, indeks {idx})")
        s = parse_number(item["s"], f"kelimeler[{idx}].s")
        e = parse_number(item["e"], f"kelimeler[{idx}].e")

        w = raw_w.strip()
        if not w or e < s:
            continue
        words.append(Word(w=w, s=s, e=e))

    words.sort(key=lambda item: item.s)
    return words


def wrap_words(words: list[str]) -> list[str]:
    lines: list[str] = []
    for word in words:
        if not lines:
            lines.append(word)
        elif len(lines[-1]) + 1 + len(word) <= MAX_LINE_LEN:
            lines[-1] = f"{lines[-1]} {word}"
        else:
            lines.append(word)
    return lines


def ends_sentence(word: str) -> bool:
    trimmed = word.rstrip(CLOSING_CHARS)
    return trimmed.endswith(SENTENCE_END_CHARS)


def build_scene_cues(words: list[Word], scene_start: Decimal) -> list[Cue]:
    cues: list[Cue] = []
    current: list[Word] = []

    def flush() -> None:
        nonlocal current
        if not current:
            return
        cues.append(
            Cue(
                start=scene_start + current[0].s,
                end=scene_start + current[-1].e,
                lines=wrap_words([item.w for item in current]),
            )
        )
        current = []

    for word in words:
        if not current:
            current = [word]
        else:
            prev = current[-1]
            gap = word.s - prev.e
            duration = word.e - current[0].s
            candidate_lines = wrap_words([item.w for item in current] + [word.w])

            if (
                gap >= MAX_GAP
                or duration > MAX_CUE_DURATION
                or len(candidate_lines) > MAX_CUE_LINES
            ):
                flush()
                current = [word]
            else:
                current.append(word)

        if ends_sentence(word.w):
            flush()

    flush()
    return cues


def format_chapter_time(seconds: Decimal, use_hours: bool) -> str:
    whole = int(seconds.to_integral_value(rounding=ROUND_FLOOR))
    minutes_total, secs = divmod(whole, 60)
    if use_hours:
        hours, mins = divmod(minutes_total, 60)
        return f"{hours}:{mins:02d}:{secs:02d}"
    return f"{minutes_total}:{secs:02d}"


def format_srt_time(seconds: Decimal) -> str:
    ms_total = int((seconds * MS_FACTOR).to_integral_value(rounding=ROUND_HALF_UP))
    s_total, ms = divmod(ms_total, 1000)
    m_total, s = divmod(s_total, 60)
    h, m = divmod(m_total, 60)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main(argv: list[str] | None = None) -> None:
    try:
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    parser = StrictArgumentParser(add_help=True)
    parser.add_argument("manifest", help="Manifest JSON file path")
    parser.add_argument("--bolumler", required=True, help="Output chapters text file")
    parser.add_argument("--srt", required=True, help="Output SRT subtitle file")
    args = parser.parse_args(argv)

    manifest_path = Path(args.manifest)
    manifest = load_json_file(manifest_path, "Manifest dosyası")

    if not isinstance(manifest, dict):
        fail(2, "Manifest bir JSON nesnesi olmalıdır")

    if "gecis" in manifest:
        gecis = parse_number(manifest["gecis"], "gecis")
    else:
        gecis = DEFAULT_GECIS

    if "sahneler" not in manifest:
        fail(2, "Manifestte 'sahneler' alanı eksik")
    sahneler = manifest["sahneler"]
    if not isinstance(sahneler, list):
        fail(2, "'sahneler' bir liste olmalıdır")

    parsed_scenes: list[tuple[str, Decimal, list[Word]]] = []
    manifest_dir = manifest_path.parent

    for idx, scene in enumerate(sahneler):
        if not isinstance(scene, dict):
            fail(2, f"Sahne {idx} bir nesne olmalıdır")
        if "baslik" not in scene:
            fail(2, f"Sahne {idx} içinde 'baslik' eksik")
        if "sure" not in scene:
            fail(2, f"Sahne {idx} içinde 'sure' eksik")

        raw_title = scene["baslik"]
        if not isinstance(raw_title, str):
            fail(2, f"Sahne {idx} içinde 'baslik' metin olmalıdır")
        title = raw_title.strip()
        sure = parse_number(scene["sure"], f"sahneler[{idx}].sure")

        if "kelimeler" in scene and scene["kelimeler"] is not None:
            kelimeler_rel = scene["kelimeler"]
            if not isinstance(kelimeler_rel, str):
                fail(2, f"Sahne {idx} içinde 'kelimeler' metin olmalıdır")
            words = parse_words(manifest_dir / kelimeler_rel)
        else:
            words = []

        parsed_scenes.append((title, sure, words))

    # Validation checks (exit 1)
    if len(parsed_scenes) < MIN_SCENES:
        fail(1, f"En az {MIN_SCENES} sahne olmalıdır (bulunan: {len(parsed_scenes)})")

    for idx, (title, _, _) in enumerate(parsed_scenes):
        if not title:
            fail(1, f"Sahne {idx} başlığı boş olamaz")

    starts: list[Decimal] = []
    for idx, (_, sure, _) in enumerate(parsed_scenes):
        if idx == 0:
            starts.append(Decimal("0"))
        else:
            prev_sure = parsed_scenes[idx - 1][1]
            starts.append(starts[idx - 1] + prev_sure - gecis)

    total_length = starts[-1] + parsed_scenes[-1][1]

    for idx in range(len(parsed_scenes)):
        if idx + 1 < len(parsed_scenes):
            chapter_len = starts[idx + 1] - starts[idx]
        else:
            chapter_len = total_length - starts[idx]
        if chapter_len < MIN_CHAPTER_LEN:
            fail(1, f"Sahne {idx} uzunluğu 10.0 saniyeden kısa ({chapter_len} s)")

    # Build chapters output
    use_hours = total_length >= HOUR_THRESHOLD
    chapter_lines = [
        f"{format_chapter_time(starts[idx], use_hours)} {parsed_scenes[idx][0]}"
        for idx in range(len(parsed_scenes))
    ]
    chapters_text = "\n".join(chapter_lines) + "\n"

    # Build SRT cues
    all_cues: list[Cue] = []
    for idx, (_, _, words) in enumerate(parsed_scenes):
        all_cues.extend(build_scene_cues(words, starts[idx]))

    for idx in range(len(all_cues) - 1):
        if all_cues[idx].end > all_cues[idx + 1].start:
            all_cues[idx].end = all_cues[idx + 1].start

    if all_cues:
        cue_blocks = [
            "\n".join(
                [
                    str(i),
                    f"{format_srt_time(cue.start)} --> {format_srt_time(cue.end)}",
                    *cue.lines,
                ]
            )
            for i, cue in enumerate(all_cues, start=1)
        ]
        srt_text = "\n\n".join(cue_blocks) + "\n"
    else:
        srt_text = ""

    # Write outputs only after everything succeeded
    try:
        Path(args.bolumler).write_bytes(chapters_text.encode("utf-8"))
        Path(args.srt).write_bytes(srt_text.encode("utf-8"))
    except OSError as exc:
        fail(2, f"Çıktı dosyası yazılamadı: {exc}")


if __name__ == "__main__":
    main()

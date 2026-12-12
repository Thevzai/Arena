from __future__ import annotations

import argparse
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_FLOOR, ROUND_HALF_UP
import json
from pathlib import Path
import sys
from typing import Any, NoReturn

DEFAULT_GECIS = Decimal("0.3")
MIN_SCENES = 3
MIN_CHAPTER_LEN = Decimal("10")
HOUR_SECONDS = Decimal("3600")
MAX_GAP = Decimal("1")
MAX_CUE_DURATION = Decimal("6")
MAX_LINE_CHARS = 42
MAX_CUE_LINES = 2
CLOSING_CHARS = "\"')]\u00bb\u201d\u2019"
END_PUNCT = (".", "?", "!", "\u2026")


class InputError(Exception):
    """Raised for bad CLI arguments, unreadable files, or malformed JSON/schema (exit 2)."""


class ValidationError(Exception):
    """Raised for semantic validation failures (exit 1)."""


@dataclass(frozen=True)
class Word:
    w: str
    s: Decimal
    e: Decimal
    global_s: Decimal
    global_e: Decimal


@dataclass(frozen=True)
class Scene:
    title: str
    sure: Decimal
    start: Decimal
    words: list[Word]


@dataclass
class Cue:
    start: Decimal
    end: Decimal
    lines: list[str]


class StrictArgumentParser(argparse.ArgumentParser):
    def error(self, message: str) -> NoReturn:
        raise InputError(message)


def _reject_json_constant(token: str) -> NoReturn:
    raise ValueError(f"Gecersiz JSON sabiti: {token}")


def _load_json_file(path: Path, label: str) -> Any:
    try:
        raw = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as exc:
        raise InputError(f"{label} okunamadi: {path} ({exc})") from exc
    try:
        return json.loads(raw, parse_float=Decimal, parse_constant=_reject_json_constant)
    except (json.JSONDecodeError, ValueError, InvalidOperation) as exc:
        raise InputError(f"{label} gecersiz JSON: {path} ({exc})") from exc


def _parse_number(value: Any, name: str) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, Decimal)):
        raise InputError(f"{name} sayi olmali")
    try:
        result = Decimal(value)
    except InvalidOperation as exc:
        raise InputError(f"{name} gecersiz sayi") from exc
    if not result.is_finite():
        raise InputError(f"{name} sonlu bir sayi olmali")
    return result


def _load_words(path: Path, scene_start: Decimal) -> list[Word]:
    data = _load_json_file(path, "Kelime dosyasi")
    if not isinstance(data, list):
        raise InputError(f"Kelime dosyasi liste olmali: {path}")

    words: list[Word] = []
    for idx, item in enumerate(data):
        if not isinstance(item, dict):
            raise InputError(f"Kelime ogesi nesne olmali ({path} #{idx})")
        if "w" not in item or "s" not in item or "e" not in item:
            raise InputError(f"Kelime ogesinde w/s/e eksik ({path} #{idx})")
        raw_w = item["w"]
        if not isinstance(raw_w, str):
            raise InputError(f"Kelime alani metin olmali ({path} #{idx})")
        s = _parse_number(item["s"], f"s ({path} #{idx})")
        e = _parse_number(item["e"], f"e ({path} #{idx})")

        stripped = raw_w.strip()
        if not stripped or e < s:
            continue
        words.append(
            Word(
                w=stripped,
                s=s,
                e=e,
                global_s=s + scene_start,
                global_e=e + scene_start,
            )
        )

    # Python's list.sort is Timsort (stable), preserving file order for equal s.
    words.sort(key=lambda word: word.s)
    return words


def load_manifest(manifest_path: Path) -> tuple[list[Scene], Decimal]:
    data = _load_json_file(manifest_path, "Manifest")
    if not isinstance(data, dict):
        raise InputError("Manifest JSON nesnesi olmali")

    if "sahneler" not in data:
        raise InputError("Manifestte 'sahneler' alani eksik")
    raw_scenes = data["sahneler"]
    if not isinstance(raw_scenes, list):
        raise InputError("'sahneler' bir liste olmali")

    if "gecis" in data:
        gecis = _parse_number(data["gecis"], "gecis")
    else:
        gecis = DEFAULT_GECIS

    manifest_dir = manifest_path.parent
    scenes: list[Scene] = []
    prev_start = Decimal(0)
    prev_sure = Decimal(0)

    for idx, raw_scene in enumerate(raw_scenes):
        if not isinstance(raw_scene, dict):
            raise InputError(f"Sahne #{idx} nesne olmali")
        if "baslik" not in raw_scene:
            raise InputError(f"Sahne #{idx} icin 'baslik' eksik")
        if "sure" not in raw_scene:
            raise InputError(f"Sahne #{idx} icin 'sure' eksik")

        raw_title = raw_scene["baslik"]
        if not isinstance(raw_title, str):
            raise InputError(f"Sahne #{idx} icin 'baslik' metin olmali")
        sure = _parse_number(raw_scene["sure"], f"sahneler[{idx}].sure")

        if idx == 0:
            start = Decimal(0)
        else:
            start = prev_start + prev_sure - gecis

        words: list[Word] = []
        if "kelimeler" in raw_scene and raw_scene["kelimeler"] is not None:
            raw_words_path = raw_scene["kelimeler"]
            if not isinstance(raw_words_path, str):
                raise InputError(f"Sahne #{idx} icin 'kelimeler' metin olmali")
            words = _load_words(manifest_dir / raw_words_path, start)

        scenes.append(Scene(title=raw_title.strip(), sure=sure, start=start, words=words))
        prev_start = start
        prev_sure = sure

    total_length = scenes[-1].start + scenes[-1].sure if scenes else Decimal(0)
    return scenes, total_length


def validate_scenes(scenes: list[Scene], total_length: Decimal) -> None:
    if len(scenes) < MIN_SCENES:
        raise ValidationError(f"En az {MIN_SCENES} sahne gerekli (bulunan: {len(scenes)})")

    for idx, scene in enumerate(scenes):
        if not scene.title:
            raise ValidationError(f"Sahne #{idx + 1} basligi bos")

        if idx + 1 < len(scenes):
            chapter_len = scenes[idx + 1].start - scene.start
        else:
            chapter_len = total_length - scene.start

        if chapter_len < MIN_CHAPTER_LEN:
            raise ValidationError(
                f"Sahne #{idx + 1} suresi 10.0 saniyeden kisa ({chapter_len})"
            )


def format_chapter_time(seconds: Decimal, use_hours: bool) -> str:
    whole_sec = int(seconds.to_integral_value(rounding=ROUND_FLOOR))
    if use_hours:
        hours = whole_sec // 3600
        minutes = (whole_sec % 3600) // 60
        secs = whole_sec % 60
        return f"{hours}:{minutes:02d}:{secs:02d}"
    minutes = whole_sec // 60
    secs = whole_sec % 60
    return f"{minutes}:{secs:02d}"


def build_chapters_text(scenes: list[Scene], total_length: Decimal) -> str:
    use_hours = total_length >= HOUR_SECONDS
    lines = [
        f"{format_chapter_time(scene.start, use_hours)} {scene.title}"
        for scene in scenes
    ]
    return "\n".join(lines) + "\n"


def _append_wrap(lines: list[str], word: str) -> list[str]:
    if not lines:
        return [word]
    if len(lines[-1]) + 1 + len(word) <= MAX_LINE_CHARS:
        return [*lines[:-1], f"{lines[-1]} {word}"]
    return [*lines, word]


def _closes_cue(word: str) -> bool:
    return word.rstrip(CLOSING_CHARS).endswith(END_PUNCT)


def build_cues(scenes: list[Scene]) -> list[Cue]:
    cues: list[Cue] = []

    for scene in scenes:
        current_words: list[Word] = []
        current_lines: list[str] = []

        for word in scene.words:
            if not current_words:
                current_words = [word]
                current_lines = [word.w]
            else:
                gap = word.s - current_words[-1].e
                duration = word.e - current_words[0].s
                candidate_lines = _append_wrap(current_lines, word.w)
                if (
                    gap >= MAX_GAP
                    or duration > MAX_CUE_DURATION
                    or len(candidate_lines) > MAX_CUE_LINES
                ):
                    cues.append(
                        Cue(
                            start=current_words[0].global_s,
                            end=current_words[-1].global_e,
                            lines=current_lines,
                        )
                    )
                    current_words = [word]
                    current_lines = [word.w]
                else:
                    current_words.append(word)
                    current_lines = candidate_lines

            if _closes_cue(word.w):
                cues.append(
                    Cue(
                        start=current_words[0].global_s,
                        end=current_words[-1].global_e,
                        lines=current_lines,
                    )
                )
                current_words = []
                current_lines = []

        if current_words:
            cues.append(
                Cue(
                    start=current_words[0].global_s,
                    end=current_words[-1].global_e,
                    lines=current_lines,
                )
            )

    for idx in range(len(cues) - 1):
        if cues[idx].end > cues[idx + 1].start:
            cues[idx].end = cues[idx + 1].start

    return cues


def format_srt_time(seconds: Decimal) -> str:
    total_ms = int((seconds * Decimal(1000)).to_integral_value(rounding=ROUND_HALF_UP))
    ms = total_ms % 1000
    total_sec = total_ms // 1000
    secs = total_sec % 60
    total_min = total_sec // 60
    minutes = total_min % 60
    hours = total_min // 60
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def build_srt_text(cues: list[Cue]) -> str:
    if not cues:
        return ""
    blocks: list[str] = []
    for idx, cue in enumerate(cues, start=1):
        time_line = f"{format_srt_time(cue.start)} --> {format_srt_time(cue.end)}"
        block_lines = [str(idx), time_line, *cue.lines]
        blocks.append("\n".join(block_lines))
    return "\n\n".join(blocks) + "\n"


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = StrictArgumentParser(prog="bolum_srt.py", add_help=False)
    parser.add_argument("manifest")
    parser.add_argument("--bolumler", required=True)
    parser.add_argument("--srt", required=True)
    return parser.parse_args(argv)


def _write_utf8(path: Path, content: str, label: str) -> None:
    try:
        with path.open("w", encoding="utf-8", newline="\n") as fh:
            fh.write(content)
    except OSError as exc:
        raise InputError(f"{label} yazilamadi: {path} ({exc})") from exc


def _print_error(message: str) -> None:
    if hasattr(sys.stderr, "reconfigure"):
        try:
            sys.stderr.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    single_line = " ".join(message.splitlines()).strip()
    sys.stderr.write(f"HATA: {single_line}\n")


def main(argv: list[str] | None = None) -> int:
    try:
        args = parse_args(sys.argv[1:] if argv is None else argv)
        manifest_path = Path(args.manifest)
        bolumler_path = Path(args.bolumler)
        srt_path = Path(args.srt)

        scenes, total_length = load_manifest(manifest_path)
        validate_scenes(scenes, total_length)

        chapters_text = build_chapters_text(scenes, total_length)
        cues = build_cues(scenes)
        srt_text = build_srt_text(cues)

        bolumler_existed = bolumler_path.exists()
        _write_utf8(bolumler_path, chapters_text, "Bolumler dosyasi")
        try:
            _write_utf8(srt_path, srt_text, "SRT dosyasi")
        except InputError:
            if not bolumler_existed:
                bolumler_path.unlink(missing_ok=True)
            raise
        return 0
    except ValidationError as exc:
        _print_error(str(exc))
        return 1
    except InputError as exc:
        _print_error(str(exc))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())

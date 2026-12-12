import sys, json, subprocess
import numpy as np
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding="utf-8")
src, dst, t0, t1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(t0), "-to", str(t1), "-i", src,
                      "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
audio = np.frombuffer(raw, dtype=np.float32)
m = WhisperModel("medium.en", device="cpu", compute_type="int8")
segs, _ = m.transcribe(audio, language="en", word_timestamps=True, vad_filter=False)
out = []
with open(dst.replace(".json", ".txt"), "w", encoding="utf-8") as f:
    for s in segs:
        words = [{"w": x.word.strip(), "s": round(x.start + t0, 2), "e": round(x.end + t0, 2)} for x in s.words]
        out.append({"s": round(s.start + t0, 2), "e": round(s.end + t0, 2), "text": s.text.strip(), "words": words})
        f.write(f"{s.start + t0:7.2f}-{s.end + t0:7.2f}  {s.text.strip()}\n")
json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("ok", len(out))

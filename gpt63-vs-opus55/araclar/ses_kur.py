import sys, json, subprocess, numpy as np
src, out, js = sys.argv[1], sys.argv[2], sys.argv[3]
sr = 44100
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                                 capture_output=True, check=True).stdout, np.float32).copy()
A, B = 177.0, 605.5          # excerpt in source seconds
D0, D1 = 396.80, 400.50      # duplicated sentence ("Better let it burn...")
s = lambda t: int(t * sr)
fade = int(0.02 * sr)
dup = x[s(D0):s(D1)].copy()
dup[:fade] *= np.linspace(0, 1, fade); dup[-fade:] *= np.linspace(1, 0, fade)
y = np.concatenate([x[s(A):s(D1)], dup, x[s(D1):s(B)]])
y[:fade] *= np.linspace(0, 1, fade); y[-int(sr):] *= np.linspace(1, 0, int(sr))
# pink noise ~15 dB under speech level
rng = np.random.default_rng(7)
w = rng.standard_normal(len(y))
f = np.fft.rfft(w); fr = np.fft.rfftfreq(len(y), 1 / sr); fr[0] = 1
pink = np.fft.irfft(f / np.sqrt(fr), len(y)).astype(np.float32)
blk = int(0.1 * sr)
r = np.array([np.sqrt((y[i:i + blk] ** 2).mean()) for i in range(0, len(y) - blk, blk)])
speech = np.sqrt(np.mean(r[r > np.percentile(r, 40)] ** 2))
pink *= (speech * 10 ** (-15 / 20)) / np.sqrt((pink ** 2).mean())
z = y + pink
z /= max(1.0, np.abs(z).max() / 0.95)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-",
                "-c:a", "libmp3lame", "-b:a", "128k", out], input=z.astype(np.float32).tobytes(), check=True)
shift = D1 - D0
def T(t):  # source second -> test file second
    return round(t - A + (shift if t >= D1 else 0), 2)
print("sure", round(len(z) / sr, 2), "kopya", T(D0), "-", round(T(D1 - 0.001) + 0.0, 2), "ve", round(D1 - A, 2), "-", round(D1 - A + shift, 2))
segs = json.load(open(js, encoding="utf-8"))
for s_ in segs:
    for wd in s_["words"]:
        if A <= wd["s"] <= B and ("paw" in wd["w"].lower() or "poor" in wd["w"].lower() or wd["w"].lower().startswith("hundred")):
            print("kelime", wd["w"], T(wd["s"]))
for t in (385.12, 390.92, 396.2, 552.0, 557.66, 566.36, 574.62, 312.42, 323.64, 429.94, 483.64, 583.26, 186.58, 220.88):
    print("an", t, "->", T(t))

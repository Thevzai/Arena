import subprocess, sys, numpy as np
v = sys.argv[1]
W, H = 854, 480
def frame(t):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", v, "-frames:v", "1", "-f", "rawvideo",
                          "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(H, W, 3).astype(int)
def px(t, x, y): return frame(t)[y, x].tolist()
def sat(t):
    f = frame(t); return float((f.max(2) - f.min(2)).mean())
print("dur", subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", v], capture_output=True, text=True).stdout.strip())
for t, x, y in [(50.5, 50, 50), (270.5, 800, 50), (445.5, 50, 430), (618.5, 800, 430), (832.5, 427, 50)]:
    print("sari", t, px(t, x, y), "once", px(t - 3, x, y))
print("kirmizi", px(223.25, 797, 422), "once", px(220, 797, 422))
print("parlama ort", frame(108.2).mean().round(1), "once", frame(106).mean().round(1))
a, b = frame(393), frame(391)
print("ayna: sol-sag fark 1571 vs 1569 aynalanmis benzerlik", np.abs(a - b[:, ::-1]).mean().round(1), "duz benzerlik", np.abs(a - b).mean().round(1))
print("gri doygunluk", round(sat(586.5), 1), "once", round(sat(582), 1))
print("sayi bolgesi parlaklik 1900 vs 1800", frame(500)[15:45, 805:850].mean().round(1), frame(400)[15:45, 805:850].mean().round(1))
print("SAAT ortasi 791.25 vs 3165", frame(791.25)[220:260, 360:500].max(), frame(789)[220:260, 360:500].mean().round(1))
sr = 16000
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", v, "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                                 capture_output=True, check=True).stdout, np.float32)
db = lambda a, b: 20 * np.log10(np.sqrt((x[int(a * sr):int(b * sr)] ** 2).mean()) + 1e-12)
print("ses yatak", round(db(300, 310), 1))
for name, a, b in [("fisilti", 338, 341), ("bip", 551.0, 551.3), ("sayilar", 709, 713), ("banana", 870, 871.2)]:
    print(name, round(db(a, b), 1), "dB")

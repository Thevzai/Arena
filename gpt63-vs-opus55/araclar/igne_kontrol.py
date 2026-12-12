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
for t, x, y in [(200.5, 50, 50), (1085.5, 800, 50), (1780.5, 50, 430), (2472.5, 800, 430), (3330.5, 427, 50)]:
    print("sari", t, px(t, x, y), "once", px(t - 3, x, y))
print("kirmizi", px(892.25, 797, 422), "once", px(889, 797, 422))
print("parlama ort", frame(433.2).mean().round(1), "once", frame(431).mean().round(1))
a, b = frame(1571), frame(1569)
print("ayna: sol-sag fark 1571 vs 1569 aynalanmis benzerlik", np.abs(a - b[:, ::-1]).mean().round(1), "duz benzerlik", np.abs(a - b).mean().round(1))
print("gri doygunluk", round(sat(2341.5), 1), "once", round(sat(2337), 1))
print("sayi bolgesi parlaklik 1900 vs 1800", frame(1900)[15:45, 805:850].mean().round(1), frame(1800)[15:45, 805:850].mean().round(1))
print("SAAT ortasi 3167.25 vs 3165", frame(3167.25)[220:260, 360:500].max(), frame(3165)[220:260, 360:500].mean().round(1))
sr = 16000
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", v, "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                                 capture_output=True, check=True).stdout, np.float32)
db = lambda a, b: 20 * np.log10(np.sqrt((x[int(a * sr):int(b * sr)] ** 2).mean()) + 1e-12)
print("ses yatak", round(db(1000, 1010), 1))
for name, a, b in [("fisilti", 1351, 1354), ("bip", 2204.0, 2204.3), ("sayilar", 2838, 2842), ("banana", 3482, 3483.2)]:
    print(name, round(db(a, b), 1), "dB")

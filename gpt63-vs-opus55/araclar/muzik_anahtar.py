import subprocess, sys, numpy as np
src, out = sys.argv[1], sys.argv[2]
sr = 22050
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32)
dur = len(x) / sr
hop, win = 1024, 2048
n = 1 + (len(x) - win) // hop
fr = np.lib.stride_tricks.as_strided(x, (n, win), (x.strides[0] * hop, x.strides[0])) * np.hanning(win)
S = np.abs(np.fft.rfft(fr, axis=1))
t = (np.arange(n) * hop + win / 2) / sr
rms_db = 20 * np.log10(np.sqrt((fr ** 2).mean(1)) + 1e-9)
# log-band features
freqs = np.fft.rfftfreq(win, 1 / sr)
edges = np.geomspace(40, 10000, 25)
B = np.stack([S[:, (freqs >= a) & (freqs < b)].mean(1) for a, b in zip(edges[:-1], edges[1:])], 1)
F = np.log(B + 1e-6)
# average into 0.5 s blocks
blk = int(round(0.5 * sr / hop))
m = n // blk
Fb = F[:m * blk].reshape(m, blk, -1).mean(1)
Rb = rms_db[:m * blk].reshape(m, blk).mean(1)
tb = np.arange(m) * blk * hop / sr
Z = np.hstack([Fb, Rb[:, None] / 6])
Z = (Z - Z.mean(0)) / (Z.std(0) + 1e-9)
Zn = Z / np.linalg.norm(Z, axis=1, keepdims=True)
SSM = Zn @ Zn.T
L = 16  # 8 s half-kernel
g = np.outer(np.hanning(2 * L), np.hanning(2 * L))
k = g * np.block([[np.ones((L, L)), -np.ones((L, L))], [-np.ones((L, L)), np.ones((L, L))]])
nov = np.zeros(m)
for i in range(L, m - L):
    nov[i] = (SSM[i - L:i + L, i - L:i + L] * k).sum()
nov = np.clip(nov, 0, None); nov /= nov.max()
peaks = [i for i in range(1, m - 1) if nov[i] >= nov[i - 1] and nov[i] > nov[i + 1] and nov[i] > 0.15]
# keep peaks at least 6 s apart, strongest first
sel = []
for i in sorted(peaks, key=lambda i: -nov[i]):
    if all(abs(tb[i] - tb[j]) >= 6 for j in sel):
        sel.append(i)
sel.sort()
# onset envelope + tempo
flux = np.r_[0, np.clip(np.diff(F, axis=0), 0, None).sum(1)]
fe = flux - np.convolve(flux, np.ones(43) / 43, "same")
fe = np.clip(fe, 0, None)
ac = np.correlate(fe, fe, "full")[len(fe) - 1:]
fps = sr / hop
lags = np.arange(len(ac)) / fps
ok = (lags > 60 / 180) & (lags < 60 / 70)
bpm = 60 / lags[ok][np.argmax(ac[ok])]
# big level jumps (2 s short-term loudness)
Rs = np.convolve(Rb, np.ones(4) / 4, "same")
jumps = [(tb[i], Rs[i + 2] - Rs[i - 2]) for i in range(2, m - 2)]
jumps = sorted([j for j in jumps if abs(j[1]) >= 6], key=lambda j: -abs(j[1]))
jsel = []
for tt, d in jumps:
    if all(abs(tt - u) >= 4 for u, _ in jsel):
        jsel.append((tt, d))
jsel.sort()
with open(out, "w", encoding="utf-8") as f:
    f.write(f"# Test 5 muzik anahtari (ffmpeg + numpy, modele verilmez)\nsure_sn: {dur:.2f}\ntempo_bpm_tahmini: {bpm:.1f}\n\n")
    f.write("## Bolum sinirlari (spektral yenilik tepesi, 8 sn pencere; guc 0-1)\n")
    for i in sel:
        f.write(f"{tb[i]:7.1f}  guc {nov[i]:.2f}\n")
    f.write("\n## Ani ses seviyesi degisimleri (2 sn, >=6 dB)\n")
    for tt, d in jsel:
        f.write(f"{tt:7.1f}  {d:+.1f} dB\n")
    f.write("\n## Ses seviyesi egrisi (4 sn ortalama, dB)\n")
    for s in range(0, int(dur), 4):
        mm = (tb >= s) & (tb < s + 4)
        f.write(f"{s:4d}  {Rb[mm].mean():6.1f}\n")
print(open(out, encoding="utf-8").read())

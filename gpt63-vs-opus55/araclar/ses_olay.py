import sys, json, subprocess, numpy as np
src, js = sys.argv[1], sys.argv[2]
sr = 16000
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                                 capture_output=True, check=True).stdout, np.float32)
segs = json.load(open(js, encoding="utf-8"))
words = [(w["s"], w["e"]) for s in segs for w in s["words"]]

def f0(seg):
    # frame-wise autocorrelation pitch, voiced frames only
    out = []
    for i in range(0, len(seg) - 1024, 512):
        f = seg[i:i + 1024] * np.hanning(1024)
        if np.sqrt((f ** 2).mean()) < 0.01:
            continue
        ac = np.correlate(f, f, "full")[1023:]
        lo, hi = sr // 400, sr // 70
        k = lo + np.argmax(ac[lo:hi])
        if ac[k] > 0.4 * ac[0]:
            out.append(sr / k)
    return np.median(out) if out else 0

print("== F0 medyan (Hz), satir bazinda")
for s in segs:
    if 177 <= s["s"] <= 605 and s["text"].startswith('"'):
        a = x[int(s["s"] * sr):int(s["e"] * sr)]
        print(f'{s["s"]:7.2f} {f0(a):6.0f}  {s["text"][:70]}')

print("== konusma disi enerjili bolgeler (>=0.4 sn, kelime yok)")
hop = int(0.1 * sr)
rms = np.array([np.sqrt((x[i:i + hop] ** 2).mean()) for i in range(0, len(x) - hop, hop)])
t = np.arange(len(rms)) * 0.1
inword = np.zeros(len(rms), bool)
for a, b in words:
    inword[int(a / 0.1):int(b / 0.1) + 1] = True
thr = np.percentile(rms[inword], 20)
run = None
for i in range(len(rms)):
    on = (not inword[i]) and rms[i] > thr and 177 <= t[i] <= 605
    if on and run is None:
        run = i
    if not on and run is not None:
        if (i - run) * 0.1 >= 0.4:
            print(f"{t[run]:7.1f}-{t[i]:7.1f}  rms_max {20*np.log10(rms[run:i].max()+1e-9):.1f} dB")
        run = None

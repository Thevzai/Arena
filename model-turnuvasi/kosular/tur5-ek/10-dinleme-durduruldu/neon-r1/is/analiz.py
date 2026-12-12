import wave
import numpy as np

with wave.open("ses.wav", "rb") as wf:
    nch = wf.getnchannels()
    sr = wf.getframerate()
    nf = wf.getnframes()
    raw = wf.readframes(nf)

data = np.frombuffer(raw, dtype=np.int16).astype(np.float64).reshape(-1, nch) / 32768.0
L, R = data[:, 0], data[:, 1]
mono = 0.5 * (L + R)
diff = L - R

def db(x):
    return 20.0 * np.log10(max(x, 1e-12))

# --- 1. TON DUSUSU: High-frequency energy (>2kHz, >4kHz, >6kHz) every 50ms from 1.5s to 5.5s ---
print("=== 1. TON DUSUSU SCAN (1.5s - 5.5s, 50ms windows) ===")
print(f"{'t0':>5} {'t1':>5} | {'RMS':>6} {'100-1k':>7} {'1k-2k':>7} {'2k-4k':>7} {'4k-8k':>7} {'8k-16k':>7} | {'R(4-8/lo)':>9}")
step = int(0.05 * sr)
for i in range(int(1.5 * sr), int(5.5 * sr), step):
    seg = mono[i:i+step]
    rms = db(np.sqrt(np.mean(seg**2)))
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))**2 / (len(seg)**2)
    freqs = np.fft.rfftfreq(len(seg), 1.0 / sr)
    def band(f1, f2):
        return 10.0 * np.log10(np.sum(spec[(freqs >= f1) & (freqs < f2)]) + 1e-20)
    b_lo = band(100, 1000)
    b12 = band(1000, 2000)
    b24 = band(2000, 4000)
    b48 = band(4000, 8000)
    b816 = band(8000, 16000)
    print(f"{i/sr:5.2f} {(i+step)/sr:5.2f} | {rms:6.1f} {b_lo:7.1f} {b12:7.1f} {b24:7.1f} {b48:7.1f} {b816:7.1f} | {b48-b_lo:9.1f}")

# --- 2. KESIK KELIME: 9.20s - 9.80s at 10ms resolution ---
print("\n=== 2. KESIK KELIME (9.20s - 9.80s, 10ms) ===")
s10 = int(0.01 * sr)
for i in range(int(9.20 * sr), int(9.80 * sr), s10):
    seg = mono[i:i+s10]
    rms = db(np.sqrt(np.mean(seg**2)))
    pk = np.max(np.abs(seg))
    z = np.mean(seg == 0) * 100
    print(f"  {i/sr:6.3f}-{(i+s10)/sr:6.3f}s: RMS={rms:6.1f}dB Peak={pk:.5f} Zeros={z:5.1f}%")

# --- 3. EFEKT SOZU ORTUYOR: 13.00s - 15.60s, 100ms ---
print("\n=== 3. EFEKT (13.00s - 15.60s, 100ms) ===")
s100 = int(0.1 * sr)
for i in range(int(13.0 * sr), int(15.6 * sr), s100):
    seg = mono[i:i+s100]
    dseg = diff[i:i+s100]
    print(f"  {i/sr:5.2f}-{(i+s100)/sr:5.2f}s: monoRMS={db(np.sqrt(np.mean(seg**2))):6.1f}dB Peak={np.max(np.abs(seg)):.3f} | LR_RMS={db(np.sqrt(np.mean(dseg**2))):6.1f}dB LR_Pk={np.max(np.abs(dseg)):.4f}")

# --- 4. MUZIK YUKSEK: 15.80s - 20.20s, 100ms ---
print("\n=== 4. MUZIK (15.80s - 20.20s, 100ms) ===")
for i in range(int(15.8 * sr), int(20.2 * sr), s100):
    seg = mono[i:i+s100]
    dseg = diff[i:i+s100]
    if i < int(16.5 * sr) or i >= int(19.5 * sr):
        print(f"  {i/sr:5.2f}-{(i+s100)/sr:5.2f}s: monoRMS={db(np.sqrt(np.mean(seg**2))):6.1f}dB | LR_RMS={db(np.sqrt(np.mean(dseg**2))):6.1f}dB LR_Pk={np.max(np.abs(dseg)):.4f}")

# --- 5. KOPMA: 21.70s - 22.60s, 20ms ---
print("\n=== 5. KOPMA (21.70s - 22.60s, 20ms) ===")
s20 = int(0.02 * sr)
for i in range(int(21.70 * sr), int(22.60 * sr), s20):
    seg = mono[i:i+s20]
    rms = db(np.sqrt(np.mean(seg**2)))
    pk = np.max(np.abs(seg))
    z = np.mean(seg == 0) * 100
    if i < int(21.92 * sr) or i >= int(22.40 * sr):
        print(f"  {i/sr:6.3f}-{(i+s20)/sr:6.3f}s: RMS={rms:6.1f}dB Peak={pk:.5f} Zeros={z:5.1f}%")

# --- 6. TIK: 26.98s - 27.05s, 2ms ---
print("\n=== 6. TIK (26.980s - 27.030s, 2ms) ===")
s2 = int(0.002 * sr)
for i in range(int(26.980 * sr), int(27.030 * sr), s2):
    seg = mono[i:i+s2]
    pk = np.max(np.abs(seg))
    rms = db(np.sqrt(np.mean(seg**2)))
    print(f"  {i/sr:7.4f}-{(i+s2)/sr:7.4f}s: RMS={rms:6.1f}dB Peak={pk:.5f}")

# --- 7. YANKI: 34.5s - 39.2s, 100ms (check autocorrelation and min RMS / reverb tail) ---
print("\n=== 7. YANKI (34.50s - 39.20s, 100ms) ===")
for i in range(int(34.5 * sr), int(39.2 * sr), s100):
    seg = mono[i:i+s100]
    rms = db(np.sqrt(np.mean(seg**2)))
    # check 10ms sub-window min RMS inside this 100ms (reverb fills gaps!)
    sub_min = min(db(np.sqrt(np.mean(seg[j:j+s10]**2))) for j in range(0, s100, s10))
    # autocorrelation at 30ms-150ms? Let's check 100ms window around i for echo at 50-200ms
    seg_long = mono[i:min(nf, i + int(0.3 * sr))]
    if len(seg_long) > int(0.2 * sr):
        e0 = np.sum(seg_long[:s100]**2) + 1e-20
        # check normalized correlation at delays 40ms, 60ms, 80ms, 100ms, 120ms, 150ms
        corrs = []
        for d_ms in [40, 60, 80, 100, 120, 150]:
            d_s = int(d_ms * sr / 1000)
            c = np.abs(np.sum(seg_long[:s100] * seg_long[d_s:d_s+s100])) / (np.sqrt(e0 * (np.sum(seg_long[d_s:d_s+s100]**2) + 1e-20)))
            corrs.append(c)
        max_c = max(corrs)
    else:
        max_c = 0.0
    print(f"  {i/sr:5.2f}-{(i+s100)/sr:5.2f}s: RMS={rms:6.1f}dB subMin={sub_min:6.1f}dB echoCorr={max_c:.3f}")

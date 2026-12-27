/* VADİ — bütün sesler tarayıcıda üretilir: rüzgâr, kumaş, kaya uğultusu, balon alevi, ney ve tambur. */
(function () {
'use strict';
const V = window.VADI;
const { clamp, sat, lerp, smooth } = V;

V.createAudio = function () {
  const A = { ready: false, muted: false };
  let ac = null, master, dry, wet, wind, windHi, windLo, rock, cloth, clothMod, fires = [], pad = null, noiseB, brownB, stallG;
  const set = (p, v, t) => p.setTargetAtTime(v, ac.currentTime, t || 0.08);

  function noise(sec, brown) {
    const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let l = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; }
      const f = Math.floor(ac.sampleRate * 0.05); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
    }
    return b;
  }
  const loop = (buf, rate) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration - 0.05; s.playbackRate.value = rate || 1; s.start(0, Math.random() * 1.5); return s; };
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const filt = (type, f, q) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; return b; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

  /* kullanıcı dokunuşuyla başlar */
  A.start = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    master = gain(0); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.release.value = 0.3;
    master.connect(comp); comp.connect(ac.destination);
    dry = gain(1); dry.connect(master);
    /* vadi yankısı */
    const n = Math.floor(ac.sampleRate * 3.4), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((Math.random() * 2 - 1) - l) * lerp(0.7, 0.10, t); d[i] = l * Math.pow(1 - t, 2.6) * (i < 900 ? i / 900 : 1); } }
    const cv = ac.createConvolver(); cv.buffer = ir; wet = gain(0.55); wet.connect(cv); cv.connect(master);

    noiseB = noise(3.1, false); brownB = noise(4.3, true);
    /* rüzgâr: gövde, ıslık, uğultu */
    wind = { f: filt('bandpass', 420, 0.6), g: gain(0) }; chain(loop(noiseB), wind.f, wind.g, dry);
    windHi = { f: filt('bandpass', 1700, 1.6), g: gain(0) }; chain(loop(noiseB, 1.13), windHi.f, windHi.g, dry);
    windLo = { f: filt('lowpass', 170, 0.5), g: gain(0) }; chain(loop(brownB), windLo.f, windLo.g, dry);
    /* kumaş çırpınması */
    cloth = { f: filt('bandpass', 950, 0.9), g: gain(0) }; const m = gain(0.5); clothMod = ac.createOscillator(); clothMod.type = 'triangle'; clothMod.frequency.value = 26; const md = gain(0.5); clothMod.connect(md); md.connect(m.gain); clothMod.start();
    chain(loop(noiseB, 0.83), cloth.f, m, cloth.g, dry);
    /* yakındaki kaya: yankılanan basınç */
    rock = { f: filt('bandpass', 240, 1.3), g: gain(0), p: ac.createStereoPanner ? ac.createStereoPanner() : gain(1) }; chain(loop(noiseB, 0.61), rock.f, rock.g, rock.p, dry); rock.g.connect(wet);
    /* balon alevleri: en yakın üç brülör */
    for (let i = 0; i < 3; i++) {
      const q = { g: gain(0), f: filt('lowpass', 900, 0.4), b: filt('peaking', 130, 0.9), p: ac.createStereoPanner ? ac.createStereoPanner() : gain(1) }; q.b.gain.value = 11;
      chain(loop(noiseB, 0.55 + i * 0.07), q.b, q.f, q.g, q.p, dry); const s = gain(0.5); q.g.connect(s); s.connect(wet); fires.push(q);
    }
    /* uyarı: akış kopmak üzereyken kanattan gelen titreme */
    stallG = gain(0); const so = ac.createOscillator(); so.type = 'sawtooth'; so.frequency.value = 38; const sf = filt('lowpass', 210, 2); chain(so, sf, stallG, dry); so.start();

    /* zemin: re-la dem sesi, çok hafif */
    pad = gain(0); const pf = filt('lowpass', 520, 0.5); pf.connect(pad); pad.connect(dry); pad.connect(wet);
    for (const [f, a, d] of [[73.42, 0.34, -4], [73.42, 0.30, 5], [110, 0.24, 3], [146.83, 0.13, -6], [220, 0.05, 4]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; const g = gain(a * 0.35); const lf = ac.createOscillator(); lf.frequency.value = 0.05 + Math.random() * 0.09; const lg = gain(a * 0.14); lf.connect(lg); lg.connect(g.gain); lf.start(); o.connect(g); g.connect(pf); o.start(); }
    A.ready = true; master.gain.setTargetAtTime(A.muted ? 0 : 0.85, ac.currentTime, 0.7);
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  };
  A.mute = function (m) { A.muted = m; if (ac) set(master.gain, m ? 0 : 0.85, 0.08); };
  A.pause = function (p) { if (!ac) return; if (p) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); };

  /* her kare: s = {air, load, near, nearPan, stall, chute, still, fires:[{v,p}], pad} */
  A.update = function (s) {
    if (!A.ready || ac.state !== 'running') return;
    const v = sat((s.air - 8) / 82), g = s.still ? 0.05 : 1;
    set(wind.g.gain, g * (0.030 + 0.36 * v * v + 0.10 * v) * (s.chute ? 0.75 : 1)); set(wind.f.frequency, 260 + 1050 * v + 60 * Math.max(0, s.load - 1));
    set(windHi.g.gain, g * 0.17 * Math.pow(v, 2.4)); set(windHi.f.frequency, 1300 + 1900 * v);
    set(windLo.g.gain, s.still ? 0.30 : 0.35 + 0.65 * v); set(windLo.f.frequency, 120 + 190 * v);
    set(cloth.g.gain, s.still ? 0.004 : s.chute ? 0.028 : 0.05 * v + 0.05 * sat(Math.abs(s.load - 1) / 2.5)); set(clothMod.frequency, s.chute ? 9 : 16 + 26 * v);
    const n = s.still ? 0 : Math.pow(sat(1 - s.near / 20), 1.7) * sat(s.air / 45);
    set(rock.g.gain, 1.75 * n, 0.04); set(rock.f.frequency, 150 + 520 * n * v + 90 * v, 0.05); if (rock.p.pan) set(rock.p.pan, clamp(s.nearPan, -0.85, 0.85), 0.05);
    for (let i = 0; i < 3; i++) { const q = fires[i], f = s.fires[i]; set(q.g.gain, f ? f.v * 0.72 : 0, 0.07); if (f) { set(q.f.frequency, 420 + 1700 * f.v, 0.1); if (q.p.pan) set(q.p.pan, clamp(f.p, -0.9, 0.9), 0.1); } }
    set(stallG.gain, 0.16 * s.stall, 0.12); set(pad.gain, s.pad, 1.4);
  };

  /* ---- tek seferlik sesler ---- */
  const env = (g, a, peak, d) => { const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function burst(f0, f1, dur, peak, type, w) {
    if (!A.ready) return; const s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; const f = filt(type || 'lowpass', f0, 0.8), g = gain(0), t = ac.currentTime;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); chain(s, f, g, dry); const q = gain(w || 0.3); g.connect(q); q.connect(wet); env(g, 0.008, peak, dur); s.start(t, Math.random()); s.stop(t + dur + 0.2);
  }
  function thump(f, dur, peak) { if (!A.ready) return; const o = ac.createOscillator(), g = gain(0), t = ac.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.35, t + dur); chain(o, g, dry); env(g, 0.006, peak, dur); o.start(t); o.stop(t + dur + 0.1); }
  /* tambur benzeri tel: kısa, metalik, yankılı */
  function pluck(f, when, peak) {
    const t = ac.currentTime + when;
    for (const [m, a, d] of [[1, 1, 2.4], [2.003, 0.45, 1.5], [3.01, 0.26, 0.9], [4.02, 0.12, 0.6]]) { const o = ac.createOscillator(), g = gain(0); o.type = m === 1 ? 'triangle' : 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak * a, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(dry); const q = gain(0.9); g.connect(q); q.connect(wet); o.start(t); o.stop(t + d + 0.1); }
  }
  /* ney: nefesli, süzülerek gelen ses */
  function ney(f, when, dur, peak, from) {
    peak *= 2.0;   // ölçümde rüzgârın altında kalıyordu
    const t = ac.currentTime + when, o = ac.createOscillator(), o2 = ac.createOscillator(), g = gain(0), vib = ac.createOscillator(), vg = gain(0); o.type = 'sine'; o2.type = 'triangle';
    for (const [q, m] of [[o, 1], [o2, 2]]) { q.frequency.setValueAtTime((from || f * 0.97) * m, t); q.frequency.exponentialRampToValueAtTime(f * m, t + 0.18); }
    vib.frequency.value = 5.1; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.008, t + dur * 0.7); vib.connect(vg); vg.connect(o.frequency);
    const g2 = gain(0.13); o.connect(g); o2.connect(g2); g2.connect(g);
    const s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; const bf = filt('bandpass', f * 2, 5), bg = gain(0.16); chain(s, bf, bg, g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(0.22, dur * 0.3)); g.gain.setValueAtTime(peak * 0.9, t + dur * 0.65); g.gain.linearRampToValueAtTime(0, t + dur);
    const w = gain(1.2); g.connect(w); w.connect(wet); const dd = gain(0.45); g.connect(dd); dd.connect(dry);
    for (const q of [o, o2, vib, s]) { q.start(t); q.stop(t + dur + 0.05); }
  }
  /* Re hicaz: re mi♭ fa♯ sol la si♭ do re */
  const H = [146.83, 155.56, 185.00, 196.00, 220.00, 233.08, 261.63, 293.66, 311.13, 369.99, 392.00, 440.00];
  A.motif = function (k) {
    if (!A.ready) return;
    if (k === 'intro') { ney(H[4] * 2, 0.6, 2.6, 0.050); ney(H[5] * 2, 3.1, 0.5, 0.045, H[4] * 2); ney(H[4] * 2, 3.6, 0.6, 0.045); ney(H[3] * 2, 4.2, 0.6, 0.045); ney(H[2] * 2, 4.8, 2.8, 0.050, H[3] * 2); ney(H[1] * 2, 7.6, 0.6, 0.04); ney(H[0] * 2, 8.2, 3.6, 0.050, H[1] * 2); }
    if (k === 'gate0') [0, 4, 7].forEach((n, i) => pluck(H[n] * 2, i * 0.11, 0.10));
    if (k === 'gate1') [2, 4, 7, 9].forEach((n, i) => pluck(H[n] * 2, i * 0.10, 0.10));
    if (k === 'gate2') [4, 7, 9, 11].forEach((n, i) => pluck(H[n] * 2, i * 0.10, 0.10));
    if (k === 'rise') { ney(H[4] * 2, 0, 1.3, 0.055); ney(H[6] * 2, 1.25, 0.6, 0.05, H[4] * 2); ney(H[7] * 2, 1.8, 3.4, 0.060, H[6] * 2); ney(H[6] * 2, 5.2, 0.5, 0.045); ney(H[5] * 2, 5.7, 0.5, 0.045); ney(H[4] * 2, 6.2, 3.4, 0.055, H[5] * 2); }
    if (k === 'win') { [0, 2, 4, 7, 9, 11].forEach((n, i) => pluck(H[n] * 2, i * 0.13, 0.11)); ney(H[7] * 2, 0.9, 2.2, 0.055); ney(H[5] * 2, 3.1, 0.6, 0.045); ney(H[4] * 2, 3.7, 0.7, 0.045); ney(H[2] * 2, 4.4, 1.0, 0.045); ney(H[0] * 2, 5.4, 4.2, 0.055, H[1] * 2); }
    if (k === 'miss') [5, 4].forEach((n, i) => pluck(H[n], i * 0.16, 0.08));
  };
  A.gateWhoosh = () => burst(700, 2600, 0.7, 0.22, 'bandpass', 0.8);
  A.crash = () => { thump(95, 0.55, 0.72); burst(2600, 180, 1.1, 0.55, 'lowpass', 0.8); };
  A.graze = () => { burst(3800, 900, 0.35, 0.40, 'bandpass', 0.5); thump(120, 0.18, 0.35); };
  A.jump = () => { burst(900, 300, 0.25, 0.16, 'lowpass', 0.4); };
  A.chute = () => { burst(500, 2400, 0.55, 0.30, 'bandpass', 0.3); setTimeout(() => { thump(70, 0.4, 0.9); burst(1500, 260, 0.6, 0.5, 'lowpass', 0.6); }, 620); };
  A.land = () => { thump(80, 0.2, 0.45); burst(1700, 500, 0.35, 0.26, 'lowpass', 0.3); setTimeout(() => burst(1500, 500, 0.22, 0.17, 'lowpass', 0.3), 330); setTimeout(() => burst(1400, 450, 0.2, 0.12, 'lowpass', 0.3), 640); };
  A.birds = () => { for (let i = 0; i < 14; i++) setTimeout(() => burst(1500 + Math.random() * 900, 700, 0.07, 0.09, 'bandpass', 0.6), i * 55 + Math.random() * 40); };
  A.click = () => { if (A.ready) pluck(H[4], 0, 0.06); };
  return A;
};
})();

// Kare yakalama: headless Edge (Chromium) + CDP. Ek paket yok (Node 24 WebSocket).
// Kullanım:
//   node capture.mjs stills 0 2.5 10      -> kare/t_XXXX.png
//   node capture.mjs video out/sessiz.mp4 -> tüm kareler ffmpeg'e borulanır
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9333 + Math.floor(Math.random() * 500);
const W = 1920, H = 1080, FPS = 30; // yatay

const mode = process.argv[2];
const args = process.argv.slice(3);

const prof = path.join(os.tmpdir(), 'poster-dikey-cdp-' + PORT);
const edge = spawn(EDGE, [
  '--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`,
  `--window-size=${W},${H}`, '--hide-scrollbars', '--force-device-scale-factor=1',
  '--disable-gpu-vsync', '--no-first-run', '--mute-audio', 'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getJSON(u, method = 'GET') {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(u, { method }); return await r.json(); } catch { await sleep(250); }
  }
  throw new Error('CDP yok: ' + u);
}

let ws, id = 0; const pending = new Map();
function send(method, params = {}) {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res, rej) => {
    const to = setTimeout(() => { pending.delete(mid); rej(new Error(method + ': 60 sn cevap yok (Edge kapanmis olabilir)')); }, 60000);
    pending.set(mid, { res: v => { clearTimeout(to); res(v); }, rej: e => { clearTimeout(to); rej(e); }, method });
  });
}

async function main() {
  await getJSON(`http://127.0.0.1:${PORT}/json/version`);
  const page = await getJSON(`http://127.0.0.1:${PORT}/json/new?about:blank`, 'PUT');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.rej(new Error(p.method + ': ' + m.error.message)) : p.res(m.result);
    }
  });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(path.join(DIR, process.env.SAYFA||'index.html')).href });
  for (let i = 0; i < 100; i++) {
    const r = await send('Runtime.evaluate', { expression: 'window.__ready===true', returnByValue: true });
    if (r.result.value) break; await sleep(100);
  }
  const dur = (await send('Runtime.evaluate', { expression: 'window.DURATION', returnByValue: true })).result.value;

  // 2026-11-22: ~15 büyük PNG kareden (≈3,5 MB) sonra CDP bağlantısı takılıyor (eski sayfada da aynı);
  // küçük JPEG ile 61 kare sorunsuz geçti. Video modunda kare JPEG q92 alınır (x264 zaten yeniden sıkıştırır).
  async function shot(t, fmt = 'png') {
    await send('Runtime.evaluate', { expression: `window.seek(${t})`, awaitPromise: true });
    await send('Runtime.evaluate', { expression: 'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))', awaitPromise: true });
    const r = await send('Page.captureScreenshot', Object.assign({ format: fmt, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } }, fmt === 'jpeg' ? { quality: 92 } : {}));
    return Buffer.from(r.data, 'base64');
  }

  if (mode === 'stills') {
    mkdirSync(path.join(DIR, 'kare'), { recursive: true });
    for (const a of args) {
      const t = parseFloat(a);
      writeFileSync(path.join(DIR, 'kare', `t_${t.toFixed(2).padStart(6, '0')}.png`), await shot(t));
    }
    console.log('kareler yazildi:', args.length, 'sure', dur);
  } else if (mode === 'range') {
    // parça render: node capture.mjs range <ilk> <son-haric> <klasör>; her parça taze Edge ile (takılma geçici çözümü)
    const [a, b, dirArg] = args; const od = path.resolve(DIR, dirArg || 'out/kareler');
    mkdirSync(od, { recursive: true });
    const n = Math.round(dur * FPS);
    for (let f = parseInt(a); f < Math.min(parseInt(b), n); f++) {
      writeFileSync(path.join(od, `f_${String(f).padStart(5, '0')}.png`), await shot(f / FPS));
    }
    console.log('parca', a, b, 'toplam', n);
  } else if (mode === 'video') {
    const out = path.resolve(DIR, args[0] || 'out/sessiz.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
      { stdio: ['pipe', 'inherit', 'inherit'] });
    const n = Math.round(dur * FPS);
    const t0 = Date.now();
    for (let f = 0; f < n; f++) {
      const buf = await shot(f / FPS, 'jpeg');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (f % 150 === 0) console.log(`kare ${f}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log('video:', out, n, 'kare');
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; process.exit(1); }).finally(() => { try { ws && ws.close(); } catch {} edge.kill(); });

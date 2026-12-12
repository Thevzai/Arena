import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [modules, chrome, mode = 'hardware'] = process.argv.slice(2);
if (!modules || !chrome || !['hardware', 'software'].includes(mode)) {
  throw new Error('Kullanım: node denetle.mjs <node_modules> <chrome.exe> [hardware|software]');
}
const require = createRequire(path.resolve(modules, '..', 'package.json'));
const puppeteer = require('puppeteer-core');
const sharp = require('sharp');
const root = fileURLToPath(new URL('./three/', import.meta.url));
const out = path.join(root, 'out', mode);
await mkdir(out, { recursive: true });
const types = {
  '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript',
  '.css': 'text/css', '.ttf': 'font/ttf', '.woff2': 'font/woff2',
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (path.relative(root, file).startsWith('..')) {
      res.writeHead(403).end();
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  const angle = mode === 'software' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11'];
  browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-first-run', ...angle] });
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html?transparent';
  async function open() {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction('window.__ready || window.__dominoError', { timeout: 15000 });
    const error = await page.evaluate('window.__dominoError');
    if (error) throw new Error(error);
    return page;
  }
  async function frame(page, index) {
    await page.evaluate(index => window.seek(index / 30), index);
    const png = await page.screenshot({ omitBackground: true });
    const rgba = await sharp(png).ensureAlpha().raw().toBuffer();
    const hash = createHash('sha256').update(rgba).digest('hex');
    return { png, rgba, hash };
  }
  const start = performance.now();
  const page = await open();
  const startupMs = Math.round(performance.now() - start);
  const renderer = await page.evaluate('window.__dominoBackend');
  const points = [15, 63, 126, 177];
  const first = new Map();
  for (const index of points) first.set(index, await frame(page, index));
  const shuffled = [126, 15, 177, 63];
  const result = [];
  for (const index of shuffled) {
    const again = await frame(page, index);
    const fresh = await open();
    const cold = await frame(fresh, index);
    await fresh.close();
    const borderAlpha = again.rgba[3];
    let clear = 0;
    let opaque = 0;
    for (let i = 3; i < again.rgba.length; i += 4) {
      if (again.rgba[i] === 0) clear++;
      if (again.rgba[i] === 255) opaque++;
    }
    result.push({
      frame: index, seconds: index / 30,
      repeatedPixelsMatch: again.hash === first.get(index).hash,
      freshPixelsMatch: cold.hash === first.get(index).hash,
      cornerAlpha: borderAlpha, transparentPixels: clear, opaquePixels: opaque,
    });
    const name = path.join(out, 'f-' + index);
    await writeFile(name + '.png', again.png);
    for (const [label, background] of [['beyaz', 'white'], ['siyah', 'black']]) {
      await sharp(again.png).flatten({ background }).png().toFile(name + '-' + label + '.png');
    }
  }
  const report = { mode, renderer, startupMs, result };
  await writeFile(path.join(out, 'rapor.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (!result.every(r => r.repeatedPixelsMatch && r.freshPixelsMatch && r.cornerAlpha === 0 &&
                         r.transparentPixels > 0 && r.opaquePixels > 0)) {
    process.exitCode = 1;
  }
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}

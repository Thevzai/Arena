const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync('oyun.html', 'utf8');
console.log('File chars:', html.length, 'lines:', html.split('\n').length);

// Extract inline script
const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.strictEqual(scriptMatches.length, 1, 'Expected exactly 1 inline <script>');
const scriptCode = scriptMatches[0][1];

// Extract static elements with id / data-testid from HTML body
const bodyMatch = html.match(/<body>([\s\S]*?)<script>/);
assert.ok(bodyMatch, 'Body found');
const bodyHtml = bodyMatch[1];

// Minimal DOM implementation that faithfully tracks textContent, innerHTML, classes, listeners, buttons, and data-testids
class MockElement {
  constructor(tag, attrs = {}) {
    this.tagName = tag.toUpperCase();
    this.attrs = { ...attrs };
    this.id = attrs.id || '';
    this.className = attrs.class || '';
    this.style = {};
    this._textContent = '';
    this._innerHTML = '';
    this.children = [];
    this.parentNode = null;
    this.listeners = {};
  }
  get textContent() { return this._textContent; }
  set textContent(v) { this._textContent = String(v); this._innerHTML = String(v); }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) { this._innerHTML = String(v); }
  get offsetWidth() { return 100; }
  get classList() {
    const self = this;
    return {
      add(c) { if (!self.className.split(/\s+/).includes(c)) self.className = (self.className + ' ' + c).trim(); },
      remove(c) { self.className = self.className.split(/\s+/).filter(x => x !== c).join(' '); }
    };
  }
  getAttribute(k) { return this.attrs[k] !== undefined ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  addEventListener(ev, fn) {
    if (!this.listeners[ev]) this.listeners[ev] = [];
    this.listeners[ev].push(fn);
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter(c => c !== child);
    child.parentNode = null;
    return child;
  }
  closest(sel) {
    // Simple matcher for button[data-action="al"] or button[data-action]
    if (sel === 'button[data-action="al"]') {
      return this.tagName === 'BUTTON' && this.getAttribute('data-action') === 'al' ? this : null;
    }
    if (sel === 'button[data-action]') {
      return this.tagName === 'BUTTON' && this.getAttribute('data-action') !== null ? this : null;
    }
    return null;
  }
}

// Parse static IDs from bodyHtml
const elementsById = {};
for (const m of bodyHtml.matchAll(/<([a-z0-9]+)\b([^>]*)>/gi)) {
  const tag = m[1];
  const attrStr = m[2];
  const attrs = {};
  for (const am of attrStr.matchAll(/([a-z0-9-]+)="([^"]*)"/gi)) {
    attrs[am[1]] = am[2];
  }
  if (attrs.id) {
    elementsById[attrs.id] = new MockElement(tag, attrs);
  }
}

// Initialize initial textContent for mesaj-metin
const msgInit = bodyHtml.match(/id="mesaj-metin">([^<]*)</);
if (msgInit && elementsById['mesaj-metin']) {
  elementsById['mesaj-metin']._textContent = msgInit[1];
}

// Check static data-testids present in HTML
const staticTestIds = [...bodyHtml.matchAll(/data-testid="([^"]+)"/g)].map(m => m[1]);
console.log('Static data-testids:', staticTestIds);
for (const req of ['para', 'gun', 'mesaj', 'gun-gec']) {
  assert.ok(staticTestIds.includes(req), `Missing static data-testid="${req}"`);
}

// Helper to parse buttons out of rendered innerHTML
function extractButtons(htmlStr) {
  const btns = [];
  for (const m of htmlStr.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    const attrStr = m[1];
    const attrs = {};
    for (const am of attrStr.matchAll(/([a-z0-9-]+)="([^"]*)"/gi)) {
      attrs[am[1]] = am[2];
    }
    const disabled = /\bdisabled\b/i.test(attrStr);
    btns.push({ attrs, disabled, text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() });
  }
  return btns;
}

const documentMock = {
  getElementById(id) {
    return elementsById[id] || null;
  },
  createElement(tag) {
    return new MockElement(tag);
  }
};

const windowMock = {};
const sandbox = {
  window: windowMock,
  document: documentMock,
  setTimeout: (fn) => {}, // ignore visual cleanup timers during sync tests
  clearTimeout: () => {},
  Math,
  String,
  Number,
  Array,
  Object,
  console
};

vm.runInNewContext(scriptCode, sandbox);

assert.strictEqual(typeof windowMock.oyunDurumu, 'function', 'window.oyunDurumu must be a function');

function clickButton(containerId, testId) {
  if (containerId === 'gun-gec-btn') {
    const btn = elementsById['gun-gec-btn'];
    assert.ok(btn && btn.listeners.click, 'gun-gec listener exists');
    btn.listeners.click.forEach(fn => fn({ target: btn }));
    return;
  }
  const container = elementsById[containerId];
  const btns = extractButtons(container.innerHTML);
  const found = btns.find(b => b.attrs['data-testid'] === testId);
  assert.ok(found, `Button with data-testid="${testId}" not found in #${containerId}`);
  assert.strictEqual(found.disabled, false, `Button ${testId} must NOT have disabled attribute!`);
  const mockTarget = new MockElement('button', found.attrs);
  container.listeners.click.forEach(fn => fn({ target: mockTarget }));
}

function parseGroupedInt(str) {
  const cleaned = str.replace(/\./g, '').trim();
  assert.match(cleaned, /^\d+$/, `Expected digits in "${str}"`);
  return parseInt(cleaned, 10);
}

function assertDomMatchesState(label) {
  const st = windowMock.oyunDurumu();
  // Exact key checks
  assert.deepStrictEqual(Object.keys(st).sort(), ['garaj', 'gun', 'para', 'pazar'], `${label}: top-level keys`);
  assert.ok(Number.isInteger(st.para) && st.para >= 0, `${label}: para integer >= 0`);
  assert.ok(Number.isInteger(st.gun) && st.gun >= 1, `${label}: gun integer >= 1`);

  // Check para and gun DOM elements
  const domPara = parseGroupedInt(elementsById['para-deger'].textContent);
  const domGun = parseInt(elementsById['gun-deger'].textContent.trim(), 10);
  assert.strictEqual(domPara, st.para, `${label}: DOM para matches state`);
  assert.strictEqual(domGun, st.gun, `${label}: DOM gun matches state`);

  // Check pazar buttons & shape
  const marketBtns = extractButtons(elementsById['pazar-listesi'].innerHTML);
  assert.strictEqual(marketBtns.length, st.pazar.length, `${label}: market button count`);
  for (const car of st.pazar) {
    assert.deepStrictEqual(Object.keys(car).sort(), ['ad', 'fiyat', 'id'], `${label}: market car keys`);
    assert.match(car.id, /^[A-Za-z0-9-]+$/, `${label}: car id valid chars`);
    assert.ok(typeof car.ad === 'string' && car.ad.length > 0, `${label}: car ad non-empty`);
    assert.ok(Number.isInteger(car.fiyat) && car.fiyat >= 2000 && car.fiyat <= 9000, `${label}: fiyat 2000..9000 int`);
    const btn = marketBtns.find(b => b.attrs['data-testid'] === `al-${car.id}`);
    assert.ok(btn, `${label}: buy button al-${car.id} exists`);
    assert.strictEqual(btn.disabled, false, `${label}: buy button not disabled`);
  }

  // Check garaj buttons & shape
  const garageBtns = extractButtons(elementsById['garaj-alani'].innerHTML);
  assert.strictEqual(garageBtns.length, st.garaj.length * 2, `${label}: garage button count`);
  for (const car of st.garaj) {
    assert.deepStrictEqual(Object.keys(car).sort(), ['ad', 'deger', 'durum', 'id'], `${label}: garage car keys`);
    assert.match(car.id, /^[A-Za-z0-9-]+$/, `${label}: garage car id valid`);
    assert.ok(Number.isInteger(car.deger) && car.deger > 0, `${label}: deger integer > 0`);
    assert.ok(Number.isInteger(car.durum) && car.durum >= 30 && car.durum <= 100, `${label}: durum 30..100 int`);
    const tBtn = garageBtns.find(b => b.attrs['data-testid'] === `tamir-${car.id}`);
    const sBtn = garageBtns.find(b => b.attrs['data-testid'] === `sat-${car.id}`);
    assert.ok(tBtn, `${label}: repair button tamir-${car.id} exists`);
    assert.ok(sBtn, `${label}: sell button sat-${car.id} exists`);
    assert.strictEqual(tBtn.disabled, false, `${label}: repair button not disabled`);
    assert.strictEqual(sBtn.disabled, false, `${label}: sell button not disabled`);
  }
}

// --- TEST 1: Initial state ---
const seenIds = new Set();
let s0 = windowMock.oyunDurumu();
assert.strictEqual(s0.para, 10000);
assert.strictEqual(s0.gun, 1);
assert.strictEqual(s0.garaj.length, 0);
assert.ok(s0.pazar.length >= 4 && s0.pazar.length <= 6, `Initial market size ${s0.pazar.length}`);
for (const c of s0.pazar) {
  assert.ok(!seenIds.has(c.id), 'Duplicate id on day 1');
  seenIds.add(c.id);
}
assertDomMatchesState('initial');

// Verify mutation isolation of oyunDurumu()
s0.para = 999999;
s0.pazar.push({ id: 'fake', ad: 'Fake', fiyat: 100 });
assert.strictEqual(windowMock.oyunDurumu().para, 10000, 'oyunDurumu returns a copy');

// --- TEST 2: Buy a car ---
let state = windowMock.oyunDurumu();
const firstCar = state.pazar[0];
clickButton('pazar-listesi', `al-${firstCar.id}`);
let afterBuy = windowMock.oyunDurumu();
assert.strictEqual(afterBuy.para, 10000 - firstCar.fiyat);
assert.strictEqual(afterBuy.pazar.length, state.pazar.length - 1);
assert.ok(!afterBuy.pazar.some(c => c.id === firstCar.id));
assert.strictEqual(afterBuy.garaj.length, 1);
const owned = afterBuy.garaj[0];
assert.strictEqual(owned.id, firstCar.id);
assert.strictEqual(owned.ad, firstCar.ad);
assert.strictEqual(owned.deger, firstCar.fiyat);
assert.ok(Number.isInteger(owned.durum) && owned.durum >= 30 && owned.durum <= 70, `Initial durum ${owned.durum}`);
assertDomMatchesState('after-buy-1');

// --- TEST 3: Repair until 100, and test repair at 100 ---
let cur = windowMock.oyunDurumu();
while (cur.garaj[0].durum < 100 && cur.para >= 500) {
  const prevPara = cur.para;
  const prevDurum = cur.garaj[0].durum;
  const prevDeger = cur.garaj[0].deger;
  clickButton('garaj-alani', `tamir-${cur.garaj[0].id}`);
  const next = windowMock.oyunDurumu();
  assert.strictEqual(next.para, prevPara - 500);
  assert.strictEqual(next.garaj[0].durum, Math.min(100, prevDurum + 20));
  assert.strictEqual(next.garaj[0].deger, prevDeger + 800);
  assertDomMatchesState('after-repair');
  cur = next;
}

// If we reached 100, click repair again: nothing must change + message shown
if (cur.garaj[0].durum === 100) {
  const snap = JSON.stringify(cur);
  elementsById['mesaj-metin'].textContent = '';
  clickButton('garaj-alani', `tamir-${cur.garaj[0].id}`);
  assert.strictEqual(JSON.stringify(windowMock.oyunDurumu()), snap, 'Repair at 100 must not change state');
  assert.ok(elementsById['mesaj-metin'].textContent.length > 0, 'Message shown on repair at 100');
}

// --- TEST 4: Insufficient funds on Buy ---
// Keep buying affordable cars until we find one we cannot afford (or advance days until an expensive car appears)
let testedCantBuy = false;
for (let attempt = 0; attempt < 25 && !testedCantBuy; attempt++) {
  const st = windowMock.oyunDurumu();
  const tooExpensive = st.pazar.find(c => c.fiyat > st.para);
  if (tooExpensive) {
    const snap = JSON.stringify(st);
    elementsById['mesaj-metin'].textContent = '';
    clickButton('pazar-listesi', `al-${tooExpensive.id}`);
    assert.strictEqual(JSON.stringify(windowMock.oyunDurumu()), snap, 'Insufficient funds buy must not change state');
    assert.ok(elementsById['mesaj-metin'].textContent.length > 0, 'Message shown on insufficient funds buy');
    testedCantBuy = true;
  } else if (st.pazar.length > 0) {
    // Buy the most expensive affordable car to drain cash
    const sorted = [...st.pazar].sort((a, b) => b.fiyat - a.fiyat);
    clickButton('pazar-listesi', `al-${sorted[0].id}`);
  } else {
    clickButton('gun-gec-btn', 'gun-gec');
  }
}
assert.ok(testedCantBuy, 'Successfully tested insufficient funds on Buy');

// --- TEST 5: Insufficient funds on Repair ---
let testedCantRepair = false;
for (let attempt = 0; attempt < 40 && !testedCantRepair; attempt++) {
  let st = windowMock.oyunDurumu();
  const needsRepair = st.garaj.find(c => c.durum < 100);
  if (needsRepair && st.para < 500) {
    const snap = JSON.stringify(st);
    elementsById['mesaj-metin'].textContent = '';
    clickButton('garaj-alani', `tamir-${needsRepair.id}`);
    assert.strictEqual(JSON.stringify(windowMock.oyunDurumu()), snap, 'Insufficient funds repair must not change state');
    assert.ok(elementsById['mesaj-metin'].textContent.length > 0, 'Message shown on insufficient funds repair');
    testedCantRepair = true;
  } else if (needsRepair && st.para >= 500) {
    clickButton('garaj-alani', `tamir-${needsRepair.id}`);
  } else {
    // Buy a car if possible, else advance day
    const affordable = st.pazar.find(c => c.fiyat <= st.para);
    if (affordable) {
      clickButton('pazar-listesi', `al-${affordable.id}`);
    } else {
      // Sell one car and buy expensive one to get low remainder
      if (st.garaj.length > 0 && st.para < 2000) {
        clickButton('garaj-alani', `sat-${st.garaj[0].id}`);
      } else {
        clickButton('gun-gec-btn', 'gun-gec');
      }
    }
  }
}
assert.ok(testedCantRepair, 'Successfully tested insufficient funds on Repair');

// --- TEST 6: Next day market refresh, unique IDs, and ±5% garage value change over 50 days ---
// Ensure at least 2 cars in garage
let stDay = windowMock.oyunDurumu();
if (stDay.garaj.length === 0) {
  const cheap = stDay.pazar.find(c => c.fiyat <= stDay.para);
  if (cheap) clickButton('pazar-listesi', `al-${cheap.id}`);
}

let positiveDeltas = 0;
let negativeDeltas = 0;
for (let d = 0; d < 50; d++) {
  const before = windowMock.oyunDurumu();
  const prevValues = new Map(before.garaj.map(c => [c.id, c.deger]));
  const prevMarketIds = new Set(before.pazar.map(c => c.id));

  clickButton('gun-gec-btn', 'gun-gec');
  const after = windowMock.oyunDurumu();

  assert.strictEqual(after.gun, before.gun + 1, 'gun increments by 1');
  assert.ok(after.pazar.length >= 4 && after.pazar.length <= 6, `Day ${after.gun} market size ${after.pazar.length}`);

  for (const c of after.pazar) {
    assert.ok(!prevMarketIds.has(c.id), 'Market IDs replaced');
    assert.ok(!seenIds.has(c.id), `ID ${c.id} never reused`);
    seenIds.add(c.id);
    assert.ok(Number.isInteger(c.fiyat) && c.fiyat >= 2000 && c.fiyat <= 9000);
  }

  assert.strictEqual(after.garaj.length, before.garaj.length);
  for (const c of after.garaj) {
    const oldVal = prevValues.get(c.id);
    const diff = c.deger - oldVal;
    assert.ok(Number.isInteger(c.deger), 'deger stays integer');
    assert.ok(Math.abs(diff) <= oldVal * 0.05, `diff ${diff} within +-5% of ${oldVal}`);
    if (diff > 0) positiveDeltas++;
    if (diff < 0) negativeDeltas++;
  }
  assertDomMatchesState(`day-${after.gun}`);
}
assert.ok(positiveDeltas > 0 && negativeDeltas > 0, `Saw both + (${positiveDeltas}) and - (${negativeDeltas}) daily fluctuations`);

// --- TEST 7: Sell all garage cars ---
while (windowMock.oyunDurumu().garaj.length > 0) {
  const before = windowMock.oyunDurumu();
  const target = before.garaj[0];
  clickButton('garaj-alani', `sat-${target.id}`);
  const after = windowMock.oyunDurumu();
  assert.strictEqual(after.para, before.para + target.deger);
  assert.strictEqual(after.garaj.length, before.garaj.length - 1);
  assert.ok(!after.garaj.some(c => c.id === target.id));
  assertDomMatchesState('after-sell');
}

console.log('ALL LOGIC & DOM CONTRACT TESTS PASSED! Unique IDs verified:', seenIds.size);

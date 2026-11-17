'use strict';
// 无限班表检查：通关后标题出现入口 → 进入 DAY 7 → 打烊 → DAY 8 继续。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

function makeCtx() {
  const grad = { addColorStop() {} };
  return {
    canvas: { width: 640, height: 360 }, imageSmoothingEnabled: false, fillStyle: '', strokeStyle: '', lineWidth: 1,
    font: '', textBaseline: 'alphabetic', globalCompositeOperation: 'source-over', globalAlpha: 1, filter: 'none',
    fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, closePath() {}, rect() {}, roundRect() {},
    moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, fill() {}, stroke() {}, clip() {},
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    fillText() {}, strokeText() {}, measureText(s) { return { width: [...String(s)].length * 10 }; },
    drawImage() {}, getImageData() { return { data: new Uint8ClampedArray(4) }; },
    putImageData() {}, createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
    createPattern() { return grad; }, setTransform() {}, resetTransform() {},
  };
}
function makeCanvasEl(w, h) {
  return { width: w, height: h, style: {}, addEventListener() {}, removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: w, height: h }; },
    getContext() { this._ctx = this._ctx || makeCtx(); return this._ctx; } };
}
let rafCb = null;
const gameEl = makeCanvasEl(640, 360);
const documentObj = {
  createElement(tag) { if (tag === 'canvas') return makeCanvasEl(300, 150); return { style: {}, addEventListener() {} }; },
  getElementById(id) { if (id === 'game') return gameEl; return { addEventListener() {}, textContent: '' }; },
  addEventListener() {},
};
const files = ['gfx.js', 'sfx.js', 'docs.js', 'data.js', 'booth.js', 'screens.js', 'main.js'];
const code = files.map((f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8')).join('\n;\n');
const sandbox = {
  window: { innerWidth: 1280, innerHeight: 720, addEventListener() {}, removeEventListener() {}, AudioContext: undefined },
  document: documentObj, navigator: { userAgent: 'node' },
  localStorage: { getItem: (k) => (k === 'wangba-clear' ? '1' : null), setItem() {}, removeItem() {} },
  screen: { orientation: null }, console,
  Math, JSON, Object, Array, String, Number, Boolean, Date, RegExp, Set, Map, Promise,
  parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval, clearInterval,
  Error, TypeError, Uint8ClampedArray,
  requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
  performance: { now: () => Date.now() },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'game.js' });
vm.runInContext('boot()', sandbox, { filename: 'boot.js' });
let simT = Date.now() / 1000;
function frames(n, dt = 1 / 30) {
  for (let i = 0; i < n; i++) {
    simT += dt;
    const cb = rafCb; rafCb = null;
    if (!cb) break;
    try { cb(simT * 1000); } catch (e) { console.error(`FRAME FAIL @${g('scene')}:`, e.stack); process.exit(1); }
  }
}
const g = (name) => vm.runInContext(name, sandbox);
const call = (stmt) => vm.runInContext(stmt, sandbox, { filename: 'step.js' });
function click(x, y) {
  call(`onDown({ clientX:${x}, clientY:${y}, pointerId:1, pointerType:'mouse', preventDefault(){} })`);
  call(`onUp({ clientX:${x}, clientY:${y} })`);
  frames(3);
}

frames(5);
call("go('title')"); frames(100); // t >= 1.6
console.log('INF button visible:', g('getClear()'));
click(150, 346); // 无限班表
console.log('after INF click: scene =', g('scene'), '| endless =', g('S.endless'), '| day =', g('S.day'));
if (g('scene') !== 'daycard' || !g('S.endless') || g('S.day') !== 7) { console.error('INF ENTRY FAIL'); process.exit(1); }
frames(140); // daycard → news
click(320, 180); // 上班
frames(10);
console.log('day7 queue:', g('B.queue.length'), '| has event:', g('B.queue.some(q=>q.type)'));

// 完整打烊机器人（同 smoke 的流程：拖全部证件 → 盖主证件 → 一键归还）
let iter = 0;
while (g('scene') === 'booth' && iter++ < 30000) {
  const ev = g('B.event && B.event.type');
  if (ev === 'rush') { click(320, 244); frames(80); continue; }
  if (ev === 'fence') { frames(60); continue; }
  const ent = g('B.ent && B.ent.phase');
  if (!ent) { click(16, 296); frames(90); continue; }
  if (g('B.ent.phase') !== 'here' || !g('B.ent.handed')) { frames(30); continue; }
  const smallDocs = g(`(function(){ return B.docs.filter(d=>d.owner==='ent' && !d.big).map(d=>d.key); })()`);
  if (smallDocs && smallDocs.length > 0) {
    const prim = g('B.ent.spec.primary');
    const target = smallDocs.filter((k) => k !== prim)[0] || prim;
    const slot = g(`B.docs.filter(d=>d.owner==='ent' && d.big).length`);
    const pos = target === prim ? [450, 180] : [[255, 150], [255, 235]][slot] || [255, 150];
    const b = g(`(function(){ const d=B.docs.find(d=>d.owner==='ent' && !d.big && d.key===${JSON.stringify(target)}); return d ? [d.x+9, d.y+6] : null; })()`);
    call(`(function(){ const d=B.docs.find(d=>d.owner==='ent' && !d.big && d.key===${JSON.stringify(target)}); dragStart(d, ${b[0]}, ${b[1]}); })()`);
    call(`dragMove(${pos[0]}, ${pos[1]})`); call(`dragEnd(${pos[0]}, ${pos[1]})`);
    frames(6);
    continue;
  }
  const decided = g(`(function(){ const e=B.ent; const p=e.docs.find(d=>d.key===e.spec.primary); return p ? (p.marks.length?p.marks[0].kind:null) : null; })()`);
  if (!decided) {
    call(`setTray(true)`); frames(12);
    const ok0 = g('B.ent.spec.ok[0]');
    if (ok0 === 'approve') click(516, 224); else click(596, 224);
    frames(10);
    continue;
  }
  const big = g(`(function(){ const ds=B.docs.filter(d=>d.owner==='ent' && d.big); return ds.length ? [ds[0].x+40, ds[0].y+30] : null; })()`);
  if (big) {
    call(`(function(){ const ds=B.docs.filter(d=>d.owner==='ent' && d.big); dragStart(ds[0], ${big[0]}, ${big[1]}); })()`);
    call(`dragMove(120, 200)`); call(`dragEnd(120, 200)`);
    frames(20);
    continue;
  }
  frames(40);
}
frames(200);
console.log('after day7: scene =', g('scene'));
if (g('scene') !== 'summary') { console.error('expected summary after endless day'); process.exit(1); }
frames(30);
click(525, 331); frames(10);
console.log('after continue: scene =', g('scene'), '| day =', g('S.day'));
if (g('scene') !== 'daycard' || g('S.day') !== 8) { console.error('ENDLESS CONTINUE FAIL'); process.exit(1); }
console.log('ENDLESS CHECK PASS');

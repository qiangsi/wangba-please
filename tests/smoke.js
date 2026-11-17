'use strict';
// 回归冒烟测试：boot → 新手引导 → 六天通关 → 结局。无依赖，node tests/smoke.js 直接跑。
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

function makeCtx() {
  const grad = { addColorStop() {} };
  return {
    canvas: { width: 640, height: 360 },
    imageSmoothingEnabled: false, fillStyle: '', strokeStyle: '', lineWidth: 1,
    font: '', textBaseline: 'alphabetic', globalCompositeOperation: 'source-over',
    globalAlpha: 1, filter: 'none',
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
  return {
    width: w, height: h, style: {},
    addEventListener() {}, removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: w, height: h }; },
    getContext() { this._ctx = this._ctx || makeCtx(); return this._ctx; },
  };
}
let rafCb = null;
const raf = (cb) => { rafCb = cb; return 1; };
const gameEl = makeCanvasEl(640, 360);
const windowObj = {
  innerWidth: 1280, innerHeight: 720,
  addEventListener() {}, removeEventListener() {},
  AudioContext: undefined, webkitAudioContext: undefined,
};
const documentObj = {
  createElement(tag) { if (tag === 'canvas') return makeCanvasEl(300, 150); return { style: {}, addEventListener() {} }; },
  getElementById(id) { if (id === 'game') return gameEl; return { addEventListener() {}, textContent: '' }; },
  addEventListener() {},
};

const files = ['gfx.js', 'sfx.js', 'docs.js', 'data.js', 'booth.js', 'screens.js', 'main.js'];
const code = files.map((f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8')).join('\n;\n');
const vm = require('vm');
const sandbox = {
  window: windowObj, document: documentObj, navigator: { userAgent: 'node' },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  screen: { orientation: null }, console,
  Math, JSON, Object, Array, String, Number, Boolean, Date, RegExp, Set, Map, Promise,
  parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval, clearInterval,
  Error, TypeError, Uint8ClampedArray,
  requestAnimationFrame: raf,
  performance: { now: () => Date.now() },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
try { vm.runInContext(code, sandbox, { filename: 'game.js' }); } catch (e) { console.error('LOAD FAIL:', e.stack); process.exit(1); }
try { vm.runInContext('boot()', sandbox, { filename: 'boot.js' }); } catch (e) { console.error('BOOT FAIL:', e.stack); process.exit(1); }

let simT = performance.now() / 1000;
function frames(n, dt = 1 / 30) {
  for (let i = 0; i < n; i++) {
    simT += dt;
    const cb = rafCb; rafCb = null;
    if (!cb) break;
    try { cb(simT * 1000); } catch (e) { console.error(`FRAME FAIL @${g('scene')}:`, e.stack); process.exit(1); }
  }
}
const g = (name) => vm.runInContext(name, sandbox);
const call = (stmt) => {
  try { return vm.runInContext(stmt, sandbox, { filename: 'step.js' }); }
  catch (e) {
    console.error('CALL FAIL:', stmt.slice(0, 100));
    try {
      console.error('idx:', g('B.idx'), 'len:', g('B.queue.length'), 'ent:', g('JSON.stringify(B.ent && { ph: B.ent.phase, p: B.ent.spec.person })'), 'scene:', g('scene'));
    } catch (e2) {}
    throw e;
  }
};
function click(x, y) {
  call(`onDown({ clientX:${x}, clientY:${y}, pointerId:1, pointerType:'mouse', preventDefault(){} })`);
  call(`onUp({ clientX:${x}, clientY:${y} })`);
  frames(3);
}

frames(5);
call("go('intro')"); frames(3);
call("go('title')"); frames(3);
call("newGame(); go('daycard')"); frames(3);
call("go('news')"); frames(3);
call("go('booth')"); frames(3);

// —— 新手引导 ——
console.log('tut step0:', g('S.tut.tutStep || 0'), g('tutStep().id'));
click(384, 187); // 开始引导
console.log('tut step1:', g('S.tut.tutStep'), g('tutStep().id'));
click(16, 296); frames(90); // 叫号
console.log('tut after call:', g('S.tut.tutStep'), g('tutStep().id'), '| handed:', g('B.ent && B.ent.handed'));

function playDay(tag) {
  let iter = 0;
  while (g('scene') === 'booth' && iter++ < 30000) {
    if (g('S.day') === 1 && g('S.tut.tutStep') === 8 && !g('S.tut.tutDone')) { click(384, 190); }
    const ev = g('B.event && B.event.type');
    if (ev === 'rush') { click(320, 244); frames(80); continue; }
    if (ev === 'fence') { frames(60); continue; }
    const ent = g('B.ent && B.ent.phase');
    if (!ent) {
      if (g('B.idx') >= g('B.queue.length')) { frames(30); continue; }
      click(16, 296);
      frames(90);
      continue;
    }
    if (g('B.ent.phase') !== 'here') { frames(30); continue; }
    if (!g('B.ent.handed')) { frames(30); continue; }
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
      if (!g('S.tut.rules')) { click(546, 336); frames(5); }
      call(`setTray(true)`); frames(12);
      const ok0 = g('B.ent.spec.ok[0]');
      if (ok0 === 'approve') click(516, 224); else click(596, 224);
      frames(10);
      continue;
    }
    const big = g(`(function(){ const e=B.ent; const prim=e.spec.primary; const ds=B.docs.filter(d=>d.owner==='ent' && d.big); ds.sort((a,b)=>(a.key===prim?-1:0)-(b.key===prim?-1:0)); return ds.length ? [ds[0].x+40, ds[0].y+30] : null; })()`);
    if (big) {
      call(`(function(){ const e=B.ent; const prim=e.spec.primary; const ds=B.docs.filter(d=>d.owner==='ent' && d.big); ds.sort((a,b)=>(a.key===prim?-1:0)-(b.key===prim?-1:0)); dragStart(ds[0], ${big[0]}, ${big[1]}); })()`);
      call(`dragMove(120, 200)`); call(`dragEnd(120, 200)`);
      frames(20);
      continue;
    }
    frames(40);
  }
  if (iter >= 30000) { console.error(`LOOP LIMIT @${tag}`); process.exit(1); }
}

playDay('day1-tutorial');
console.log('tut:', g('S.tut.tutStep'), g('tutStep() && tutStep().id'), '| done:', g('S.tut.tutDone'));

frames(200);
if (g('scene') !== 'summary') { console.error('expected summary, got:', g('scene')); process.exit(1); }
frames(30);
click(525, 331);
frames(10);
console.log('day1 -> scene:', g('scene'), 'day:', g('S.day'), 'savings:', g('S.savings'));

for (let d = 2; d <= 6; d++) {
  if (g('scene') === 'daycard') frames(140);
  if (g('scene') === 'news') { frames(30); click(320, 180); }
  if (g('scene') === 'booth') playDay(`day${d}`);
  frames(200);
  if (g('scene') === 'summary') { frames(30); click(525, 331); frames(10); }
  console.log(`day ${d} -> scene: ${g('scene')}, day: ${g('S.day')}, savings: ${g('S.savings')}`);
  if (['over', 'end', 'canceled'].includes(g('scene'))) break;
}
frames(160);
if (g('scene') === 'canceled') { frames(30); click(320, 180); }
frames(160);
if (g('scene') === 'end') { click(320, 327); frames(20); }
console.log('FINAL scene:', g('scene'));
console.log('SMOKE TEST PASS');

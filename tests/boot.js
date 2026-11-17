'use strict';
// 轻量启动检查：加载 + 进检查台 + 若干帧，无报错即通过。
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
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  screen: { orientation: null }, console,
  Math, JSON, Object, Array, String, Number, Boolean, Date, RegExp, Set, Map, Promise,
  parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval, clearInterval,
  Error, TypeError, Uint8ClampedArray,
  requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
  performance: { now: () => Date.now() },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
try { vm.runInContext(code, sandbox, { filename: 'game.js' }); } catch (e) { console.error('LOAD FAIL:', e.message); process.exit(1); }
try { vm.runInContext('boot()', sandbox, { filename: 'boot.js' }); } catch (e) { console.error('BOOT FAIL:', e.message); process.exit(1); }
let simT = Date.now() / 1000;
function frames(n) {
  for (let i = 0; i < n; i++) {
    simT += 1 / 30;
    const cb = rafCb; rafCb = null;
    if (!cb) break;
    cb(simT * 1000);
  }
}
frames(5);
vm.runInContext("newGame(); go('daycard')", sandbox); frames(3);
vm.runInContext("go('news')", sandbox); frames(3);
vm.runInContext("go('booth')", sandbox); frames(120);
const err = vm.runInContext('GERROR', sandbox);
console.log('scene:', vm.runInContext('scene', sandbox), '| runtime error:', err || 'none');
if (err) process.exit(1);
console.log('BOOT CHECK PASS');

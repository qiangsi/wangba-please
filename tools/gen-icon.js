'use strict';
// 生成 PWA 图标（icons/icon-192.png / icon-512.png）：霓虹十字像素图，零依赖。
// 用法：node tools/gen-icon.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ———— PNG 编码 ————
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const head = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head, data])), 0);
  return Buffer.concat([len, head, data, crc]);
}
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // color type RGBA
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // filter: none
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ———— 图案：16×16 像素网格，霓虹十字 ————
// . 空  B 深底  N 霓虹  L 高亮  D 霓虹暗边
const PAT = [
  'BBBBBBBBBBBBBBBB',
  'BBBBBBBBBBBBBBBB',
  'BBBBBBDNDBBBBBBB',
  'BBBBBBDNDBBBBBBB',
  'BBBBBBDNDBBBBBBB',
  'BBBBBBDNDBBBBBBB',
  'BBDDDLLLLLLLDBBB',
  'BDDNNNLLLLNNNDDB',
  'BDDNNNNNNNNNNDBB',
  'BBDDDLLLLLLLDBBB',
  'BBBBBBDNDBBBBBBB',
  'BBBBBBDNDBBBBBBB',
  'BBBBBBDNDBBBBBBB',
  'BBBBBBDNDBBBBBBB',
  'BBBBBBBBBBBBBBBB',
  'BBBBBBBBBBBBBBBB',
];
const PAL = {
  B: [22, 18, 18, 255],
  N: [80, 168, 180, 255],
  L: [127, 212, 222, 255],
  D: [36, 92, 102, 255],
};

function render(size) {
  const k = size / 16;
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = PAL[PAT[Math.min(15, Math.floor(y / k))][Math.min(15, Math.floor(x / k))] || 'B'];
      const o = (y * size + x) * 4;
      rgba[o] = c[0]; rgba[o + 1] = c[1]; rgba[o + 2] = c[2]; rgba[o + 3] = c[3];
    }
  }
  return encodePNG(size, size, rgba);
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });
for (const size of [192, 512]) {
  const file = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(file, render(size));
  console.log('wrote', file, fs.statSync(file).size, 'bytes');
}

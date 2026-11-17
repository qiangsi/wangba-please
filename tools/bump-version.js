// 部署前用 commit hash 重写 index.html 的资源版本号（?v=），强制浏览器拿新文件。
// 用法：node tools/bump-version.js <sha>
'use strict';
const fs = require('fs');
const sha = (process.argv[2] || process.env.GITHUB_SHA || '').slice(0, 7) || 'dev';
let html = fs.readFileSync('index.html', 'utf8');
const n = (html.match(/\?v=[^"]+/g) || []).length;
html = html.replace(/\?v=[^"]+/g, `?v=${sha}`);
fs.writeFileSync('index.html', html);
console.log(`bumped ${n} asset versions -> ?v=${sha}`);

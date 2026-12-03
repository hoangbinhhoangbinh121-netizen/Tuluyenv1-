'use strict';
// Kiểm tra bản cài có thiếu file không: mọi require('./…') trong src/ và index.js phải trỏ tới file thật. Chạy: node scripts/check_files.js
const fs = require('node:fs'); const path = require('node:path');
const root = path.join(__dirname, '..'); const bad = []; let n = 0;
const has = (t) => ['', '.js', '.json', '/index.js'].some((e) => { try { return fs.statSync(t + e).isFile(); } catch (_) { return false; } });
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    if (['node_modules', '.git', 'assets', 'scripts', 'data'].includes(f) && d === root) { if (f !== 'data') continue; }
    const p = path.join(d, f); const st = fs.statSync(p);
    if (st.isDirectory()) { if (!['node_modules', '.git', 'assets'].includes(f)) walk(p); continue; }
    if (!f.endsWith('.js')) continue; n += 1;
    for (const m of fs.readFileSync(p, 'utf8').matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g)) if (!has(path.resolve(path.dirname(p), m[1]))) bad.push(`${path.relative(root, p)}  →  ${m[1]}`);
  }
})(root);
if (bad.length) { console.log(`❌ THIẾU ${bad.length} file (đã quét ${n} file .js):\n${bad.join('\n')}\n→ Giải nén lại đầy đủ bản zip mới nhất đè lên thư mục bot rồi git add -A, commit, push.`); process.exit(1); }
console.log(`✅ Đủ file (đã quét ${n} file .js).`);

// 앱에 넣을 웹 파일만 www 폴더로 복사합니다.
const fs = require('fs');
const path = require('path');

const out = path.join(__dirname, '..', 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const f of ['index.html', 'style.css', 'tailwind.css', 'game.js']) {
  const src = path.join(__dirname, '..', f);
  if (!fs.existsSync(src)) { console.error('missing: ' + f); process.exit(1); }
  fs.copyFileSync(src, path.join(out, f));
}
fs.cpSync(path.join(__dirname, '..', 'sounds'), path.join(out, 'sounds'), { recursive: true });
console.log('www ready:', fs.readdirSync(out).join(', '));

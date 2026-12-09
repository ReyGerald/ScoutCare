// Prepares clean standalone web bundle inside www/ for Capacitor Android APK
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'www');

const copyRecursive = (src, dest) => {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
};

if (fs.existsSync(outDir)) {
  fs.rmSync(outDir, { recursive: true, force: true });
}
fs.mkdirSync(outDir, { recursive: true });

for (const file of ['index.html', 'styles.css', 'manifest.json', 'sw.js']) {
  copyRecursive(path.join(root, file), path.join(outDir, file));
}
for (const dir of ['assets', 'js']) {
  copyRecursive(path.join(root, dir), path.join(outDir, dir));
}

console.log('Prepared clean Capacitor web bundle at:', outDir);

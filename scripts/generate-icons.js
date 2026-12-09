// Generates crisp 192x192, 512x512 PWA PNGs + 1024x1024 / 2732x2732 Capacitor Android assets from assets/icon.svg
const fs = require('fs');
const path = require('path');

function loadSharp() {
  const candidates = [
    'sharp',
    path.resolve(__dirname, '../node_modules/@capacitor/assets/node_modules/sharp'),
    path.resolve(__dirname, '../node_modules/sharp')
  ];
  for (const id of candidates) {
    try {
      return require(id);
    } catch (_) {}
  }
  throw new Error('Could not resolve sharp. Run npm install first.');
}

async function main() {
  const sharp = loadSharp();
  const root = path.resolve(__dirname, '..');
  const svgPath = path.join(root, 'assets', 'icon.svg');
  const svgBuf = fs.readFileSync(svgPath);

  const resDir = path.join(root, 'resources');
  fs.mkdirSync(resDir, { recursive: true });

  // Fix & sharpen PWA icons (192x192 + true 512x512)
  await sharp(svgBuf, { density: 300 }).resize(192, 192).png().toFile(path.join(root, 'assets', 'icon-192.png'));
  await sharp(svgBuf, { density: 384 }).resize(512, 512).png().toFile(path.join(root, 'assets', 'icon-512.png'));

  // Capacitor @capacitor/assets inputs (Android 14 Adaptive Icons & Splash)
  await sharp(svgBuf, { density: 600 }).resize(1024, 1024).png().toFile(path.join(resDir, 'icon-only.png'));

  // Foreground scaled nicely inside adaptive icon safe zone (68% centered over #0D3B2E)
  const fgInner = await sharp(svgBuf, { density: 500 }).resize(680, 680).png().toBuffer();
  await sharp({
    create: { width: 1024, height: 1024, channels: 4, background: { r: 13, g: 59, b: 46, alpha: 0 } }
  })
    .composite([{ input: fgInner, gravity: 'center' }])
    .png()
    .toFile(path.join(resDir, 'icon-foreground.png'));

  await sharp({
    create: { width: 1024, height: 1024, channels: 4, background: { r: 13, g: 59, b: 46, alpha: 1 } }
  })
    .png()
    .toFile(path.join(resDir, 'icon-background.png'));

  // Splash (2732x2732 dark forest green with centered 512px shield)
  const splashLogo = await sharp(svgBuf, { density: 384 }).resize(512, 512).png().toBuffer();
  await sharp({
    create: { width: 2732, height: 2732, channels: 4, background: { r: 13, g: 59, b: 46, alpha: 1 } }
  })
    .composite([{ input: splashLogo, gravity: 'center' }])
    .png()
    .toFile(path.join(resDir, 'splash.png'));

  fs.copyFileSync(path.join(resDir, 'splash.png'), path.join(resDir, 'splash-dark.png'));
  console.log('Generated true 192x192, 512x512, and 1024x1024/2732x2732 Android adaptive icon & splash assets!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

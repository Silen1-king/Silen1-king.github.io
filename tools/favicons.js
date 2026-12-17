'use strict';

// Draws the site icons: S1 in Big Shoulders Display on the deep-space
// background, the S in starlight white and the 1 in champagne. The larger
// sizes also get the star rule with ✦ under the letters.
//
//   node tools/favicons.js
//
// Writes source/images/favicon-16.png, favicon-32.png, apple-touch-icon.png
// (180) and icon-512.png. Needs Playwright with Chromium.

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');
const font = pathToFileURL(path.join(ROOT, 'source', 'fonts', 'big-shoulders-display.woff2')).href;

const page = size => {
  const big = size >= 64;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "Big Shoulders Display"; src: url("${font}") format("woff2"); font-weight: 100 900; }
* { margin: 0; }
html, body { width: ${size}px; height: ${size}px; overflow: hidden; background: transparent; }
.tile { position: absolute; inset: 0; border-radius: ${big ? size * 0.22 : size * 0.18}px; background: #07090e;
  box-shadow: inset 0 0 0 ${Math.max(1, size / 64)}px rgba(236,239,244,${big ? .1 : .14}); }
.mark { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  font: 800 ${size * (big ? 0.5 : 0.74)}px/1 "Big Shoulders Display", sans-serif; letter-spacing: ${big ? size * 0.01 : 0}px;
  ${big ? `padding-bottom: ${size * 0.1}px;` : `padding-top: ${size * 0.04}px;`} }
.s { color: #eceff4; } .one { color: #d6c7a9; }
canvas { position: absolute; inset: 0; }
</style></head><body><div class="tile"></div><div class="mark"><span class="s">S</span><span class="one">1</span></div>
<canvas width="${size}" height="${size}"></canvas>
<script>
document.fonts.load('800 40px "Big Shoulders Display"').then(() => {
  if (${big}) {
    const g = document.querySelector('canvas').getContext('2d');
    const S = ${size}, y = Math.round(S * 0.76) + 0.5, mid = S / 2, x0 = S * 0.16, x1 = S * 0.84, gap = S * 0.06;
    const line = g.createLinearGradient(x0, 0, x1, 0);
    line.addColorStop(0, 'rgba(255,255,255,0)'); line.addColorStop(0.2, 'rgba(255,255,255,.22)');
    line.addColorStop(0.8, 'rgba(255,255,255,.22)'); line.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = line;
    const h = Math.max(1, S / 180);
    g.fillRect(x0, y - h / 2, mid - gap - x0, h);
    g.fillRect(mid + gap, y - h / 2, x1 - mid - gap, h);
    const r = S * 0.035;
    g.fillStyle = 'rgba(214,199,169,.9)';
    g.beginPath();
    g.moveTo(mid, y - r); g.quadraticCurveTo(mid, y, mid + r, y);
    g.quadraticCurveTo(mid, y, mid, y + r); g.quadraticCurveTo(mid, y, mid - r, y);
    g.quadraticCurveTo(mid, y, mid, y - r); g.fill();
  }
  document.body.dataset.ready = '1';
});
</script></body></html>`;
};

(async () => {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const scratch = path.join(ROOT, 'source', 'images', '.icon.html');
  for (const [size, name] of [[16, 'favicon-16.png'], [32, 'favicon-32.png'], [180, 'apple-touch-icon.png'], [512, 'icon-512.png']]) {
    const p = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    fs.writeFileSync(scratch, page(size));
    await p.goto(pathToFileURL(scratch).href);
    await p.waitForSelector('body[data-ready]');
    await p.screenshot({ path: path.join(ROOT, 'source', 'images', name), omitBackground: true });
    await p.close();
    console.log(`source/images/${name}`);
  }
  fs.rmSync(scratch, { force: true });
  await browser.close();
})();

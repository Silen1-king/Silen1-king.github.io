'use strict';

// Draws each post's share card (1200x630) into source/images/og/, the
// picture chat apps and social sites show when the post's link is shared:
// the title on a field of stars, the star rule under it, the Earth rising
// behind the rule (tools/og-sky.js), as on the home page.
// Run it after writing or retitling a post, then commit the cards:
//
//   node tools/og-cards.js            cards for posts that don't have one
//   node tools/og-cards.js --all      redraw every card
//   node tools/og-cards.js --site     redraw the site card (images/og-card.png)
//
// Needs Playwright with Chromium (not a dependency of the site; the site
// build only uses the PNGs). The title font is Noto Serif SC: point
// OG_FONT_CSS at a stylesheet for it (for example @fontsource/noto-serif-sc's
// 900.css), otherwise the system's serif is used.

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const Hexo = require('hexo');
const cardName = require('./og-name');
const SKY = require('./og-sky');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'source', 'images', 'og');
const asset = file => pathToFileURL(path.join(ROOT, 'source', file)).href;

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function card(post) {
  const category = post.categories.map(c => c.name)[0] || 'NOTE';
  const tags = post.tags.slice(0, 3).map(t => `# ${escape(t.name)}`).join('   ');
  // Lines break between words, as on the site (scripts/signal-typeset.js).
  // Closing punctuation stays with the word before it, opening punctuation
  // with the word after, so no line starts with ： or ends with 《.
  const words = [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(post.title)].map(part => part.segment);
  const title = words.map(escape).reduce((out, word, i) => {
    if (!i) return word;
    const glue = /^[：:，,、。；;！!？?）)\]》」』】]/.test(word) || /[（(\[《「『【]$/.test(words[i - 1]);
    return out + (glue ? '' : '<wbr>') + word;
  }, '');
  const description = escape(post.description || '');
  const long = [...post.title].length > 18;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
${process.env.OG_FONT_CSS ? `<link rel="stylesheet" href="${pathToFileURL(path.resolve(process.env.OG_FONT_CSS)).href}">` : ''}
<style>
@font-face { font-family: "Big Shoulders Display"; src: url("${asset('fonts/big-shoulders-display.woff2')}") format("woff2"); font-weight: 100 900; }
@font-face { font-family: "JetBrains Mono"; src: url("${asset('fonts/jetbrains-mono.woff2')}") format("woff2"); }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; overflow: hidden; background: #07090e; }
body { position: relative; color: #eceff4; font-family: "Noto Serif SC", "Noto Serif CJK SC", serif; }
.glow { position: absolute; inset: 0; background: radial-gradient(60% 60% at 84% 78%, rgba(148,163,184,.07) 0%, rgba(7,9,14,0) 70%); }
canvas { position: absolute; inset: 0; }
.meta { position: absolute; top: 76px; left: 76px; display: flex; gap: 18px; font: 500 19px "JetBrains Mono", monospace; letter-spacing: .16em; color: #7d8696; }
.meta b { color: #d6c7a9; font-weight: 500; }
.text { position: absolute; top: 134px; left: 76px; width: 780px; }
h1 { font-weight: 900; font-size: ${long ? 56 : 68}px; line-height: 1.24; letter-spacing: .01em; word-break: keep-all; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
p { margin-top: 22px; font: 22px/1.6 "PingFang SC", "Noto Sans CJK SC", "WenQuanYi Zen Hei", sans-serif; color: #98a1b0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tags { position: absolute; left: 76px; bottom: 66px; font: 19px "JetBrains Mono", monospace; letter-spacing: .04em; color: #7d8696; }
.brand { position: absolute; right: 76px; bottom: 60px; display: flex; align-items: baseline; gap: 16px; }
.brand strong { font: 800 32px/1 "Big Shoulders Display", sans-serif; letter-spacing: .14em; color: #eceff4; }
.brand span { font: 17px "JetBrains Mono", monospace; letter-spacing: .1em; color: #94a3b8; }
</style></head><body>
<div class="glow"></div>
<canvas class="sky" width="1200" height="630"></canvas>
<div class="meta"><b>${escape(category.toUpperCase())}</b><span>${post.date.format('YYYY.MM.DD')}</span></div>
<div class="text"><h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</div>
<div class="tags">${tags}</div>
<div class="brand"><strong>SILEN1</strong><span>silen1.com</span></div>
<script src="${asset('js/signal-earth-land.js')}"></script>
<script>${SKY}
sky({ rule: [76, 1124, 486], earth: [1000, 150], markAt: 1000, mark: 'star' });</script>
</body></html>`;
}

// The site's own card, for the home page and every page without a post card:
// the home hero, the Earth rising behind the rule, two watchers and a heart.
function siteCard() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "Cormorant Garamond"; font-style: italic; src: url("${asset('fonts/cormorant-garamond-italic.woff2')}") format("woff2"); }
@font-face { font-family: "JetBrains Mono"; src: url("${asset('fonts/jetbrains-mono.woff2')}") format("woff2"); }
* { margin: 0; }
html, body { width: 1200px; height: 630px; overflow: hidden; background: #07090e; }
.glow { position: absolute; inset: 0; background: radial-gradient(50% 55% at 50% 40%, rgba(148,163,184,.07) 0%, rgba(7,9,14,0) 70%); }
canvas { position: absolute; inset: 0; }
.poem { position: absolute; top: 398px; width: 100%; text-align: center; font: italic 62px "Cormorant Garamond", serif; color: #eceff4; }
.poem span { color: #d6c7a9; }
.url { position: absolute; top: 500px; width: 100%; text-align: center; font: 18px "JetBrains Mono", monospace; letter-spacing: .14em; color: #94a3b8; }
</style></head><body>
<div class="glow"></div>
<canvas class="sky" width="1200" height="630"></canvas>
<div class="poem">Signal, <span>out of noise.</span></div>
<div class="url">silen1.com</div>
<script src="${asset('js/signal-earth-land.js')}"></script>
<script>${SKY}
document.fonts.ready.then(() => sky({ rule: [150, 1050, 344], earth: [600, 240], mark: 'heart', watchers: true }));</script>
</body></html>`;
}

(async () => {
  const all = process.argv.includes('--all');
  if (process.argv.includes('--site')) {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const scratch = path.join(ROOT, 'source', 'images', '.card.html');
    fs.writeFileSync(scratch, siteCard());
    await page.goto(pathToFileURL(scratch).href);
    await page.waitForSelector('body[data-ready]');
    await page.screenshot({ path: path.join(ROOT, 'source', 'images', 'og-card.png') });
    fs.rmSync(scratch, { force: true });
    await browser.close();
    console.log('source/images/og-card.png');
    return;
  }
  const hexo = new Hexo(ROOT, { silent: true });
  await hexo.init();
  await hexo.load();
  const posts = hexo.locals.get('posts').toArray();

  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  fs.mkdirSync(OUT, { recursive: true });
  const scratch = path.join(OUT, '.card.html');
  for (const post of posts) {
    const file = path.join(OUT, cardName(post.path));
    if (!all && fs.existsSync(file)) continue;
    fs.writeFileSync(scratch, card(post));
    await page.goto(pathToFileURL(scratch).href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForSelector('body[data-ready]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: file });
    console.log(`${path.relative(ROOT, file)}  ${post.title}`);
  }
  fs.rmSync(scratch, { force: true });
  await browser.close();
  await hexo.exit();
})();

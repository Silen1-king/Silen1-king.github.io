'use strict';

/**
 * 画室 /gallery/: Silen1's own paintings, entered from 星槎
 * (source/_data/wander.yml). Data in source/_data/gallery.yml, images in
 * source/images/gallery/.
 *
 * One idea: a painting room at night. The strokes of every painting, black or
 * coloured, become the same light on the night sky, champagne to starlight to
 * silver, and the paper is gone (<id>-light.webp, tools/gallery-light.py).
 * Turn the lamp on (a checkbox, no script) or point at one and it is the
 * painting on its paper, untouched.
 *
 *   /gallery/        every painting by year, newest first, in rows of equal
 *                    height; then 藏室, paintings by others.
 *   /gallery/<id>/   one painting, lamp on, its label beside it, and the
 *                    whole wall in miniature to walk along.
 *
 * Only the year is shown, never the full date (the author's rule). Other
 * people's paintings are never turned into light, and show an image only when the
 * rights allow it (`rights` in the yml).
 *
 * Old addresses of the standalone gallery site (work.html?id=…,
 * collection.html) are kept as small redirect pages.
 */

const fs = require('node:fs');
const path = require('node:path');

const GALLERY = {
  title: '画室',
  subtitle: 'ink & line',
  description: '一些在课后画下的画。夜里看是星光，开了灯是墨。'
};

const SHOWN_RIGHTS = new Set(['preview', 'public-domain', 'cc0', 'cc-by', 'permission']);

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function dateOf(value) {
  if (value instanceof Date) return value;
  if (value && typeof value.toDate === 'function') return value.toDate();
  return new Date(String(value || ''));
}

function yearOf(value) {
  const date = dateOf(value);
  return Number.isNaN(date.getTime()) ? '' : String(date.getUTCFullYear());
}

function collect(data) {
  const raw = data && Array.isArray(data.works) ? data.works : [];
  const seen = new Set();
  return raw.map((work, index) => {
    if (!work || !work.id || !work.title) throw new Error(`gallery.yml 第 ${index + 1} 幅画需要 id 和 title`);
    const id = String(work.id).trim();
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`gallery.yml 的 id 只能用小写字母、数字和 -：${id}`);
    if (seen.has(id)) throw new Error(`gallery.yml 里有两幅画的 id 都是 ${id}`);
    if (!(work.width > 0 && work.height > 0)) throw new Error(`gallery.yml 的 ${id} 需要 width 和 height`);
    if (!fs.existsSync(path.join(hexo.source_dir, 'images', 'gallery', `${id}-light.webp`))) throw new Error(`画室缺 ${id}-light.webp，先运行 python3 tools/gallery-light.py ${id}`);
    seen.add(id);
    return Object.assign({}, work, { id, time: dateOf(work.date).getTime() || 0, order: index });
  // Newest first; the same day keeps the later entry first.
  }).sort((a, b) => b.time - a.time || b.order - a.order);
}

const ratio = work => (work.width / work.height).toFixed(4);

// The painting twice over: as light, and on its paper above it.
function picture(work, urlFor, { full = false, eager = false } = {}) {
  const src = escapeHtml(urlFor(`images/gallery/${work.id}${full ? '' : '-thumb'}.webp`));
  const light = escapeHtml(urlFor(`images/gallery/${work.id}-light.webp`));
  const size = `width="${work.width}" height="${work.height}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"`;
  return `<span class="ink"><img class="ink-light" src="${light}" alt="" aria-hidden="true" data-post-image-enhanced="true" ${size}><img class="ink-paper" src="${src}" alt="${escapeHtml(`Silen1 的画《${work.title}》`)}" ${size}></span>`;
}

const LAMP = `<label class="lamp" for="lamp"><span class="lamp-off">开灯看原画</span><span class="lamp-on">关灯</span></label>`;
const lampInput = on => `<input class="lamp-input" id="lamp" type="checkbox" role="switch" aria-label="开灯看原画"${on ? ' checked' : ''}>`;

function renderCollection(entries, urlFor) {
  if (!entries.length) return '';
  const items = entries.map(entry => {
    const shown = SHOWN_RIGHTS.has(entry.rights);
    const facts = [entry.date, entry.medium, entry.size].filter(Boolean).map(escapeHtml).join('，');
    const image = shown
      ? `<a class="kept-pic" href="${escapeHtml(entry.url)}" rel="noopener"><img src="${escapeHtml(urlFor(`images/gallery/collection/${entry.id}.webp`))}" alt="${escapeHtml(`${entry.artist}《${entry.title}》`)}" loading="lazy" decoding="async"></a>`
      : '';
    return `<li class="kept">
      ${image}
      <div class="kept-text">
        ${entry.note ? `<p class="kept-note">${escapeHtml(entry.note)}</p>` : ''}
        <h3>${escapeHtml(entry.artist)}《${escapeHtml(entry.title)}》</h3>
        <p>${facts}</p>
        <p><a href="${escapeHtml(entry.url)}" rel="noopener">${escapeHtml(entry.holder || '原处')}<span aria-hidden="true"> ↗</span></a></p>
      </div>
    </li>`;
  }).join('');
  return `<section class="gallery-kept" id="collection" aria-labelledby="collection-head">
    <h2 id="collection-head">藏室<small lang="en">the collection</small></h2>
    <p class="gallery-kept-lede">一些我反复去看的画。它们属于各自的作者，这里只是记下名字和出处。</p>
    <ul>${items}</ul>
  </section>`;
}

function renderGallery(works, collection, urlFor) {
  if (!works.length) return '<p class="friends-empty">墙上还空着。</p>';
  const years = [...new Set(works.map(work => yearOf(work.date)))];
  let hung = 0;
  const walls = years.map((year, y) => `<section class="gallery-year" aria-label="${year} 年的画">
    <div class="gallery-year-head"><h2>${year}</h2>${y ? '' : LAMP}</div>
    <ol class="wall">${works.filter(work => yearOf(work.date) === year).map(work => `<li style="--ar:${ratio(work)}"><a class="hung" href="${escapeHtml(urlFor(`gallery/${work.id}/`))}">
        ${picture(work, urlFor, { eager: hung++ < 3 })}
        <span class="hung-title">${escapeHtml(work.title)}</span>
        ${work.title_en ? `<span class="hung-en" lang="en">${escapeHtml(work.title_en)}</span>` : ''}
      </a></li>`).join('')}</ol>
  </section>`).join('\n');
  return `<div class="gallery">
  ${lampInput(false)}
  ${walls}
  ${renderCollection(collection, urlFor)}
  <p class="gallery-colophon">画在 iPad 上，用 Apple Pencil。作品版权归 Silen1 所有，转载或使用请先通过抖音 Silen1 联系我。</p>
</div>`;
}

function renderWork(work, works, urlFor) {
  const facts = [yearOf(work.date), work.canvas].filter(Boolean).map(escapeHtml);
  const minis = works.map(other => {
    const name = escapeHtml(`《${other.title}》${other.title_en ? ` ${other.title_en}` : ''}`);
    return `<li style="--ar:${ratio(other)}"><a class="mini" href="${escapeHtml(urlFor(`gallery/${other.id}/`))}" title="${name}" aria-label="${name}"${other === work ? ' aria-current="page"' : ''}>${picture(other, urlFor)}</a></li>`;
  }).join('');
  return `<article class="painting" style="--ar:${ratio(work)}">
    ${lampInput(true)}
    <div class="painting-main">
      <figure class="painting-pic">${picture(work, urlFor, { full: true, eager: true })}</figure>
      <div class="painting-label">
        <h1>${escapeHtml(work.title)}</h1>
        ${work.title_en ? `<p class="painting-en" lang="en">${escapeHtml(work.title_en)}</p>` : ''}
        ${work.note ? `<p class="painting-note">${escapeHtml(work.note)}</p>` : ''}
        <p class="painting-facts">${facts.join('<br>')}</p>
        ${LAMP}
      </div>
    </div>
    <nav class="painting-wall" aria-label="其他画"><ol>${minis}</ol></nav>
    <p class="loan-back"><a href="${escapeHtml(urlFor('gallery/'))}"><span aria-hidden="true">← </span>回到画室</a></p>
  </article>`;
}

function page(path, data) {
  return { path, layout: 'page', data: Object.assign({ type: 'gallery', comments: false, toc: { enable: false } }, data) };
}

// A bare page that sends an old address on to its new one.
function redirect(path, target, script) {
  const body = script
    ? `<script>${script}</script>`
    : '';
  return {
    path,
    data: `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>画室</title>`
      + `${script ? '' : `<meta http-equiv="refresh" content="0; url=${target}">`}<link rel="canonical" href="${target}"></head>`
      + `<body>${body}<p><a href="${target}">画室搬到这里了</a></p></body></html>`
  };
}

hexo.extend.generator.register('gallery', function generateGallery(locals) {
  const root = String(hexo.config.root || '/').replace(/\/?$/, '/');
  const urlFor = path => root + String(path).replace(/^\//, '');
  const data = locals.data && locals.data.gallery;
  const works = collect(data);
  const collection = data && Array.isArray(data.collection) ? data.collection : [];
  const ids = JSON.stringify(Object.fromEntries(works.map(w => [w.id, 1])));
  return [
    page('gallery/index.html', Object.assign({}, GALLERY, { content: renderGallery(works, collection, urlFor) })),
    ...works.map(work => page(`gallery/${work.id}/index.html`, {
      title: work.title,
      subtitle: work.title_en || 'from the gallery',
      header: false,
      description: `Silen1 的画《${work.title}》${work.title_en ? `（${work.title_en}）` : ''}，${yearOf(work.date)}。`,
      content: renderWork(work, works, urlFor)
    })),
    redirect('gallery/work.html', urlFor('gallery/'),
      `var i=new URLSearchParams(location.search).get('id'),k=${ids};location.replace('${urlFor('gallery/')}'+(i&&k[i]?i+'/':''))`),
    redirect('gallery/collection.html', urlFor('gallery/#collection'))
  ];
});

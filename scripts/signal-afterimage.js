'use strict';

/**
 * 残影 /afterimage/: films, series, animation and documentaries Silen1 has
 * actually watched, entered from 星槎. Data in source/_data/afterimage.yml,
 * stills in source/images/afterimage/.
 *
 * One idea: an afterimage of the sky is a star trail. No posters (copyright);
 * each work is a long exposure of its own patch of sky, drawn by
 * source/js/signal-trails.js in the work's `palette`. The pole and the stars
 * come from the work's id, so its sky never changes.
 *
 *   /afterimage/        one work per row, last seen first; pointing at a row
 *                       keeps its shutter open a little longer
 *   /afterimage/<id>/   the sky across the whole window, the author's line
 *                       and note (left out when empty, never invented), then
 *                       the ticket stub or the still
 *
 * Old addresses of the standalone site (/afterimage/w/<id>/) are kept as
 * small redirect pages.
 */

const AFTERIMAGE = {
  title: '残影',
  subtitle: 'afterimage',
  description: '我看过的电影、剧集、动画与纪录片。不放海报，每一部是一片长曝光的星轨，颜色取自它本身。'
};

const TYPES = { film: '电影', series: '剧集', animation: '动画', documentary: '纪录片' };
const STILL_KIND = { ticket: '票根', frame: '定格' };

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function day(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getUTCFullYear()}.${String(date.getUTCMonth() + 1).padStart(2, '0')}.${String(date.getUTCDate()).padStart(2, '0')}`;
}

const HEX = /^#[0-9a-f]{6}$/i;

function collect(data) {
  const raw = data && Array.isArray(data.works) ? data.works : [];
  const seen = new Set();
  const works = raw.map((work, index) => {
    const at = `afterimage.yml 第 ${index + 1} 部`;
    if (!work || !work.id || !work.title) throw new Error(`${at}需要 id 和 title`);
    const id = String(work.id).trim();
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`${at}的 id 只能用小写字母、数字和 -：${id}`);
    if (seen.has(id)) throw new Error(`afterimage.yml 里有两部作品的 id 都是 ${id}`);
    if (!TYPES[work.type]) throw new Error(`${at}的 type 要是 ${Object.keys(TYPES).join(' / ')}`);
    const palette = Array.isArray(work.palette) ? work.palette.map(String) : [];
    if (palette.length !== 3 || !palette.every(c => HEX.test(c))) throw new Error(`${at}的 palette 要写三个 #rrggbb 颜色`);
    seen.add(id);
    const seenAt = work.seen ? new Date(work.seen instanceof Date ? work.seen : String(work.seen)).getTime() : 0;
    return Object.assign({}, work, { id, palette, order: index, sortKey: seenAt || Date.UTC(Number(work.year) || 1900, 0, 1) });
  });
  return works.sort((a, b) => b.sortKey - a.sortKey || a.order - b.order);
}

const SCRIPT = urlFor => `<script src="${escapeHtml(urlFor('js/signal-trails.js'))}" defer></script>`;

function sky(work, kind) {
  return `<canvas class="trails" data-trails="${kind}" data-id="${escapeHtml(work.id)}" data-colors="${work.palette.slice(0, 2).join(' ')}" aria-hidden="true"></canvas>`;
}

const credits = work => [work.year, work.meta].filter(Boolean).map(escapeHtml).join(' · ');

function renderList(works, urlFor) {
  if (!works.length) return '<p class="friends-empty">还没有留下残影。</p>';
  const rows = works.map(work => {
    const after = [work.seen && `看于 ${day(work.seen)}`, work.still && `附${STILL_KIND[work.still.kind] || '图'}`].filter(Boolean).map(escapeHtml).join(' · ');
    return `<li><a class="exposure" href="${escapeHtml(urlFor(`afterimage/${work.id}/`))}">
      ${sky(work, 'row')}
      <span class="exposure-kind">${TYPES[work.type]}</span>
      <span class="exposure-title">${escapeHtml(work.title)}</span>
      ${work.title_en ? `<span class="exposure-en" lang="en">${escapeHtml(work.title_en)}</span>` : ''}
      ${work.line ? `<span class="exposure-line">${escapeHtml(work.line)}</span>` : ''}
      <span class="exposure-meta">${credits(work)}${after ? `<br>${after}` : ''}</span>
    </a></li>`;
  }).join('');
  return `<div class="afterimage"><ol class="exposures">${rows}</ol></div>
${SCRIPT(urlFor)}`;
}

function renderStill(work, urlFor) {
  const s = work.still;
  if (!s || !s.src) return '';
  const caption = [s.caption, s.credit].filter(Boolean).map(escapeHtml).join('<br>');
  return `<figure class="keepsake">
      <img src="${escapeHtml(urlFor(`images/afterimage/${s.src}`))}" alt="${escapeHtml(s.alt || work.title)}" width="${s.width || ''}" height="${s.height || ''}" loading="lazy" decoding="async">
      ${caption ? `<figcaption>${caption}</figcaption>` : ''}
    </figure>`;
}

function renderWork(work, works, urlFor) {
  const i = works.indexOf(work);
  const still = work.still || {};
  const tall = still.height > still.width;
  const step = (w, text) => `<div class="post-nav-item">${w ? `<a href="${escapeHtml(urlFor(`afterimage/${w.id}/`))}">${text}<br>${escapeHtml(w.title)}</a>` : ''}</div>`;
  return `<article class="screening">
    ${sky(work, 'hero')}
    <header class="screening-head">
      <p class="screening-kind">${TYPES[work.type]}</p>
      <h1>${escapeHtml(work.title)}</h1>
      ${work.title_en ? `<p class="screening-en" lang="en">${escapeHtml(work.title_en)}</p>` : ''}
    </header>
    <div class="screening-body${tall ? ' is-tall' : ''}">
      ${renderStill(work, urlFor)}
      <div class="screening-text">
        ${work.line ? `<p class="screening-line">${escapeHtml(work.line)}</p>` : ''}
        ${work.note ? `<p class="screening-note">${escapeHtml(work.note)}</p>` : ''}
        <p class="screening-facts">${credits(work)}${work.seen && !String(still.caption || '').includes(day(work.seen)) ? `<br>看于 ${escapeHtml(day(work.seen))}` : ''}</p>
        ${work.link ? `<p class="screening-link"><a href="${escapeHtml(work.link)}" rel="noopener">${/imdb\.com/.test(work.link) ? 'IMDb' : '作品页'}<span aria-hidden="true"> ↗</span></a></p>` : ''}
      </div>
    </div>
    ${works.length > 1 ? `<nav class="post-nav" aria-label="上一部、下一部">${step(works[i - 1], '上一部')}${step(works[i + 1], '下一部')}</nav>` : ''}
    <p class="loan-back"><a href="${escapeHtml(urlFor('afterimage/'))}"><span aria-hidden="true">← </span>回到残影</a></p>
  </article>
${SCRIPT(urlFor)}`;
}

function page(path, data) {
  return { path, layout: 'page', data: Object.assign({ type: 'afterimage', comments: false, toc: { enable: false } }, data) };
}

function redirect(path, target) {
  return {
    path,
    data: `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>残影</title>`
      + `<meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${target}"></head>`
      + `<body><p><a href="${target}">残影搬到这里了</a></p></body></html>`
  };
}

hexo.extend.generator.register('afterimage', function generateAfterimage(locals) {
  const root = String(hexo.config.root || '/').replace(/\/?$/, '/');
  const urlFor = path => root + String(path).replace(/^\//, '');
  const works = collect(locals.data && locals.data.afterimage);
  return [
    page('afterimage/index.html', Object.assign({}, AFTERIMAGE, { content: renderList(works, urlFor) })),
    ...works.map(work => page(`afterimage/${work.id}/index.html`, {
      title: work.title,
      subtitle: work.title_en || 'afterimage',
      header: false,
      description: `${work.title}${work.title_en ? `（${work.title_en}）` : ''}，${TYPES[work.type]}，${work.year}。${work.line || ''}`.trim(),
      content: renderWork(work, works, urlFor)
    })),
    // The standalone site's share pages, /afterimage/w/<id>/.
    ...works.map(work => redirect(`afterimage/w/${work.id}/index.html`, urlFor(`afterimage/${work.id}/`)))
  ];
});

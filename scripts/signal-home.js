'use strict';

/**
 * The home page, rendered by themes/next/layout/index.njk: the hero, then
 * the newest entries. Everything else lives on its own page.
 *
 *   signal_home_hero()      hero: slogan, self-introduction and contact
 *                            icons (source/_data/self.yml), newest entry
 *   signal_codex(posts)     札记 rows for the current index page
 *   signal_codex_paged(page)  every 札记 row, those off this index page
 *                            hidden, so the realm filter can page through
 *                            the filtered set in the browser (signal.js)
 *   signal_codex_filters()  category filter chips, shown once there are 2+
 *   signal_reading_minutes(post)  reading time, shared with the post header
 */

const frontMatter = require('hexo-front-matter');

// A row shows at most this many tags; the post itself lists them all.
const ROW_TAGS = 2;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toArray(collection) {
  if (!collection) return [];
  if (typeof collection.toArray === 'function') return collection.toArray();
  return Array.isArray(collection) ? collection : [collection];
}

function names(collection) {
  return [...new Set(toArray(collection)
    .map(item => typeof item === 'string' ? item : item && item.name)
    .map(item => String(item || '').trim())
    .filter(Boolean))];
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function dotDate(value) {
  const date = value && typeof value.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`;
}

function plainText(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:#\d+|#x[\da-f]+|[a-z]+);/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function summaryFor(post) {
  const text = plainText(post.description || post.excerpt || '');
  return text.length > 96 ? `${text.slice(0, 96)}…` : text;
}

// 星河 leaves out books, which live in the 图书馆 (signal-library.js).
function riverPosts(site) {
  return site && site.posts ? site.posts.filter(post => !post.book) : null;
}

function sortedPosts(site) {
  const posts = riverPosts(site);
  return posts ? posts.sort('date', -1).toArray() : [];
}

function realmList(site, config) {
  const settings = config.realms && typeof config.realms === 'object' ? config.realms : {};
  const categories = toArray(site && site.categories).filter(category => !category.parent);
  const byName = new Map(categories.map(category => [category.name, category]));
  // `hidden: true` realms get no filter chip (读书 is shelved in /library/).
  const realmNames = [...new Set([...Object.keys(settings), ...byName.keys()])]
    .filter(name => !(settings[name] || {}).hidden);

  return realmNames.map(name => {
    const category = byName.get(name);
    const options = settings[name] || {};
    const posts = category ? category.posts.sort('date', -1).toArray() : [];
    return {
      name,
      path: category ? category.path : '',
      posts
    };
  });
}

// Contact icons beside the self-introduction, drawn like the site's other
// icons: 24-unit box, 1.6 stroke or a plain silhouette, coloured by text.
const SELF_ICONS = {
  github: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.1-1.46-1.1-1.46-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.3 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6.5L20.5 7"/></g></svg>',
  bilibili: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
  douyin: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>'
};

// One line of the self-introduction: a double space becomes a short cyan
// tick, ~word~ is dim noise and *word* the lit signal.
function selfLine(line) {
  return escapeHtml(line)
    .replace(/~([^~]+)~/g, '<span class="self-noise">$1</span>')
    .replace(/\*([^*]+)\*/g, '<span class="self-signal">$1</span>')
    .replace(/ {2,}/g, ' <span class="self-tick" aria-hidden="true"></span> ');
}

function renderSelf(self) {
  const lines = toArray(self && self.lines).map(line => String(line || '').trim()).filter(Boolean);
  const links = toArray(self && self.links).filter(link => link && link.url && SELF_ICONS[link.icon]);
  if (!lines.length && !links.length) return '';
  return `
        <div class="signal-hero-self">
          ${lines.length ? `<p class="signal-hero-lines"${lines.some(line => /[^\x00-\x7f]/.test(line)) ? '' : ' lang="en"'}>${lines.map(selfLine).join('<br>')}<span class="self-dot" aria-hidden="true"></span></p>` : ''}
          ${links.length ? `<p class="signal-hero-links">${links.map(link => {
            const url = String(link.url).trim();
            const external = /^https?:/i.test(url);
            return `<a href="${escapeHtml(url)}" aria-label="${escapeHtml(link.name)}" title="${escapeHtml(link.name)}"${external ? ' target="_blank" rel="noopener me"' : ''}>${SELF_ICONS[link.icon]}</a>`;
          }).join('')}</p>` : ''}
        </div>`;
}

// A star beside the Earth in the colour of the one pixel I adopted in a
// NASA star map. Almost invisible until found: the mouse lights it and
// names it, a click opens the picture (signal.js). Only the star leads here.
const PIXEL = {
  id: '604907',
  coords: '31527, 15606',
  color: '#573335',
  image: 'images/pixel/nasa-pixel.jpg',
  source: 'https://science.nasa.gov/mission/roman-space-telescope/adopt-a-pixel/'
};

function renderPixel(urlFor) {
  const label = `我在 NASA 星图里的像素 #${PIXEL.id} · 坐标 [${PIXEL.coords}]`;
  return `
    <button class="signal-pixel" type="button" data-pixel-open aria-haspopup="dialog" aria-label="${escapeHtml(label)}" style="--pixel:${PIXEL.color}">
      <span class="signal-pixel-tip" aria-hidden="true">${escapeHtml(label)}</span>
    </button>
    <dialog class="signal-pixel-dialog" data-pixel-dialog aria-label="${escapeHtml(label)}">
      <form method="dialog"><button class="image-zoom-close" aria-label="关闭">×</button></form>
      <figure class="image-zoom-figure">
        <img src="${escapeHtml(urlFor(PIXEL.image))}" alt="NASA 星云图，右侧圈出的那一点是我的像素" width="1165" height="777" loading="lazy" decoding="async">
        <figcaption>${escapeHtml(label)} · <span class="signal-pixel-swatch" style="--pixel:${PIXEL.color}"></span> ${PIXEL.color}<br><a href="${escapeHtml(PIXEL.source)}" target="_blank" rel="noopener">NASA 罗曼太空望远镜 · Adopt a Pixel ↗</a></figcaption>
      </figure>
    </dialog>`;
}

function renderHero(config, latest, total, urlFor, self) {
  const wordmark = (config.signal && config.signal.wordmark) || 'SILEN1';
  const latestLink = latest ? `
        <a class="signal-hero-latest" href="${escapeHtml(urlFor(latest.path))}">
          <span class="signal-hero-latest-meta">Latest · ${escapeHtml(dotDate(latest.date))}</span>
          <span class="signal-hero-latest-title">${escapeHtml(latest.title || '未命名文章')} →</span>
        </a>` : '';
  return `
  <section class="signal-hero" id="signal-hero" aria-labelledby="signal-hero-title">
    <div class="signal-hero-stage">
      <canvas class="signal-hero-canvas" data-wordmark="${escapeHtml(wordmark)}" aria-hidden="true"></canvas>
      <div class="signal-hero-copy">
        <h1 class="signal-hero-title" id="signal-hero-title">Signal,<br><span>out of noise.</span></h1>
        <div class="signal-hero-side">${renderSelf(self)}${latestLink}
        </div>
      </div>
      <span class="signal-scroll-hint" aria-hidden="true"></span>
    </div>${renderPixel(urlFor)}
  </section>`;
}

function readingMinutes(post) {
  const countWords = hexo.extend.helper.get('post_word_count');
  const words = countWords ? countWords(post) : plainText(post.content).length;
  return Math.max(1, Math.ceil(words / 350));
}

// Hexo returns a post's tags in the order the tags were first seen, which
// changes from build to build. Rows use the order written in the post.
function tagsAsWritten(post) {
  const raw = String(post.raw || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const written = [].concat(frontMatter.parse(raw).tags || []).map(name => String(name).trim());
  const place = tag => (written.includes(tag.name) ? written.indexOf(tag.name) : written.length);
  return toArray(post.tags).sort((a, b) => place(a) - place(b));
}

// A hidden realm (读书) has no page of its own on the menu: its tag on a row
// leads to the 图书馆 instead.
function realmHidden(name) {
  const realms = (hexo.config && hexo.config.realms) || {};
  return Boolean(name && realms[name] && realms[name].hidden);
}

function renderCodexRow(post, urlFor) {
  const realm = names(post.categories)[0] || '';
  const date = post.date && typeof post.date.toDate === 'function' ? post.date.toDate() : new Date(post.date);
  const summary = summaryFor(post);
  const categoryLink = toArray(post.categories)[0];

  const tags = tagsAsWritten(post).slice(0, ROW_TAGS);

  return `
    <article class="signal-seg" data-realm="${escapeHtml(realm)}">
      <time datetime="${Number.isNaN(date.getTime()) ? '' : date.toISOString()}">${escapeHtml(dotDate(post.date))}</time>
      <div class="signal-seg-main">
        <h3><a class="signal-seg-link" href="${escapeHtml(urlFor(post.path))}">${escapeHtml(post.title || '未命名文章')}</a></h3>
        ${summary ? `<p>${escapeHtml(summary)}</p>` : ''}
        ${tags.length ? `<div class="signal-seg-tags">${tags.map(tag => `<a href="${escapeHtml(urlFor(tag.path))}">#${escapeHtml(tag.name)}</a>`).join(' ')}</div>` : ''}
      </div>
      <div class="signal-seg-meta">
        ${categoryLink && categoryLink.path ? `<a class="signal-seg-realm" href="${escapeHtml(urlFor(realmHidden(realm) ? 'library/' : categoryLink.path))}">${escapeHtml(realm)}</a>` : ''}
        <span class="signal-seg-size">${readingMinutes(post)} min</span>
      </div>
    </article>`;
}

hexo.extend.helper.register('signal_home_hero', function signalHomeHero() {
  const urlFor = path => this.url_for(path);
  const posts = sortedPosts(this.site);
  return renderHero(this.config, posts[0], posts.length, urlFor, this.site.data && this.site.data.self);
});

hexo.extend.helper.register('signal_reading_minutes', function signalReadingMinutes(post) {
  return readingMinutes(post);
});

hexo.extend.helper.register('signal_codex_filters', function signalCodexFilters() {
  const realms = realmList(this.site, this.config).filter(realm => realm.posts.length);
  const entries = toArray(riverPosts(this.site)).length;
  if (realms.length < 2) {
    return `<span class="signal-count">${entries} ${entries === 1 ? 'entry' : 'entries'}</span>`;
  }
  return `<div class="signal-chips" role="group" aria-label="按星宿筛选" data-realm-filters>
    <button class="signal-chip" type="button" aria-pressed="true" data-realm-filter="">All</button>
    ${realms.map(realm => `<button class="signal-chip" type="button" aria-pressed="false" data-realm-filter="${escapeHtml(realm.name)}">${escapeHtml(realm.name)}</button>`).join('')}
  </div>`;
});

hexo.extend.helper.register('signal_codex', function signalCodex(posts) {
  const urlFor = path => this.url_for(path);
  const rows = toArray(posts).map(post => renderCodexRow(post, urlFor));
  return `<div class="signal-seglist">${rows.join('') || '<p class="signal-empty">第一篇札记正在路上。</p>'}</div>`;
});

// Same order hexo-generator-index pages through: index_generator.order_by,
// then sticky posts first.
function indexOrder(site, config) {
  const indexConfig = config.index_generator || {};
  const river = riverPosts(site);
  if (!river) return [];
  const posts = river.sort(indexConfig.order_by || '-date').toArray();
  return posts.sort((a, b) => (b.sticky || 0) - (a.sticky || 0));
}

hexo.extend.helper.register('signal_codex_paged', function signalCodexPaged(page) {
  const urlFor = path => this.url_for(path);
  const indexConfig = this.config.index_generator || {};
  const perPage = Math.max(0, Number(indexConfig.per_page ?? this.config.per_page) || 0);
  const current = Math.max(1, Number(page && page.current) || 1);
  const first = (current - 1) * perPage;
  const rows = indexOrder(this.site, this.config).map((post, index) => {
    const row = renderCodexRow(post, urlFor);
    const offPage = perPage && (index < first || index >= first + perPage);
    return offPage ? row.replace('<article class="signal-seg"', '<article class="signal-seg" hidden') : row;
  });
  return `<div class="signal-seglist" data-codex-list data-per-page="${perPage}" data-current="${current}">${rows.join('') || '<p class="signal-empty">第一篇札记正在路上。</p>'}</div>`;
});

// hexo-generator-index writes nothing when there are no posts yet, which leaves
// the site without a home page. Render the home page with its empty states instead.
hexo.extend.generator.register('signal_empty_index', function signalEmptyIndex(locals) {
  if (locals.posts.length) return [];
  const indexConfig = this.config.index_generator || {};
  const base = indexConfig.path || '';
  return {
    path: base ? `${base.replace(/\/?$/, '/')}index.html` : 'index.html',
    layout: indexConfig.layout || ['index', 'archive'],
    data: {
      base,
      total: 1,
      current: 1,
      current_url: base,
      posts: locals.posts,
      prev: 0,
      prev_link: '',
      next: 0,
      next_link: '',
      __index: true
    }
  };
});

'use strict';

/**
 * 图书馆 /library/: every book on one page, shelved like a small library and
 * entered from 星槎 (source/_data/wander.yml).
 *
 * Books come from two places:
 *   - reading notes: any post with a `book:` block (see signal-books.js).
 *     Its spine leads straight to the note, which opens with the book's
 *     cover and introduction.
 *   - source/_data/library.yml: books without a note yet (想读, or read
 *     before the blog). Same fields as a `book:` block, at the top level:
 *
 *       - title: 苏菲的世界
 *         author: 乔斯坦·贾德
 *         finished: 2025-08-01     # 读完；不写进度就是「想读」
 *
 *     A yml book whose title matches a note's book is dropped: the note wins.
 *
 * Shelves: 在读, 想读, 读完 (an empty shelf is left out). Each book is a spine
 * (height from its length, colour from its title); a 在读 spine carries a
 * ribbon and a gold line that rises with the progress. A library.yml book
 * gets a page of its own, /library/<slug>/ (`slug:`, else the title): cover,
 * edition, introduction and the loan record.
 *
 * Books only show through 星槎: the home list, /archives/, search, the feed
 * and the 星罗 tags leave every `book:` post out, and 上一篇 / 下一篇 on a post
 * only leads to its own kind.
 */

const { bookOf } = require('./signal-books');

const LIBRARY = {
  path: 'library/index.html',
  title: '图书馆',
  subtitle: 'the library',
  description: '我读过、在读和想读的书。每本书一格书脊，抽出来就是它自己的一页。'
};

const SHELVES = [
  { state: '在读', en: 'on the desk' },
  { state: '想读', en: 'waiting' },
  { state: '读完', en: 'returned' }
];

// Spine cloth: deep, quiet tones that sit on the night background.
const CLOTH = ['#1b2333', '#2a2420', '#1d2a2b', '#272033', '#2b2226', '#20262e', '#2a2a22', '#1a2530'];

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

function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h;
}

function stamp(value) {
  const date = value && typeof value.toDate === 'function' ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function collect(posts, extra) {
  const books = toArray(posts)
    .filter(post => post.published !== false)
    .map(post => ({ book: bookOf(post), post, when: stamp(post.updated || post.date) }))
    .filter(entry => entry.book);
  const titles = new Set(books.map(entry => entry.book.title));
  (Array.isArray(extra) ? extra : []).forEach((entry, index) => {
    if (!entry || !entry.title) throw new Error(`library.yml 第 ${index + 1} 本书需要 title`);
    const book = bookOf({ book: entry, title: entry.title });
    if (titles.has(book.title)) return;
    titles.add(book.title);
    books.push({ book, post: null, slug: entry.slug, when: stamp(entry.finished || entry.started) });
  });
  return books.sort((a, b) => b.when - a.when);
}

function amount(book) {
  if (book.chapters) return `第 ${book.chapter ?? 0} / ${book.chapters} 章`;
  if (book.pages) return `${book.read ?? 0} / ${book.pages} 页`;
  return book.percent ? `${book.percent}%` : '';
}

function spineStyle(book) {
  const h = hash(book.title);
  // Longer books stand taller; the rest varies a little so the row breathes.
  const size = book.pages ? Math.min(1, book.pages / 600) : book.chapters ? Math.min(1, book.chapters / 24) : (h % 100) / 100;
  const height = Math.round(150 + size * 60 + (h >> 8) % 14);
  const width = Math.round(Math.max(36, Math.min(52, 30 + Array.from(book.title).length * 2.4 + (h >> 4) % 6)));
  return `--spine-h:${height}px;--spine-w:${width}px;--cloth:${CLOTH[h % CLOTH.length]};--read:${book.percent}%`;
}

function renderSpine(entry, href) {
  const { book } = entry;
  const label = `《${book.title}》${book.author ? ` ${book.author}` : ''} · ${book.state}${amount(book) ? ` · ${amount(book)}` : ''}`;
  return `<li><a class="spine is-${{ 在读: 'reading', 想读: 'wish', 读完: 'done' }[book.state]}" href="${escapeHtml(href)}" style="${spineStyle(book)}" aria-label="${escapeHtml(label)}">
      ${book.state === '在读' ? '<span class="spine-ribbon" aria-hidden="true"></span>' : ''}
      <span class="spine-title">${escapeHtml(book.title)}</span>
      ${book.author ? `<span class="spine-author">${escapeHtml(book.author)}</span>` : ''}
    </a></li>`;
}

function renderBookPage(entry, urlFor) {
  const { book } = entry;
  const byline = [book.author && `${book.author} 著`, book.translator && `${book.translator} 译`].filter(Boolean).join(' · ');
  const edition = [book.publisher, book.edition].filter(Boolean).join(' · ');
  const cover = book.cover
    ? `<img class="loan-cover" src="${escapeHtml(/^(https?:)?\/\//.test(book.cover) ? book.cover : urlFor(book.cover))}" alt="《${escapeHtml(book.title)}》封面" loading="eager" decoding="async">`
    : `<span class="loan-cover loan-cover-blank" style="--cloth:${CLOTH[hash(book.title) % CLOTH.length]}" aria-hidden="true"><span>${escapeHtml(book.title)}</span></span>`;
  // The loan record: when it was taken out and when it came back.
  const record = [
    ['借出', book.started],
    ['归还', book.done || (book.state === '在读' ? '在读中' : '')],
    ['进度', amount(book) || (book.state === '想读' ? '未开始' : '')]
  ].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('');
  return `<article class="loan-card is-page">
      ${cover}
      <div class="loan-text">
        <p class="loan-state">${book.state}</p>
        ${byline ? `<p class="loan-meta">${escapeHtml(byline)}</p>` : ''}
        ${edition ? `<p class="loan-meta">${escapeHtml(edition)}</p>` : ''}
        ${book.intro ? `<p class="loan-intro">${escapeHtml(book.intro)}</p>` : ''}
        <span class="loan-bar" role="progressbar" aria-label="阅读进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${book.percent}"><span style="width:${book.percent}%"></span></span>
        <dl class="loan-record">${record}</dl>
      </div>
    </article>
    <p class="loan-back"><a href="${escapeHtml(urlFor('library/'))}"><span aria-hidden="true">← </span>回到图书馆</a></p>`;
}

function slugOf(entry) {
  const raw = entry.slug || entry.book.title;
  return String(raw).trim().replace(/[\s/\\?#%]+/g, '-');
}

function renderLibrary(books, urlFor) {
  if (!books.length) return '<p class="friends-empty">书架还空着。</p>';
  const count = state => books.filter(entry => entry.book.state === state).length;
  const stats = [['藏书', books.length], ...SHELVES.map(({ state }) => [state, count(state)])]
    .map(([k, v]) => `<span><b>${v}</b>${k}</span>`).join('');
  const shelves = SHELVES.map(({ state, en }) => {
    const row = books.filter(entry => entry.book.state === state);
    if (!row.length) return '';
    return `<section class="library-shelf" aria-label="${state}">
    <h2>${state}<small>${en}</small></h2>
    <ul class="shelf-row-spines">${row.map(entry => renderSpine(entry, urlFor(entry.post ? entry.post.path : `library/${slugOf(entry)}/`))).join('')}</ul>
    <div class="shelf-plank" aria-hidden="true"></div>
  </section>`;
  }).join('\n');
  return `<div class="library" id="library">
  <p class="library-stats">${stats}</p>
  ${shelves}
</div>`;
}

function page(path, data) {
  return { path, layout: 'page', data: Object.assign({ type: 'library', comments: false, toc: { enable: false } }, data) };
}

hexo.extend.generator.register('library', function generateLibrary(locals) {
  const root = String(hexo.config.root || '/').replace(/\/?$/, '/');
  const urlFor = path => root + String(path).replace(/^\//, '');
  const books = collect(locals.posts, locals.data && locals.data.library);
  const seen = new Set();
  books.filter(entry => !entry.post).forEach(entry => {
    const slug = slugOf(entry);
    if (seen.has(slug)) throw new Error(`图书馆里有两本书的地址都是 library/${slug}/，给其中一本写个 slug`);
    seen.add(slug);
  });
  return [
    page(LIBRARY.path, { title: LIBRARY.title, subtitle: LIBRARY.subtitle, description: LIBRARY.description, content: renderLibrary(books, urlFor) }),
    ...books.filter(entry => !entry.post).map(entry => page(`library/${slugOf(entry)}/index.html`, {
      title: `《${entry.book.title}》`,
      subtitle: entry.book.original || 'from the library',
      content: renderBookPage(entry, urlFor)
    }))
  ];
});

// These generators come from Hexo and its plugins, which load before scripts/;
// wrap them so books and other posts keep apart. 'json' is the search index.
const inRiver = post => !post.book;

for (const name of ['index', 'archive', 'json', 'atom']) {
  const generate = hexo.extend.generator.get(name);
  if (!generate) throw new Error(`没有找到生成器 ${name}，图书馆的书会漏进列表里`);
  hexo.extend.generator.register(name, function withoutBooks(locals) {
    return generate.call(this, Object.assign({}, locals, { posts: locals.posts.filter(inRiver) }));
  });
}

const riverTags = locals => locals.tags.filter(tag => tag.posts.some(inRiver));

const generateSitemap = hexo.extend.generator.get('sitemap');
hexo.extend.generator.register('sitemap', function withoutBookTags(locals) {
  return generateSitemap.call(this, Object.assign({}, locals, { tags: riverTags(locals) }));
});

const generateTags = hexo.extend.generator.get('tag');
hexo.extend.generator.register('tag', function withoutBookTags(locals) {
  return Promise.resolve(generateTags.call(this, Object.assign({}, locals, { tags: riverTags(locals) }))).then(routes => {
    for (const route of routes) route.data.posts = route.data.posts.filter(inRiver);
    return routes;
  });
});

const generatePosts = hexo.extend.generator.get('post');
hexo.extend.generator.register('post', function neighbours(locals) {
  return Promise.resolve(generatePosts.call(this, locals)).then(routes => {
    const posts = locals.posts.sort('-date').toArray();
    for (const group of [posts.filter(inRiver), posts.filter(post => !inRiver(post))]) {
      group.forEach((post, i) => {
        post.prev = group[i - 1];
        post.next = group[i + 1];
      });
    }
    return routes;
  });
});

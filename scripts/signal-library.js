'use strict';

/**
 * 图书馆 /library/: every book on one page, shelved like a small library and
 * entered from 星槎 (source/_data/wander.yml).
 *
 * Books come from two places:
 *   - reading notes: any post with a `book:` block (see signal-books.js).
 *     Its spine opens the book's card, and the card links to the note.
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
 * ribbon and a gold line that rises with the progress. Spines are links to
 * #book-<n>; without script the :target card shows, with script
 * (source/js/signal-library.js) the card opens under its shelf.
 */

const { bookOf } = require('./signal-books');

const LIBRARY = {
  path: 'library/index.html',
  title: '图书馆',
  subtitle: 'the library',
  description: '我读过、在读和想读的书。每本书一格书脊，点开是它的借阅卡。'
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
    books.push({ book, post: null, when: stamp(entry.finished || entry.started) });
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

function renderSpine(entry, id) {
  const { book } = entry;
  const label = `《${book.title}》${book.author ? ` ${book.author}` : ''} · ${book.state}${amount(book) ? ` · ${amount(book)}` : ''}`;
  return `<li><a class="spine is-${{ 在读: 'reading', 想读: 'wish', 读完: 'done' }[book.state]}" href="#${id}" style="${spineStyle(book)}" aria-controls="${id}" aria-label="${escapeHtml(label)}">
      ${book.state === '在读' ? '<span class="spine-ribbon" aria-hidden="true"></span>' : ''}
      <span class="spine-title">${escapeHtml(book.title)}</span>
      ${book.author ? `<span class="spine-author">${escapeHtml(book.author)}</span>` : ''}
    </a></li>`;
}

function renderCard(entry, id, urlFor) {
  const { book, post } = entry;
  const byline = [book.author && `${book.author} 著`, book.translator && `${book.translator} 译`].filter(Boolean).join(' · ');
  const edition = [book.publisher, book.edition].filter(Boolean).join(' · ');
  const cover = book.cover
    ? `<img class="loan-cover" src="${escapeHtml(/^(https?:)?\/\//.test(book.cover) ? book.cover : urlFor(book.cover))}" alt="《${escapeHtml(book.title)}》封面" loading="lazy" decoding="async">`
    : `<span class="loan-cover loan-cover-blank" style="--cloth:${CLOTH[hash(book.title) % CLOTH.length]}" aria-hidden="true"><span>${escapeHtml(book.title)}</span></span>`;
  // The loan record: when it was taken out and when it came back.
  const record = [
    ['借出', book.started || '—'],
    ['归还', book.done || (book.state === '在读' ? '在读中' : '—')],
    ['进度', amount(book) || (book.finished ? '读完' : '未开始')]
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('');
  const link = post
    ? `<a class="loan-note" href="${escapeHtml(urlFor(post.path))}">读书笔记<span aria-hidden="true"> →</span></a>`
    : '<span class="loan-note is-empty">还没有写笔记</span>';
  return `<article class="loan-card" id="${id}" tabindex="-1" aria-label="《${escapeHtml(book.title)}》">
      ${cover}
      <div class="loan-text">
        <p class="loan-state">${book.state}</p>
        <h3 class="loan-title">${escapeHtml(book.title)}${book.original ? ` <span>${escapeHtml(book.original)}</span>` : ''}</h3>
        ${byline ? `<p class="loan-meta">${escapeHtml(byline)}</p>` : ''}
        ${edition ? `<p class="loan-meta">${escapeHtml(edition)}</p>` : ''}
        ${book.intro ? `<p class="loan-intro">${escapeHtml(book.intro)}</p>` : ''}
        <span class="loan-bar" role="progressbar" aria-label="阅读进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${book.percent}"><span style="width:${book.percent}%"></span></span>
        <dl class="loan-record">${record}</dl>
        ${link}
      </div>
      <a class="loan-close" href="#library" aria-label="合上">×</a>
    </article>`;
}

function renderLibrary(books, urlFor) {
  if (!books.length) return '<p class="friends-empty">书架还空着。</p>';
  const count = state => books.filter(entry => entry.book.state === state).length;
  const ids = new Map(books.map((entry, index) => [entry, `book-${index + 1}`]));
  const stats = [['藏书', books.length], ...SHELVES.map(({ state }) => [state, count(state)])]
    .map(([k, v]) => `<span><b>${v}</b>${k}</span>`).join('');
  const shelves = SHELVES.map(({ state, en }) => {
    const row = books.filter(entry => entry.book.state === state);
    if (!row.length) return '';
    return `<section class="library-shelf" aria-label="${state}">
    <h2>${state}<small>${en}</small></h2>
    <ul class="shelf-row-spines">${row.map(entry => renderSpine(entry, ids.get(entry))).join('')}</ul>
    <div class="shelf-plank" aria-hidden="true"></div>
    <div class="shelf-cards">${row.map(entry => renderCard(entry, ids.get(entry), urlFor)).join('')}</div>
  </section>`;
  }).join('\n');
  return `<div class="library" id="library">
  <p class="library-stats">${stats}</p>
  ${shelves}
</div>`;
}

hexo.extend.generator.register('library', function generateLibrary(locals) {
  const root = String(hexo.config.root || '/').replace(/\/?$/, '/');
  const urlFor = path => root + String(path).replace(/^\//, '');
  const books = collect(locals.posts, locals.data && locals.data.library);
  return {
    path: LIBRARY.path,
    layout: 'page',
    data: {
      title: LIBRARY.title,
      subtitle: LIBRARY.subtitle,
      description: LIBRARY.description,
      type: 'library',
      comments: false,
      content: renderLibrary(books, urlFor),
      toc: { enable: false }
    }
  };
});

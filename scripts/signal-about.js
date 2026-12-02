'use strict';

/**
 * 关于 /about/ from source/_data/about.yml.
 *
 * Only the self-introduction, a few short facts and the links elsewhere are
 * written by hand. The rest comes from the blog itself, so the page never
 * goes stale:
 *
 *   最近      the three posts written or updated last, and one book being read
 *   写些什么  each realm (category) with its post count
 */

const { bookOf } = require('./signal-books');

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

function paragraphs(text, lang) {
  return String(text || '')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p${lang ? ` lang="${lang}"` : ''}>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

function head(zh, en) {
  return `<h2 class="about-head">${escapeHtml(zh)}<span lang="en">${escapeHtml(en)}</span></h2>`;
}

function day(post) {
  const d = post.date && typeof post.date.format === 'function' ? post.date : null;
  return d ? d.format('YYYY.MM.DD') : '';
}

function realmOf(post) {
  const first = toArray(post.categories)[0];
  return first ? first.name : '';
}

function renderIntro(intro) {
  const zh = paragraphs(intro && intro.zh);
  const en = paragraphs(intro && intro.en, 'en');
  return `<section class="about-intro">
${zh}
${en ? `<div class="about-en">\n${en}\n</div>` : ''}
</section>`;
}

function renderFacts(facts) {
  const rows = toArray(facts).filter(f => f && f.label && f.value);
  if (!rows.length) return '';
  return `<dl class="about-facts">
${rows.map(f => `  <div><dt>${escapeHtml(f.label)}</dt><dd>${escapeHtml(f.value)}</dd></div>`).join('\n')}
</dl>`;
}

function stamp(post) {
  const value = post.updated || post.date;
  return value && typeof value.valueOf === 'function' ? Number(value.valueOf()) || 0 : 0;
}

function row(href, title, meta) {
  return `  <li><a class="about-row" href="${escapeHtml(href)}">
    <span class="about-row-title">${title}</span>
    <span class="about-row-meta">${escapeHtml(meta)}</span>
  </a></li>`;
}

// Three posts: whichever were written or updated last. One book: the one still
// being read that moved most recently.
function renderLately(posts, urlFor) {
  const byActivity = posts.slice().sort((a, b) => stamp(b) - stamp(a));
  const rows = [];

  const reading = byActivity
    .map(post => ({ post, book: bookOf(post) }))
    .find(item => item.book && !item.book.finished);
  // The book already has its own row, so the post row skips its note.
  const latest = byActivity.filter(post => !reading || post !== reading.post).slice(0, 3);

  for (const post of latest) {
    const when = post.updated || post.date;
    const verb = post.updated && post.date && stamp(post) - Number(post.date.valueOf()) > 864e5 ? '更新于 ' : '';
    rows.push(row(urlFor(post.path), escapeHtml(post.title),
      [realmOf(post), verb + (when && when.format ? when.format('YYYY.MM.DD') : '')].filter(Boolean).join(' · ')));
  }
  if (reading) {
    rows.push(row(urlFor(reading.post.path), `在读《${escapeHtml(reading.book.title)}》`, `${Math.round(reading.book.percent)}%`));
  }

  if (!rows.length) return '';
  return `${head('最近', 'lately')}
<ul class="about-list">
${rows.join('\n')}
</ul>`;
}

function renderRealms(categories, config, urlFor) {
  const realms = (config && config.realms) || {};
  const rows = toArray(categories)
    .filter(cat => !cat.parent && cat.length)
    .sort((a, b) => b.length - a.length)
    .map(cat => {
      const realm = realms[cat.name] || {};
      return `  <li><a class="about-row" href="${escapeHtml(urlFor(cat.path))}">
    <span class="about-row-title">${escapeHtml(cat.name)}${realm.epithet ? ` <span class="about-row-en" lang="en">${escapeHtml(realm.epithet)}</span>` : ''}</span>
    <span class="about-row-meta">${cat.length} 篇</span>
  </a></li>`;
    });
  if (!rows.length) return '';
  return `${head('写些什么', 'what the writing is about')}
<ul class="about-list">
${rows.join('\n')}
</ul>`;
}

function renderElsewhere(links) {
  const rows = toArray(links).filter(l => l && l.name && l.url).map(link => {
    const url = String(link.url).trim();
    const mail = url.startsWith('mailto:');
    const shown = mail ? url.slice(7) : url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    return `  <li><a class="about-row" href="${escapeHtml(url)}"${mail ? '' : ' target="_blank" rel="noopener me"'}>
    <span class="about-row-title">${escapeHtml(link.name)}</span>
    <span class="about-row-meta">${escapeHtml(shown)}</span>
    ${link.description ? `<span class="about-row-note">${escapeHtml(link.description)}</span>` : ''}
  </a></li>`;
  });
  if (!rows.length) return '';
  return `${head('别处', 'elsewhere')}
<ul class="about-list">
${rows.join('\n')}
</ul>`;
}

hexo.extend.generator.register('about', function generateAbout(locals) {
  const data = (locals.data && locals.data.about) || {};
  const root = String(hexo.config.root || '/').replace(/\/?$/, '/');
  const urlFor = path => /^[a-z]+:/i.test(path) ? path : root + String(path).replace(/^\//, '');
  const posts = toArray(locals.posts)
    .filter(post => post.published !== false)
    .sort((a, b) => b.date - a.date);

  const content = [
    renderIntro(data.intro),
    renderFacts(data.facts),
    renderLately(posts, urlFor),
    renderRealms(locals.categories, hexo.config, urlFor),
    renderElsewhere(data.elsewhere)
  ].filter(Boolean).join('\n');

  return {
    path: 'about/index.html',
    layout: 'page',
    data: {
      title: data.title || '关于',
      subtitle: data.subtitle || '',
      description: '关于我，和这个博客。',
      type: 'about',
      comments: false,
      content: `<div class="about">\n${content}\n</div>`,
      toc: { enable: false }
    }
  };
});

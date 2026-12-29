'use strict';

/**
 * 星罗 (/tags/): every tag as one star in a quiet sky. A star's size and
 * brightness follow how many posts carry the tag, and its count sits beside
 * the name. Choosing a star lists those posts under the sky
 * (source/js/signal-stars.js); without JavaScript the star links to the
 * tag's own page.
 *
 * Helper:
 *   signal_star_map()   the 繁星 body
 */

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

// Same name, same place on every build: a small string hash drives the
// shuffle and the jitter inside each grid cell.
function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function renderStarMap(site, urlFor) {
  const tags = toArray(site && site.tags)
    .map(tag => {
      const posts = toArray(tag.posts)
        .filter(post => post.published !== false && !post.book)
        .sort((a, b) => b.date - a.date);
      return { name: tag.name, path: tag.path, posts };
    })
    .filter(tag => tag.posts.length);

  if (!tags.length) return '<p class="star-map-empty">夜空还是空的。</p>';

  const max = Math.max(...tags.map(tag => tag.posts.length));
  const total = tags.reduce((sum, tag) => sum + tag.posts.length, 0);

  const data = {};
  const stars = tags
    .slice()
    .sort((a, b) => hash(a.name) - hash(b.name))
    .map(tag => {
      const count = tag.posts.length;
      const h = hash(tag.name);
      // 0..1 by count; sqrt so one big tag doesn't swallow the rest.
      const mag = max > 1 ? Math.sqrt((count - 1) / (max - 1)) : 1;
      const dx = ((h & 0xff) / 255 - .5) * 44;
      const dy = (((h >> 8) & 0xff) / 255 - .5) * 44;
      const tw = ((h >> 16) & 0xff) / 255 * 6;
      data[tag.name] = {
        url: urlFor(tag.path),
        posts: tag.posts.map(post => ({
          t: post.title || '(无标题)',
          u: urlFor(post.path),
          d: `${post.date.year()}-${pad(post.date.month() + 1)}-${pad(post.date.date())}`,
          g: toArray(post.tags).map(t => t.name)
        }))
      };
      return `<li class="star" style="--mag:${mag.toFixed(3)};--dx:${dx.toFixed(1)}%;--dy:${dy.toFixed(1)}%;--tw:${tw.toFixed(2)}s">
        <a class="star-link" href="${escapeHtml(urlFor(tag.path))}" data-tag="${escapeHtml(tag.name)}">
          <span class="star-dot" aria-hidden="true"></span>
          <span class="star-name">${escapeHtml(tag.name)}</span>
          <span class="star-count">${count}</span>
        </a>
      </li>`;
    }).join('');

  const json = JSON.stringify(data).replace(/</g, '\\u003c');

  return `<div class="star-map" data-star-map>
    <p class="star-map-meta">${tags.length} 颗星 · 共被引用 ${total} 次</p>
    <div class="star-sky">
      <svg class="star-lines" aria-hidden="true"></svg>
      <ul class="star-list">${stars}</ul>
    </div>
    <section class="star-panel" data-star-panel hidden aria-live="polite"></section>
    <p class="star-hint" data-star-hint>点一颗星，看看哪些文章提到了它；再点别的星，可以叠在一起筛选。</p>
    <script type="application/json" data-star-data>${json}</script>
  </div>
  <script src="${escapeHtml(urlFor('/js/signal-stars.js'))}" defer></script>`;
}

hexo.extend.helper.register('signal_star_map', function signalStarMap() {
  return renderStarMap(this.site, path => this.url_for(path));
});

module.exports = { renderStarMap };

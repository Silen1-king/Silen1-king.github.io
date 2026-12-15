'use strict';

/**
 * Hexo generators for the two link pages:
 *
 *   /friends/ (友链) from source/_data/friends.yml: friends' blogs.
 *   /wander/  (漫游) from source/_data/wander.yml: sites outside my own field,
 *             kept for curiosity, one standalone link each.
 *
 * /friends/:
 * Each friend is { name, url, description?, avatar? }. Avatars must be files
 * on this site (source/images/friends/): the CSP only loads images from
 * 'self', so a friend without one gets the first letter of their name.
 * The page ends with this site's own details, ready to copy for a link swap.
 */

const FRIENDS = {
  path: 'friends/index.html',
  title: '友链',
  subtitle: 'friends & mentors',
  description: '这里是各位师傅和朋友的博客。感谢各位一路的分享与指点，每一站都值得细读。'
};

const WANDER = {
  path: 'wander/index.html',
  title: '星槎',
  subtitle: 'off the map',
  description: '专业以外的地方，凭兴趣逛逛。'
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function site(entry, label) {
  const name = String(entry && entry.name || '').trim();
  let url;
  try { url = new URL(String(entry && entry.url || '').trim()); } catch { url = null; }
  if (!name || !url || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error(`${label} 需要 name 和 http(s) 开头的 url`);
  }
  return {
    name,
    url: url.href,
    // The path too, when the site lives under a folder (silen1.com/gallery).
    host: url.host.replace(/^www\./, '') + url.pathname.replace(/\/$/, ''),
    description: String(entry.description || '').trim()
  };
}

// Small drawings in a card's corners, chosen per friend with `motif` in
// friends.yml. Line art in currentColor, kept faint by the stylesheet.
const MOTIFS = {
  // 音游: falling notes in lanes, a hit circle, a note, a judgment
  rhythm: '<svg class="friend-motif friend-motif-lanes" viewBox="0 0 90 120" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-linecap="round"><path d="M10 0v108M34 0v108M58 0v108M82 0v108" stroke-width=".6" opacity=".55"/><path d="M4 96h84" stroke-width="1.4"/><rect x="38" y="20" width="16" height="6" rx="3" stroke-width="1"/><rect x="62" y="8" width="16" height="58" rx="3" stroke-width="1"/><path d="M62 18h16" stroke-width="1"/><rect x="14" y="58" width="16" height="6" rx="3" stroke-width="1"/></g></svg><svg class="friend-motif friend-motif-corner" viewBox="0 0 120 150" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="90" cy="112" r="13" stroke-width="1.3"/><circle cx="90" cy="112" r="21" stroke-width=".7" opacity=".6"/><path d="M87.5 106.5l3.5-2.5v15" stroke-width="1.3"/><path d="M44 134v-22l13-3.5v22" stroke-width="1.1"/><circle cx="40.5" cy="134" r="3.8" fill="currentColor" stroke="none"/><circle cx="53.5" cy="130.5" r="3.8" fill="currentColor" stroke="none"/><path d="M44 115.5l13-3.5" stroke-width="2.6"/></g><text x="112" y="146" text-anchor="end" fill="currentColor" font-family="ui-monospace,monospace" font-size="8" letter-spacing="2">PERFECT</text></svg>',
  // 蒲公英: a seed head, a few seeds already drifting away
  dandelion: '<svg class="friend-motif friend-motif-corner" viewBox="0 0 120 150" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width=".7" stroke-linecap="round"><path d="M86 150C88 140 84 130 88 118" stroke-width="1"/><g transform="translate(88 112)"><path d="M0 0L0.0 -24.0M0.0 -24.0l-2.0 -4.1M0.0 -24.0l0.0 -4.5M0.0 -24.0l2.0 -4.1M0 0L6.2 -23.2M6.2 -23.2l-0.8 -4.4M6.2 -23.2l1.2 -4.3M6.2 -23.2l2.9 -3.4M0 0L12.0 -20.8M12.0 -20.8l0.3 -4.5M12.0 -20.8l2.2 -3.9M12.0 -20.8l3.7 -2.5M0 0L17.0 -17.0M17.0 -17.0l1.5 -4.2M17.0 -17.0l3.2 -3.2M17.0 -17.0l4.2 -1.5M0 0L20.8 -12.0M20.8 -12.0l2.5 -3.7M20.8 -12.0l3.9 -2.2M20.8 -12.0l4.5 -0.3M0 0L23.2 -6.2M23.2 -6.2l3.4 -2.9M23.2 -6.2l4.3 -1.2M23.2 -6.2l4.4 0.8M0 0L24.0 0.0M24.0 0.0l4.1 -2.0M24.0 0.0l4.5 0.0M24.0 0.0l4.1 2.0M0 0L23.2 6.2M23.2 6.2l4.4 -0.8M23.2 6.2l4.3 1.2M23.2 6.2l3.4 2.9M0 0L20.8 12.0M20.8 12.0l4.5 0.3M20.8 12.0l3.9 2.2M20.8 12.0l2.5 3.7M0 0L17.0 17.0M17.0 17.0l4.2 1.5M17.0 17.0l3.2 3.2M17.0 17.0l1.5 4.2M0 0L12.0 20.8M12.0 20.8l3.7 2.5M12.0 20.8l2.2 3.9M12.0 20.8l0.3 4.5M0 0L6.2 23.2M6.2 23.2l2.9 3.4M6.2 23.2l1.2 4.3M6.2 23.2l-0.8 4.4M0 0L0.0 24.0M0.0 24.0l2.0 4.1M0.0 24.0l0.0 4.5M0.0 24.0l-2.0 4.1M0 0L-6.2 23.2M-6.2 23.2l0.8 4.4M-6.2 23.2l-1.2 4.3M-6.2 23.2l-2.9 3.4M0 0L-12.0 20.8M-12.0 20.8l-0.3 4.5M-12.0 20.8l-2.3 3.9M-12.0 20.8l-3.7 2.5M0 0L-17.0 17.0M-17.0 17.0l-1.5 4.2M-17.0 17.0l-3.2 3.2M-17.0 17.0l-4.2 1.5M0 0L-20.8 12.0M-20.8 12.0l-2.5 3.7M-20.8 12.0l-3.9 2.3M-20.8 12.0l-4.5 0.3M0 0L-23.2 6.2M-23.2 6.2l-3.4 2.9M-23.2 6.2l-4.3 1.2M-23.2 6.2l-4.4 -0.8M0 0L-24.0 0.0M-24.0 0.0l-4.1 2.0M-24.0 0.0l-4.5 0.0M-24.0 0.0l-4.1 -2.0M0 0L-23.2 -6.2M-23.2 -6.2l-4.4 0.8M-23.2 -6.2l-4.3 -1.2M-23.2 -6.2l-3.4 -2.9M0 0L-20.8 -12.0M-20.8 -12.0l-4.5 -0.3M-20.8 -12.0l-3.9 -2.3M-20.8 -12.0l-2.5 -3.7M0 0L-17.0 -17.0M-17.0 -17.0l-4.2 -1.5M-17.0 -17.0l-3.2 -3.2M-17.0 -17.0l-1.5 -4.2M0 0L-12.0 -20.8M-12.0 -20.8l-3.7 -2.5M-12.0 -20.8l-2.3 -3.9M-12.0 -20.8l-0.3 -4.5M0 0L-6.2 -23.2M-6.2 -23.2l-2.9 -3.4M-6.2 -23.2l-1.2 -4.3M-6.2 -23.2l0.8 -4.4"/><circle r="2.6" fill="currentColor" stroke="none"/></g></g><g fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linecap="round"><g transform="translate(108 72) rotate(-25) scale(0.8)"><path d="M0 0v10M0 0l-4-4M0 0l0-5M0 0l4-4M0 0l-2.5-5M0 0l2.5-5"/><circle cx="0" cy="11" r="1.1"/></g><g transform="translate(96 56) rotate(-40) scale(0.65)"><path d="M0 0v10M0 0l-4-4M0 0l0-5M0 0l4-4M0 0l-2.5-5M0 0l2.5-5"/><circle cx="0" cy="11" r="1.1"/></g><g transform="translate(114 42) rotate(-15) scale(0.55)"><path d="M0 0v10M0 0l-4-4M0 0l0-5M0 0l4-4M0 0l-2.5-5M0 0l2.5-5"/><circle cx="0" cy="11" r="1.1"/></g></g></svg>'
};

function friendList(data) {
  const list = Array.isArray(data) ? data : [];
  return list.map((friend, index) => {
    const { name, url, host, description } = site(friend, `friends.yml 第 ${index + 1} 项`);
    const avatar = String(friend.avatar || '').trim();
    if (avatar && !avatar.startsWith('/') && !/^https:\/\//.test(avatar)) {
      throw new Error(`friends.yml「${name}」的 avatar 要放在站内（/images/friends/xxx.png）或是 https 链接`);
    }
    const note = String(friend.note || '').trim();
    const motif = String(friend.motif || '').trim();
    if (motif && !MOTIFS[motif]) {
      throw new Error(`friends.yml「${name}」的 motif 只能是：${Object.keys(MOTIFS).join(' / ')}`);
    }
    return { name, url, host, description, avatar, note, motif };
  });
}

function renderFriend(friend, root) {
  const avatar = friend.avatar
    ? `<img class="friend-avatar" src="${escapeHtml(friend.avatar.startsWith('/') ? root + friend.avatar.replace(/^\//, '') : friend.avatar)}" alt="" loading="lazy" width="72" height="72" referrerpolicy="no-referrer">`
    : `<span class="friend-avatar friend-avatar-letter" aria-hidden="true">${escapeHtml(Array.from(friend.name)[0].toUpperCase())}</span>`;
  return `<li><a class="friend-card${friend.motif ? ` has-motif motif-${friend.motif}` : ''}" href="${escapeHtml(friend.url)}" target="_blank" rel="noopener friend">
  ${friend.motif ? MOTIFS[friend.motif] : ''}
  <span class="friend-portrait">${avatar}${friend.note ? `<span class="friend-note">${escapeHtml(friend.note)}</span>` : ''}</span>
  <span class="friend-name">${escapeHtml(friend.name)}</span>
  ${friend.description ? `<span class="friend-description">${escapeHtml(friend.description)}</span>` : ''}
  <span class="friend-host">${escapeHtml(friend.host)}<span class="friend-arrow" aria-hidden="true">↗</span></span>
</a></li>`;
}

function renderFriends(friends, config) {
  const root = config.root || '/';
  const site = config.url.replace(/\/?$/, '/');
  const list = friends.length
    ? `<ul class="friend-grid">${friends.map(friend => renderFriend(friend, root)).join('\n')}</ul>`
    : '<p class="friends-empty">这里暂时还空着，期待第一位朋友。</p>';
  // The common swap format, so friends can paste it as is.
  const self = [
    `title: Silen1`,
    `description: ${config.description}`,
    `website: ${site}`,
    `image: ${site}images/avatar.png`
  ].join('\n');
  return `${list}
<section class="friends-self">
  <h2>交换友链<small>an open invitation</small></h2>
  <p>如果您也愿意与本站交换友链，非常欢迎。请在页面下方的评论区留下您的博客信息，我会尽快加上。本站的信息如下，供您参考：</p>
  <pre><code class="language-yaml">${escapeHtml(self)}</code></pre>
  <p class="friends-thanks">谢谢每一位愿意相连的人。</p>
</section>
<section class="post-community friends-community" aria-labelledby="friends-community-title">
  <div class="post-community-heading">
    <h2 id="friends-community-title">留言<small>leave a note</small></h2>
  </div>
  <p class="post-community-intro">欢迎在这里留下您的博客信息，也欢迎随意聊几句。评论由 GitHub Discussions 提供，需要登录 GitHub 账号。</p>
  <script src="https://giscus.app/client.js"
          data-repo="Silen1-king/Silen1-king.github.io"
          data-repo-id="R_kgDOSXxVIg"
          data-category="General"
          data-category-id="DIC_kwDOSXxVIs4DCILS"
          data-mapping="specific"
          data-term="friends/"
          data-strict="1"
          data-reactions-enabled="1"
          data-emit-metadata="0"
          data-input-position="top"
          data-theme="transparent_dark"
          data-lang="zh-CN"
          data-loading="lazy"
          crossorigin="anonymous"
          async>
  </script>
</section>`;
}

function wanderSites(data) {
  const list = Array.isArray(data) ? data : [];
  return list.map((entry, index) => site(entry, `wander.yml 第 ${index + 1} 个网站`));
}

function renderWander(sites) {
  if (!sites.length) return '<p class="friends-empty">还没有收藏。</p>';
  return `<ul class="wander-list">
${sites.map((entry, index) => `  <li><a class="wander-site" href="${escapeHtml(entry.url)}" target="_blank" rel="noopener">
    <span class="wander-name">${escapeHtml(entry.name)}</span>
    <span class="wander-host">${escapeHtml(entry.host)}</span>
    ${entry.description ? `<span class="wander-description">${escapeHtml(entry.description)}</span>` : ''}
  </a></li>`).join('\n')}
</ul>`;
}

function page(meta, type, content) {
  return {
    path: meta.path,
    layout: 'page',
    data: {
      title: meta.title,
      subtitle: meta.subtitle,
      description: meta.description,
      type,
      comments: false,
      content,
      toc: { enable: false }
    }
  };
}

hexo.extend.generator.register('friends', function generateFriends(locals) {
  const friends = friendList(locals.data && locals.data.friends);
  return page(FRIENDS, 'friends', renderFriends(friends, hexo.config));
});

hexo.extend.generator.register('wander', function generateWander(locals) {
  const sites = wanderSites(locals.data && locals.data.wander);
  return page(WANDER, 'wander', renderWander(sites));
});


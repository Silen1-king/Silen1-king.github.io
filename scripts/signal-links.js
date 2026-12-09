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

function friendList(data) {
  const list = Array.isArray(data) ? data : [];
  return list.map((friend, index) => {
    const { name, url, host, description } = site(friend, `friends.yml 第 ${index + 1} 项`);
    const avatar = String(friend.avatar || '').trim();
    if (avatar && !avatar.startsWith('/') && !/^https:\/\//.test(avatar)) {
      throw new Error(`friends.yml「${name}」的 avatar 要放在站内（/images/friends/xxx.png）或是 https 链接`);
    }
    const note = String(friend.note || '').trim();
    return { name, url, host, description, avatar, note };
  });
}

function renderFriend(friend, root) {
  const avatar = friend.avatar
    ? `<img class="friend-avatar" src="${escapeHtml(friend.avatar.startsWith('/') ? root + friend.avatar.replace(/^\//, '') : friend.avatar)}" alt="" loading="lazy" width="72" height="72" referrerpolicy="no-referrer">`
    : `<span class="friend-avatar friend-avatar-letter" aria-hidden="true">${escapeHtml(Array.from(friend.name)[0].toUpperCase())}</span>`;
  return `<li><a class="friend-card" href="${escapeHtml(friend.url)}" target="_blank" rel="noopener friend">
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


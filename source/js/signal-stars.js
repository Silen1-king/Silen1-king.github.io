/* 星罗 (/tags/): choose stars, list the posts under the sky. Several
   stars can be chosen at once: only posts carrying every chosen tag are
   listed, the chosen stars are joined by a line, and stars that could
   still narrow the list stay lit. See scripts/signal-stars.js for the
   markup. */
(function () {
  'use strict';

  const map = document.querySelector('[data-star-map]');
  if (!map) return;
  const dataEl = map.querySelector('[data-star-data]');
  const panel = map.querySelector('[data-star-panel]');
  const hint = map.querySelector('[data-star-hint]');
  const sky = map.querySelector('.star-sky');
  const svg = map.querySelector('.star-lines');
  let data;
  try { data = JSON.parse(dataEl.textContent); } catch (e) { return; }

  const links = Array.from(map.querySelectorAll('.star-link'));
  const byName = new Map(links.map(a => [a.dataset.tag, a]));
  let chosen = [];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function centre(a) {
    const dot = a.querySelector('.star-dot').getBoundingClientRect();
    const box = sky.getBoundingClientRect();
    return [dot.left + dot.width / 2 - box.left, dot.top + dot.height / 2 - box.top];
  }

  // Posts carrying every chosen tag (the posts of the first tag, filtered).
  function matches() {
    if (!chosen.length) return [];
    return data[chosen[0]].posts.filter(p => chosen.every(t => p.g.includes(t)));
  }

  function draw(posts) {
    svg.innerHTML = '';
    links.forEach(a => a.classList.remove('is-near'));
    if (!chosen.length) return;
    const box = sky.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    // Stars that share a post with the current list could narrow it further.
    const near = new Set();
    posts.forEach(p => p.g.forEach(t => { if (!chosen.includes(t) && byName.has(t)) near.add(t); }));
    let out = '';
    if (chosen.length === 1) {
      const [x1, y1] = centre(byName.get(chosen[0]));
      near.forEach(t => {
        const [x2, y2] = centre(byName.get(t));
        out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
      });
    } else {
      // the chosen stars, joined in the order they were chosen
      const pts = chosen.map(t => centre(byName.get(t)).join(',')).join(' ');
      out += `<polyline class="is-chain" points="${pts}"/>`;
    }
    svg.innerHTML = out;
    links.forEach(a => a.classList.toggle('is-near', near.has(a.dataset.tag)));
  }

  function render(push) {
    chosen = chosen.filter(t => Object.prototype.hasOwnProperty.call(data, t));
    links.forEach(a => {
      const on = chosen.includes(a.dataset.tag);
      a.classList.toggle('is-on', on);
      a.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    map.classList.toggle('has-selection', chosen.length > 0);
    const posts = matches();
    draw(posts);
    if (push) {
      const hash = chosen.map(encodeURIComponent).join(',');
      history.replaceState(null, '', hash ? '#' + hash : location.pathname);
    }
    if (!chosen.length) {
      panel.hidden = true;
      hint.hidden = false;
      return;
    }
    const chips = chosen.map(t =>
      `<button type="button" class="star-chip" data-remove="${esc(t)}" aria-label="去掉 ${esc(t)}"><span class="star-panel-hash">#</span>${esc(t)}<span class="star-chip-x" aria-hidden="true">×</span></button>`
    ).join('<span class="star-chip-and" aria-hidden="true">+</span>');
    const list = posts.length
      ? `<ol class="star-panel-list">${posts.map(p =>
          `<li><a href="${esc(p.u)}"><time>${esc(p.d)}</time><span>${esc(p.t)}</span></a></li>`).join('')}</ol>`
      : '<p class="star-panel-empty">没有文章同时带着这几个标签。去掉一个试试。</p>';
    panel.innerHTML = `<div class="star-panel-head">
        <h2 class="star-panel-title">${chips}<small>${posts.length} 篇</small></h2>
        ${chosen.length > 1 ? '<button type="button" class="star-clear" data-clear>清空</button>' : ''}
      </div>${list}`;
    panel.hidden = false;
    hint.hidden = true;
  }

  links.forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const tag = a.dataset.tag;
    chosen = chosen.includes(tag) ? chosen.filter(t => t !== tag) : chosen.concat(tag);
    render(true);
    if (chosen.length && panel.getBoundingClientRect().top > innerHeight - 120) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }));

  panel.addEventListener('click', e => {
    const remove = e.target.closest('[data-remove]');
    if (remove) { chosen = chosen.filter(t => t !== remove.dataset.remove); render(true); return; }
    if (e.target.closest('[data-clear]')) { chosen = []; render(true); }
  });

  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => draw(matches()), 120); });

  const initial = location.hash.slice(1);
  if (initial) {
    chosen = initial.split(',').map(s => { try { return decodeURIComponent(s); } catch (e) { return ''; } });
    render(false);
  }
}());

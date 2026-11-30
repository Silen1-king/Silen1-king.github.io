/* 星罗 (/tags/): choose a star, list its posts under the sky, and draw
   faint lines to the stars that share a post with it. See
   scripts/signal-stars.js for the markup. */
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
  let current = null;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function centre(a) {
    const dot = a.querySelector('.star-dot').getBoundingClientRect();
    const box = sky.getBoundingClientRect();
    return [dot.left + dot.width / 2 - box.left, dot.top + dot.height / 2 - box.top];
  }

  function drawLines(name) {
    svg.innerHTML = '';
    if (!name) return;
    const box = sky.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const near = new Set();
    data[name].posts.forEach(p => p.g.forEach(t => { if (t !== name && byName.has(t)) near.add(t); }));
    const [x1, y1] = centre(byName.get(name));
    let out = '';
    near.forEach(t => {
      const [x2, y2] = centre(byName.get(t));
      out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    });
    svg.innerHTML = out;
    links.forEach(a => a.classList.toggle('is-near', near.has(a.dataset.tag)));
  }

  function select(name, push) {
    if (!data[name]) name = null;
    current = name;
    links.forEach(a => {
      a.classList.toggle('is-on', a.dataset.tag === name);
      a.setAttribute('aria-pressed', a.dataset.tag === name ? 'true' : 'false');
    });
    map.classList.toggle('has-selection', !!name);
    drawLines(name);
    if (!name) {
      panel.hidden = true;
      hint.hidden = false;
      if (push) history.replaceState(null, '', location.pathname);
      return;
    }
    const tag = data[name];
    panel.innerHTML = `<h2 class="star-panel-title"><span class="star-panel-hash">#</span>${esc(name)}<small>${tag.posts.length} 篇</small></h2>
      <ol class="star-panel-list">${tag.posts.map(p =>
        `<li><a href="${esc(p.u)}"><time>${esc(p.d)}</time><span>${esc(p.t)}</span></a></li>`).join('')}</ol>`;
    panel.hidden = false;
    hint.hidden = true;
    if (push) history.replaceState(null, '', '#' + encodeURIComponent(name));
  }

  links.forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    select(current === a.dataset.tag ? null : a.dataset.tag, true);
    if (current && panel.getBoundingClientRect().top > innerHeight - 120) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }));

  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => drawLines(current), 120); });

  const initial = decodeURIComponent(location.hash.slice(1));
  if (initial) select(initial, false);
}());

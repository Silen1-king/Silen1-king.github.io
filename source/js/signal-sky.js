/* The sky over each of the four menu pages' heads: one small, slow scene
   beside the title, drawn on a canvas behind it.
     星河 /archives/    a band of the Milky Way drifting along its length
     星罗 /tags/        scattered stars; now and then a thread joins two
     星宿 /categories/  a star chart turning: 28 mansions, the Dipper
     星槎 /wander/      a raft riding a quiet wave of starlight
     友链 /friends/     the Pleiades: a few sisters, shining together
     图书馆 /library/   an open book; now and then a star lifts off its pages
   Only white, --silver and --gold, and no glow halos: stars are points,
   as in the starfield behind the page. Paused off screen and in hidden tabs;
   with reduced motion each scene draws one still frame. */
(function () {
  'use strict';

  const SCENES = { '/archives/': river, '/tags/': threads, '/categories/': chart, '/wander/': raft, '/friends/': sisters, '/library/': pages };
  const root = (window.CONFIG && CONFIG.root) || '/';
  const rel = '/' + location.pathname.slice(root.length).replace(/index\.html$/, '');
  const scene = SCENES[rel];
  if (!scene) return;
  const head = document.querySelector('.archive-page-header, .main-inner.page .post-header');
  if (!head) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'signal-sky';
  canvas.dataset.scene = scene.name;
  canvas.setAttribute('aria-hidden', 'true');
  head.classList.add('has-sky');
  head.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SILVER = [148, 163, 184], GOLD = [214, 199, 169], WHITE = [255, 255, 255];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

  // A seeded random so the sky is the same on every visit.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;

  let w = 0, h = 0, state = null;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed = 7;
    state = scene.init();
  }

  /* ───── 星河: the Milky Way as seen from the ground ─────
     A long, winding arc that swells into a bright core, split by a dark
     rift, with clumpy star clouds drifting slowly along it. */
  function river() {}
  // The arc's spine: low on the left, rising, with a gentle S in it.
  function spine(u) {
    const x = -0.05 * w + u * 1.1 * w;
    const y = h * (.66 - .32 * u) + Math.sin(u * Math.PI * 2.6 + .3) * h * .17 + Math.sin(u * 11 + 1) * h * .025;
    return [x, y];
  }
  const bulge = u => Math.exp(-Math.pow((u - .55) / .2, 2));
  // Half-width in px: thin at the ends, wide at the core, a little uneven.
  const bandW = u => Math.min(h * .11, 30) * (.55 + .9 * bulge(u) + .22 * Math.sin(u * 17 + 2) + .12 * Math.sin(u * 41));
  // Where the dark rift runs, across the band (in the same units as v).
  const riftV = u => .25 * Math.sin(u * 9 + 1.2) + .12 * Math.sin(u * 23);
  function frameAt(u) {
    const [x, y] = spine(u), [x2, y2] = spine(u + .005);
    const nx = -(y2 - y), ny = x2 - x, len = Math.hypot(nx, ny) || 1;
    return [x, y, nx / len, ny / len];
  }
  river.init = () => {
    // the glow is still, so it is painted once
    const glow = document.createElement('canvas');
    glow.width = canvas.width; glow.height = canvas.height;
    const g2 = glow.getContext('2d');
    g2.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    for (let i = 0; i <= 160; i++) {
      const u = i / 160, b = bulge(u), [x0, y0, nx0, ny0] = frameAt(u);
      const off = gauss() * .5 * bandW(u);
      const x = x0 + nx0 * off, y = y0 + ny0 * off, r = bandW(u) * (1 + rand() * .9);
      const c = mix(mix(SILVER, GOLD, u), WHITE, b * .35);
      const g = g2.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(c, (.006 + .015 * b) * (.5 + rand()))); g.addColorStop(1, rgba(c, 0));
      g2.fillStyle = g; g2.beginPath(); g2.arc(x, y, r, 0, 7); g2.fill();
    }
    g2.globalCompositeOperation = 'destination-out';
    for (let i = 0; i <= 220; i++) {
      const u = rand(), [x, y, nx, ny] = frameAt(u), bw = bandW(u);
      const v = riftV(u) + gauss() * .18;
      const px = x + nx * v * bw, py = y + ny * v * bw, r = bw * (.12 + rand() * .28);
      const g = g2.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(0,0,0,${(.15 + .45 * bulge(u)) * rand()})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      g2.fillStyle = g; g2.beginPath(); g2.arc(px, py, r, 0, 7); g2.fill();
    }
    const clouds = [];
    for (let i = 0; i < 14; i++) clouds.push([rand(), gauss() * .7]);
    const stars = [];
    const n = Math.round(Math.min(900, w * h / 100));
    for (let i = 0; i < n; i++) {
      let u, v;
      if (rand() < .4) { const c = clouds[Math.floor(rand() * clouds.length)]; u = c[0] + gauss() * .035; v = c[1] + gauss() * .35; }
      else { u = rand(); v = gauss() * 1.1; }
      stars.push({ u: (u + 1) % 1, v, r: rand() < .04 ? 1 + rand() * .5 : .35 + rand() * .55,
        a: .3 + rand() * .7, k: rand() });
    }
    return { glow, stars };
  };
  river.draw = (t) => {
    ctx.drawImage(state.glow, 0, 0, w, h);
    const drift = t * .004;
    for (const s of state.stars) {
      const u = (s.u + drift) % 1;
      const [x, y, nx, ny] = frameAt(u), bw = bandW(u), b = bulge(u);
      const inRift = Math.abs(s.v - riftV(u)) < .1 + .08 * b ? .3 : 1;
      const edge = Math.min(u / .1, (1 - u) / .1, 1);
      const tw = .75 + .25 * Math.sin(t * 1.5 + s.k * 40);
      const a = .7 * s.a * edge * inRift * tw * (.45 + .6 * b) * Math.max(0, 1 - Math.abs(s.v) / 2.4);
      ctx.fillStyle = rgba(s.r > 1 ? WHITE : mix(mix(SILVER, GOLD, u), WHITE, b * .5), Math.min(1, a));
      ctx.beginPath(); ctx.arc(x + nx * s.v * bw, y + ny * s.v * bw, s.r, 0, 7); ctx.fill();
    }
  };

  /* ───── 星罗: stars scattered; a thread draws between two, then fades ───── */
  function threads() {}
  threads.init = () => {
    const stars = [];
    const n = Math.round(Math.min(70, w * h / 2600));
    for (let i = 0; i < n; i++) {
      stars.push({ x: w * (.08 + rand() * .9), y: h * (.08 + rand() * .84),
        r: rand() < .15 ? 1.4 + rand() * .8 : .5 + rand() * .7, k: rand() * 9 });
    }
    // pairs of near neighbours, chained into a walk
    const links = [];
    let at = 0;
    for (let i = 0; i < 40; i++) {
      const from = stars[at];
      const near = stars.map((s, j) => [j, Math.hypot(s.x - from.x, s.y - from.y)])
        .filter(([j, d]) => j !== at && d > 30).sort((a, b) => a[1] - b[1]).slice(0, 4);
      const next = near[Math.floor(rand() * near.length)][0];
      links.push([at, next]); at = next;
    }
    return { stars, links };
  };
  threads.draw = (t) => {
    const { stars, links } = state;
    const step = 1.6, life = 7;
    const now = t / step;
    for (let i = Math.max(0, Math.floor(now - life / step)); i <= Math.floor(now); i++) {
      const [a, b] = links[i % links.length];
      const age = t - i * step;
      const grow = Math.min(1, age / 1.2);
      const fade = Math.max(0, 1 - Math.max(0, age - 3) / (life - 3));
      const A = stars[a], B = stars[b];
      ctx.strokeStyle = rgba(SILVER, .35 * fade); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(A.x, A.y);
      ctx.lineTo(A.x + (B.x - A.x) * grow, A.y + (B.y - A.y) * grow); ctx.stroke();
    }
    for (const s of stars) {
      const tw = .55 + .45 * Math.sin(t * .9 + s.k);
      ctx.fillStyle = rgba(WHITE, .35 + .5 * tw * Math.min(1, s.r));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
  };

  /* ───── 星宿: a star chart turning slowly about the pole ───── */
  function chart() {}
  // The Big Dipper, roughly as it sits around the pole (x, y in radii).
  const DIPPER = [[.18, -.62], [.34, -.66], [.47, -.58], [.6, -.46], [.66, -.24], [.88, -.2], [.9, -.42]];
  chart.init = () => {
    const field = [];
    for (let i = 0; i < 90; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand());
      field.push({ a, d, r: .4 + rand() * .8, k: rand() * 9 });
    }
    const mansions = [];
    for (let i = 0; i < 28; i++) mansions.push(.6 + rand() * .8);
    return { field, mansions };
  };
  chart.draw = (t) => {
    const R = Math.min(h * .4, w * .3);
    const cx = w - R - Math.min(72, w * .1), cy = h * .5;
    const rot = t * Math.PI * 2 / 360; // one turn in six minutes
    ctx.lineWidth = 1;
    // rings
    for (const [rr, a] of [[1, .32], [.72, .14], [.38, .1]]) {
      ctx.strokeStyle = rgba(mix(SILVER, GOLD, 1 - rr), a);
      ctx.beginPath(); ctx.arc(cx, cy, R * rr, 0, 7); ctx.stroke();
    }
    // the 28 mansions as ticks of unequal width on the outer ring
    let acc = 0; const total = state.mansions.reduce((s, v) => s + v, 0);
    state.mansions.forEach((m, i) => {
      const a = rot + acc / total * Math.PI * 2; acc += m;
      const long = i % 7 === 0;
      ctx.strokeStyle = rgba(long ? SILVER : WHITE, long ? .55 : .28);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.lineTo(cx + Math.cos(a) * R * (long ? .88 : .94), cy + Math.sin(a) * R * (long ? .88 : .94));
      ctx.stroke();
    });
    // field stars inside the chart
    for (const s of state.field) {
      const a = s.a + rot, d = s.d * R * .96;
      const tw = .6 + .4 * Math.sin(t * .8 + s.k);
      ctx.fillStyle = rgba(WHITE, .18 + .3 * tw);
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s.r, 0, 7); ctx.fill();
    }
    // the Dipper and the pole
    const pts = DIPPER.map(([x, y]) => {
      const a = Math.atan2(y, x) + rot, d = Math.hypot(x, y) * R * .8;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
    });
    ctx.strokeStyle = rgba(SILVER, .4);
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(pts[3][0], pts[3][1]); ctx.stroke();
    for (const [x, y] of pts) {
      ctx.fillStyle = rgba(WHITE, .85); ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = rgba(GOLD, .9); ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, 7); ctx.fill();
  };

  /* ───── 星槎: a raft on a slow wave of starlight ───── */
  function raft() {}
  raft.init = () => {
    const dust = [];
    for (let i = 0; i < 60; i++) dust.push({ x: rand(), y: rand() * .7, r: .4 + rand() * .8, k: rand() * 9 });
    return { dust };
  };
  const waveY = (x, t) => h * .7 + Math.sin(x / w * Math.PI * 3 - t * .5) * h * .05 + Math.sin(x / w * 11 + t * .3) * h * .015;
  raft.draw = (t) => {
    for (const d of state.dust) {
      const tw = .5 + .5 * Math.sin(t * .7 + d.k);
      ctx.fillStyle = rgba(WHITE, .15 + .4 * tw);
      ctx.beginPath(); ctx.arc(d.x * w, d.y * h, d.r, 0, 7); ctx.fill();
    }
    // the wave: a river of sparks rather than a line
    for (let x = 0; x <= w; x += 3) {
      const y = waveY(x, t);
      const edge = Math.min(x / (w * .25), (w - x) / (w * .1), 1);
      const tw = .5 + .5 * Math.sin(x * .7 + t * 2);
      ctx.fillStyle = rgba(mix(SILVER, GOLD, x / w), (.15 + .35 * tw) * edge);
      ctx.fillRect(x, y, 1.2, 1.2);
    }
    // the raft drifts slowly from right to left, then comes round again
    const span = w * .5;
    const rx = w * .97 - ((t * 6) % (span + 40));
    const fadeIn = Math.min(1, (w * .97 - rx) / 40, (rx - (w * .97 - span)) / 40 + 0.0001);
    const ry = waveY(rx, t);
    const tilt = Math.atan2(waveY(rx + 6, t) - waveY(rx - 6, t), 12);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fadeIn));
    ctx.translate(rx, ry); ctx.rotate(tilt);
    ctx.strokeStyle = rgba(WHITE, .7); ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    // logs
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-15, -1.5 - i * 2.2); ctx.lineTo(15, -1.5 - i * 2.2); ctx.stroke(); }
    // mast, sail, lantern
    ctx.beginPath(); ctx.moveTo(2, -7); ctx.lineTo(2, -30); ctx.stroke();
    ctx.fillStyle = rgba(WHITE, .05); ctx.strokeStyle = rgba(WHITE, .5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(3, -28); ctx.quadraticCurveTo(14, -19, 3, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
    // the lantern: one small champagne point, no halo
    ctx.fillStyle = rgba(GOLD, .95); ctx.beginPath(); ctx.arc(-11, -13, 1.5, 0, 7); ctx.fill();
    ctx.strokeStyle = rgba(WHITE, .5); ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-11, -11.5); ctx.stroke();
    ctx.restore();
  };

  /* ───── 友链: the Pleiades, a small group shining together ───── */
  function sisters() {}
  // The brightest few, roughly as they sit in the sky (x, y in radii; brightness).
  const PLEIADES = [[0, 0, 1], [-.9, .05, .8], [-.93, -.14, .5], [.12, .36, .75], [.62, .18, .8],
    [.5, -.32, .75], [.8, -.55, .6], [.86, -.14, .45], [.96, -.7, .4]];
  sisters.init = () => {
    const field = [];
    for (let i = 0; i < 70; i++) field.push({ x: rand(), y: rand(), r: .4 + rand() * .7, k: rand() * 9 });
    const faint = [];
    for (let i = 0; i < 26; i++) faint.push({ x: gauss() * 1.1, y: gauss() * .8, r: .4 + rand() * .5, k: rand() * 9 });
    return { field, faint };
  };
  sisters.draw = (t) => {
    const R = Math.min(h * .3, w * .17);
    const cx = w * .64, cy = h * .48;
    for (const s of state.field) {
      const tw = .6 + .4 * Math.sin(t * .8 + s.k);
      ctx.fillStyle = rgba(WHITE, .12 + .25 * tw);
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 7); ctx.fill();
    }
    for (const s of state.faint) {
      const tw = .6 + .4 * Math.sin(t * .9 + s.k);
      ctx.fillStyle = rgba(WHITE, .2 + .3 * tw);
      ctx.beginPath(); ctx.arc(cx + s.x * R, cy + s.y * R, s.r, 0, 7); ctx.fill();
    }
    PLEIADES.forEach(([x, y, b], i) => {
      const px = cx + x * R, py = cy + y * R;
      const tw = .8 + .2 * Math.sin(t * .7 + i * 1.7);
      if (b >= .75) {
        // the brightest get thin cross spikes, as in the starfield
        const len = 3 + 5 * b;
        ctx.fillStyle = rgba(mix(SILVER, GOLD, i / PLEIADES.length), .3 * b * tw);
        ctx.fillRect(px - len, py - .5, len * 2, 1);
        ctx.fillRect(px - .5, py - len, 1, len * 2);
      }
      ctx.fillStyle = rgba(WHITE, (.55 + .4 * b) * tw);
      ctx.beginPath(); ctx.arc(px, py, .8 + 1.1 * b, 0, 7); ctx.fill();
    });
  };

  /* ───── 图书馆: an open book, a star now and then rising off its pages ───── */
  function pages() {}
  pages.init = () => {
    const field = [];
    for (let i = 0; i < 60; i++) field.push({ x: rand(), y: rand(), r: .4 + rand() * .6, k: rand() * 9 });
    const motes = [];
    for (let i = 0; i < 16; i++) motes.push({ u: rand() * 2 - 1, k: rand(), v: .05 + rand() * .06, d: rand() * 2 - 1 });
    return { field, motes };
  };
  pages.draw = (t) => {
    for (const s of state.field) {
      const tw = .6 + .4 * Math.sin(t * .8 + s.k);
      ctx.fillStyle = rgba(WHITE, .1 + .22 * tw);
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 7); ctx.fill();
    }
    const S = Math.min(h * .22, w * .1);
    const cx = w * .66, cy = h * .74;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // two pages bowing up from the spine, a few lines of text on each
    ctx.strokeStyle = rgba(WHITE, .55); ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + side * S * .5, cy - S * .28, cx + side * S * 1.25, cy - S * .12);
      ctx.lineTo(cx + side * S * 1.25, cy + S * .1);
      ctx.quadraticCurveTo(cx + side * S * .5, cy - S * .04, cx, cy + S * .18);
      ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, .16);
      for (let i = 1; i <= 3; i++) {
        const k = i / 4.4;
        ctx.beginPath();
        ctx.moveTo(cx + side * S * .16, cy - S * .02 + k * S * .14);
        ctx.quadraticCurveTo(cx + side * S * .55, cy - S * .22 + k * S * .18, cx + side * S * 1.1, cy - S * .08 + k * S * .14);
        ctx.stroke();
      }
      ctx.strokeStyle = rgba(WHITE, .55);
    }
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + S * .18); ctx.stroke();
    // motes: rise from the gutter, drift aside, fade into the field
    for (const m of state.motes) {
      const life = (t * m.v + m.k) % 1;
      const x = cx + m.u * S * .5 * (1 - life) + m.d * S * 1.4 * life;
      const y = cy - S * .2 - life * h * .7;
      const a = Math.sin(life * Math.PI);
      ctx.fillStyle = rgba(mix(GOLD, WHITE, life), .85 * a);
      ctx.beginPath(); ctx.arc(x, y, .7 + (1 - life) * .8, 0, 7); ctx.fill();
    }
    ctx.restore();
  };

  let visible = true, raf = 0;
  const t0 = performance.now() - 20000;
  function frame(now) {
    raf = 0;
    ctx.clearRect(0, 0, w, h);
    scene.draw(still ? 40 : (now - t0) / 1000);
    if (!still && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  resize();
  kick();
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); kick(); }, 150); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
}());

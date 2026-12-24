(function() {
  'use strict';

  // 深空星图: the still sky behind every page. 1–1.6px stars whose opacity
  // stands in for magnitude, a river of finer stars, short spikes on the
  // brightest few (no glow, no blur, nothing moves), two
  // hairline orbit arcs and a few + marks in the margins. Drawn once,
  // and again only when the window changes size. The layout is seeded, so a
  // page always shows the same sky. The mouse lights it up: see Starlight
  // below.
  const canvas = document.createElement('canvas');
  canvas.className = 'signal-starfield';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return;

  const seeded = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  let drawnW = 0;
  let drawnH = 0;
  let stars = [];

  function draw() {
    const width = window.innerWidth;
    // Taller than the view, so the phone's address bar sliding away never
    // shows an edge and never forces a redraw.
    const height = Math.max(window.innerHeight, window.screen?.height || 0);
    if (width === drawnW && Math.abs(height - drawnH) < 120) return;
    drawnW = width;
    drawnH = height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

    const random = seeded(1729);
    stars = [];

    // A faint river of extra stars across the sky, lower left to upper
    // right, like the Milky Way seen with the eye: only more and finer
    // stars, no haze.
    const river = (x, y) => {
      const d = (y - height * 0.95 + x * (height * 0.75 / width)) / (height * 0.18);
      return Math.exp(-d * d);
    };

    // Stars: about one per 4,000 px², plus as many again along the river.
    // Most are faint; one in thirty is bright, and the brightest few carry
    // short four-point spikes, drawn as hairlines, never blurred.
    const count = Math.round(width * height / 4000);
    const bright = [];
    for (let i = 0; i < count * 2; i++) {
      const x = random() * width;
      const y = random() * height;
      if (i >= count && random() > river(x, y)) continue;
      const roll = random();
      const alpha = roll > 0.967 ? 0.55 + random() * 0.35 : 0.08 + Math.pow(random(), 1.9) * 0.36;
      const size = roll > 0.967 ? 1.6 : (random() < 0.35 ? 1.3 : 1);
      // A slight warm or cool cast, as real stars have.
      const tint = random();
      const color = tint < 0.18 ? '214, 199, 169' : (tint < 0.45 ? '176, 190, 212' : '236, 239, 244');
      context.fillStyle = `rgba(${color}, ${alpha.toFixed(3)})`;
      context.fillRect(x, y, size, size);
      stars.push({ x: x + size / 2, y: y + size / 2, alpha, color, glow: 0 });
      if (roll > 0.993) bright.push([x + size / 2, y + size / 2, color]);
    }

    // Spikes on the brightest: a thin cross that fades to nothing.
    bright.forEach(([x, y, color]) => {
      const len = 5 + random() * 6;
      [[1, 0], [0, 1]].forEach(([dx, dy]) => {
        const g = context.createLinearGradient(x - dx * len, y - dy * len, x + dx * len, y + dy * len);
        g.addColorStop(0, `rgba(${color}, 0)`);
        g.addColorStop(0.5, `rgba(${color}, .55)`);
        g.addColorStop(1, `rgba(${color}, 0)`);
        context.fillStyle = g;
        if (dx) context.fillRect(x - len, y - 0.5, len * 2, 1);
        else context.fillRect(x - 0.5, y - len, 1, len * 2);
      });
      context.fillStyle = 'rgba(244, 246, 250, .95)';
      context.fillRect(x - 1, y - 1, 2, 2);
    });

    context.lineWidth = 1;

    // Two orbit arcs, mostly off-screen: only their curve crosses a corner.
    const orbit = (cx, cy, rx, ry, rotation, from, to, alpha) => {
      context.beginPath();
      context.ellipse(cx, cy, rx, ry, rotation, from, to);
      context.strokeStyle = `rgba(236, 239, 244, ${alpha})`;
      context.stroke();
    };
    orbit(width * 1.02, height * -0.06, width * 0.34, height * 0.46, 0.18, Math.PI * 0.5, Math.PI * 1.05, 0.055);
    orbit(width * -0.08, height * 1.04, width * 0.42, height * 0.4, -0.12, Math.PI * 1.48, Math.PI * 2.02, 0.045);
    // A body on the first orbit.
    const a = Math.PI * 0.82;
    const bx = width * 1.02 + Math.cos(a) * width * 0.34 * Math.cos(0.18) - Math.sin(a) * height * 0.46 * Math.sin(0.18);
    const by = height * -0.06 + Math.cos(a) * width * 0.34 * Math.sin(0.18) + Math.sin(a) * height * 0.46 * Math.cos(0.18);
    context.fillStyle = 'rgba(214, 199, 169, .5)';
    context.fillRect(bx - 1, by - 1, 2, 2);

    // Chart marks: small + crosses in the margins, away from the text.
    [[0.022, 0.3], [0.955, 0.82], [0.045, 0.86], [0.93, 0.29]].forEach(([fx, fy]) => {
      const x = Math.round(fx * width) + 0.5;
      const y = Math.round(fy * height) + 0.5;
      context.strokeStyle = 'rgba(214, 199, 169, .3)';
      context.beginPath();
      context.moveTo(x - 4, y);
      context.lineTo(x + 4, y);
      context.moveTo(x, y - 4);
      context.lineTo(x, y + 4);
      context.stroke();
    });
    drawPixel();
  }

  // The NASA pixel (home page only): one star in the colour of the pixel I
  // adopted, placed by signal.js beside the Earth. In the chart it is as
  // dim as its colour; the mouse lights it red, never white.
  let pixel = null;
  const PIXEL = { color: '87, 51, 53', lit: '226, 132, 136', label: '#604907' };
  function drawPixel() {
    if (!pixel) return;
    const x = pixel.x * drawnW / document.documentElement.clientWidth;
    const y = pixel.y;
    context.fillStyle = `rgb(${PIXEL.color})`;
    context.fillRect(x - 1, y - 1, 2, 2);
    stars.push({ x, y, alpha: 0.5, color: PIXEL.lit, glow: 0, pixel: true });
  }
  window.signalStarfield = {
    pixel(x, y) {
      pixel = { x, y };
      // Redraw the chart, which places the pixel again.
      drawnW = 0;
      draw();
    }
  };

  draw();
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(draw, 150);
  }, { passive: true });

  /* ───── Starlight ─────
     The sky answers the mouse. Stars near the pointer brighten and the
     constellations between them draw themselves, then both fade once it has
     passed. A press on open sky sends a wave of light outwards. No star ever
     moves, and the constellations are fixed too: the pointer only shows what
     is already there. Over a list's text it dims, and inside an article it
     keeps to a faint light with no lines, so nothing competes with reading.
     Mouse only; off with reduced motion. */
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;

  const REACH = 210;
  const WAVE_REACH = 620;
  const WAVE_LIFE = 1700;
  const WAVE_WIDTH = 52;
  const READING = `${window.CONFIG?.page?.isPost ? '.post-block' : '.diary-room'}, .comments, input, textarea, dialog, .popup`;
  const TEXT = 'p, li, dt, dd, td, th, h1, h2, h3, h4, h5, h6, a, time';
  // How bright the stars, and how clear the lines, for what is under the mouse.
  const SKY = { stars: 1, lines: 1 };
  const LIST = { stars: 0.75, lines: 0.5 };
  const PAGE = { stars: 0.45, lines: 0 };
  const CONTROL = 'a, button, [role="button"], summary, label, select';
  const clamp = value => Math.min(1, Math.max(0, value));

  const layer = document.createElement('canvas');
  layer.className = 'signal-starfield';
  layer.setAttribute('aria-hidden', 'true');
  const light = layer.getContext('2d');
  // 暗室 lights its stars amber (signal-pages.styl).
  const tint = getComputedStyle(document.body).getPropertyValue('--starlight').trim();
  const LINE = tint || '176, 190, 212';

  const pointer = { x: 0, y: 0, on: false, over: SKY };
  const waves = [];
  let charted = null;
  let threads = [];
  // The levels above, eased as the pointer moves from one to another.
  let strength = 0;
  let lines = 0;
  let last = 0;
  let raf = 0;

  // The constellations: the brighter stars, kept apart, each joined to its
  // near neighbours unless a third star sits between the two (a relative
  // neighbourhood graph), so lines never cross and never crowd.
  function chart() {
    charted = stars;
    layer.width = canvas.width;
    layer.height = canvas.height;
    layer.style.height = canvas.style.height;
    light.setTransform(canvas.width / drawnW, 0, 0, canvas.width / drawnW, 0, 0);
    const nodes = stars.filter(star => star.pixel);
    [...stars].sort((a, b) => b.alpha - a.alpha).forEach(star => {
      if (star.alpha < 0.14 || star.pixel) return;
      if (nodes.every(node => Math.hypot(node.x - star.x, node.y - star.y) > 58)) nodes.push(star);
    });
    nodes.forEach(node => { node.node = true; });
    threads = [];
    nodes.forEach((a, i) => {
      const near = nodes.filter(node => node !== a && Math.hypot(node.x - a.x, node.y - a.y) < 150);
      near.forEach(b => {
        if (nodes.indexOf(b) < i) return;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const between = near.some(c => c !== b &&
          Math.max(Math.hypot(c.x - a.x, c.y - a.y), Math.hypot(c.x - b.x, c.y - b.y)) < length);
        if (!between) threads.push({ a, b, length, drawn: 0 });
      });
    });
  }

  function frame(now) {
    raf = 0;
    if (charted !== stars) chart();
    const dt = Math.min(50, now - last);
    last = now;
    // Quick to light, slow to fade, like the cursor's afterglow.
    const ease = ms => 1 - Math.exp(-dt / ms);
    let busy = false;
    const settle = (value, target, ms) => {
      if (Math.abs(target - value) < 0.004) return target;
      busy = true;
      return value + (target - value) * ease(ms);
    };

    strength = settle(strength, pointer.on ? pointer.over.stars : 0, 180);
    lines = settle(lines, pointer.over.lines, 180);
    while (waves.length && now - waves[0].t > WAVE_LIFE) waves.shift();
    const fronts = waves.map(({ x, y, t }) => {
      const k = clamp((now - t) / WAVE_LIFE);
      return { x, y, r: WAVE_REACH * (1 - Math.pow(1 - k, 2)), power: Math.pow(1 - k, 0.8) };
    });
    if (fronts.length) busy = true;

    light.clearRect(0, 0, drawnW, drawnH);
    for (const star of stars) {
      const near = clamp(1 - Math.hypot(star.x - pointer.x, star.y - pointer.y) / REACH);
      let target = strength * near * near * (3 - 2 * near);
      for (const front of fronts) {
        const off = (Math.hypot(star.x - front.x, star.y - front.y) - front.r) / WAVE_WIDTH;
        if (Math.abs(off) < 2.5) target = Math.max(target, front.power * Math.exp(-off * off));
      }
      star.glow = settle(star.glow, target, target > star.glow ? 80 : 620);
    }

    light.lineWidth = 1;
    for (const thread of threads) {
      const { a, b, length } = thread;
      const lit = Math.min(a.glow, b.glow);
      if (lit < 0.02) {
        thread.drawn = 0;
        continue;
      }
      // A line starts from whichever star the light reached first, and stops
      // short of both, as on a printed star chart.
      if (!thread.drawn) thread.from = a.glow >= b.glow ? a : b;
      if (lit > 0.12) thread.drawn = settle(thread.drawn, 1, 160);
      if (!thread.drawn) continue;
      const from = thread.from;
      const to = from === a ? b : a;
      const ux = (to.x - from.x) / length;
      const uy = (to.y - from.y) / length;
      const end = 6 + (length - 12) * thread.drawn;
      light.strokeStyle = `rgba(${LINE}, ${(0.5 * lines * Math.sqrt(a.glow * b.glow)).toFixed(3)})`;
      light.beginPath();
      light.moveTo(from.x + ux * 6, from.y + uy * 6);
      light.lineTo(from.x + ux * end, from.y + uy * end);
      light.stroke();
    }

    for (const star of stars) {
      const { x, y, glow } = star;
      if (glow < 0.01) continue;
      const color = tint || star.color;
      const size = star.node ? 1.6 + glow * 1.2 : 1 + glow * 0.6;
      light.fillStyle = `rgba(${color}, ${((star.node ? 1 : 0.7) * glow).toFixed(3)})`;
      light.fillRect(x - size / 2, y - size / 2, size, size);
      // The stars of a constellation get the same thin spikes as the
      // brightest ones have on their own.
      if (star.node && glow > 0.35) {
        const arm = 7 * (glow - 0.35) / 0.65;
        light.fillStyle = `rgba(${color}, ${(0.4 * glow).toFixed(3)})`;
        light.fillRect(x - arm, y - 0.5, arm * 2, 1);
        light.fillRect(x - 0.5, y - arm, 1, arm * 2);
      }
      // Lit, the pixel names itself.
      if (star.pixel && glow > 0.3) {
        light.font = '11px "JetBrains Mono", ui-monospace, monospace';
        light.fillStyle = `rgba(${star.color}, ${(0.9 * (glow - 0.3) / 0.7).toFixed(3)})`;
        light.fillText(PIXEL.label, x + 9, y - 7);
      }
    }
    if (busy) kick();
  }

  function kick() {
    if (raf) return;
    // After a rest, start counting from now rather than from the last frame.
    if (performance.now() - last > 100) last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function place(event) {
    // The canvas is as wide as the window but shown without the scrollbar's
    // share, so the pointer is scaled to match.
    pointer.x = event.clientX * drawnW / document.documentElement.clientWidth;
    pointer.y = event.clientY;
    const over = selector => Boolean(event.target.closest?.(selector));
    pointer.over = over(READING) ? PAGE : (over(TEXT) ? LIST : SKY);
    pointer.on = true;
    if (!layer.isConnected) canvas.after(layer);
    kick();
  }

  function leave() {
    pointer.on = false;
    kick();
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') place(event);
  }, { passive: true });
  window.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    place(event);
    if (pointer.over !== SKY || event.target.closest?.(CONTROL)) return;
    waves.push({ x: pointer.x, y: pointer.y, t: performance.now() });
    if (waves.length > 4) waves.shift();
  }, { passive: true });
  document.addEventListener('mouseout', event => {
    if (!event.relatedTarget) leave();
  });
  // The comments are another page: the mouse is no longer over this one.
  document.addEventListener('mouseover', event => {
    if (event.target.tagName === 'IFRAME') leave();
  });
})();

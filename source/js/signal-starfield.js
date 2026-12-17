(function() {
  'use strict';

  // 深空星图: the still sky behind every page. 1–1.6px stars whose opacity
  // stands in for magnitude, a river of finer stars, short spikes on the
  // brightest few (no glow, no blur, nothing moves), two
  // hairline orbit arcs and a few + marks in the margins. Drawn once,
  // and again only when the window changes size. The layout is seeded, so a
  // page always shows the same sky.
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
  }

  draw();
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(draw, 150);
  }, { passive: true });
})();

/* global CONFIG */

// SIGNAL interface: the hero's star-cluster wordmark and star rule, the moon at the
// end of a post, 星河 filters, and small header behaviour.
// The mouse only nudges what is already there: brushing the Earth on the
// hero turns it. The stars answer it in signal-starfield.js, and the cursor
// itself is drawn by signal-cursor.js. None of it runs for touch, and what
// moves stays still with reduced motion.
(function() {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

  // NexT calls window.anime() for back-to-top and TOC jumps, but only ships
  // anime.js when motion is on. Stand in with native scrolling, keeping
  // headings clear of the fixed header.
  if (typeof window.anime !== 'function') {
    window.anime = ({ targets, scrollTop, complete }) => {
      if (!targets || typeof scrollTop !== 'number') return;
      const page = targets === document.scrollingElement;
      const headerHeight = page && scrollTop > 0 ? ($('.header')?.offsetHeight || 0) : 0;
      (page ? window : targets).scrollTo({ top: Math.max(0, scrollTop - headerHeight), behavior: reduceMotion ? 'auto' : 'smooth' });
      if (complete) setTimeout(complete, 500);
    };
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // The hero's rule, with a heart in the middle. blog-intro.js draws the same rule (starRule) as
  // its line lands; keep the two in step.
  // The hero's column: the same width as the post list below it (the
  // --page-w column less its gutters). Everything in the hero that moves
  // stays inside it; outside it there is only the still sky.
  // blog-intro.js has the same rule (heroColumn); keep the two in step.
  function heroColumn(width) {
    const page = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--page-w')) || 960;
    const w = Math.min(width, page) - 32;
    return [(width - w) / 2, w];
  }

  function drawStarRule(context, width, y) {
    const [x0, w] = heroColumn(width);
    const mid = width / 2;
    const gap = 16;
    const line = context.createLinearGradient(x0, 0, x0 + w, 0);
    line.addColorStop(0, 'rgba(255, 255, 255, 0)');
    line.addColorStop(0.08, 'rgba(255, 255, 255, .1)');
    line.addColorStop(0.92, 'rgba(255, 255, 255, .1)');
    line.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = line;
    const row = Math.round(y);
    context.fillRect(x0, row, mid - gap - x0, 1);
    context.fillRect(mid + gap, row, x0 + w - mid - gap, 1);
    heartGlyph(context, mid, row + 0.5, 5, 'rgba(214, 199, 169, .8)');
  }

  // The Earth rising over the moon's horizon (the star rule), turning
  // slowly. The ocean, the air and the rim are drawn once per size; the
  // continents (Natural Earth coastlines, signal-earth-land.js) are a
  // texture in longitude and latitude, read through a lookup table built
  // once, so each frame only shifts the longitude: one turn every three
  // minutes. No clouds.
  const TURN_SECONDS = 180;
  function buildEarth(width, height, base) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [colX, colW] = heroColumn(width);
    // Narrower than the column, so the column reads as the frame.
    const R = Math.min(colW * (width < 760 ? 0.46 : 0.4), height * 0.56);
    const cx = width / 2;
    const cy = base + R * 0.18;
    const top = cy - R;
    const SKY = getComputedStyle(document.documentElement).getPropertyValue('--void').trim() || '#07090e';

    // Day and night: the sun is fixed off to the upper left, a little in
    // front, so the terminator stays put on screen while the continents
    // turn through it from the day side into the night. The twilight band
    // is soft. Shared by the ocean's shadow (drawn once) and the land.
    const SUN = [-0.8, 0.28, 0.53];
    const daylight = (sx, sy, sz) => {
      const d = sx * SUN[0] + sy * SUN[1] + sz * SUN[2];
      const t = Math.min(1, Math.max(0, (d + 0.1) / 0.28));
      return t * t * (3 - 2 * t);
    };

    // The still part: air, ocean, nothing below the horizon.
    const still = document.createElement('canvas');
    still.width = Math.round(width * dpr);
    still.height = Math.round(height * dpr);
    const ctx = still.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.rect(colX, 0, colW, base);
    ctx.clip();
    const air = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.08);
    air.addColorStop(0, 'rgba(150, 190, 225, .07)');
    air.addColorStop(1, 'rgba(150, 190, 225, 0)');
    ctx.fillStyle = air;
    ctx.fillRect(cx - R * 1.1, cy - R * 1.1, R * 2.2, R * 2.2);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    // The Earth hides the stars behind it.
    ctx.fillStyle = '#080b12';
    ctx.fill();
    const ocean = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.55, R * 0.05, cx, cy, R);
    ocean.addColorStop(0, 'rgba(150, 175, 200, .12)');
    ocean.addColorStop(0.5, 'rgba(70, 110, 150, .09)');
    ocean.addColorStop(1, 'rgba(18, 28, 46, .05)');
    ctx.fillStyle = ocean;
    ctx.fill();
    // The night side of the ocean, a shadow painted once.
    {
      const sk = 0.5;
      const sw = Math.ceil(R * 2 * sk);
      const night = document.createElement('canvas');
      night.width = sw;
      night.height = sw;
      const nctx = night.getContext('2d');
      const shadow = nctx.createImageData(sw, sw);
      for (let j = 0; j < sw; j++) {
        for (let i = 0; i < sw; i++) {
          const sx = (i + 0.5) / sw * 2 - 1;
          const sy = 1 - (j + 0.5) / sw * 2;
          const rr = sx * sx + sy * sy;
          if (rr >= 1) continue;
          const p = (j * sw + i) * 4;
          shadow.data[p] = 4;
          shadow.data[p + 1] = 6;
          shadow.data[p + 2] = 10;
          shadow.data[p + 3] = (1 - daylight(sx, sy, Math.sqrt(1 - rr))) * 0.62 * 255;
        }
      }
      nctx.putImageData(shadow, 0, 0);
      ctx.save();
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(night, cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
    }

    // The turning part, at half resolution and smoothed when drawn.
    const k = width < 760 ? 1 : 0.7;
    const gw = Math.ceil(R * 2 * k);
    const gh = Math.max(1, Math.ceil((base - top) * k));
    const globe = document.createElement('canvas');
    globe.width = gw;
    globe.height = gh;
    const gctx = globe.getContext('2d');
    const image = gctx.createImageData(gw, gh);
    const pixels = image.data;

    // Lookup: for each texel inside the disc, its latitude row, its
    // longitude (in half degrees) relative to the centre meridian, and how
    // lit it is (sun to the upper left, darker towards the rim).
    const lat0 = -18 * Math.PI / 180;
    // Axial tilt: the north pole leans 23.4° to the right on screen.
    const tilt = 23.4 * Math.PI / 180;
    const tc = Math.cos(tilt);
    const ts = Math.sin(tilt);
    const index = [];
    const rows = [];
    const lons = [];
    const shades = [];
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const sx = ((i + 0.5) / k - R) / R;
        const sy = (cy - (top + (j + 0.5) / k)) / R;
        const X = sx * tc - sy * ts;
        const Y = sx * ts + sy * tc;
        const rho = Math.hypot(X, Y);
        if (rho >= 1 || rho === 0) continue;
        const c = Math.asin(rho);
        const lat = Math.asin(Math.cos(c) * Math.sin(lat0) + Y * Math.sin(c) * Math.cos(lat0) / rho);
        const lon = Math.atan2(X * Math.sin(c), rho * Math.cos(c) * Math.cos(lat0) - Y * Math.sin(c) * Math.sin(lat0));
        const light = Math.max(0, 1 - Math.hypot(sx + 0.25, -sy + 0.55) * 0.75);
        const edge = Math.sqrt(1 - rho * rho);
        const day = daylight(sx, sy, edge);
        index.push((j * gw + i) * 4);
        rows.push(Math.min(718.999, Math.max(0, (90 - lat * 180 / Math.PI) * 4 - 0.5)));
        lons.push(lon * 720 / Math.PI);
        // Fade the last pixel at the rim so the edge is not stair-stepped.
        // On the night side the land is only just there.
        shades.push((0.25 + light * 0.75) * (0.35 + edge * 0.65) * Math.min(1, (1 - rho) * R * k) * (0.12 + day * 0.88));
      }
    }
    const count = index.length;
    const at = Int32Array.from(index);
    const row = Float32Array.from(rows);
    const lonOf = Float32Array.from(lons);
    const shade = Float32Array.from(shades);

    const paint = seconds => {
      const land = landMask();
      // Longitudes in quarter degrees (the land grid).
      const turn = seconds / TURN_SECONDS * 1440;
      const landShift = 1140 - turn; // 105°E faces us at the start; the land moves west to east
      pixels.fill(0);
      for (let n = 0; n < count; n++) {
        const s = shade[n];
        // Coastlines read bilinearly from the 0.25° grid, so they are smooth.
        const rf = row[n];
        const r0 = rf | 0;
        const fr = rf - r0;
        const lf = ((lonOf[n] + landShift - 0.5) % 1440 + 1440) % 1440;
        const c0 = lf | 0;
        const c1 = (c0 + 1) % 1440;
        const fc = lf - c0;
        let cover = 0;
        if (land) {
          const a0 = r0 * 1440;
          const a1 = a0 + 1440;
          cover = (land[a0 + c0] * (1 - fc) + land[a0 + c1] * fc) * (1 - fr)
            + (land[a1 + c0] * (1 - fc) + land[a1 + c1] * fc) * fr;
          cover = Math.min(1, Math.max(0, (cover - 0.2) / 0.6));
        }
        const a = cover * (0.01 + s * 0.22);
        if (a <= 0) continue;
        // Land in the moon's champagne.
        const p = at[n];
        pixels[p] = 196;
        pixels[p + 1] = 182;
        pixels[p + 2] = 150;
        pixels[p + 3] = a * 255;
      }
      gctx.putImageData(image, 0, 0);
    };

    const limb = (target, alpha) => {
      const g = target.createLinearGradient(cx - R, cy - R, cx + R, cy);
      g.addColorStop(0, `rgba(214, 199, 169, ${0.24 * alpha})`);
      g.addColorStop(0.5, `rgba(160, 195, 225, ${0.14 * alpha})`);
      g.addColorStop(1, `rgba(160, 195, 225, ${0.05 * alpha})`);
      target.save();
      target.beginPath();
      target.rect(colX, 0, colW, base);
      target.clip();
      target.strokeStyle = g;
      target.lineWidth = 1;
      target.beginPath();
      target.arc(cx, cy, R, 0, Math.PI * 2);
      target.stroke();
      target.restore();
    };

    let painted = -1;
    return {
      // Where it sits, for what is placed around it (the NASA pixel).
      cx, cy, R,
      // Is this point (in canvas pixels) on the part of the globe that shows?
      holds: (x, y) => y < base && Math.hypot(x - cx, y - cy) < R,
      // Page seconds the globe turns in while its middle moves this far.
      secondsFor: dx => dx / R / (Math.PI * 2) * TURN_SECONDS,
      // seconds: page time; the texture is repainted at most 20 times a
      // second, which is plenty for something this slow.
      // set: 0 to 1, how far the Earth has gone down behind the horizon.
      draw(target, seconds, alpha, set = 0) {
        const sink = set * (base - top);
        if (sink >= base - top) return;
        const step = Math.floor(seconds * 20);
        if (step !== painted) {
          painted = step;
          paint(seconds);
        }
        target.save();
        target.beginPath();
        target.rect(colX, 0, colW, base);
        target.clip();
        target.translate(0, sink);
        target.globalAlpha = alpha;
        target.drawImage(still, 0, 0, width, height);
        target.imageSmoothingEnabled = true;
        target.imageSmoothingQuality = 'high';
        target.drawImage(globe, cx - R, top, gw / k, gh / k);
        target.globalAlpha = 1;
        limb(target, alpha);
        target.restore();
        // The lower part of the Earth fades into the horizon haze, so it
        // rises out of the sky instead of sitting on the line as a cut-off
        // block. Only the Earth is on this canvas yet, so erasing is safe.
        const haze = (base - top) * 0.32;
        const fade = target.createLinearGradient(0, base - haze, 0, base);
        fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
        fade.addColorStop(1, 'rgba(0, 0, 0, .9)');
        target.save();
        target.globalCompositeOperation = 'destination-out';
        target.fillStyle = fade;
        target.fillRect(colX, base - haze, colW, haze);
        target.restore();
        // The haze thins the Earth, but no star shines through it: put the
        // plain dark of the sky behind the whole disc.
        target.save();
        target.beginPath();
        target.rect(colX, 0, colW, base);
        target.clip();
        target.globalCompositeOperation = 'destination-over';
        target.fillStyle = SKY;
        target.beginPath();
        target.arc(cx, cy + sink, R, 0, Math.PI * 2);
        target.fill();
        target.restore();
      }
    };
  }

  // signal-earth-land.js, decoded once into one byte per 0.25° cell.
  let landCells = null;
  function landMask() {
    if (landCells || !window.signalLand) return landCells;
    landCells = new Uint8Array(1440 * 720);
    window.signalLand.split(',').forEach((line, row) => {
      let col = 0;
      line.split('.').forEach((run, i) => {
        const n = parseInt(run, 36);
        if (i % 2) landCells.fill(1, row * 1440 + col, row * 1440 + col + n);
        col += n;
      });
    });
    return landCells;
  }

  // Two small figures sitting side by side on the horizon, seen from behind,
  // leaning back on their hands and watching the Earth. Plain silhouettes
  // with a hairline of earthlight along the top.
  function drawWatchers(context, width, y) {
    const mid = width / 2;
    const s = width < 760 ? 0.9 : 1.15;
    const figure = (x, hair) => {
      context.beginPath();
      // Arms reaching back to the ground, shoulders, head.
      context.moveTo(x - 8.5 * s, y);
      context.lineTo(x - 5 * s, y - 10.5 * s);
      context.quadraticCurveTo(x - 4 * s, y - 12.5 * s, x - 2 * s, y - 12.8 * s);
      context.lineTo(x - 1.6 * s, y - 13.6 * s);
      context.arc(x, y - 16.2 * s, 3 * s, Math.PI * 0.62, Math.PI * 2.38);
      context.lineTo(x + 2 * s, y - 12.8 * s);
      context.quadraticCurveTo(x + 4 * s, y - 12.5 * s, x + 5 * s, y - 10.5 * s);
      context.lineTo(x + 8.5 * s, y);
      context.lineTo(x + 6.4 * s, y);
      context.lineTo(x + 4.2 * s, y - 6 * s);
      context.lineTo(x + 4.5 * s, y);
      context.lineTo(x - 4.5 * s, y);
      context.lineTo(x - 4.2 * s, y - 6 * s);
      context.lineTo(x - 6.4 * s, y);
      context.closePath();
      context.strokeStyle = 'rgba(214, 199, 169, .42)';
      context.lineWidth = 1.3;
      context.lineJoin = 'round';
      // Stroke every part first, then fill them all over it, so only the
      // outer edge keeps the hairline of earthlight.
      context.stroke();
      const hairPath = new Path2D();
      if (hair) {
        // Hair falling past the shoulders.
        hairPath.moveTo(x - 3.2 * s, y - 16.6 * s);
        hairPath.quadraticCurveTo(x - 4.4 * s, y - 11 * s, x - 3.4 * s, y - 8.6 * s);
        hairPath.lineTo(x + 3.4 * s, y - 8.6 * s);
        hairPath.quadraticCurveTo(x + 4.4 * s, y - 11 * s, x + 3.2 * s, y - 16.6 * s);
        hairPath.closePath();
        context.stroke(hairPath);
      }
      context.fillStyle = '#080b11';
      context.fill();
      if (hair) context.fill(hairPath);
    };
    figure(mid - 28 * s, false);
    figure(mid + 28 * s, true);
  }

  // On the home rule, between the two watchers, the mark is a heart.
  function heartGlyph(context, x, y, r, color) {
    // A small heart, its point resting on the line, its top rising above.
    const w = r * 1.1;
    y -= r * 0.55;
    context.beginPath();
    context.moveTo(x, y + r * 0.55);
    context.bezierCurveTo(x - w * 0.25, y + r * 0.3, x - w, y - r * 0.05, x - w * 0.95, y - r * 0.55);
    context.bezierCurveTo(x - w * 0.9, y - r * 1.05, x - w * 0.2, y - r * 1.15, x, y - r * 0.6);
    context.bezierCurveTo(x + w * 0.2, y - r * 1.15, x + w * 0.9, y - r * 1.05, x + w * 0.95, y - r * 0.55);
    context.bezierCurveTo(x + w, y - r * 0.05, x + w * 0.25, y + r * 0.3, x, y + r * 0.55);
    context.fillStyle = color;
    context.fill();
  }


  function fitCanvas(canvas) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const context = canvas.getContext('2d');
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [context, width, height];
  }

  // Runs a frame callback only while the element is on screen and the tab is visible.
  function whileVisible(element, draw) {
    let visible = false;
    let frame = 0;
    function loop(time) {
      frame = 0;
      if (!visible || document.hidden) return;
      draw(time);
      frame = requestAnimationFrame(loop);
    }
    function start() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(loop);
    }
    new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      start();
    }).observe(element);
    document.addEventListener('visibilitychange', start);
    return start;
  }

  const scrollHandlers = [];
  const resizeHandlers = [];
  function onScroll() {
    scrollHandlers.forEach(handler => handler());
  }
  let resizeTimer = 0;
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeHandlers.forEach(handler => handler());
      onScroll();
    }, 150);
  });

  /* ───── Header ───── */
  const header = $('.header');
  const postBody = $('.post-body');
  const isPost = Boolean(window.CONFIG && CONFIG.page && CONFIG.page.isPost && postBody);

  // 暗室: each entry develops like a print in the tray as it comes into view.
  // Without JS or with reduced motion, every entry is simply there.
  const diaryEntries = $$('.diary-room .diary-entry');
  if (diaryEntries.length && !reduceMotion && 'IntersectionObserver' in window) {
    diaryEntries.forEach(entry => entry.classList.add('is-latent'));
    // Any part crossing the lower edge counts: a ratio threshold can never be
    // met by an entry taller than a few screens, which then stayed blurred.
    const develop = new IntersectionObserver((seen, observer) => {
      seen.filter(item => item.isIntersecting).forEach((item, order) => {
        setTimeout(() => item.target.classList.remove('is-latent'), 120 + order * 220);
        observer.unobserve(item.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });
    diaryEntries.forEach(entry => develop.observe(entry));
  }

  scrollHandlers.push(() => {
    header?.classList.toggle('is-scrolled', window.scrollY > 8);
  });

  // Floating buttons hide while scrolling down and return on the way up or
  // at the end of the page, so they never sit on the line being read. Shown
  // anywhere but the end, they step aside again after a short pause.
  let lastScrollY = window.scrollY;
  let chromeTimer = 0;
  scrollHandlers.push(() => {
    const y = window.scrollY;
    if (Math.abs(y - lastScrollY) < 6) return;
    const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 40;
    const hide = y > lastScrollY && y > 240 && !atEnd;
    window.clearTimeout(chromeTimer);
    document.documentElement.classList.toggle('signal-chrome-hidden', hide);
    if (!hide && !atEnd) restChrome();
    lastScrollY = y;
  });
  function restChrome() {
    window.clearTimeout(chromeTimer);
    chromeTimer = window.setTimeout(() => {
      if (!document.body.classList.contains('sidebar-active')) {
        document.documentElement.classList.add('signal-chrome-hidden');
      }
    }, 2500);
  }
  restChrome();

  /* ───── Hero: SILEN1 drawn in particles ───── */
  const heroCanvas = $('.signal-hero-canvas');
  const hero = $('.signal-hero');
  let scatter = 0;

  if (heroCanvas && hero) {
    const heroCopy = $('.signal-hero-copy');
    const wordmark = heroCanvas.dataset.wordmark || 'SILEN1';
    const showWordmark = false;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    // The magnet: particles near the mouse step aside and spring back.
    // Reach and push follow the size of the wordmark.
    const magnet = { x: -1e4, y: -1e4, reach: 90, push: 8 };
    let context;
    let width = 0;
    let height = 0;
    let particles = [];
    let earth = null;
    // Brushing the mouse across the Earth turns it: it takes up part of the
    // hand's speed, coasts, and settles back to its own slow turn.
    const spin = { speed: 0, turned: 0, time: 0, x: 0, at: 0 };
    const brush = event => {
      const box = heroCanvas.getBoundingClientRect();
      const x = event.clientX - box.left;
      const now = performance.now();
      const elapsed = (now - spin.at) / 1000;
      const moved = x - spin.x;
      spin.x = x;
      spin.at = now;
      if (!earth || scatter > 0.15 || elapsed <= 0 || elapsed > 0.1) return;
      if (!earth.holds(x, event.clientY - box.top)) return;
      const hand = clamp(earth.secondsFor(moved) / elapsed * 0.35, -40, 40);
      spin.speed += (hand - spin.speed) * Math.min(1, elapsed / 0.09);
    };

    // The NASA pixel is one star of the sky, up and to the left of the
    // Earth: drawn in the star chart (signal-starfield.js), with its button
    // laid over it. Both are fixed, so it stays put as the Earth sets.
    const pixelButton = $('[data-pixel-open]');
    const placePixel = () => {
      if (!pixelButton || !earth) return;
      const top = heroCanvas.getBoundingClientRect().top + window.scrollY;
      const angle = Math.PI * 1.2;
      const x = Math.round(earth.cx + Math.cos(angle) * earth.R * 1.22) + 0.5;
      const y = Math.round(top + earth.cy + Math.sin(angle) * earth.R * 1.22) + 0.5;
      pixelButton.style.left = `${x}px`;
      pixelButton.style.top = `${y}px`;
      pixelButton.dataset.placed = '';
      window.signalStarfield?.pixel(x, y);
    };

    const buildParticles = () => {
      [context, width, height] = fitCanvas(heroCanvas);
      if (!width || !height) return;
      earth = buildEarth(width, height, Math.round(waveBase()));
      placePixel();
      // No wordmark any more: the hero is the Earth and the two watchers.
      particles = [];
      if (!showWordmark) return;
      const offscreen = document.createElement('canvas');
      offscreen.width = width;
      offscreen.height = height;
      const draw = offscreen.getContext('2d');
      // Phones get a larger wordmark, set lower, so it meets the slogan.
      const fontSize = Math.min(width * (width < 760 ? 0.33 : 0.27), height * 0.48);
      draw.fillStyle = '#fff';
      draw.textAlign = 'center';
      draw.textBaseline = 'middle';
      draw.font = `900 ${fontSize}px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif`;
      draw.fillText(wordmark, width / 2, height * 0.4);
      const data = draw.getImageData(0, 0, width, height).data;
      const step = Math.max(3, Math.round(fontSize / (width < 760 ? 30 : 52)));
      magnet.reach = clamp(fontSize * 0.26, 70, 130);
      magnet.push = clamp(step * 1.4, 6, 12);
      const previous = particles;
      particles = [];
      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          if (data[(y * width + x) * 4 + 3] <= 140) continue;
          const old = previous[particles.length];
          const angle = Math.random() * Math.PI * 2;
          // Scatter into dust that mostly stays on screen, so the hand-off to
          // 疆域 never passes through an empty frame.
          const radius = (0.15 + Math.random() * 0.6) * Math.max(width, height);
          particles.push({
            hx: x,
            hy: y,
            x: old ? old.x : x,
            y: old ? old.y : y,
            vx: 0,
            vy: 0,
            sx: width / 2 + Math.cos(angle) * radius,
            sy: height / 2 + Math.sin(angle) * radius,
            t: x / width,
            // Star magnitudes: most grains faint, a few bright, all white.
            size: Math.random() * 0.9 + 1,
            mag: 0.22 + 0.78 * Math.pow(Math.random(), 1.8),
            phase: Math.random() * 6.28,
            depth: Math.random()
          });
        }
      }
    };

    // Particles fly in from everywhere, or, right after the intro, rise out
    // of the line it ended on, which is where the wave sits.
    const flyIn = fromLine => {
      if (reduceMotion) return;
      particles.forEach(particle => {
        if (fromLine) {
          particle.x = particle.hx + (Math.random() - 0.5) * width * 0.3;
          particle.y = waveBase() + (Math.random() - 0.5) * 3;
          particle.vy = -Math.random() * 4;
        } else {
          particle.x = width / 2 + (Math.random() - 0.5) * width * 1.6;
          particle.y = height / 2 + (Math.random() - 0.5) * height * 1.6;
        }
      });
    };
    // Same share of the screen as waveAt() in blog-intro.js.
    const waveBase = () => height * (width < 760 ? 0.56 : 0.62);

    const drawHero = time => {
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      context.clearRect(0, 0, width, height);

      const T = time * 0.001;
      const spread = reduceMotion ? 0 : scatter;
      // Earthset: scrolling down, the Earth goes down behind the horizon
      // while the two watchers and the rule stay where they are.
      const dt = Math.min(0.05, Math.max(0, T - spin.time));
      spin.time = T;
      spin.turned += spin.speed * dt;
      spin.speed *= Math.exp(-dt / 1.2);
      if (Math.abs(spin.speed) < 0.05) spin.speed = 0;
      if (earth) earth.draw(context, reduceMotion ? 0 : T + spin.turned, 1, Math.min(1, Math.pow(spread, 1 / 1.6) * 1.7));
      const box = heroCanvas.getBoundingClientRect();
      const px = magnet.x - box.left;
      const py = magnet.y - box.top;
      const { reach } = magnet;
      const push = magnet.push * (1 - spread);
      for (const p of particles) {
        const parallax = 2 + p.depth * 5;
        let tx = p.hx + (p.sx - p.hx) * spread + Math.sin(T * 1.3 + p.phase) * 0.8 - mouse.x * parallax;
        let ty = p.hy + (p.sy - p.hy) * spread + Math.cos(T * 1.1 + p.phase) * 0.8 - mouse.y * parallax;
        const dx = tx - px;
        const dy = ty - py;
        if (push > 0 && Math.abs(dx) < reach && Math.abs(dy) < reach) {
          const distance = Math.hypot(dx, dy);
          if (distance > 0.01 && distance < reach) {
            const force = Math.pow(1 - distance / reach, 2) * push / distance;
            tx += dx * force;
            ty += dy * force;
          }
        }
        p.vx = (p.vx + (tx - p.x) * 0.06) * 0.78;
        p.vy = (p.vy + (ty - p.y) * 0.06) * 0.78;
        p.x += p.vx;
        p.y += p.vy;
        const speed = Math.min(1, Math.hypot(p.vx, p.vy) / 6);
        context.fillStyle = `rgba(236, 239, 244, ${Math.min(1, p.mag + speed * 0.3) * (1 - spread * 0.55)})`;
        const size = p.size * (1 + spread * 0.4);
        context.fillRect(p.x, p.y, size + speed * 2, size);
      }

      // The rule: a still hairline with a small heart in the middle.
      // blog-intro.js lands its line on this same rule; keep the two in step.
      context.globalAlpha = 1 - spread;
      drawStarRule(context, width, waveBase());
      drawWatchers(context, width, Math.round(waveBase()));
      context.globalAlpha = 1;
    };

    if (finePointer && !reduceMotion) {
      window.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        mouse.tx = event.clientX / window.innerWidth * 2 - 1;
        mouse.ty = event.clientY / window.innerHeight * 2 - 1;
        magnet.x = event.clientX;
        magnet.y = event.clientY;
        brush(event);
      }, { passive: true });
      document.documentElement.addEventListener('mouseleave', () => {
        magnet.x = -1e4;
        magnet.y = -1e4;
      });
    }

    // With reduced motion the wordmark is drawn once, already assembled.
    const drawStill = () => {
      buildParticles();
      drawHero(0);
    };
    buildParticles();
    if (!window.signalLand) {
      // The coastlines are only needed here, so they load only here, with
      // the same cache-busting version as this script.
      const self = document.querySelector('script[src*="/js/signal.js"]');
      const version = self ? (self.src.split('?')[1] || '') : '';
      const landScript = document.createElement('script');
      landScript.src = `/js/signal-earth-land.js${version ? `?${version}` : ''}`;
      landScript.onload = () => {
        earth = buildEarth(width, height, Math.round(waveBase()));
        if (reduceMotion) drawStill();
      };
      document.head.appendChild(landScript);
    }
    const introPending = document.documentElement.classList.contains('blog-intro-pending');
    const startHero = reduceMotion ? drawStill : whileVisible(hero, drawHero);
    if (introPending) window.addEventListener('blog-intro:end', () => flyIn(true), { once: true });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
      buildParticles();
      if (!introPending) flyIn(false);
      startHero();
    });

    scrollHandlers.push(() => {
      const rect = hero.getBoundingClientRect();
      const progress = clamp(-rect.top / Math.max(1, rect.height * 0.9));
      scatter = Math.pow(progress, 1.6);
      // The big moon over the skyline rises to the corner as the hero leaves.
      document.documentElement.classList.toggle('signal-past-hero', progress > 0.55);
      if (heroCopy) {
        heroCopy.style.opacity = String(1 - clamp(progress * 2.2));
        heroCopy.style.transform = `translateY(${-progress * 80}px)`;
      }
    });
    resizeHandlers.push(reduceMotion ? drawStill : buildParticles);
  }

  /* ───── The NASA pixel's picture (scripts/signal-home.js) ───── */
  const pixelDialog = $('[data-pixel-dialog]');
  if (pixelDialog && typeof pixelDialog.showModal === 'function') {
    const openPixel = () => { if (!pixelDialog.open) pixelDialog.showModal(); };
    $('[data-pixel-open]')?.addEventListener('click', openPixel);
    // A click on the dark around the picture closes it.
    pixelDialog.addEventListener('click', event => {
      if (event.target === pixelDialog) pixelDialog.close();
    });
    // 星槎 links to /#pixel: open it once the intro, if any, has finished.
    if (location.hash === '#pixel') {
      if (document.documentElement.classList.contains('blog-intro-pending')) {
        window.addEventListener('blog-intro:end', openPixel, { once: true });
      } else {
        openPixel();
      }
    }
    window.addEventListener('hashchange', () => { if (location.hash === '#pixel') openPixel(); });
  }

  /* ───── 札记: realm filter chips (only rendered for 2+ realms) ───── */
  // Every index page carries all rows, those off its page hidden
  // (scripts/signal-home.js). All keeps the site's own pages and links; a
  // realm pages through its own rows here, starting from its first page.
  const filters = $('[data-realm-filters]');
  const codexList = $('[data-codex-list]');
  const codexPager = $('[data-codex-pager]');
  if (filters && codexList && codexPager) {
    const rows = $$('.signal-seg', codexList);
    const perPage = Number(codexList.dataset.perPage) || 0;
    const serverPage = Number(codexList.dataset.current) || 1;
    const serverPager = codexPager.innerHTML;
    let realm = '';

    const pageList = (current, total) => {
      if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
      const pages = [...new Set([1, total, current - 1, current, current + 1])]
        .filter(n => n >= 1 && n <= total)
        .sort((a, b) => a - b);
      return pages.flatMap((n, i) => (i && n - pages[i - 1] > 1 ? ['…', n] : [n]));
    };

    const pagerHtml = (current, total) => {
      if (total < 2) return '';
      const arrow = (page, dir, label) => `<button class="extend ${dir}" type="button" data-codex-page="${page}" title="${label}" aria-label="${label}"><i class="fa fa-angle-${dir === 'prev' ? 'left' : 'right'}"></i></button>`;
      const numbers = pageList(current, total).map(n => {
        if (n === '…') return '<span class="space">…</span>';
        if (n === current) return `<span class="page-number current" aria-current="page">${n}</span>`;
        return `<button class="page-number" type="button" data-codex-page="${n}">${n}</button>`;
      }).join('');
      return `<nav class="pagination" aria-label="${escapeHtml(realm)} 分页">${current > 1 ? arrow(current - 1, 'prev', '上一页') : ''}${numbers}${current < total ? arrow(current + 1, 'next', '下一页') : ''}</nav>`;
    };

    const show = page => {
      if (!realm) {
        rows.forEach((row, i) => {
          row.hidden = Boolean(perPage) && (i < (serverPage - 1) * perPage || i >= serverPage * perPage);
        });
        codexPager.innerHTML = serverPager;
        return;
      }
      const matching = rows.filter(row => row.dataset.realm === realm);
      const total = perPage ? Math.max(1, Math.ceil(matching.length / perPage)) : 1;
      const current = Math.min(Math.max(1, page), total);
      const shown = new Set(perPage ? matching.slice((current - 1) * perPage, current * perPage) : matching);
      rows.forEach(row => { row.hidden = !shown.has(row); });
      codexPager.innerHTML = pagerHtml(current, total);
    };

    // A new realm or page starts at the top of the list, not wherever the
    // old one was scrolled to. Only scroll when the list head is out of view
    // (above the viewport or under the fixed header).
    const toListTop = () => {
      const head = $('#codex');
      if (!head) return;
      const covered = ($('.header')?.getBoundingClientRect().bottom || 0) + 8;
      if (head.getBoundingClientRect().top < covered) {
        head.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    };

    filters.addEventListener('click', event => {
      const chip = event.target.closest('[data-realm-filter]');
      if (!chip) return;
      realm = chip.dataset.realmFilter;
      $$('[data-realm-filter]', filters).forEach(button => button.setAttribute('aria-pressed', String(button === chip)));
      show(1);
      toListTop();
    });

    codexPager.addEventListener('click', event => {
      const button = event.target.closest('[data-codex-page]');
      if (!button) return;
      show(Number(button.dataset.codexPage));
      toListTop();
    });
  }

  /* ───── Navigation marks the page you are on ───── */
  // Each menu word opens a page (星河 /archives/, 星罗 /tags/,
  // 星宿 /categories/); pages under it count too. A post belongs to 星河, a
  // book and the 图书馆 to 星槎.
  const root = (window.CONFIG && CONFIG.root) || '/';
  const isBook = Boolean($('.post-body .book-card')) || location.pathname.startsWith(root + 'library/');
  $$('.main-menu .menu-item a[href]').forEach(link => {
    const path = link.pathname;
    const inside = path !== root && location.pathname.startsWith(path);
    const home = isBook ? 'wander/' : isPost ? 'archives/' : '';
    if (inside || (home && path === root + home)) link.setAttribute('aria-current', 'page');
  });

  /* ───── Table of contents follows what you are reading ───── */
  // NexT marks a heading only once it has passed 10px from the top of the
  // window, which is behind the fixed header, and a TOC jump stops just
  // below the header, so it lit the heading before the one you opened.
  // Here a section is the one whose heading has crossed a reading line a
  // quarter of the way down the visible text. Before the first heading
  // nothing is lit; at the bottom of the page the last heading on screen
  // wins, so short closing sections can still be reached.
  const tocUtils = window.NexT && NexT.utils;
  if (tocUtils && $('.post-toc:not(.placeholder-toc) .nav')) {
    const lightTocItem = tocUtils.activateNavByIndex.bind(tocUtils);
    tocUtils.activateNavByIndex = index => {
      if (index >= 0) return lightTocItem(index);
      $$('.post-toc .nav .active').forEach(item => item.classList.remove('active', 'active-current'));
    };
    // A heading clicked in the TOC stays lit after the jump, even when the
    // next heading sits right under it, until you scroll yourself.
    let pinned = -1;
    $$('.post-toc:not(.placeholder-toc) a.nav-link').forEach((link, i) => {
      link.addEventListener('click', () => { pinned = i; });
    });
    ['wheel', 'touchstart', 'keydown'].forEach(type => {
      window.addEventListener(type, () => { pinned = -1; }, { passive: true });
    });
    tocUtils.updateActiveNav = function() {
      const sections = Array.isArray(this.sections) ? this.sections : [];
      if (!sections.length) return;
      if (pinned >= 0) return this.activateNavByIndex(pinned);
      const headerBottom = Math.max(0, $('.header')?.getBoundingClientRect().bottom || 0);
      const viewport = window.innerHeight;
      const line = headerBottom + (viewport - headerBottom) * 0.25;
      const atBottom = window.scrollY + viewport >= document.documentElement.scrollHeight - 2;
      let index = -1;
      sections.forEach((heading, i) => {
        const top = heading ? heading.getBoundingClientRect().top : Infinity;
        if (top <= line + 1 || (atBottom && top < viewport)) index = i;
      });
      this.activateNavByIndex(index);
    };
    window.addEventListener('load', () => tocUtils.updateActiveNav(), { once: true });
    window.addEventListener('resize', () => tocUtils.updateActiveNav(), { passive: true });
  }

  onScroll();
})();

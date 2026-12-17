/* global CONFIG */

// SIGNAL interface: the hero's star-cluster wordmark and star rule, the moon at the
// end of a post, 星河 filters, and small header behaviour.
// The mouse only nudges what is already there: a slight parallax and a
// magnet on the hero. The cursor itself is drawn by signal-cursor.js. None
// of it runs for touch, and what moves stays still with reduced motion.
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

  // The hero's star rule. blog-intro.js draws the same rule (starRule) as
  // its line lands; keep the two in step.
  function drawStarRule(context, width, y) {
    const mid = width / 2;
    const gap = 16;
    const line = context.createLinearGradient(0, 0, width, 0);
    line.addColorStop(0, 'rgba(255, 255, 255, 0)');
    line.addColorStop(0.06, 'rgba(255, 255, 255, .1)');
    line.addColorStop(0.94, 'rgba(255, 255, 255, .1)');
    line.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = line;
    const row = Math.round(y);
    context.fillRect(0, row, mid - gap, 1);
    context.fillRect(mid + gap, row, width - mid - gap, 1);
    starGlyph(context, mid, row + 0.5, 5, 'rgba(214, 199, 169, .75)');
  }

  // Behind the wordmark: the Earth rising over the moon's horizon, which is
  // the star rule, drawn faint so the wordmark stays in front. Built once
  // per size into its own canvas; seeded, so it is the same every visit.
  function buildEarth(width, height, base) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = Math.min(width * (width < 760 ? 0.46 : 0.34), height * 0.6);
    const cx = width / 2;
    const cy = base + R * 0.18;
    let seed = 20231;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, base);
    ctx.clip();

    // Thin atmosphere just outside the limb.
    const air = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.08);
    air.addColorStop(0, 'rgba(150, 190, 225, .07)');
    air.addColorStop(1, 'rgba(150, 190, 225, 0)');
    ctx.fillStyle = air;
    ctx.fillRect(cx - R * 1.1, cy - R * 1.1, R * 2.2, R * 2.2);

    // The disc, lit from the upper left: champagne where the sun is,
    // deep blue towards the night side.
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const lit = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.55, R * 0.05, cx, cy, R);
    lit.addColorStop(0, 'rgba(214, 199, 169, .1)');
    lit.addColorStop(0.5, 'rgba(70, 110, 150, .07)');
    lit.addColorStop(1, 'rgba(18, 28, 46, .04)');
    ctx.fillStyle = lit;
    ctx.fill();

    // Continents: a fine halftone of dots on the real coastlines (Natural
    // Earth, signal-earth-land.js), seen over Asia and the western Pacific.
    // Bright on the day side, barely there on the night side.
    const land = landMask();
    if (land) {
      const lon0 = 105 * Math.PI / 180;
      const lat0 = -18 * Math.PI / 180;
      const step = width < 760 ? 3 : 3.5;
      for (let y = cy - R; y < base; y += step) {
        for (let x = cx - R; x <= cx + R; x += step) {
          const X = (x - cx) / R;
          const Y = (cy - y) / R;
          const rho = Math.hypot(X, Y);
          if (rho >= 0.995 || rho === 0) continue;
          const c = Math.asin(rho);
          const lat = Math.asin(Math.cos(c) * Math.sin(lat0) + Y * Math.sin(c) * Math.cos(lat0) / rho);
          const lon = lon0 + Math.atan2(X * Math.sin(c), rho * Math.cos(c) * Math.cos(lat0) - Y * Math.sin(c) * Math.sin(lat0));
          const col = Math.floor(((lon * 180 / Math.PI + 180) % 360 + 360) % 360 * 2) % 720;
          const row = Math.min(359, Math.floor((90 - lat * 180 / Math.PI) * 2));
          if (!land[row * 720 + col]) continue;
          const u = X;
          const v = -Y;
          const light = Math.max(0, 1 - Math.hypot(u + 0.25, v + 0.55) * 0.75);
          const edge = Math.sqrt(1 - rho * rho);
          ctx.fillStyle = `rgba(214, 199, 169, ${(0.07 + light * 0.38) * (0.4 + edge * 0.6)})`;
          ctx.fillRect(x, y, 1.2, 1.2);
        }
      }
    }

    // Clouds: soft patches where a seeded swirl field is high, denser and
    // brighter on the lit side, flattened towards the limb.
    ctx.save();
    ctx.clip();
    const swirl = (u, v) => Math.sin(u * 4.1 + Math.sin(v * 5.3) * 1.6) * Math.cos(v * 3.7 - Math.sin(u * 2.9) * 1.4) + Math.sin((u + v) * 7.3) * 0.35;
    for (let i = 0; i < 4200; i++) {
      const u = random() * 2 - 1;
      const v = random() * 2 - 1;
      const rr = u * u + v * v;
      if (rr > 0.97 || swirl(u, v) < -0.15 + random() * 0.5) continue;
      const depth = Math.sqrt(1 - rr);
      const light = Math.max(0, 1 - Math.hypot(u + 0.25, v + 0.55) * 0.75);
      const r = (2.5 + random() * 6) * (R / 300);
      const x = cx + u * R;
      const y = cy + v * R;
      const blob = ctx.createRadialGradient(x, y, 0, x, y, r);
      blob.addColorStop(0, `rgba(236, 232, 222, ${0.012 + light * 0.06})`);
      blob.addColorStop(1, 'rgba(236, 232, 222, 0)');
      ctx.fillStyle = blob;
      ctx.save();
      ctx.translate(x, y);
      // Streaked along the bands, like weather systems.
      ctx.rotate(Math.sin(v * 3.1 + u * 1.7) * 0.9 + Math.sin(u * 5.3) * 0.3);
      ctx.scale(2.4 * Math.max(0.35, depth), 0.75);
      ctx.translate(-x, -y);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.restore();

    // The limb: one hairline, brighter on the lit side.
    const limb = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy);
    limb.addColorStop(0, 'rgba(214, 199, 169, .24)');
    limb.addColorStop(0.5, 'rgba(160, 195, 225, .14)');
    limb.addColorStop(1, 'rgba(160, 195, 225, .05)');
    ctx.strokeStyle = limb;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return canvas;
  }

  // signal-earth-land.js, decoded once into one byte per 0.5° cell.
  let landCells = null;
  function landMask() {
    if (landCells || !window.signalLand) return landCells;
    landCells = new Uint8Array(720 * 360);
    window.signalLand.split(',').forEach((line, row) => {
      let col = 0;
      line.split('.').forEach((run, i) => {
        const n = parseInt(run, 36);
        if (i % 2) landCells.fill(1, row * 720 + col, row * 720 + col + n);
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

  // A small four-point star (✦) drawn as a path, so it is crisp and has no glow.
  function starGlyph(context, x, y, r, color) {
    const w = r * 0.28;
    context.beginPath();
    context.moveTo(x, y - r);
    context.quadraticCurveTo(x + w, y - w, x + r, y);
    context.quadraticCurveTo(x + w, y + w, x, y + r);
    context.quadraticCurveTo(x - w, y + w, x - r, y);
    context.quadraticCurveTo(x - w, y - w, x, y - r);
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
    const develop = new IntersectionObserver((seen, observer) => {
      seen.filter(item => item.isIntersecting).forEach((item, order) => {
        setTimeout(() => item.target.classList.remove('is-latent'), 120 + order * 220);
        observer.unobserve(item.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: .2 });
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

    const buildParticles = () => {
      [context, width, height] = fitCanvas(heroCanvas);
      if (!width || !height) return;
      earth = buildEarth(width, height, Math.round(waveBase()));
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
      if (earth) {
        context.globalAlpha = 1 - spread;
        context.drawImage(earth, 0, 0, width, height);
        context.globalAlpha = 1;
      }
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

      // The star rule: a still hairline with a four-point star in the middle.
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

  /* ───── A pixel by the moon (scripts/signal-home.js) ───── */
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

    filters.addEventListener('click', event => {
      const chip = event.target.closest('[data-realm-filter]');
      if (!chip) return;
      realm = chip.dataset.realmFilter;
      $$('[data-realm-filter]', filters).forEach(button => button.setAttribute('aria-pressed', String(button === chip)));
      show(1);
    });

    codexPager.addEventListener('click', event => {
      const button = event.target.closest('[data-codex-page]');
      if (!button) return;
      show(Number(button.dataset.codexPage));
      const head = $('#codex');
      if (head && head.getBoundingClientRect().top < 0) {
        head.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    });
  }

  /* ───── Navigation marks the page you are on ───── */
  // Each menu word opens a page (星河 /archives/, 星罗 /tags/,
  // 星宿 /categories/); pages under it count too, and a post belongs to 星河.
  const root = (window.CONFIG && CONFIG.root) || '/';
  $$('.main-menu .menu-item a[href]').forEach(link => {
    const path = link.pathname;
    const inside = path !== root && location.pathname.startsWith(path);
    const postHome = isPost && path === root + 'archives/';
    if (inside || postHome) link.setAttribute('aria-current', 'page');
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

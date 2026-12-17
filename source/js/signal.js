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
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    // The magnet: particles near the mouse step aside and spring back.
    // Reach and push follow the size of the wordmark.
    const magnet = { x: -1e4, y: -1e4, reach: 90, push: 8 };
    let context;
    let width = 0;
    let height = 0;
    let particles = [];

    const buildParticles = () => {
      [context, width, height] = fitCanvas(heroCanvas);
      if (!width || !height) return;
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

/* 残影 /afterimage/: each work's sky as a long exposure. Stars turn about a
   pole; the shutter stays open, so each leaves an arc that fades behind it.
   Loaded only by the pages scripts/signal-afterimage.js makes.
     data-trails="row"   still; pointing at the row holds the shutter longer
     data-trails="hero"  across the window, turning very slowly
   Colours: the work's own two, and starlight. Same id, same sky. With
   reduced motion everything is one still frame. */
(function () {
  'use strict';

  const canvases = document.querySelectorAll('canvas[data-trails]');
  if (!canvases.length) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const STEPS = 14; // pieces per arc, each a little brighter than the last

  function seeded(text) {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
    h = h % 2147483646 + 1;
    return () => ((h = (h * 16807) % 2147483647) - 1) / 2147483646;
  }

  function exposure(canvas) {
    const ctx = canvas.getContext('2d');
    const hero = canvas.dataset.trails === 'hero';
    const [a, b] = canvas.dataset.colors.split(' ');
    let w = 0, h = 0, pole = null, stars = [];
    // How long the shutter has been open, as the angle every star has swept.
    const REST = hero ? .62 : .5, LONG = hero ? .62 : 1.15;
    let sweep = REST, goal = REST, turn = 0, raf = 0, last = 0, visible = !hero;

    function layout() {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = box.width; h = box.height;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rand = seeded(canvas.dataset.id);
      pole = [w * (.62 + rand() * .16), h * (hero ? .3 + rand() * .2 : .25 + rand() * .5)];
      const reach = Math.hypot(Math.max(pole[0], w - pole[0]), Math.max(pole[1], h - pole[1]));
      const count = Math.round(hero ? Math.min(420, 90 + reach * .3) : Math.min(230, 60 + reach * .28));
      stars = [];
      for (let i = 0; i < count; i++) {
        const pick = rand(), size = rand();
        stars.push({
          r: 5 + reach * Math.pow((i + rand()) / count, .8),
          at: rand() * TAU,
          c: pick < .44 ? a : pick < .8 ? b : '#eceff4',
          // most are faint, a few are bright
          o: .2 + .78 * size * size,
          lw: .6 + 1.1 * size * size
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'butt';
      for (const s of stars) {
        const head = s.at - turn;
        ctx.strokeStyle = s.c;
        ctx.lineWidth = s.lw;
        for (let k = 0; k < STEPS; k++) {
          ctx.globalAlpha = s.o * Math.pow((k + 1) / STEPS, 1.4);
          ctx.beginPath();
          // the sky turns anticlockwise: the head has the smallest angle
          const from = head + sweep * (1 - k / STEPS), to = head + sweep * (1 - (k + 1) / STEPS);
          ctx.arc(pole[0], pole[1], s.r, to, from);
          ctx.stroke();
        }
        ctx.globalAlpha = Math.min(1, s.o * 1.5);
        ctx.fillStyle = '#eceff4';
        ctx.beginPath();
        ctx.arc(pole[0] + Math.cos(head) * s.r, pole[1] + Math.sin(head) * s.r, s.lw * .72, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      const dt = Math.min(.05, (now - (last || now)) / 1000);
      last = now;
      if (hero) {
        turn += dt * .012;
      } else {
        const before = sweep;
        sweep += (goal - sweep) * (1 - Math.exp(-dt * 2.4));
        turn += sweep - before; // the head moves on, the tail stays where it began
        if (Math.abs(goal - sweep) < .002) { turn += goal - sweep; sweep = goal; }
      }
      draw();
      if (hero ? visible && !document.hidden : sweep !== goal) kick(); else last = 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }

    function reset() {
      layout();
      if (w && h) draw();
    }
    reset();
    let timer;
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(reset, 120); }).observe(canvas);
    if (still) return;

    if (hero) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) kick(); }).observe(canvas);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) kick(); });
      return;
    }
    const row = canvas.closest('a');
    const open = () => { goal = LONG; kick(); }, close = () => { goal = REST; kick(); };
    row.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') open(); });
    row.addEventListener('pointerleave', close);
    row.addEventListener('focus', () => { if (row.matches(':focus-visible')) open(); });
    row.addEventListener('blur', close);
  }

  canvases.forEach(exposure);
}());

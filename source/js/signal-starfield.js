(function() {
  'use strict';

  // The night sky behind every page: the sky behind the Earth, seen from the
  // Moon, at this very moment. The two watchers on the home page sit by the
  // Moon's north pole, where the Earth always rests on the horizon and the
  // sky goes round sideways, once a month. So every day there is another
  // stretch of stars behind the Earth, and some days the Milky Way passes.
  //
  // The bright stars are real (signal-sky-stars.js, to magnitude 5.8), each
  // where it belongs. Fainter ones, and the faint light of the Milky Way
  // along the real galactic plane, are painted from a model, seeded.
  //
  // The Earth is the one bright thing here. Its light hides the stars close
  // to it, and the further from it, the more of them come out. No star moves
  // while you look, and nothing is joined up, named or framed. The mouse is
  // where you look: see Gaze below.
  const canvas = document.createElement('canvas');
  canvas.className = 'signal-starfield';
  canvas.setAttribute('aria-hidden', 'true');
  // Dimmer behind an article, or the stars read as full stops.
  if (window.CONFIG?.page?.isPost || document.querySelector('.diary-room')) canvas.style.opacity = '0.6';
  document.body.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return;

  const RAD = Math.PI / 180;
  const seeded = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const clamp = value => Math.min(1, Math.max(0, value));
  const smooth = (from, to, value) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };

  // 暗室 has its own light (signal-pages.styl).
  const tint = getComputedStyle(document.body).getPropertyValue('--starlight').trim();
  const COOL = [176, 190, 212];
  const WHITE = [236, 239, 244];
  const WARM = [214, 199, 169];
  const COLORS = [COOL, WHITE, WARM];

  /* ───── Where things are ───── */

  const unit = (lon, lat) => [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Ecliptic to equatorial, in which the catalogue is written.
  const OBLIQUITY = 23.44 * RAD;
  const ecliptic = (lon, lat) => {
    const [x, y, z] = unit(lon * RAD, lat * RAD);
    return [x, y * Math.cos(OBLIQUITY) - z * Math.sin(OBLIQUITY), y * Math.sin(OBLIQUITY) + z * Math.cos(OBLIQUITY)];
  };
  // The galaxy: its centre, its north pole, and the third axis.
  const CENTRE = unit(266.405 * RAD, -28.936 * RAD);
  const POLE = unit(192.859 * RAD, 27.128 * RAD);
  const ALONG = cross(POLE, CENTRE);

  const catalogue = [];
  const packed = window.SIGNAL_STARS || '';
  for (let i = 0; i < packed.length; i += 9) {
    const read = (from, to) => parseInt(packed.slice(i + from, i + to), 36);
    catalogue.push({
      at: unit(read(0, 3) / 20 * RAD, (read(3, 6) / 20 - 90) * RAD),
      mag: read(6, 8) / 10 - 2,
      color: COLORS[read(8, 9)]
    });
  }

  // Where the Earth is as seen from the Moon: straight across from where the
  // Moon is as seen from the Earth (the Astronomical Almanac's short series,
  // good to about a third of a degree), brought back to the year 2000, for
  // which the catalogue is written.
  function earthFromMoon(time) {
    const T = (time / 864e5 - 10957.5) / 36525;
    const wave = (size, start, rate) => size * Math.sin((start + rate * T) * RAD);
    const lon = 218.32 + 481267.881 * T + wave(6.29, 134.9, 477198.85) + wave(-1.27, 259.2, -413335.38) +
      wave(0.66, 235.7, 890534.23) + wave(0.21, 269.9, 954397.7) + wave(-0.19, 357.5, 35999.05) + wave(-0.11, 186.6, 966404.05);
    const lat = wave(5.13, 93.3, 483202.03) + wave(0.28, 228.2, 960400.87) + wave(-0.28, 318.3, 6003.18) + wave(-0.17, 217.6, -407332.2);
    return ecliptic(lon + 180 - 1.397 * T, -lat);
  }
  const ahead = earthFromMoon(Date.now());
  // The ecliptic is level: up is towards its pole.
  const north = ecliptic(0, 90);
  const rise = dot(north, ahead);
  const up = north.map((v, i) => (v - ahead[i] * rise) / Math.sqrt(1 - rise * rise));
  const right = cross(ahead, up);

  // Stereographic, so no part of the sky is squeezed however wide the view.
  // The Earth is in the middle of it, low (buildEarth() in signal.js).
  function lens(width, view) {
    const scale = view * 0.8;
    const ox = width / 2;
    const oy = view * (width < 760 ? 0.6 : 0.69);
    return {
      project(at) {
        const depth = dot(at, ahead);
        if (depth < -0.75) return null;
        const k = 2 / (1 + depth) * scale;
        return [ox + dot(at, right) * k, oy - dot(at, up) * k];
      },
      look(x, y) {
        const u = (x - ox) / scale;
        const v = (oy - y) / scale;
        const q = (u * u + v * v) / 4;
        const depth = (1 - q) / (1 + q);
        const side = 1 / (1 + q);
        return [0, 1, 2].map(i => ahead[i] * depth + (right[i] * u + up[i] * v) * side);
      }
    };
  }

  /* ───── The Milky Way ───── */

  // Smooth noise in three dimensions, so it has no seam around the sky.
  const grain = (() => {
    const random = seeded(77);
    const table = Float32Array.from({ length: 4096 }, random);
    const hash = (x, y, z) => table[(x * 73 + y * 1171 + z * 2749) & 4095];
    const fade = t => t * t * (3 - 2 * t);
    return (x, y, z) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const iz = Math.floor(z);
      const fx = fade(x - ix);
      const fy = fade(y - iy);
      const fz = fade(z - iz);
      const row = (b, c) => hash(ix, b, c) + (hash(ix + 1, b, c) - hash(ix, b, c)) * fx;
      const low = row(iy, iz) + (row(iy + 1, iz) - row(iy, iz)) * fy;
      const high = row(iy, iz + 1) + (row(iy + 1, iz + 1) - row(iy, iz + 1)) * fy;
      return low + (high - low) * fz;
    };
  })();
  const clouds = (x, y, z, f) => grain(x * f, y * f, z * f * 1.7) * 0.5 + grain(x * f * 2.1 + 9, y * f * 2.1, z * f * 3.6) * 0.28 +
    grain(x * f * 4.3, y * f * 4.3 + 5, z * f * 7.4) * 0.15 + grain(x * f * 8.9, y * f * 8.9, z * f * 15 + 3) * 0.07;

  // How bright the band is in one direction, 0 to about 1, and how warm.
  function band(at) {
    const x = dot(at, CENTRE);
    const y = dot(at, ALONG);
    const z = dot(at, POLE);
    const l = Math.atan2(y, x) / RAD;
    const b = Math.asin(z) / RAD;
    const centre = Math.exp(-Math.pow(l / 62, 2));
    const thick = 5 + 5 * Math.exp(-Math.pow(l / 28, 2));
    const along = 0.4 + 0.6 * centre + 0.32 * Math.exp(-Math.pow((l - 76) / 15, 2));
    const across = 0.6 * Math.exp(-Math.pow(Math.abs(b) / thick, 1.5)) + 0.4 * Math.exp(-Math.pow(b / (thick * 2.5), 2));
    let light = along * across * (0.45 + 1.1 * clouds(x, y, z, 7));
    // Dust: the Great Rift splits the band from the Eagle to Cygnus, and
    // smaller dark clouds lie along the rest of it.
    const rift = smooth(-25, 5, l) * (1 - smooth(78, 98, l));
    const lane = 1.5 + 2.2 * Math.sin((l - 8) / 24) + 5 * (grain(x * 9, y * 9, 4) - 0.5);
    light *= 1 - 0.78 * rift * Math.exp(-Math.pow((b - lane) / 2.4, 2));
    light *= 1 - 0.6 * smooth(0.5, 0.72, clouds(x + 3, y, z, 11)) * Math.exp(-Math.pow(b / 7, 2));
    return [light, centre];
  }

  // The band over the whole screen, one value every STEP pixels.
  const STEP = 6;
  function survey(view, width, height) {
    const cols = Math.ceil(width / STEP) + 1;
    const rows = Math.ceil(height / STEP) + 1;
    const light = new Float32Array(cols * rows);
    const warm = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        [light[j * cols + i], warm[j * cols + i]] = band(view.look(i * STEP, j * STEP));
      }
    }
    return { cols, rows, light, warm, at: (x, y) => light[Math.round(y / STEP) * cols + Math.round(x / STEP)] };
  }

  // The light of the stars too faint to see one by one.
  function paintGlow(target, sky, strength) {
    const small = document.createElement('canvas');
    small.width = sky.cols;
    small.height = sky.rows;
    const ink = small.getContext('2d');
    const image = ink.createImageData(sky.cols, sky.rows);
    const own = tint && tint.split(',').map(Number);
    for (let i = 0; i < sky.light.length; i++) {
      for (let c = 0; c < 3; c++) image.data[i * 4 + c] = own ? own[c] : COOL[c] + (WARM[c] - COOL[c]) * sky.warm[i] * 0.8;
      const seen = shade(i % sky.cols * STEP, Math.floor(i / sky.cols) * STEP);
      image.data[i * 4 + 3] = 255 * strength * seen * Math.pow(Math.max(0, sky.light[i] - 0.015), 1.15);
    }
    ink.putImageData(image, 0, 0);
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = 'high';
    target.drawImage(small, 0, 0, sky.cols * STEP, sky.rows * STEP);
  }

  // The Earth's glare, on the home page: how much of the sky is left at one
  // place, from almost nothing beside the Earth to all of it further out. It
  // reaches further on the sunlit side, the left.
  let earth = null;
  function shade(x, y) {
    if (!earth) return 1;
    const dx = x - earth.x;
    const away = Math.hypot(dx, y - earth.y);
    return 0.05 + 0.95 * smooth(0.98, 1.75, away / earth.r + 0.16 * dx / (away || 1));
  }

  // Stars past the catalogue: many more of them, fainter and fainter, and
  // thickest along the band. They have their places in the sky too, so they
  // go round with it.
  function scatter(target, sky, { seed, count, thin, from, to, size }) {
    const random = seeded(seed);
    const own = tint && `rgb(${tint})`;
    for (let i = 0; i < count; i++) {
      const z = random() * 2 - 1;
      const turn = random() * Math.PI * 2;
      const chance = random();
      const faint = random();
      const hue = random();
      const flat = Math.sqrt(1 - z * z);
      const spot = view.project([flat * Math.cos(turn), flat * Math.sin(turn), z]);
      if (!spot) continue;
      const [x, y] = spot;
      if (x < 0 || x >= drawnW || y < 0 || y >= drawnH) continue;
      const seen = shade(x, y);
      if (chance > (thin + sky.at(x, y) * 1.1) * seen) continue;
      // For every star there are about four half as bright.
      const light = Math.min(to, from * Math.pow(1 - faint, -0.55));
      target.globalAlpha = light * (0.4 + 0.6 * seen);
      target.fillStyle = own || `rgb(${COLORS[hue < 0.3 ? 0 : (hue < 0.8 ? 1 : 2)]})`;
      const s = size * (0.8 + light * 0.6);
      target.fillRect(x, y, s, s);
    }
    target.globalAlpha = 1;
  }

  // The stars of the catalogue: brightness and size follow magnitude. The
  // brightest get the small soft bloom an eye gives them.
  function paintStars(target, view, boost) {
    const own = tint && tint.split(',').map(Number);
    catalogue.forEach(({ at, mag, color }) => {
      const spot = view.project(at);
      if (!spot) return;
      const [x, y] = spot;
      if (x < -8 || x > drawnW + 8 || y < -8 || y > drawnH + 8) return;
      const ink = boost && own ? own : color;
      const bright = Math.pow(10, -0.16 * mag);
      // A bright star still shows through the glare; a faint one does not.
      const seen = shade(x, y);
      target.globalAlpha = Math.min(1, seen + (1 - seen) * 0.8 * bright);
      const radius = 0.52 + 1.05 * bright;
      if (mag < 2.6) {
        const bloom = target.createRadialGradient(x, y, 0, x, y, radius * 5.5);
        bloom.addColorStop(0, `rgba(${ink}, ${(0.2 * bright).toFixed(3)})`);
        bloom.addColorStop(1, `rgba(${ink}, 0)`);
        target.fillStyle = bloom;
        target.fillRect(x - radius * 6, y - radius * 6, radius * 12, radius * 12);
      }
      target.fillStyle = `rgba(${ink}, ${Math.min(1, (boost ? 0.42 : 0.26) + 0.84 * bright).toFixed(3)})`;
      target.beginPath();
      target.arc(x, y, radius, 0, Math.PI * 2);
      target.fill();
    });
    target.globalAlpha = 1;
  }

  let drawnW = 0;
  let drawnH = 0;
  let ratio = 1;
  let sky = null;
  let view = null;
  // Changes with every redraw, so the gaze knows its copy is stale.
  let edition = 0;

  function draw() {
    const width = window.innerWidth;
    // Taller than the view, so the phone's address bar sliding away never
    // shows an edge and never forces a redraw.
    const height = Math.max(window.innerHeight, window.screen?.height || 0);
    if (width === drawnW && Math.abs(height - drawnH) < 120) return;
    drawnW = width;
    drawnH = height;
    edition++;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    view = lens(width, window.innerHeight);
    sky = survey(view, width, height);
    paintGlow(context, sky, 0.14);
    scatter(context, sky, { seed: 1729, count: 100000, thin: 0.5, from: 0.1, to: 0.7, size: ratio > 1 ? 0.8 : 1 });
    paintStars(context, view, false);
    drawPixel();
  }

  // The NASA pixel (home page only): one star in the colour of the pixel I
  // adopted, placed by signal.js beside the Earth. In the sky it is as dim
  // as its colour; looked at, it turns red, never white.
  let pixel = null;
  const PIXEL = { color: '87, 51, 53', lit: '226, 132, 136', label: '#604907' };
  function drawPixel() {
    if (!pixel) return;
    context.fillStyle = `rgb(${PIXEL.color})`;
    context.fillRect(pixel.x - 1, pixel.y - 1, 2, 2);
  }
  window.signalStarfield = {
    // How far the celestial pole leans to the right behind the Earth: the
    // lean of the Earth's axis.
    lean: Math.atan2(right[2], up[2]) / RAD,
    // The home Earth: its middle, its radius, and the pixel beside it.
    earth(x, y, r, spot) {
      if (earth && earth.from === x && earth.y === y && earth.r === r) return;
      const wide = window.innerWidth / document.documentElement.clientWidth;
      earth = { x: x * wide, y, r, from: x };
      pixel = spot && { x: spot.x * wide, y: spot.y };
      drawnW = 0;
      draw();
    }
  };

  // Before the first frame: by then signal.js has said where the Earth is.
  requestAnimationFrame(() => { if (!drawnW) draw(); });
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(draw, 150);
  }, { passive: true });

  /* ───── Gaze ─────
     Look at one patch of a dark sky for a moment and more stars come out.
     Here the mouse is where you look: around it the faint stars and the
     finer parts of the Milky Way slowly appear, and behind it they sink back
     into the dark. A press on open sky sends that same light outwards in a
     ring. Nothing is joined up, named or moved. Over a list's text it dims,
     and inside an article it is barely there, so nothing competes with
     reading. Mouse only; off with reduced motion. */
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;

  const REACH = 200;
  const OPEN_UP = 520;
  const SINK = 1900;
  const WAVE_REACH = 620;
  const WAVE_LIFE = 1700;
  const WAVE_WIDTH = 46;
  const READING = `${window.CONFIG?.page?.isPost ? '.post-block' : '.diary-room'}, .comments, input, textarea, dialog, .popup`;
  const TEXT = 'p, li, dt, dd, td, th, h1, h2, h3, h4, h5, h6, a, time';
  const CONTROL = 'a, button, [role="button"], summary, label, select';
  // How much of the deeper sky shows, for what is under the mouse.
  const SKY = 1;
  const LIST = 0.6;
  const PAGE = 0.25;

  const layer = document.createElement('canvas');
  layer.className = 'signal-starfield';
  layer.setAttribute('aria-hidden', 'true');
  const light = layer.getContext('2d');
  // The deeper sky, painted once, and how far each part of it is open.
  const deep = document.createElement('canvas');
  const veil = document.createElement('canvas');
  const veilInk = veil.getContext('2d');
  const CELL = 8;
  let open = null;
  let image = null;
  let cols = 0;
  let rows = 0;
  let painted = 0;

  function paintDeep() {
    painted = edition;
    layer.width = deep.width = canvas.width;
    layer.height = deep.height = canvas.height;
    layer.style.height = canvas.style.height;
    const ink = deep.getContext('2d');
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintGlow(ink, sky, 0.2);
    scatter(ink, sky, { seed: 604907, count: 260000, thin: 0.42, from: 0.15, to: 0.95, size: ratio > 1 ? 0.85 : 1 });
    paintStars(ink, view, true);
    cols = Math.ceil(drawnW / CELL) + 1;
    rows = Math.ceil(drawnH / CELL) + 1;
    veil.width = cols;
    veil.height = rows;
    open = new Float32Array(cols * rows);
    image = veilInk.createImageData(cols, rows);
  }

  // Painted while the page is idle, so the first move of the mouse is smooth.
  const ready = () => { if (drawnW && painted !== edition) paintDeep(); };
  const rest = window.requestIdleCallback || (run => setTimeout(run, 400));
  if (document.readyState === 'complete') rest(ready);
  else window.addEventListener('load', () => rest(ready), { once: true });

  const pointer = { x: 0, y: 0, on: false, level: SKY };
  const eye = { x: 0, y: 0, strength: 0 };
  const waves = [];
  let last = 0;
  let raf = 0;
  let dirty = null;

  function frame(now) {
    raf = 0;
    if (!drawnW) return;
    ready();
    const dt = Math.min(50, now - last);
    last = now;
    const ease = ms => 1 - Math.exp(-dt / ms);
    // The eye follows the pointer a little late.
    eye.x += (pointer.x - eye.x) * ease(110);
    eye.y += (pointer.y - eye.y) * ease(110);
    eye.strength += ((pointer.on ? pointer.level : 0) - eye.strength) * ease(220);
    while (waves.length && now - waves[0].t > WAVE_LIFE) waves.shift();
    const fronts = waves.map(({ x, y, t }) => {
      const k = clamp((now - t) / WAVE_LIFE);
      return { x, y, r: WAVE_REACH * (1 - Math.pow(1 - k, 2)), power: 0.9 * Math.pow(1 - k, 0.8) };
    });

    const rising = ease(OPEN_UP);
    const quick = ease(70);
    const sinking = ease(SINK);
    let busy = fronts.length > 0 || Math.hypot(pointer.x - eye.x, pointer.y - eye.y) > 0.5;
    const box = [cols, rows, -1, -1];
    for (let j = 0, n = 0; j < rows; j++) {
      const y = j * CELL;
      for (let i = 0; i < cols; i++, n++) {
        const x = i * CELL;
        const dx = x - eye.x;
        const dy = y - eye.y;
        const d = dx * dx + dy * dy;
        let target = 0;
        if (d < REACH * REACH) {
          const near = 1 - d / (REACH * REACH);
          target = eye.strength * near * near;
        }
        let rate = rising;
        for (const front of fronts) {
          const off = (Math.hypot(x - front.x, y - front.y) - front.r) / WAVE_WIDTH;
          if (off > -2.5 && off < 2.5) {
            const ring = front.power * Math.exp(-off * off);
            if (ring > target) {
              target = ring;
              rate = quick;
            }
          }
        }
        const was = open[n];
        if (!was && !target) continue;
        let value = was + (target - was) * (target > was ? rate : sinking);
        if (Math.abs(target - value) < 0.003) value = target;
        else busy = true;
        open[n] = value;
        image.data[n * 4 + 3] = value * 255;
        if (value) {
          if (i < box[0]) box[0] = i;
          if (i > box[2]) box[2] = i;
          if (j < box[1]) box[1] = j;
          if (j > box[3]) box[3] = j;
        }
      }
    }

    // Repaint only the part of the sky that is open, or was a moment ago.
    light.setTransform(1, 0, 0, 1, 0, 0);
    light.globalCompositeOperation = 'source-over';
    if (dirty) light.clearRect(...dirty);
    dirty = null;
    if (box[2] >= 0) {
      veilInk.putImageData(image, 0, 0);
      const cell = CELL * ratio;
      const left = Math.max(0, Math.floor((box[0] - 1.5) * cell));
      const top = Math.max(0, Math.floor((box[1] - 1.5) * cell));
      const w = Math.min(layer.width, Math.ceil((box[2] + 2) * cell)) - left;
      const h = Math.min(layer.height, Math.ceil((box[3] + 2) * cell)) - top;
      dirty = [left, top, w, h];
      light.save();
      light.beginPath();
      light.rect(...dirty);
      light.clip();
      light.imageSmoothingEnabled = true;
      // A cell's value belongs to its corner, a canvas pixel's to its middle.
      light.drawImage(veil, -cell / 2, -cell / 2, cols * cell, rows * cell);
      light.globalCompositeOperation = 'source-in';
      light.drawImage(deep, left, top, w, h, left, top, w, h);
      light.restore();
      lightPixel();
    }
    if (busy) kick();
  }

  // Looked at, the pixel lights red and names itself.
  function lightPixel() {
    if (!pixel) return;
    const seen = open[Math.round(pixel.y / CELL) * cols + Math.round(pixel.x / CELL)] || 0;
    if (seen < 0.02) return;
    light.setTransform(ratio, 0, 0, ratio, 0, 0);
    light.fillStyle = `rgba(${PIXEL.lit}, ${seen.toFixed(3)})`;
    const size = 1.6 + seen * 1.2;
    light.fillRect(pixel.x - size / 2, pixel.y - size / 2, size, size);
    if (seen < 0.35) return;
    const arm = 7 * (seen - 0.35) / 0.65;
    light.fillStyle = `rgba(${PIXEL.lit}, ${(0.4 * seen).toFixed(3)})`;
    light.fillRect(pixel.x - arm, pixel.y - 0.5, arm * 2, 1);
    light.fillRect(pixel.x - 0.5, pixel.y - arm, 1, arm * 2);
    light.font = '11px "JetBrains Mono", ui-monospace, monospace';
    light.fillStyle = `rgba(${PIXEL.lit}, ${(0.9 * (seen - 0.35) / 0.65).toFixed(3)})`;
    light.fillText(PIXEL.label, pixel.x + 9, pixel.y - 7);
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
    pointer.level = over(READING) ? PAGE : (over(TEXT) ? LIST : SKY);
    if (!pointer.on && eye.strength < 0.02) {
      eye.x = pointer.x;
      eye.y = pointer.y;
    }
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
    if (pointer.level !== SKY || event.target.closest?.(CONTROL)) return;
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

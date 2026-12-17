'use strict';

// The deep-space sky for the share cards (tools/og-cards.js), drawn in the
// card's own page: seeded micro-stars, the Earth rising behind the star rule
// (real coastlines from source/js/signal-earth-land.js, tilted 23.4°, Asia
// facing us), and on the site card the two watchers with the heart between
// them, as on the home page (source/js/signal.js). Static: one frame.
//
// sky({ rule: [x0, x1, y], earth: [cx, R], mark: 'star' | 'heart', watchers })

module.exports = `
function sky(opt) {
  const canvas = document.querySelector('canvas.sky');
  const W = canvas.width, H = canvas.height;
  const g = canvas.getContext('2d');

  // Stars: tiny, no glow, brightness by opacity; a few with cross spikes.
  let seed = 1729;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < W * H / 3200; n++) {
    const x = rand() * W, y = rand() * H, roll = rand();
    const bright = roll > 0.965;
    const a = bright ? 0.55 + rand() * 0.4 : 0.12 + rand() * 0.35;
    const warm = rand() < 0.18;
    g.fillStyle = warm ? 'rgba(214,199,169,' + a + ')' : 'rgba(236,239,244,' + a + ')';
    const s = bright ? 1.6 : 1 + rand() * 0.4;
    g.fillRect(x, y, s, s);
    if (roll > 0.993) {
      g.fillStyle = 'rgba(236,239,244,' + a * 0.35 + ')';
      g.fillRect(x - 5, y + s / 2 - 0.5, 10 + s, 1);
      g.fillRect(x + s / 2 - 0.5, y - 5, 1, 10 + s);
    }
  }

  const [x0, x1, base] = opt.rule;
  if (opt.earth) {
    const [cx, R] = opt.earth;
    const cy = base + R * 0.18, top = cy - R;
    // The Earth is drawn on its own layer, so its lower part can fade out
    // without darkening the sky around it.
    // Day and night, as on the home page: the sun to the upper left.
    const SUN = [-0.8, 0.28, 0.53];
    const daylight = (sx, sy, sz) => {
      const t = Math.min(1, Math.max(0, (sx * SUN[0] + sy * SUN[1] + sz * SUN[2] + 0.1) / 0.28));
      return t * t * (3 - 2 * t);
    };
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const e = layer.getContext('2d');
    e.save();
    e.beginPath(); e.rect(0, 0, W, base); e.clip();
    const air = e.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.08);
    air.addColorStop(0, 'rgba(150,190,225,.08)'); air.addColorStop(1, 'rgba(150,190,225,0)');
    e.fillStyle = air; e.fillRect(cx - R * 1.1, cy - R * 1.1, R * 2.2, R * 2.2);
    e.beginPath(); e.arc(cx, cy, R, 0, Math.PI * 2);
    e.fillStyle = '#080b12'; e.fill();
    const ocean = e.createRadialGradient(cx - R * 0.25, cy - R * 0.55, R * 0.05, cx, cy, R);
    ocean.addColorStop(0, 'rgba(150,175,200,.13)');
    ocean.addColorStop(0.5, 'rgba(70,110,150,.09)');
    ocean.addColorStop(1, 'rgba(18,28,46,.05)');
    e.fillStyle = ocean; e.fill();
    const night = e.createImageData(Math.ceil(R * 2), Math.ceil(R * 2));
    for (let j = 0; j < night.height; j++) for (let i = 0; i < night.width; i++) {
      const sx = (i + 0.5 - R) / R, sy = (R - j - 0.5) / R, rr = sx * sx + sy * sy;
      if (rr >= 1) continue;
      const p = (j * night.width + i) * 4;
      night.data[p] = 4; night.data[p + 1] = 6; night.data[p + 2] = 10;
      night.data[p + 3] = (1 - daylight(sx, sy, Math.sqrt(1 - rr))) * 0.62 * 255;
    }
    const nc = document.createElement('canvas');
    nc.width = night.width; nc.height = night.height;
    nc.getContext('2d').putImageData(night, 0, 0);
    e.save(); e.clip(); e.drawImage(nc, cx - R, cy - R); e.restore();

    // Land, read from the 0.25° mask through the inverse projection.
    const land = new Uint8Array(1440 * 720);
    window.signalLand.split(',').forEach((line, row) => {
      let col = 0;
      line.split('.').forEach((run, i) => {
        const n = parseInt(run, 36);
        if (i % 2) land.fill(1, row * 1440 + col, row * 1440 + col + n);
        col += n;
      });
    });
    const gw = Math.ceil(R * 2), gh = Math.ceil(base - top);
    const img = e.createImageData(gw, gh);
    const px = img.data;
    const lat0 = -18 * Math.PI / 180, tilt = 23.4 * Math.PI / 180;
    const tc = Math.cos(tilt), ts = Math.sin(tilt);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const sx = (i + 0.5 - R) / R, sy = (cy - (top + j + 0.5)) / R;
      const X = sx * tc - sy * ts, Y = sx * ts + sy * tc;
      const rho = Math.hypot(X, Y);
      if (rho >= 1 || rho === 0) continue;
      const c = Math.asin(rho);
      const lat = Math.asin(Math.cos(c) * Math.sin(lat0) + Y * Math.sin(c) * Math.cos(lat0) / rho);
      const lon = Math.atan2(X * Math.sin(c), rho * Math.cos(c) * Math.cos(lat0) - Y * Math.sin(c) * Math.sin(lat0));
      const rf = Math.min(718.999, Math.max(0, (90 - lat * 180 / Math.PI) * 4 - 0.5));
      const lf = ((lon * 720 / Math.PI + 1140 - 0.5) % 1440 + 1440) % 1440;
      const r0 = rf | 0, fr = rf - r0, c0 = lf | 0, c1 = (c0 + 1) % 1440, fc = lf - c0;
      const a0 = r0 * 1440, a1 = a0 + 1440;
      let cover = (land[a0 + c0] * (1 - fc) + land[a0 + c1] * fc) * (1 - fr)
        + (land[a1 + c0] * (1 - fc) + land[a1 + c1] * fc) * fr;
      cover = Math.min(1, Math.max(0, (cover - 0.2) / 0.6));
      if (!cover) continue;
      const light = Math.max(0, 1 - Math.hypot(sx + 0.25, -sy + 0.55) * 0.75);
      const edge = Math.sqrt(1 - rho * rho);
      const s = (0.25 + light * 0.75) * (0.35 + edge * 0.65) * Math.min(1, (1 - rho) * R) * (0.12 + daylight(sx, sy, edge) * 0.88);
      const p = (j * gw + i) * 4;
      px[p] = 196; px[p + 1] = 182; px[p + 2] = 150;
      px[p + 3] = cover * (0.01 + s * 0.24) * 255;
    }
    const tex = document.createElement('canvas');
    tex.width = gw; tex.height = gh;
    tex.getContext('2d').putImageData(img, 0, 0);
    e.drawImage(tex, cx - R, top);
    const limb = e.createLinearGradient(cx - R, cy - R, cx + R, cy);
    limb.addColorStop(0, 'rgba(214,199,169,.26)');
    limb.addColorStop(0.5, 'rgba(160,195,225,.15)');
    limb.addColorStop(1, 'rgba(160,195,225,.05)');
    e.strokeStyle = limb; e.lineWidth = 1;
    e.beginPath(); e.arc(cx, cy, R, 0, Math.PI * 2); e.stroke();
    // The lower third fades into the horizon haze.
    const haze = (base - top) * 0.32;
    const fade = e.createLinearGradient(0, base - haze, 0, base);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,.9)');
    e.globalCompositeOperation = 'destination-out';
    e.fillStyle = fade; e.fillRect(0, base - haze, W, haze);
    e.restore();
    g.drawImage(layer, 0, 0);
  }

  // The star rule: a 1px line, fading at its ends, a mark in the middle.
  const mid = opt.markAt || (x0 + x1) / 2;
  const line = g.createLinearGradient(x0, 0, x1, 0);
  line.addColorStop(0, 'rgba(255,255,255,0)');
  line.addColorStop(0.08, 'rgba(255,255,255,.14)');
  line.addColorStop(0.92, 'rgba(255,255,255,.14)');
  line.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = line;
  g.fillRect(x0, base, mid - 16 - x0, 1);
  g.fillRect(mid + 16, base, x1 - mid - 16, 1);
  g.fillStyle = 'rgba(214,199,169,.85)';
  if (opt.mark === 'heart') {
    const r = 6, w = r * 1.1, x = mid, y = base + 0.5 - r * 0.55;
    g.beginPath();
    g.moveTo(x, y + r * 0.55);
    g.bezierCurveTo(x - w * 0.25, y + r * 0.3, x - w, y - r * 0.05, x - w * 0.95, y - r * 0.55);
    g.bezierCurveTo(x - w * 0.9, y - r * 1.05, x - w * 0.2, y - r * 1.15, x, y - r * 0.6);
    g.bezierCurveTo(x + w * 0.2, y - r * 1.15, x + w * 0.9, y - r * 1.05, x + w * 0.95, y - r * 0.55);
    g.bezierCurveTo(x + w, y - r * 0.05, x + w * 0.25, y + r * 0.3, x, y + r * 0.55);
    g.fill();
  } else {
    const r = 6, y = base + 0.5;
    g.beginPath();
    g.moveTo(mid, y - r);
    g.quadraticCurveTo(mid, y, mid + r, y);
    g.quadraticCurveTo(mid, y, mid, y + r);
    g.quadraticCurveTo(mid, y, mid - r, y);
    g.quadraticCurveTo(mid, y, mid, y - r);
    g.fill();
  }

  if (opt.watchers) {
    const s = 1.4, y = base;
    const figure = (x, hair) => {
      g.beginPath();
      g.moveTo(x - 8.5 * s, y);
      g.lineTo(x - 5 * s, y - 10.5 * s);
      g.quadraticCurveTo(x - 4 * s, y - 12.5 * s, x - 2 * s, y - 12.8 * s);
      g.lineTo(x - 1.6 * s, y - 13.6 * s);
      g.arc(x, y - 16.2 * s, 3 * s, Math.PI * 0.62, Math.PI * 2.38);
      g.lineTo(x + 2 * s, y - 12.8 * s);
      g.quadraticCurveTo(x + 4 * s, y - 12.5 * s, x + 5 * s, y - 10.5 * s);
      g.lineTo(x + 8.5 * s, y);
      g.lineTo(x + 6.4 * s, y);
      g.lineTo(x + 4.2 * s, y - 6 * s);
      g.lineTo(x + 4.5 * s, y);
      g.lineTo(x - 4.5 * s, y);
      g.lineTo(x - 4.2 * s, y - 6 * s);
      g.lineTo(x - 6.4 * s, y);
      g.closePath();
      g.strokeStyle = 'rgba(214,199,169,.45)';
      g.lineWidth = 1.3; g.lineJoin = 'round';
      g.stroke();
      const h = new Path2D();
      if (hair) {
        h.moveTo(x - 3.2 * s, y - 16.6 * s);
        h.quadraticCurveTo(x - 4.4 * s, y - 11 * s, x - 3.4 * s, y - 8.6 * s);
        h.lineTo(x + 3.4 * s, y - 8.6 * s);
        h.quadraticCurveTo(x + 4.4 * s, y - 11 * s, x + 3.2 * s, y - 16.6 * s);
        h.closePath();
        g.stroke(h);
      }
      g.fillStyle = '#080b11'; g.fill();
      if (hair) g.fill(h);
    };
    figure(mid - 28 * s, false);
    figure(mid + 28 * s, true);
  }
  document.body.dataset.ready = '1';
}
`;

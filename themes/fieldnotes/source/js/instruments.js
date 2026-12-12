(() => {
  'use strict';
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('hero-canvas');
  const vector = document.getElementById('vector');
  const meter = document.getElementById('meter-value');
  const metric = document.getElementById('metric');
  const state = document.getElementById('regime');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ai = () => root.dataset.mode === 'ai';
  const origin = -0.52;
  const tau = Math.PI * 2;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const pad = (n) => String(n).padStart(2, '0');
  const channels = Array.from({ length: 14 }, (_, i) => {
    const home = (i - 6.5) * 0.189;
    return { home, x: home, v: 0 };
  });
  const angles = hero.querySelector('.angles');
  const print = hero.querySelector('.cover-art');
  let pointer,
    pinned = false,
    locked = false,
    phase = origin,
    probe = 0.5;
  let pulse = -Infinity,
    rupture = -Infinity,
    cut = 0.5,
    flip = -Infinity;
  let last,
    frame,
    visible = false;
  function fit(el) {
    const w = el.clientWidth,
      h = el.clientHeight,
      d = Math.min(2, devicePixelRatio);
    if (!w || !h) return;
    if (el.width !== Math.round(w * d)) el.width = Math.round(w * d);
    if (el.height !== Math.round(h * d)) el.height = Math.round(h * d);
    const c = el.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    c.font = '500 ' + (w < 520 ? 9 : 11) + 'px "JetBrains Mono",monospace';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.globalAlpha = 1;
    return { c, w, h };
  }
  function line(c, x, y, X, Y, ink, width = 1) {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function phasors(re, im) {
    const f = fit(vector);
    if (!f) return;
    const { c, w } = f,
      r = w * 0.417;
    c.translate(w / 2, w / 2);
    c.strokeStyle = '#a4aab2';
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
    for (let i = 0; i < 32; i++) {
      const t = (i * tau) / 32;
      const a = r + (i % 8 === 0 ? 5 : 2);
      line(c, Math.cos(t) * r, Math.sin(t) * r, Math.cos(t) * a, Math.sin(t) * a, '#646d78', 0.85);
    }
    for (const p of channels) line(c, 0, 0, Math.cos(p.x) * r, -Math.sin(p.x) * r, '#89919b', 0.85);
    line(c, 0, 0, re * r, -im * r, '#0b0e12', 2);
    c.fillStyle = '#0b0e12';
    c.fillRect(re * r - 2, -im * r - 2, 4, 4);
  }
  // Exact critically damped step for phase error about a piecewise constant target.
  function waves(c, w, h, now, dt) {
    const active = !!pointer || pinned;
    const omega = active ? 8.2 : 3.8;
    const decay = Math.exp(-omega * dt);
    let re = 0,
      im = 0,
      error = 0;
    for (const [i, p] of channels.entries()) {
      const drift = motion.matches ? 0 : 0.067 * Math.sin(phase * 1.65 + i * 0.49);
      const target = active ? 0 : p.home + drift,
        d = p.x - target,
        b = p.v + omega * d;
      p.x = target + (d + b * dt) * decay;
      p.v = (p.v - omega * b * dt) * decay;
      if (motion.matches || Math.abs(p.x - target) + Math.abs(p.v) < 0.0004) {
        p.x = target;
        p.v = 0;
      }
      re += Math.cos(p.x) / channels.length;
      im += Math.sin(p.x) / channels.length;
      error = Math.max(error, Math.abs(p.x));
    }
    const r = Math.min(1, Math.hypot(re, im));
    if (!locked && error === 0) pulse = now;
    locked = error === 0;
    const signal = now - pulse < 260 && !motion.matches;
    hero.classList.toggle('pulse', signal);
    if (!motion.matches) phase = (phase - dt * 0.24) % tau;
    canvas.dataset.sync = r.toFixed(7);
    state.textContent = locked ? 'LOCKED' : active ? 'COUPLING' : 'DRIFT';
    metric.textContent = 'max |φ| = ' + error.toFixed(3) + ' rad';
    const value = (100 * r).toFixed(3);
    if (meter.dataset.value !== value) {
      meter.dataset.value = value;
      meter.innerHTML = value + '<small>%</small>';
    }
    // The fourteen marks on the printed limb are the actual instantaneous phase offsets.
    const marks = channels
      .map(({ x }) => {
        const x0 = Math.cos(x),
          y0 = Math.sin(x);
        return (
          'M' +
          (-328 * x0).toFixed(2) +
          ' ' +
          (328 * y0).toFixed(2) +
          'l' +
          (-11 * x0).toFixed(2) +
          ' ' +
          (11 * y0).toFixed(2)
        );
      })
      .join('');
    angles.setAttribute('d', marks);
    hero.classList.toggle('converged', active);
    phasors(re, im);
    const small = w < 600,
      l = small ? 25 : 48,
      span = w - l - 8,
      y = h * 0.48,
      a = Math.min(h * 0.364, y - 23, h - y - 29);
    const periods = small ? 1 : 2;
    const ink = '#0b1016',
      muted = '#55606b',
      minor = '#b5bdc7';
    c.fillStyle = muted;
    for (const i of [-1, 0, 1]) {
      const v = Math.round(y - a * i) + 0.5;
      c.fillText(i === 1 ? '+1' : i === 0 ? ' 0' : '−1', 1, v);
      line(c, l - 6, v, w - 4, v, i ? '#dce1e6' : '#929ba5', 1);
    }
    const ticks = periods * 80;
    c.textAlign = 'center';
    const labels = ['0', 'π/2', 'π', '3π/2', '2π', '5π/2', '3π', '7π/2', '4π'];
    for (let i = 0; i <= ticks; i++) {
      const x = Math.round(l + (span * i) / ticks) + 0.5;
      const main = i % 20 === 0,
        s = main ? 6 : i % 5 ? 1.8 : 3.5;
      line(c, x, y - s, x, y + s, main ? muted : minor);
      if (main) {
        c.fillText(labels[i / 20], Math.min(x, w - 10), h - 14);
        for (const k of [-1, 1]) line(c, x, y + k * a - 4, x, y + k * a + 4, '#939eab');
      }
    }
    for (let i = 0; i <= 40; i++) {
      const v = y + a * (i / 20 - 1),
        len = i % 5 ? 2 : 6;
      line(c, l - len, v, l, v, minor);
      line(c, w - 8, v, w - 8 + len, v, minor);
    }
    const at = (u, p) => y - Math.sin(periods * tau * u + phase + p) * a;
    // Once locked, only one curve is rasterised.
    const samples = Math.ceil(span / 1.5);
    for (let j = 0; j < (locked ? 1 : channels.length); j++) {
      const p = channels[j],
        emphasis = j === 6 || locked;
      c.beginPath();
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        c.lineTo(l + span * u, at(u, p.x));
      }
      c.strokeStyle = signal && emphasis ? '#d31424' : ink;
      c.globalAlpha = emphasis ? 1 : 0.19 + 0.73 * Math.pow(1 - Math.abs(j - 6.5) / 7, 1.2);
      c.lineWidth = emphasis ? 2.05 : 1.15;
      c.stroke();
    }
    c.globalAlpha = 1;
    if (active) {
      const q = pointer ? clamp((pointer.x - l) / span, 0, 1) : 0.5;
      probe = motion.matches ? q : probe + (q - probe) * (1 - Math.exp(-14 * dt));
      const x = l + span * probe,
        v = at(probe, channels[6].x);
      line(c, x, 26, x, h - 30, signal ? '#d31424' : '#596470', 0.8);
      c.fillStyle = signal ? '#d31424' : ink;
      c.fillRect(x - 3, v - 3, 6, 6);
      c.fillText('A ' + ((y - v) / a).toFixed(3), clamp(x, 42, w - 42), 14);
    }
    return !motion.matches;
  }

  // Keep the two views on the same basis. Sample each reference sinusoid
  // and carry its complex Fourier coefficient into a recurrent sine map.
  const n = 64,
    depth = Math.log2(n),
    frequency = 2;
  const coefficients = channels.map(({ home }) => {
    let data = Array.from({ length: n }, (_, i) => {
      const k = parseInt(i.toString(2).padStart(depth, '0').split('').reverse().join(''), 2);
      return [Math.sin((tau * frequency * k) / n + home + origin), 0];
    });
    for (let half = 1; half < n; half *= 2) {
      const prev = data;
      data = prev.map((_, i) => {
        const k = i & ~half,
          t = (-Math.PI * (i % half)) / half;
        const [a, b] = prev[k],
          [x, y] = prev[k + half],
          sign = i & half ? -1 : 1;
        return [
          a + sign * (x * Math.cos(t) - y * Math.sin(t)),
          b + sign * (x * Math.sin(t) + y * Math.cos(t))
        ];
      });
    }
    return data[frequency].map((v) => v / n);
  });
  canvas.dataset.fftSize = n;
  const peak = Math.max(...coefficients.map((p) => Math.hypot(...p)));
  const ca = Math.cos(2.55),
    sa = Math.sin(2.55);
  const red = '#ff2934';
  function project(t, ch, side, jitter = 0) {
    const [real, imag] = coefficients[ch];
    const phaseAngle = tau * frequency * t + jitter;
    const c = Math.cos(phaseAngle),
      s = Math.sin(phaseAngle);
    let a = 2 * (real * c - imag * s),
      b = -2 * (real * s + imag * c);
    // Four fixed recurrent layers; the input and quadrature start π/2 apart.
    for (let k = 0; k < 4; k++) {
      const x = Math.sin(-1.8 * b) + 0.94 * Math.cos(1.8 * a);
      b = Math.sin(-2 * a) + 0.55 * Math.cos(2 * b);
      a = x;
    }
    a += 1.22 * (2 * t - 1);
    b += 0.2 * Math.sin(tau * frequency * t + origin);
    const x = side * (a * ca - b * sa + 1.22);
    return [x, a * sa + b * ca - 0.5 * Math.abs(x) - 0.145 * x];
  }
  // A fixed projection keeps every inspected sample in place on resize.
  const mapX = (x) => 0.5 + 0.119 * x;
  const mapY = (y) => 0.052 + (0.882 * (y + 4.12)) / 6.25;
  let field,
    selectedChannel = 6,
    selectedNode = 24,
    side = 1;
  function expose(field, density, sampleCount) {
    const { surface, exposed } = field;
    const { width, height } = surface;
    const ink = surface.getContext('2d');
    const pixels = ink.createImageData(width, height);
    const gain = (0.087 * width * height) / sampleCount;
    const ramp = Array.from({ length: 128 }, (_, i) => Math.round(255 * (1 - Math.exp(-gain * i))));
    for (let i = 0; i < density.length; i++) {
      if (!density[i]) continue;
      const k = 4 * i;
      pixels.data[k] = pixels.data[k + 1] = pixels.data[k + 2] = 255;
      pixels.data[k + 3] = ramp[Math.min(127, density[i])];
    }
    ink.putImageData(pixels, 0, 0);
    const tint = exposed.getContext('2d');
    tint.globalCompositeOperation = 'copy';
    tint.drawImage(surface, 0, 0);
    tint.globalCompositeOperation = 'source-in';
    tint.fillStyle = red;
    tint.fillRect(0, 0, width, height);
  }
  // Start with a sparse exposure. Integrate the remaining sub-samples
  // between frames, never in the protocol switch's event handler.
  function develop(w, h) {
    const width = Math.round(w * Math.min(1.65, devicePixelRatio, 1800 / w)),
      height = Math.round((width * h) / w);
    const total = Math.ceil(clamp(width * height * 0.49, 75000, 360000));
    const density = new Uint16Array(width * height);
    const surface = document.createElement('canvas'),
      exposed = document.createElement('canvas');
    surface.width = exposed.width = width;
    surface.height = exposed.height = height;
    const markers = [];
    for (const sign of [-1, 1]) {
      for (let ch = 0; ch < channels.length; ch++) {
        for (let i = 0; i < n; i++) {
          const [a, b] = project(i / n, ch, sign);
          markers.push({ ch, i, sign, x: w * mapX(a), y: h * mapY(b), a, b });
        }
      }
    }
    const next = { w, h, surface, exposed, markers };
    field = next;
    let seed = 110919,
      count = 0;
    const rand = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    function batch() {
      if (next !== field) return;
      const end = Math.min(total, count + 14000);
      while (count < end) {
        const [x, y] = project(rand(), count % channels.length, 1, 0.052 * (rand() - 0.5));
        for (let sign = -1; sign <= 1; sign += 2) {
          const spread = height * 0.108 * rand() ** 4;
          const xx = Math.floor(width * mapX(x * sign) + spread * (rand() - 0.5));
          const yy = Math.floor(height * mapY(y + (sign === 1 ? 0 : 0.29 * x)) + spread * (rand() - 0.5));
          if (xx >= 0 && xx < width && yy >= 0 && yy < height) density[yy * width + xx]++;
        }
        count++;
      }
      if (count === total || (ai() && !next.ready)) {
        expose(next, density, count);
        next.ready = true;
        if (ai()) wake();
      }
      if (count < total) setTimeout(batch, 5);
    }
    batch();
  }
  function probeMap(c, w, h) {
    let pick;
    if (pointer) {
      let best = Infinity;
      for (const point of field.markers) {
        const score = (point.x - pointer.x) ** 2 + (point.y - pointer.y) ** 2;
        if (score < best) {
          best = score;
          pick = point;
        }
      }
      selectedChannel = pick.ch;
      selectedNode = pick.i;
      side = pick.sign;
    } else {
      pick = field.markers.find((p) => p.ch === selectedChannel && p.i === selectedNode && p.sign === side);
    }
    const { x, y, a, b } = pick;
    const radius = w < 550 ? 13 : 20;
    // Trace an interval of the selected input along the same mapping.
    c.beginPath();
    for (let j = -40; j <= 40; j++) {
      const t = (pick.i + j / 64) / n;
      if (t < 0 || t > 1) continue;
      const [u, v] = project(t, pick.ch, pick.sign);
      c.lineTo(w * mapX(u), h * mapY(v));
    }
    c.strokeStyle = red;
    c.lineWidth = 1.25;
    c.stroke();
    c.save();
    c.beginPath();
    c.rect(x - radius, y - radius, radius * 2, radius * 2);
    c.clip();
    c.drawImage(field.exposed, 0, 0, w, h);
    c.restore();
    c.lineWidth = 1.3;
    c.strokeStyle = red;
    for (const k of [-1, 1])
      for (const m of [-1, 1]) {
        const d = x + k * radius,
          e = y + m * radius;
        line(c, d - k * 7, e, d, e, red, 1.45);
        line(c, d, e, d, e - m * 7, red, 1.45);
      }
    c.fillStyle = red;
    c.fillRect(x - 2.5, y - 2.5, 5, 5);
    const txt = 'φ' + pad(pick.ch + 1) + ' / ' + pad(pick.i) + '   ' + a.toFixed(3) + '  ' + b.toFixed(3);
    const width = c.measureText(txt).width + 15;
    const tx = clamp(x + (x > w * 0.5 ? -width - radius - 9 : radius + 9), 0, w - width);
    const ty = clamp(y + (y > h * 0.5 ? -radius - 11 : radius - 9), 0, h - 20);
    line(c, x, y, tx + width / 2, ty + 10, red);
    c.fillStyle = '#fff';
    c.fillRect(tx, ty, width, 20);
    c.textAlign = 'center';
    c.fillStyle = '#050505';
    c.fillText(txt, tx + width / 2, ty + 10);
    canvas.dataset.selection = pad(pick.ch + 1) + '/' + pad(pick.i);
  }
  function tear(c, w, h, power) {
    const { surface, exposed } = field;
    const split = clamp(cut, 0.04, 0.96);
    const scale = surface.height / h;
    c.save();
    for (const sign of [-1, 1]) {
      const start = sign < 0 ? 0 : split,
        span = sign < 0 ? split : 1 - split;
      let y = 0;
      for (let i = 0; y < h; i++) {
        const height = Math.min(h - y, 1 + ((i * i * 17 + 3 * i + 5) % 29));
        const wave = Math.cos(i * 4.52);
        const dx = sign * w * power * (0.038 + 0.11 * wave ** 6);
        const dy = sign * power * h * 0.075 * Math.sin(2.6 * i);
        const src = power > 0.12 && (i % 13 === 0 || i % 17 === 4) ? exposed : surface;
        c.drawImage(
          src,
          start * surface.width,
          y * scale,
          span * surface.width,
          height * scale,
          start * w + dx,
          y + dy,
          w * span,
          height
        );
        if (power > 0.14 && i % 11 === 3) {
          c.fillStyle = red;
          c.fillRect(split * w + dx, y + dy, sign * power * w * 0.17, 2);
        }
        y += height;
      }
    }
    // Let the actual sampled trajectories escape the slice plane along
    // different depth axes, then return each to its own projected address.
    for (const p of field.markers) {
      const x = p.x / w,
        y = p.y / h;
      const strength = power * (0.16 + 0.84 * Math.exp(-13 * (x - split) ** 2));
      const z = Math.sin(1.37 * p.ch + 2.27 * p.i);
      const reach = strength * (0.11 + 0.2 * Math.abs(z));
      const dx = (x < split ? -1 : 1) * w * reach;
      const dy = h * (y - 0.5 + z * 0.72) * reach;
      c.fillStyle = p.ch === selectedChannel ? red : '#fff';
      c.globalAlpha = Math.min(1, 4 * strength) * (0.38 + 0.55 * Math.abs(z));
      c.fillRect(x * w + dx, y * h + dy, p.i % 8 === 0 ? 1 + dx * 0.07 : 1.35, 1.2);
    }
    c.restore();
  }
  function phaseMap(c, w, h, now) {
    const impact = motion.matches ? 0 : clamp(1 - (now - rupture) / 625, 0, 1) ** 2.3;
    const enter = motion.matches ? 0 : clamp(1 - (now - flip) / 185, 0, 1);
    const active = !!pointer || pinned;
    if (field.ready && (impact > 0.003 || enter > 0)) tear(c, w, h, impact || enter);
    else {
      c.drawImage(field.surface, 0, 0, w, h);
      if (active) probeMap(c, w, h);
    }
    metric.textContent = active
      ? 'φ' + pad(selectedChannel + 1) + ' / n = ' + pad(selectedNode)
      : 'k = 2   /   4 LAYERS';
    state.textContent = impact > 0.003 ? 'SPLIT' : active ? 'LOCKED' : 'DFT';
    hero.classList.toggle('pulse', impact > 0.003);
    if (meter.dataset.value !== 'fft') {
      meter.textContent = peak.toFixed(5);
      meter.dataset.value = 'fft';
    }
    const f = fit(vector);
    if (f) {
      const { c, w, h } = f;
      for (let j = 0; j < coefficients.length; j++) {
        const [re] = coefficients[j];

        const x = ((j + 0.5) * w) / coefficients.length;
        const len = h * (0.16 + 1.1 * Math.abs(re));
        line(
          c,
          x,
          h * 0.5 - len * 0.5,
          x,
          h * 0.5 + len * 0.5,
          active && j === selectedChannel ? red : '#fff',
          w / 27
        );
      }
    }
    return impact > 0 || enter > 0;
  }
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dark = ai();
    if (!dark && !motion.matches && !pointer && !pinned && now - last < 29 && now - pulse > 480) {
      wake();
      return;
    }
    const f = fit(canvas);
    if (!f) return;
    if (!field || field.w !== f.w || field.h !== f.h) develop(f.w, f.h);
    const dt = clamp((now - (last ?? now)) / 1000, 0, 0.06);
    last = now;
    if ((dark ? phaseMap : waves)(f.c, f.w, f.h, now, dt)) wake();
  }
  function inject(x) {
    if (!motion.matches) {
      if (ai()) {
        cut = x / canvas.clientWidth;
        rupture = performance.now();
        canvas.dataset.fractures = String(Number(canvas.dataset.fractures || 0) + 1);
      } else {
        pulse = performance.now();
        channels.forEach((p, i) => {
          p.v += p.home * 25 + Math.sin(i * 3.9) * 3;
        });
      }
    }
    wake();
  }
  // The printed surface and the projection use the same normalised inspection coordinates.
  function position(e) {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * canvas.clientWidth,
      y: ((e.clientY - box.top) / box.height) * canvas.clientHeight,
      t: e.timeStamp
    };
  }
  function track(e) {
    if (e.pointerType === 'touch') return;
    const p = position(e);
    if (ai() && pointer && performance.now() - rupture > 670 && performance.now() - flip > 200) {
      const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      if (d > 26 && d > 1.4 * (p.t - pointer.t)) inject(p.x);
    }
    pointer = p;
    wake();
  }
  for (const surface of [canvas, print]) {
    surface.addEventListener('pointermove', track);
    surface.addEventListener('pointerenter', track);
    surface.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      pointer = null;
      wake();
    });
    surface.addEventListener('click', (e) => {
      const p = position(e);
      if (e.pointerType === 'touch' || !pointer) {
        if (ai()) pointer = p;
        else pinned = !pinned;
      }
      inject(p.x);
    });
  }
  canvas.addEventListener('keydown', (e) => {
    if (ai() && e.key.startsWith('Arrow')) {
      e.preventDefault();
      pinned = true;
      pointer = null;
      selectedChannel = clamp(
        selectedChannel + Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
        0,
        channels.length - 1
      );
      selectedNode = clamp(
        selectedNode + Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'),
        0,
        n - 1
      );
      wake();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pinned = !pinned;
      if (ai() || !pinned) inject(canvas.clientWidth / 2);
      wake();
    }
  });
  canvas.addEventListener('blur', () => {
    pinned = false;
    pointer = null;
    wake();
  });
  document.addEventListener('modechange', () => {
    pinned = false;
    pointer = null;
    hero.classList.remove('converged', 'pulse');
    rupture = pulse = -Infinity;
    cut = 0.5;
    flip = ai() && !motion.matches ? performance.now() : -Infinity;
    last = undefined;
    wake();
  });
  motion.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);
  document.fonts.ready.then(wake);
  const sizes = new ResizeObserver(wake);
  sizes.observe(vector);
  sizes.observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(hero);
})();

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
  const tau = Math.PI * 2;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const pad = (n) => String(n).padStart(2, '0');
  const channels = Array.from({ length: 14 }, (_, i) => {
    const home = (i - 6.5) * 0.189;
    return { home, x: home, v: 0 };
  });
  let pointer,
    pinned = false,
    locked = false,
    phase = -0.52,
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
    const omega = active ? 7 : 3.5;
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
    phasors(re, im);
    const small = w < 600,
      l = small ? 25 : 48,
      span = w - l - 8,
      y = h * 0.48,
      a = h * 0.364;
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

  // Radix-2 decimation in time. Each column is the actual complex output of a stage.
  let selectedStage = 3,
    selectedNode = 16;
  const n = 64,
    depth = Math.log2(n);
  const input = Array.from({ length: n }, (_, i) => {
    const t = (tau * i) / n;
    return Math.sin(5 * t) + 0.48 * Math.cos(13 * t) + 0.23 * Math.sin(21 * t);
  });
  const stages = [
    input.map((_, i) => [
      input[parseInt(i.toString(2).padStart(depth, '0').split('').reverse().join(''), 2)],
      0
    ])
  ];
  for (let s = 1; s <= depth; s++) {
    const prev = stages[s - 1],
      half = 1 << (s - 1),
      data = [];
    for (let i = 0; i < n; i++) {
      const k = i & ~half,
        angle = (-Math.PI * (i % half)) / half;
      const [ar, ai] = prev[k],
        [br, bi] = prev[k + half],
        sign = i & half ? -1 : 1;
      data.push([
        ar + sign * (br * Math.cos(angle) - bi * Math.sin(angle)),
        ai + sign * (bi * Math.cos(angle) + br * Math.sin(angle))
      ]);
    }
    stages.push(data);
  }
  const spectrum = stages[depth].map((z) => Math.hypot(...z) / n);
  canvas.dataset.fftSize = n;
  function butterfly(c, w, h, now) {
    const small = w < 610,
      t = now - rupture,
      impact = motion.matches ? 0 : clamp(1 - t / 440, 0, 1) ** 2;
    const focus = pointer || (pinned ? { x: w / 2, y: h / 2 } : null);
    const left = small ? 12 : 46,
      dx = (w - left * 2) / depth,
      mid = h * 0.47;
    const points = stages.map((values, s) =>
      values.map(([a, b], i) => {
        const v = i / (n - 1) - 0.5;
        const mag = Math.hypot(a, b) / (1 << s);
        const offset = (a * 0.65 + b * 0.35) / (1 << s);
        const x = left + dx * s + clamp(offset, -1, 1) * Math.min(dx * 0.21, 36);
        const side = x < w * cut ? -1 : 1;
        const kick = side * impact * (w * 0.032 + ((i >> 3) % 3) * 10);
        return { x: x + kick, y: mid + v * h * (0.74 + 0.12 * Math.sin(s * 0.74)) + kick * 0.22, mag };
      })
    );
    let hit,
      best = Infinity;
    c.textAlign = 'center';
    for (let s = 0; s <= depth; s++) {
      c.globalAlpha = 1;
      const x = left + s * dx;
      c.fillStyle = '#a4a4a4';
      c.fillText(!s ? 'IN' : s === depth ? 'OUT' : 'S' + pad(s), x, h - 14);
      line(c, x, h - 33, x, h - 28, '#8a8a8a');
      for (let i = 0; i < n; i++) {
        const a = points[s][i];
        if (focus && s > 0) {
          const dist = (a.x - focus.x) ** 2 + (a.y - focus.y) ** 2;
          if (dist < best) {
            best = dist;
            hit = { s, i };
          }
        }
        if (!s) continue;
        for (const j of [i, i ^ (1 << (s - 1))]) {
          const b = points[s - 1][j];
          c.globalAlpha = clamp(0.32 + 0.54 * b.mag, 0.32, 0.88) * (small ? 0.68 : 1);
          line(c, b.x, b.y, a.x, a.y, '#fff', 0.74);
        }
      }
    }
    c.globalAlpha = 1;
    for (const col of points)
      for (const p of col) {
        c.fillStyle = p.mag > 0.04 ? '#fff' : '#ababab';
        const size = 1.4 + Math.min(2.4, p.mag * 2.4);
        c.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
    if (pinned && !pointer) hit = { s: selectedStage, i: selectedNode };
    if (hit) {
      const { s, i } = hit,
        j = i ^ (1 << (s - 1)),
        a = points[s][i],
        b = points[s][j];
      for (const k of [i, j]) {
        const p = points[s - 1][k];
        for (const q of [a, b]) line(c, p.x, p.y, q.x, q.y, 'white', 1.6);
        c.fillStyle = 'white';
        c.fillRect(p.x - 3, p.y - 3, 6, 6);
      }
      const red = '#ff3030';
      c.strokeStyle = red;
      c.lineWidth = 1.5;
      c.strokeRect(a.x - 6, a.y - 6, 12, 12);
      line(c, a.x - 9, a.y, a.x + 9, a.y, red);
      const label = 'S' + pad(s) + ' / ' + pad(i) + '   |z| ' + Math.hypot(...stages[s][i]).toFixed(3);
      const width = c.measureText(label).width + 14;
      const x = clamp(a.x, width / 2, w - width / 2),
        y = a.y > 45 ? a.y - 24 : a.y + 24;
      c.fillStyle = 'white';
      c.fillRect(x - width / 2, y - 10, width, 20);
      c.fillStyle = 'black';
      c.fillText(label, x, y);
    }
    if (impact > 0 || now - flip < 180) {
      const power = impact || 0.65;
      for (let i = 0; i < 8; i++) {
        const y = (0.08 + i * 0.113) * canvas.height,
          height = (0.01 + (i % 3) * 0.012) * canvas.height;
        const k = power * (i % 2 ? 1 : -1) * w * (0.02 + 0.012 * (i % 4));
        c.drawImage(
          canvas,
          0,
          y,
          canvas.width,
          height,
          k,
          (h * y) / canvas.height,
          w,
          (h * height) / canvas.height
        );
        c.fillStyle = i % 3 ? '#ff2424' : 'white';
        c.fillRect(w * cut + k, (y * h) / canvas.height, w * 0.12 * (i % 2 ? 1 : -1), i % 3 ? 1 : 3);
      }
    }
    const f = fit(vector);
    if (f) {
      f.c.fillStyle = '#fff';
      spectrum
        .slice(0, n / 2)
        .forEach((v, i) => f.c.fillRect((i * f.w * 2) / n, f.h * 0.9, 1.6, -1 - v * f.h * 1.55));
    }
    if (meter.dataset.value !== 'fft') {
      meter.textContent = Math.max(...spectrum).toFixed(5);
      meter.dataset.value = 'fft';
    }
    metric.textContent = '6 STAGES / 192 BUTTERFLIES';
    state.textContent = impact ? 'SPLIT' : hit ? 'LOCKED' : 'SPECTRUM';
    hero.classList.toggle('pulse', impact > 0);
    return !motion.matches && (t < 460 || now - flip < 205);
  }
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const f = fit(canvas);
    if (!f) return;
    const dt = clamp((now - (last ?? now)) / 1000, 0, 0.06);
    last = now;
    if ((ai() ? butterfly : waves)(f.c, f.w, f.h, now, dt)) wake();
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
          p.v += p.home * 19 + Math.sin(i * 3.9) * 3;
        });
      }
    }
    wake();
  }
  function track(e) {
    if (e.pointerType === 'touch') return;
    const p = { x: e.offsetX, y: e.offsetY, t: e.timeStamp };
    if (ai() && pointer && performance.now() - rupture > 520) {
      const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      if (d > 26 && d > 1.4 * (p.t - pointer.t)) inject(p.x);
    }
    pointer = p;
    wake();
  }
  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerenter', track);
  canvas.addEventListener('pointerleave', () => {
    pointer = null;
    wake();
  });
  canvas.addEventListener('click', (e) => {
    if (e.pointerType === 'touch' || !pointer) {
      pinned = !pinned;
      if (ai() && e.pointerType === 'touch') {
        selectedStage = clamp(Math.round((e.offsetX / canvas.clientWidth) * depth), 1, depth);
        selectedNode = clamp(Math.round(((e.offsetY / canvas.clientHeight - 0.1) * n) / 0.74), 0, n - 1);
        pinned = true;
      }
    }
    inject(e.offsetX);
  });
  canvas.addEventListener('keydown', (e) => {
    if (ai() && e.key.startsWith('Arrow')) {
      e.preventDefault();
      pinned = true;
      pointer = null;
      selectedStage = clamp(
        selectedStage + Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
        1,
        depth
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
    wake();
  });
  document.addEventListener('modechange', () => {
    pinned = false;
    rupture = pulse = -Infinity;
    flip = ai() && !motion.matches ? performance.now() : -Infinity;
    last = undefined;
    wake();
  });
  motion.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);
  document.fonts.ready.then(wake);
  new ResizeObserver(wake).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(canvas);
})();

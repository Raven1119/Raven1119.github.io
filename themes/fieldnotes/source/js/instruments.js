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
  const paper = hero.closest('main');
  const wordmark = hero.querySelector('.wordmark');
  let signalTimer;
  // One physical event drives all the ink. Repeated cuts restart the sequence.
  function transmit(effect) {
    clearTimeout(signalTimer);
    const replay = paper.dataset.imprint === effect;
    delete paper.dataset.imprint;
    if (!effect || motion.matches || document.hidden) return;
    if (replay) void paper.offsetWidth;
    paper.dataset.imprint = effect;
    signalTimer = setTimeout(() => delete paper.dataset.imprint, 960);
  }
  const origin = -0.52;
  const tau = Math.PI * 2;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const channels = Array.from({ length: 14 }, (_, i) => {
    const home = (i - 6.5) * 0.189;
    return { home, x: home, v: 0 };
  });
  let pointer,
    pinned = false,
    locked = false,
    phase = origin,
    probe = 0.5;
  let pulse = -Infinity;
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
      const drift = motion.matches
        ? 0
        : 0.072 * Math.sin(phase * 1.9 + i * 0.48) + p.home * 0.115 * Math.sin(phase * 2.3);
      const target = active ? 0 : p.home + drift,
        d = p.x - target,
        b = p.v + omega * d;
      p.x = target + (d + b * dt) * decay;
      p.v = (p.v - omega * b * dt) * decay;
      if (motion.matches || Math.abs(p.x - target) + Math.abs(p.v) < 0.003) {
        p.x = target;
        p.v = 0;
      }
      re += Math.cos(p.x) / channels.length;
      im += Math.sin(p.x) / channels.length;
      error = Math.max(error, Math.abs(p.x));
    }
    const r = Math.min(1, Math.hypot(re, im));
    if (!locked && error === 0) {
      pulse = now;
      transmit('lock');
    }
    locked = error === 0;
    // The width of the cut follows the actual maximum phase error, in SVG units.
    const gap = Math.min(1.65, error).toFixed(2) + 'px';
    if (wordmark.style.getPropertyValue('--gap') !== gap) wordmark.style.setProperty('--gap', gap);
    hero.classList.toggle('coupled', locked);
    const signal = now - pulse < 260 && !motion.matches;
    hero.classList.toggle('pulse', signal);
    if (!motion.matches) phase -= dt * 0.38;
    canvas.dataset.sync = r.toFixed(7);
    state.textContent = locked ? 'LOCKED' : active ? 'COUPLING' : 'DRIFT';
    metric.textContent = 'max |φ| = ' + error.toFixed(3) + ' rad';
    const value = (100 * r).toFixed(3);
    if (meter.dataset.value !== value) {
      meter.dataset.value = value;
      meter.innerHTML = value + '<small>%</small>';
    }
    phasors(re, im);
    const small = w < 540,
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
    const sample = 0.5 + 0.44 * Math.sin(phase * 1.53);
    const section = l + span * sample;
    const graphite = c.createLinearGradient(section - span * 0.36, 0, section + span * 0.36, 0);
    graphite.addColorStop(0, '#434f5b');
    graphite.addColorStop(0.5, ink);
    graphite.addColorStop(1, '#434f5b');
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
      c.strokeStyle = emphasis ? (signal ? '#d31424' : ink) : graphite;
      c.globalAlpha = emphasis ? 1 : 0.24 + 0.75 * Math.pow(1 - Math.abs(j - 6.5) / 7, 1.2);
      c.lineWidth = emphasis ? 2.15 : 1.23;
      c.stroke();
    }
    c.globalAlpha = 1;
    // A moving sampling section follows the real channel amplitudes.
    if (!active && !motion.matches && !locked) {
      c.fillStyle = ink;
      for (const [j, p] of channels.entries()) {
        c.globalAlpha = 0.34 + 0.66 * (1 - Math.abs(j - 6.5) / 7);
        c.beginPath();
        c.arc(section, at(sample, p.x), j === 6 ? 3.4 : 2, 0, tau);
        c.fill();
      }
      c.globalAlpha = 1;
    }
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

  function wake() {
    if (!frame && visible && !document.hidden && !ai()) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!visible || document.hidden || ai()) return;
    if (!motion.matches && !pointer && !pinned && now - last < 29 && now - pulse > 480) {
      wake();
      return;
    }
    const f = fit(canvas);
    if (!f) return;
    const dt = clamp((now - (last ?? now)) / 1000, 0, 0.06);
    last = now;
    if (waves(f.c, f.w, f.h, now, dt)) wake();
  }
  function excite() {
    if (!motion.matches) {
      pulse = performance.now();
      channels.forEach((p, i) => {
        p.v += p.home * 25 + Math.sin(i * 3.9) * 3;
      });
    }
    wake();
  }
  function track(e) {
    if (e.pointerType === 'touch') return;
    pointer = { x: e.offsetX };
    wake();
  }
  canvas.addEventListener('pointerenter', track);
  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') {
      pointer = null;
      wake();
    }
  });
  canvas.addEventListener('click', (e) => {
    if (e.pointerType === 'touch' || !pointer) pinned = !pinned;
    excite();
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pinned = !pinned;
      if (!pinned || pointer) excite();
      else wake();
    }
  });
  canvas.addEventListener('blur', () => {
    pinned = false;
    wake();
  });

  const fault = hero.querySelector('.fault');
  const image = fault.querySelector('img');
  const overlay = document.getElementById('claws');
  const red = '#ff1727';
  let strike = -Infinity,
    entrance = -Infinity,
    slashFrame,
    previous,
    originY = 0.5,
    hit = 0;
  // Three independently timed cuts, each following a curved path across the original print.
  // Draw the displaced strips from the source texture so the grain separates at the cut edges.
  function scratch(c, w, h, elapsed) {
    const close = clamp((elapsed - 295) / 335, 0, 1);
    const power = (1 - close) ** 2;
    const slice = clamp(elapsed / 108, 0, 1) * power;
    const center = (originY - 0.5) * 0.18;
    const cuts = [-1, 0, 1].map((side, i) => {
      const progress = clamp((elapsed - i * 41) / 195, 0, 1);
      const tip = 1 - (1 - progress) ** 2;
      const points = [];
      for (let j = 0; j <= 112; j++) {
        const u = j / 112;
        const x = w * (1.035 - u * (0.932 - 0.062 * side));
        const spine = 0.102 + 0.796 * u - 0.092 * Math.sin(Math.PI * u) + center + side * (0.152 - 0.062 * u);
        const width =
          power *
          (i === 1 ? 1.16 : 0.93) *
          (1.4 - 0.85 * u) *
          Math.max(0, Math.min(1, (tip - u) * 9)) *
          Math.sin(u * Math.PI) ** 1.12;
        const chip = Math.sin(j * j * 7.12 + i * 93) * 0.0027;
        points.push([x, h * (spine + width * chip), h * width]);
      }
      return points;
    });
    // The advancing front confines shear to the part of the image already torn.
    c.save();
    const left = w * (1.18 - 1.42 * (1 - (1 - clamp(elapsed / 245, 0, 1)) ** 2));
    c.beginPath();
    c.moveTo(w, 0);
    for (let i = 0; i <= 48; i++) {
      c.lineTo(left + w * ((i / 48 - 0.5) * 0.31 + 0.025 * Math.sin(i * i * 4.75)), (h * i) / 48);
    }
    c.lineTo(w, h);
    c.clip();
    c.fillStyle = '#050505';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const boundary = cuts[i] || [
        [w * 1.1, h * 1.1],
        [-w * 0.1, h * 1.1]
      ];
      const upper = cuts[i - 1] || [
        [w * 1.1, -h * 0.1],
        [-w * 0.1, -h * 0.1]
      ];
      c.save();
      c.beginPath();
      for (const [x, y] of boundary) c.lineTo(x, y);
      for (let j = upper.length - 1; j >= 0; j--) c.lineTo(upper[j][0], upper[j][1]);
      c.clip();
      const shift = [-0.026, 0.068, -0.059, 0.024][i] * slice;
      c.drawImage(image, shift * w, (i - 1.5) * 0.045 * h * slice, w, h);
      c.restore();
    }
    c.restore();
    for (const [i, points] of cuts.entries()) {
      for (const [top, bottom, color] of [
        [-0.043, 0.049, '#050505'],
        [-0.046, -0.041, '#fff'],
        [-0.027, 0.007, red]
      ]) {
        c.beginPath();
        for (const [x, y, a] of points) c.lineTo(x, y + a * top);
        for (let j = points.length - 1; j >= 0; j--) {
          const [x, y, a] = points[j];
          c.lineTo(x, y + a * bottom);
        }
        c.fillStyle = color;
        c.fill();
      }
      for (const [j, [x, y, a]] of points.entries()) {
        if (!a || j % 3 === 0) continue;
        const d = Math.sin(j * 17.9 + i * 3.8);
        // Granular burr on the leading edge inherits the ink of the cover.
        for (let k = 0; k < 12; k++) {
          const seed = j * 29.7 + k * k * 13.6 + i;
          const depth = Math.sin(seed) * Math.sin(seed * 3);
          c.fillStyle = k % 4 ? '#fff' : red;
          c.fillRect(
            x + w * 0.012 * Math.cos(seed * 1.7),
            y - a * (0.046 + depth ** 3 * 0.061),
            1 + Math.abs(d),
            1
          );
        }
        c.fillStyle = j % 4 === 0 ? '#fff' : red;
        c.fillRect(
          x,
          y + (d < 0 ? -1 : 1) * a * (0.049 + d ** 6 * 0.11),
          d ** 5 * a * 0.21 + 1,
          Math.max(1, h * 0.002)
        );
      }
    }
  }
  function renderCut(now) {
    slashFrame = 0;
    if (!ai() || motion.matches || document.hidden) {
      stopCut();
      return;
    }
    const elapsed = now - strike,
      time = now - entrance;
    const tearing = elapsed < 630;
    if (!tearing && time >= 140) {
      stopCut();
      return;
    }
    const f = fit(overlay);
    if (!f) return;
    const { c, w, h } = f;
    if (tearing) scratch(c, w, h, elapsed);
    // A short local horizontal dropout on entry and on impact, never during idle reading.
    const d = tearing ? elapsed - 128 : time;
    if (d >= 0 && d < 140) {
      const step = Math.floor(d / 32);
      for (let i = 0; i < 9; i++) {
        const y = ((hit + 0.5 * Math.sin(i * 17 + step * 3.25) + 1) % 1) * 0.97;
        const height = ((i % 3) + 1) * 0.006;
        const shift = (i % 2 ? 1 : -1) * (1 - d / 140) * w * (0.05 + i * 0.009);
        c.drawImage(
          image,
          0,
          image.naturalHeight * y,
          image.naturalWidth,
          image.naturalHeight * height,
          shift,
          y * h,
          w,
          height * h
        );
        if (i === 2) {
          c.fillStyle = red;
          c.fillRect(w * 0.1 + shift, y * h, w * 0.25, 1.5);
        }
      }
    }
    slashFrame = requestAnimationFrame(renderCut);
  }
  function stopCut() {
    cancelAnimationFrame(slashFrame);
    slashFrame = 0;
    strike = entrance = -Infinity;
    if (overlay.width > 0) overlay.getContext('2d').clearRect(0, 0, overlay.width, overlay.height);
  }
  function trigger(e, tear) {
    if (!ai() || motion.matches || !image.naturalWidth) return;
    const y = e ? clamp(e.offsetY / fault.clientHeight, 0, 1) : 0.5;
    const now = performance.now();
    if (tear) {
      if (now - strike < 250) return;
      strike = now;
      originY = y;
      fault.dataset.fractures = String(Number(fault.dataset.fractures || 0) + 1);
      transmit('strike');
    } else {
      if (now - strike < 650 || now - entrance < 350) return;
      entrance = now;
    }
    hit = y;
    if (!slashFrame) slashFrame = requestAnimationFrame(renderCut);
  }
  fault.addEventListener('pointerenter', (e) => {
    previous = null;
    if (e.pointerType !== 'touch') trigger(e, false);
  });
  fault.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (previous) {
      const speed = Math.hypot(e.clientX - previous.clientX, e.clientY - previous.clientY);
      if (speed > 18 && speed > 1.25 * (e.timeStamp - previous.timeStamp) && performance.now() - strike > 730)
        trigger(e, true);
    }
    previous = e;
  });
  fault.addEventListener('click', (e) => trigger(e, true));
  fault.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) trigger(null, true);
    }
  });
  function resetView() {
    pinned = false;
    pointer = null;
    last = undefined;
    pulse = -Infinity;
    hero.classList.remove('pulse', 'coupled');
    transmit();
    stopCut();
    wake();
  }
  document.addEventListener('modechange', () => {
    resetView();
    if (ai() && visible) transmit('cut');
  });
  motion.addEventListener('change', resetView);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetView();
    else wake();
  });
  document.fonts.ready.then(wake);
  new ResizeObserver(wake).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(hero);
})();

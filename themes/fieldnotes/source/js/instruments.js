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
  // Reuse the same projected disc for the wave, its dial and the cut through the N.
  const counterprint = document.getElementById('counterprint');
  let mask;
  function register() {
    const disc = vector.getBoundingClientRect(),
      field = canvas.getBoundingClientRect(),
      type = wordmark.getBoundingClientRect();
    if (!field.width || !type.width) return;
    const x = disc.left + disc.width * 0.5,
      y = disc.top + disc.height * 0.5,
      radius = disc.width * 0.46;
    const units = wordmark.viewBox.baseVal.width / type.width;
    counterprint.setAttribute('cx', (x - type.left) * units);
    counterprint.setAttribute('cy', (y - type.top) * units);
    counterprint.setAttribute('r', radius * units);
    mask = new Path2D();
    mask.arc(x - field.left, y - field.top, radius, 0, tau);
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
  // One unprompted acquisition. Any input immediately takes over the same integrator.
  let opening = !motion.matches && !ai() && !document.hidden,
    firstFrame,
    releasing = false;
  function takeControl() {
    opening = false;
    releasing = false;
  }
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
  const ink = '#080a0d',
    ivory = '#f8f9fb',
    crimson = '#f21a29';
  function phasors(re, im) {
    const f = fit(vector);
    if (!f) return;
    const { c, w } = f,
      r = w * 0.46;
    c.translate(w * 0.5, w * 0.5);
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fillStyle = ink;
    c.fill();
    const n = w < 360 ? 144 : 360;
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      const mark = r + (i % (n / 4) === 0 ? 0.038 : i % 10 === 0 ? 0.023 : i % 5 === 0 ? 0.015 : 0.009) * w;
      line(
        c,
        (r + 3) * Math.cos(a),
        (r + 3) * Math.sin(a),
        mark * Math.cos(a),
        mark * Math.sin(a),
        i % 5 ? '#7f8792' : ink,
        i % (n / 4) === 0 ? 1.4 : 0.75
      );
    }

    for (const p of channels) {
      const angle = p.x - Math.PI / 2;
      const reach = r * 0.974;
      c.globalAlpha = 0.62;
      line(c, 0, 0, Math.cos(angle) * reach, Math.sin(angle) * reach, ivory, 0.7);
      c.globalAlpha = 1;
      c.save();
      c.rotate(angle);
      c.fillStyle = ivory;
      c.fillRect(reach - 2, -1.5, 3, 3);
      c.restore();
    }
    const a = Math.atan2(im, re) - Math.PI / 2;
    const length = Math.hypot(im, re) * r * 0.974;
    c.rotate(a);
    line(c, 0, 0, length, 0, ivory, 2);
    c.fillStyle = ivory;
    c.fillRect(length - 3, -3, 6, 6);
  }
  // Exact critically damped step for phase error about a piecewise constant target.
  function waves(c, w, h, now, dt) {
    firstFrame ??= now;
    if (opening && locked && now - pulse > 235) {
      opening = false;
      releasing = true;
    }
    if (releasing && now - pulse > 1150) releasing = false;
    const collecting = opening && now - firstFrame > 200;
    const active = !!pointer || pinned || collecting;
    const omega = collecting ? 17 : releasing ? 7 : active ? 8.2 : 3.8;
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
    const status = locked ? 'LOCKED' : active ? 'COUPLING' : 'DRIFT';
    if (state.textContent !== status) state.textContent = status;
    const label = 'max |φ| = ' + error.toFixed(3) + ' rad';
    if (metric.textContent !== label) metric.textContent = label;
    const value = (100 * r).toFixed(3);
    if (meter.dataset.value !== value) {
      meter.dataset.value = value;
      meter.firstChild.nodeValue = value;
    }
    phasors(re, im);
    const narrow = w <= 760;
    const periods = narrow ? 1.37 : 2.04;
    const y = h * 0.5,
      a = h * (narrow ? 0.422 : 0.437);
    const at = (u, p) => y - a * Math.sin(tau * periods * u + phase + p);
    const section = 0.5 + 0.44 * Math.sin(phase * 1.53);
    const q = pointer ? clamp(pointer.x / w, 0, 1) : 0.5;
    probe = motion.matches ? q : probe + (q - probe) * (1 - Math.exp(-14 * dt));
    const samples = Math.ceil(w / 2);
    const lines = channels.slice(0, locked ? 1 : channels.length).map((p) => {
      const path = new Path2D();
      for (let i = 0; i <= samples; i++) path.lineTo((w * i) / samples, at(i / samples, p.x));
      return path;
    });
    function draw(inside) {
      const color = inside ? ivory : ink;
      const cut = signal ? crimson : color;
      const ticks = narrow ? 72 : 200;
      c.globalAlpha = 0.52;
      line(c, 0, y, w, y, color, 0.8);
      for (let i = 0; i <= ticks; i++) {
        const x = Math.floor((w * i) / ticks) + 0.5,
          s = i % 10 === 0 ? 6 : i % 5 === 0 ? 4 : 1.8;
        line(c, x, y - s, x, y + s, color, 0.8);
      }
      for (const [i, path] of lines.entries()) {
        const strength = 1 - Math.abs(i - 6.5) / 7;
        const main = locked || i === 6;
        c.strokeStyle = main ? cut : color;
        c.globalAlpha = main ? 1 : 0.24 + 0.75 * strength;
        c.lineWidth = (main ? 4 : 1.1 + strength * 1.55) * (narrow ? 0.7 : Math.max(1, w / 1600));
        c.stroke(path);
      }
      c.globalAlpha = 1;
      if (!active && !motion.matches && !locked) {
        for (const [i, p] of channels.entries()) {
          c.fillStyle = color;
          c.beginPath();
          c.arc(w * section, at(section, p.x), i === 6 ? 3.8 : 1.9, 0, tau);
          c.fill();
        }
      }
      if (active && !collecting) {
        const x = w * probe,
          v = at(probe, channels[6].x);
        line(c, x, 22, x, h - 5, cut, 0.8);
        c.fillStyle = cut;
        c.fillRect(x - 3.5, v - 3.5, 7, 7);
        c.textAlign = 'center';
        c.fillText('A ' + ((y - v) / a).toFixed(3), clamp(x, 42, w - 42), 10);
      }
    }
    if (!mask) register();
    const outside = new Path2D(mask);
    outside.rect(0, 0, w, h);
    c.save();
    c.clip(outside, 'evenodd');
    draw(false);
    c.restore();
    c.save();
    c.clip(mask);
    draw(true);
    c.restore();
    return !motion.matches;
  }

  function wake() {
    if (!frame && visible && !document.hidden && !ai()) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!visible || document.hidden || ai()) return;
    if (
      !motion.matches &&
      !opening &&
      !releasing &&
      !pointer &&
      !pinned &&
      now - last < 29 &&
      now - pulse > 480
    ) {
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
    takeControl();
    if (!motion.matches) {
      pulse = performance.now();
      channels.forEach((p, i) => {
        p.v += p.home * 25 + Math.sin(i * 3.9) * 3;
      });
    }
    wake();
  }
  for (const surface of [vector, canvas]) {
    surface.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      takeControl();
      pointer = { x: e.clientX - canvas.getBoundingClientRect().left };
      wake();
    });
    surface.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch' && e.relatedTarget !== vector && e.relatedTarget !== canvas) {
        pointer = null;
        wake();
      }
    });
    surface.addEventListener('click', (e) => {
      if (e.pointerType === 'touch' || !pointer) pinned = !pinned;
      excite();
    });
  }
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      takeControl();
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
        const spine = 0.178 + 0.811 * u - 0.077 * Math.sin(Math.PI * u) + center + side * (0.153 - 0.09 * u);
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
  let firstCut,
    automatic = false;
  function trigger(e, tear, start = false) {
    if (!ai() || motion.matches || document.hidden || !visible || !image.naturalWidth) return;
    const surface = overlay.getBoundingClientRect();
    const y = e ? clamp((e.clientY - surface.top) / surface.height, 0, 1) : 0.5;
    const now = performance.now();
    if (tear) {
      clearTimeout(firstCut);
      if (!automatic && now - strike < 250) return;
      automatic = start;
      strike = now;
      originY = y;
      if (!start) fault.dataset.fractures = String(Number(fault.dataset.fractures || 0) + 1);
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
  function openFault() {
    if (!ai() || motion.matches || !visible || document.hidden || !image.naturalWidth) return;
    clearTimeout(firstCut);
    firstCut = setTimeout(() => trigger(null, true, true), 205);
  }
  image.addEventListener('load', openFault, { once: true });
  function resetView() {
    clearTimeout(firstCut);
    takeControl();
    mask = null;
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
    if (ai() && visible) {
      transmit('cut');
      openFault();
    }
  });
  motion.addEventListener('change', resetView);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetView();
    else wake();
  });
  document.fonts.ready.then(wake);
  new ResizeObserver(() => {
    mask = null;
    wake();
  }).observe(canvas);
  let firstVisit = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (firstVisit && visible) openFault();
    firstVisit = false;
    if (!visible) resetView();
    wake();
  }).observe(hero);
})();

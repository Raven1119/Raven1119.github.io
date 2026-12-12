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
  const optics = hero.querySelector('.optics');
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
    lastMinute,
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
  const hands = document.getElementById('hands');
  const replay = document.getElementById('replay');
  const face = hero.querySelector('.cover-art');
  const weights = [0.039, 0.021, 0.008];
  const lengths = [0.53, 0.8, 0.94];
  function clockAngles(date) {
    const seconds = date.getSeconds() + date.getMilliseconds() / 1000;
    const minutes = date.getMinutes() + seconds / 60;
    return [((date.getHours() % 12) + minutes / 60) / 12, minutes / 60, seconds / 60].map(
      (turns) => turns * tau
    );
  }
  function dial() {
    const f = fit(vector);
    if (!f) return;
    const { c, w } = f,
      r = w * 0.46;
    c.translate(w / 2, w / 2);
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fillStyle = ink;
    // Two opposed reflections on the turned face.
    if (c.createConicGradient) {
      const satin = c.createConicGradient(-1.92, 0, 0);
      for (const half of [0, 0.5]) {
        for (const [t, shade] of [
          [0, ink],
          [0.095, ink],
          [0.158, '#12161b'],
          [0.204, '#282d33'],
          [0.237, '#191d22'],
          [0.36, ink],
          [0.5, ink]
        ]) {
          satin.addColorStop(t + half, shade);
        }
      }
      c.fillStyle = satin;
    }
    c.fill();
    // Turned lines stay on the static dial layer, clear of both scales.
    c.beginPath();
    c.strokeStyle = 'rgba(110,118,127,.31)';
    c.lineWidth = 0.68;
    for (let radius = r * 0.85; radius > r * 0.18; radius -= 2.5) {
      c.moveTo(radius, 0);
      c.arc(0, 0, radius, 0, tau);
    }
    c.stroke();
    const steps = w < 360 ? 120 : 360;
    for (let i = 0; i < steps; i++) {
      const quarter = !(i % (steps / 4)),
        hour = !(i % (steps / 12)),
        minute = !(i % (steps / 60));
      const mark = quarter ? 0.038 : hour ? 0.027 : minute ? 0.017 : 0.009;
      line(c, 0, -r - 1.6, 0, -r - mark * w, minute ? ink : '#838b96', quarter ? 1.6 : hour ? 1.2 : 0.7);
      if (minute) {
        line(
          c,
          0,
          -r * 0.972,
          0,
          -r * (quarter ? 0.88 : hour ? 0.91 : 0.952),
          hour ? ivory : '#7c8087',
          hour ? Math.max(1.55, r * 0.011) : 0.8
        );
      }
      c.rotate(tau / steps);
    }
  }
  let clockTick;
  function needles(date, error) {
    const f = fit(hands);
    if (!f) return;
    const { c, w } = f,
      r = w * 0.46;
    const time = clockAngles(date);
    const spread = clamp(error / 1.04, 0, 1);
    // Keep the plates fixed in free drift, then register with the hands.
    const offset = spread.toFixed(3);
    if (optics.style.getPropertyValue('--spread') !== offset) optics.style.setProperty('--spread', offset);
    const focus = (1 - spread) ** 3;
    c.translate(w / 2, w / 2);
    // Choose a winding only in free drift. Crossing twelve during a lock
    // must not make a needle jump to the other side of the dial.
    for (let i = channels.length - 1; i >= 0; i--) {
      const p = channels[i];
      const group = 2 - (i % 3),
        goal = time[group];
      const rate = (i % 2 ? 1 : -1) * (0.056 + 0.044 * Math.sin(i * 4.15));
      const free = (i - 6.5) * 0.208 + p.x * 0.2 + (phase - origin) * rate;
      if (p.turn == null || spread === 1) p.turn = Math.round((goal - free) / tau);
      else p.turn += Math.round((goal - p.goal) / tau);
      p.goal = goal;
      const angle = goal + (free + tau * p.turn - goal) * spread;
      const reach = r * (lengths[group] + (0.78 + 0.15 * Math.sin(i * 4.3) - lengths[group]) * spread);
      const key = i < 3;
      if (!key && focus > 0.995) continue;
      const stroke = (key ? weights[group] * r * focus : 0) + (key ? 1.1 : 0.85) * spread;
      c.save();
      c.rotate(angle);
      c.globalAlpha = key ? 1 - 0.27 * spread : 0.72 * (1 - focus);
      const tail = group === 2 ? 0.18 * r * focus : 0;
      const color = group === 2 && locked ? crimson : ivory;
      if (key && focus > 0.15) line(c, 0, tail, 0, -reach, ink, stroke + Math.max(0.7, r * 0.004));
      line(c, 0, tail, 0, -reach, color, Math.max(0.7, stroke));
      if (spread > 0.01) {
        const cap = Math.max(2.3, r * 0.016) * Math.sqrt(spread);
        c.fillStyle = ivory;
        c.fillRect(-cap / 2, -reach - cap / 2, cap, cap);
      }
      c.restore();
    }
    c.fillStyle = ink;
    c.beginPath();
    c.arc(0, 0, Math.max(3.6, r * 0.034), 0, tau);
    c.fill();
    c.fillStyle = locked ? crimson : ivory;
    const pin = Math.max(3, r * 0.033);
    c.fillRect(-pin / 2, -pin / 2, pin, pin);
    const stamp = locked ? date.toTimeString().slice(0, 8) : '';
    if (stamp !== canvas.dataset.time) {
      canvas.dataset.time = stamp;
      if (stamp) canvas.setAttribute('aria-description', stamp);
      else canvas.removeAttribute('aria-description');
    }
    clearTimeout(clockTick);
    if (motion.matches && locked) clockTick = setTimeout(wake, 1001 - date.getMilliseconds());
  }
  // Exact critically damped step for phase error about a piecewise constant target.
  function waves(c, w, h, now, dt) {
    const date = new Date();
    const minute = Math.floor(date.getTime() / 60000);
    // Reacquire once at the minute boundary, only on a resting, visible cover.
    if (
      lastMinute != null &&
      minute === lastMinute + 1 &&
      !pointer &&
      !pinned &&
      !motion.matches &&
      !opening &&
      !releasing &&
      now - last < 200 &&
      now - pulse > 4000
    ) {
      opening = true;
      firstFrame = now - 201;
    }
    lastMinute = minute;
    firstFrame ??= now;
    if (opening && locked && now - pulse > 1530) {
      opening = false;
      releasing = true;
    }
    if (releasing && now - pulse > 2550) releasing = false;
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
    if (!mask) {
      register();
      dial();
    }
    needles(date, error);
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
        if (inside && locked) {
          c.lineWidth *= 0.54;
          c.globalAlpha = signal ? 1 : 0.73;
        }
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
      if (active && !collecting && !inside) {
        const x = w * probe,
          v = at(probe, channels[6].x);
        line(c, x, 22, x, h - 5, cut, 0.8);
        c.fillStyle = cut;
        c.fillRect(x - 3.5, v - 3.5, 7, 7);
        c.textAlign = 'center';
        c.fillText('A ' + ((y - v) / a).toFixed(3), clamp(x, 42, w - 42), 10);
      }
    }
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

  function grainSource(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  // A stationary screen over both the letterforms and the moving plate.
  // Only resize or revealing the plate requires a new impression.
  const incision = document.getElementById('incision');
  function etch() {
    const f = fit(incision);
    if (!f) return;
    const { c, w, h } = f;
    const portrait = h > w;
    c.save();
    c.scale(w / 1000, w / 1000);
    if (portrait) {
      c.beginPath();
      c.rect(0, 0, 1000, 273);
      c.rect(0, 365, 1000, 675);
      c.clip();
      c.transform(0, 1, 1, 0, 0, 0);
    }
    const end = portrait ? 1040 : 1000;
    const at = portrait ? (x) => 80 + 0.86 * x : (x) => 48 + 0.2 * x;
    const edge = (x) => (4.7 + 0.01 * x) * (portrait ? 1.75 : 1.12);
    c.fillStyle = '#050505';
    c.beginPath();
    for (const [x, sign] of [
      [0, -1],
      [end, -1],
      [end, 1],
      [0, 1]
    ])
      c.lineTo(x, at(x) + sign * edge(x));
    c.fill();

    // Stagger halftone rows along the two edges, then chip the ink.
    const cell = portrait ? 5.3 : 2.55;
    c.beginPath();
    for (let x = 0, k = 0; x < end; x += cell, k++) {
      for (let i = -15; i < 15; i++) {
        const d = (i + (k % 2) * 0.5) * cell;
        const t = Math.abs(d) - edge(x);
        const size = (1 + 0.33 * Math.cos(x * 0.017)) * (1 - t / (cell * 12));
        if (t < 0 || size < 0.15) continue;
        const r = cell * size * 0.39;
        const y = at(x) + d;
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, tau);
      }
    }
    c.fill();
    const random = grainSource(54);
    for (let i = 0; i < (portrait ? 2400 : 5800); i++) {
      const x = random() * end;
      const side = random() > 0.5 ? 1 : -1;
      const grain = (0.35 + random() ** 3 * 1.55) * (portrait ? 2 : 1);
      const distance = random() ** 3 * (12 + 44 * Math.sin(x * 0.011) ** 2);
      c.fillRect(x, at(x) + side * (edge(x) + distance), grain + (i % 125 === 0 ? 13 : 0), grain);
    }
    c.restore();
  }
  new ResizeObserver(etch).observe(incision);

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
  // Cut the same dial into four exposures. Time is the only input to the
  // print, so a negative time step restores the exact grain and angles.
  const bands = [
    [-1.1, -0.53, 1.0],
    [-0.51, -0.17, -1.7],
    [0.105, 0.41, 0],
    [0.43, 1.1, 2.35]
  ];
  let engraving;
  function makePrint(size) {
    const plate = document.createElement('canvas');
    plate.width = plate.height = size;
    const c = plate.getContext('2d');
    c.translate(size / 2, size / 2);
    c.scale(size / 2, size / 2);
    const noise = grainSource(51);
    c.fillStyle = ink;
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3);
      // Interrupted arcs, cut from densely packed grains close to the tooth edge.
      const radius = [0.91, 0.76, 0.61][i];
      for (let j = 0; j < 122; j++) {
        c.save();
        c.rotate(-j * 0.013);
        const weight = (1 - j / 122) ** 1.6;
        const depth = weight * (j % 10 === 0 ? 0.15 : 0.065) + 0.005;
        c.globalAlpha = Math.sqrt(weight);
        c.fillRect(0, -radius, j % 10 === 0 ? 0.009 : 0.004, depth);
        for (let k = 0; k < 36; k++) {
          const a = noise();
          c.fillRect(
            noise() * 0.012,
            -radius + depth * (1 + noise() ** 2 * 3),
            0.002 + a * 0.005,
            0.002 + a * 0.006
          );
        }
        c.restore();
      }
      c.globalAlpha = 0.94;
      line(c, 0, 0, 0, -radius, ink, 0.013);
      c.fillRect(-0.014, -radius - 0.018, 0.028, 0.045);
    }
    return plate;
  }
  const timecode = fault.querySelector('.timecode');
  function stamp(t) {
    const date = new Date(performance.timeOrigin + t);
    const label = date.toTimeString().slice(0, 8);
    const ms = '.' + String(date.getMilliseconds()).padStart(3, '0');
    if (timecode.textContent !== label) timecode.textContent = label;
    if (timecode.dataset.ms !== ms) timecode.dataset.ms = ms;
  }
  function eraseStamp() {
    if (!timecode.textContent) return;
    timecode.textContent = '';
    delete timecode.dataset.ms;
  }
  function printTime(time, scan) {
    const f = fit(hands);
    if (!f) return;
    const { c, w } = f,
      r = w * 0.46;
    if (!engraving || engraving.width !== hands.width) engraving = makePrint(hands.width);
    c.translate(w / 2, w / 2);
    c.scale(r, r);
    c.rotate(-0.502);
    for (const [i, [start, end, rate]] of bands.entries()) {
      c.save();
      c.beginPath();
      c.rect(-1.1, start, 2.2, end - start);
      c.clip();
      const sign = i < 2 ? 1 : -1;
      c.beginPath();
      c.arc(0.103 * sign, 0.028 * sign, 0.983, 0, tau);
      c.clip();
      c.translate([0.125, 0.033, -0.02, -0.108][i], 0);
      c.rotate(time * 0.00036 * rate + i * 0.32);
      c.drawImage(engraving, -1, -1, 2, 2);
      c.restore();
    }
    if (scan != null) {
      c.rotate(0.502);
      const y = (Math.max(0, scan) % 1850) / 925 - 1;
      const extent = Math.sqrt(1 - y * y);
      line(c, -extent, y + 0.007, extent, y + 0.007, ink, 2.9 / r);
      c.globalCompositeOperation = 'difference';
      line(c, -extent, y, extent, y, '#ff111a', 1.8 / r);
      c.globalCompositeOperation = 'source-over';
      line(c, -extent - 0.045, y, -extent + 0.034, y, red, 1.7 / r);
    }
  }
  // On the way into AI the three axes leave their common pivot and align with
  // the cut. Reversing the protocol returns the tips to the current local time.
  let spliceFrame;
  function transferHands(toAI) {
    if (!visible || motion.matches || document.hidden) return;
    const start = performance.now();
    const rect = face.getBoundingClientRect(),
      disc = hands.getBoundingClientRect();
    const r = 0.46 * disc.width,
      x = disc.left - rect.left + disc.width / 2,
      y = disc.top - rect.top + disc.height / 2;
    if (!toAI) hands.style.visibility = 'hidden';
    function draw(now) {
      const elapsed = clamp((now - start) / (toAI ? 360 : 540), 0, 1);
      const angles = clockAngles(new Date());
      if (elapsed >= 1) {
        clear(replay);
        hands.style.visibility = '';
        spliceFrame = 0;
        return;
      }
      const f = fit(replay);
      if (!f) {
        hands.style.visibility = '';
        return;
      }
      const { c } = f;
      for (let i = 0; i < 3; i++) {
        const u = clamp((elapsed - i * 0.055) / 0.86, 0, 1);
        const a = toAI ? u * u * (3 - 2 * u) : (1 - u) ** 3;
        const angle = angles[i];
        const dx = lengths[i] * Math.sin(angle),
          dy = -lengths[i] * Math.cos(angle);
        const side = i - 1;
        c.save();
        c.translate(x, y);
        c.scale(r, r);
        if (toAI) c.globalAlpha = Math.min(1, (1 - elapsed) * 5);
        const counter = (1 - a) * (i === 2 ? 0.18 : 0);
        const originX = a * (-2.06 + side * 0.18) - counter * Math.sin(angle),
          originY = a * (1.4 + side * 0.19) + counter * Math.cos(angle);
        const endX = (1 - a) * dx + a * 1.58,
          endY = (1 - a) * dy + a * (-0.96 + side * 0.25);
        const thickness = (1 - a) * weights[i] + a * 0.06;
        line(c, originX, originY, endX, endY, ink, thickness + 0.014);
        line(c, originX, originY, endX, endY, i === 2 ? red : ivory, thickness);
        c.restore();
      }
      spliceFrame = requestAnimationFrame(draw);
    }
    spliceFrame = requestAnimationFrame(draw);
  }
  const windowMs = 3200;
  // Only the last 3.2 s of local coordinates on the cover are retained.
  const history = [];
  let frozenAt, rewind, rewindFrame, liveFrame, lastPrint, frozenSample;
  function record(e) {
    if (motion.matches || !visible || !ai()) return;
    const rect = face.getBoundingClientRect(),
      disc = hands.getBoundingClientRect();
    const now = performance.now();
    const x = (e.clientX - rect.left) / rect.width,
      y = (e.clientY - rect.top) / rect.height;
    const inside =
      Math.hypot(e.clientX - disc.left - disc.width / 2, e.clientY - disc.top - disc.height / 2) <
      disc.width * 0.46;
    if (inside && frozenAt == null) {
      frozenAt = lastPrint ?? now;
      frozenSample = now;
      trigger(e, false);
    }
    if (!inside) frozenAt = null;
    if (rewind) return;
    const prev = history.at(-1);
    if (prev && (now - prev.t < 8 || (x === prev.x && y === prev.y))) return;
    history.push({ x, y, t: now });
  }
  function live(now) {
    liveFrame = 0;
    if (!visible || !ai() || document.hidden || motion.matches || rewind) return;
    if (lastPrint == null || now - lastDraw > 32) {
      while (history.length && history[0].t < now - windowMs) history.shift();
      if (previous && now - previous.timeStamp > windowMs) previous = null;
      lastPrint = frozenAt ?? now;
      if (frozenAt == null) eraseStamp();
      else stamp(frozenAt);
      printTime(lastPrint, frozenAt == null ? null : now - frozenSample);
      lastDraw = now;
    }
    liveFrame = requestAnimationFrame(live);
  }
  let lastDraw = 0;
  function startLive() {
    if (!ai() || document.hidden || !visible || rewind || liveFrame) return;
    if (motion.matches) printTime(0, null);
    else liveFrame = requestAnimationFrame(live);
  }
  function ghost(c, w, h, samples, at, opacity) {
    if (!samples.length) return;
    // Interpolate the original event intervals backwards, preserving pauses.
    let k = 0;
    while (k < samples.length - 1 && samples[k + 1].t < at) k++;
    const a = samples[k],
      b = samples[k + 1] ?? a;
    const u = clamp((at - a.t) / (b.t - a.t || 1), 0, 1);
    const x = (a.x + (b.x - a.x) * u) * w,
      y = (a.y + (b.y - a.y) * u) * h;
    c.save();
    c.translate(x, y);
    let px = 0,
      py = 0;
    for (let i = k + 1; i < samples.length; i++) {
      const p = samples[i];
      if (p.t > at + 290) break;
      const dx = p.x * w - x,
        dy = p.y * h - y;
      c.globalAlpha = (1 - (p.t - at) / 290) * opacity;
      line(c, px, py, dx, dy, ink, 4.5);
      line(c, px, py, dx, dy, ivory, 1.9);
      if (i % 5 === 0) {
        c.fillStyle = red;
        c.fillRect(dx - 2, dy - 2, 4, 4);
      }
      px = dx;
      py = dy;
    }
    c.globalAlpha = opacity;
    for (const [color, weight] of [
      [ink, 4],
      [ivory, 1.5]
    ]) {
      line(c, -11, 0, 11, 0, color, weight);
      line(c, 0, -11, 0, 11, color, weight);
    }
    c.fillStyle = red;
    c.fillRect(-2, -2, 4, 4);
    c.restore();
  }
  function reverse(now) {
    rewindFrame = 0;
    // A queued playback frame may precede the media query change event.
    if (!rewind) return;
    if (motion.matches) {
      resetView();
      return;
    }
    const { start, from, samples, duration } = rewind;
    const u = clamp((now - start) / duration, 0, 1);
    if (u === 1) {
      clear(replay);
      rewind = null;
      if (frozenAt != null) frozenAt = now;
      lastPrint = null;
      startLive();
      return;
    }
    stamp(from - windowMs * u);
    printTime(from - windowMs * u, null);
    const f = fit(replay);
    if (f && samples.length) {
      const span = samples.at(-1).t - samples[0].t;
      const at = samples.at(-1).t - u * span;
      ghost(f.c, f.w, f.h, samples, at, Math.min(1, u * 6, (1 - u) * 10));
    }
    rewindFrame = requestAnimationFrame(reverse);
  }
  function playBack(e) {
    if (motion.matches || !ai() || !visible || document.hidden || rewind) return;
    cancelAnimationFrame(spliceFrame);
    const now = performance.now();
    const samples = history.filter((p) => p.t >= now - windowMs);
    history.length = 0;
    if (e && samples.length === 0) {
      const rect = face.getBoundingClientRect();
      samples.push({
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
        t: now
      });
    }
    // Don't spend the rewind on a long stationary hold before the click.
    while (
      samples.length > 1 &&
      Math.hypot(samples.at(-1).x - samples.at(-2).x, samples.at(-1).y - samples.at(-2).y) < 0.002
    )
      samples.pop();
    trigger(e, true);
    rewind = { start: now + 140, from: lastPrint ?? now, samples, duration: 1490 };
    rewindFrame = requestAnimationFrame(reverse);
  }
  function clear(el) {
    const c = el.getContext('2d');
    c.resetTransform();
    c.clearRect(0, 0, el.width, el.height);
  }
  function stopTime() {
    cancelAnimationFrame(liveFrame);
    cancelAnimationFrame(rewindFrame);
    rewindFrame = liveFrame = 0;
    history.length = 0;
    lastPrint = rewind = frozenAt = previous = null;
    eraseStamp();
    clear(hands);
    clear(replay);
  }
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
      if (now - strike < 650 || now - entrance < 350 || rewind) return;
      entrance = now;
    }
    hit = y;
    if (!slashFrame) slashFrame = requestAnimationFrame(renderCut);
  }
  fault.addEventListener('pointerenter', (e) => {
    previous = null;
    if (e.pointerType !== 'touch') record(e);
  });
  fault.addEventListener('pointerdown', record);
  function leave() {
    frozenAt = previous = null;
  }
  fault.addEventListener('pointerleave', leave);
  fault.addEventListener('pointercancel', leave);
  fault.addEventListener('pointermove', (e) => {
    record(e);
    if (e.pointerType === 'touch' || motion.matches) return;
    if (previous && !rewind) {
      const speed = Math.hypot(e.clientX - previous.clientX, e.clientY - previous.clientY);
      if (speed > 18 && speed > 1.25 * (e.timeStamp - previous.timeStamp) && performance.now() - strike > 730)
        trigger(e, true);
    }
    previous = { clientX: e.clientX, clientY: e.clientY, timeStamp: e.timeStamp };
  });
  fault.addEventListener('click', (e) => playBack(e.detail ? e : null));
  fault.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) playBack(null);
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
    clearTimeout(clockTick);
    takeControl();
    mask = null;
    pinned = false;
    pointer = null;
    last = undefined;
    pulse = -Infinity;
    hero.classList.remove('pulse', 'coupled');
    transmit();
    stopCut();
    cancelAnimationFrame(spliceFrame);
    hands.style.visibility = '';
    stopTime();
    startLive();
    wake();
  }
  document.addEventListener('modechange', () => {
    resetView();
    transferHands(ai());
    if (!ai() && visible && !motion.matches) {
      channels.forEach((p) => {
        p.x = 0;
        p.v = 0;
      });
      opening = true;
      locked = false;
      firstFrame = performance.now() - 201;
    }
    if (ai() && visible) {
      transmit('cut');
      openFault();
    }
  });
  motion.addEventListener('change', resetView);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetView();
    else {
      wake();
      startLive();
    }
  });
  document.fonts.ready.then(wake);
  new ResizeObserver(() => {
    mask = null;
    wake();
  }).observe(canvas);
  new ResizeObserver(() => {
    if (ai() && motion.matches && visible) printTime(0, null);
  }).observe(hands);
  let firstVisit = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (firstVisit && visible) openFault();
    firstVisit = false;
    if (!visible) resetView();
    else startLive();
    wake();
  }).observe(face);
})();

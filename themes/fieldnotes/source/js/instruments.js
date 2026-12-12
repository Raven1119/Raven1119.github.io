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
  // Project the same 224 cross-sections at every phase. As phase error
  // vanishes they become circular and their axis aligns with the viewer.
  const sections = Array.from({ length: 224 }, (_, i) => {
    const u = (tau * i) / 224;
    return { u, x: Math.cos(u), y: Math.sin(u), harmonic: Math.cos(u * 3 + 0.6) };
  });
  const rim = Array.from({ length: 80 }, (_, i) => [Math.cos((tau * i) / 80), Math.sin((tau * i) / 80)]);
  const coordinates = new Float32Array(sections.length * rim.length * 2);
  let lookX = 0,
    lookY = 0;
  function ribbon(c, w, h, error, dt, now) {
    const { cos, sin, min, max } = Math;
    const alpha = motion.matches ? 1 : 1 - Math.exp(-4.8 * dt);
    lookX += ((pointer ? pointer.x / w - 0.5 : 0) - lookX) * alpha;
    lookY += ((pointer ? pointer.y / h - 0.5 : 0) - lookY) * alpha;
    const spread = min(1.48, (error / 1.23) ** 0.7);
    const closed = 1 - min(1, spread);
    const azimuth = -0.62 + 0.095 * sin(phase + 0.52) + lookX * 0.36;
    const tilt = (0.9 + lookY * 0.44) * spread;
    const ct = cos(tilt),
      st = sin(tilt),
      ca = cos(azimuth),
      sa = sin(azimuth);
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity,
      index = 0;
    for (const section of sections) {
      const { u, x, y, harmonic } = section;
      const twist = 1.5 * u + 0.22 + 0.33 * sin(phase + 0.52) + 0.86 * closed;
      const r0 = 1 + 0.17 * harmonic * spread;
      const z0 = 0.24 * spread * sin(2 * u + twist - 1.5 * u);
      const rx = 0.545 * (1 + 0.29 * cos(3 * u) * spread),
        ry = 0.545 - 0.185 * spread;
      const a = rx * cos(twist),
        b = ry * sin(twist),
        d = rx * sin(twist),
        e = -ry * cos(twist);
      section.depth = z0 * ct - r0 * y * st;
      for (const [p, q] of rim) {
        const r = r0 + p * a + q * b,
          z = z0 + p * d + q * e;
        const f = 1 / (1 - (z * ct - r * y * st) * (0.1 + 0.22 * closed));
        const shear = 0.87 * closed * (r - 1);
        const xx = (r * x - shear * y) * f,
          yy = ((r * y + shear * x) * ct + z * st) * f;
        const X = xx * ca - yy * sa,
          Y = xx * sa + yy * ca;
        left = min(X, left);
        right = max(X, right);
        top = min(Y, top);
        bottom = max(Y, bottom);
        coordinates[index++] = X;
        coordinates[index++] = Y;
      }
    }
    const size = min((0.89 * w) / (right - left), (0.865 * h) / (bottom - top));
    const centerX = w * 0.5 - (left + right) * 0.5 * size,
      centerY = h * 0.5 - (top + bottom) * 0.5 * size;
    const pulseProgress = motion.matches ? 1 : min(1, (now - pulse) / 480);
    const front = (pulseProgress + 0.5) * tau;
    c.save();
    c.translate(centerX, centerY);
    c.scale(size, size);
    index = 0;
    for (const { u, depth } of sections) {
      c.beginPath();
      for (let j = 0; j < rim.length; j++) c.lineTo(coordinates[index++], coordinates[index++]);
      c.closePath();
      const signal = pulseProgress < 1 && cos(u - front) > 0.986;
      c.strokeStyle = signal ? '#d31424' : '#080b0e';
      c.lineWidth = (clamp(size / 175, 0.69, 1.7) * (0.92 + 0.2 * depth + 0.29 * closed)) / size;
      c.globalAlpha = signal ? 1 : clamp(0.73 + 0.28 * depth + 0.18 * closed, 0.28, 1);
      c.stroke();
    }
    c.restore();
    if (spread < 0.16) {
      c.save();
      c.globalAlpha = 1 - spread / 0.16;
      c.translate(centerX, centerY);
      const color = pulseProgress < 1 ? '#d31424' : '#101216';
      const radius = (right - left) * size * 0.5 + min(w, h) * 0.012;
      for (let i = 0; i < 120; i++) {
        const angle = (tau * i) / 120;
        const end = radius + (i % 30 === 0 ? 10 : i % 5 === 0 ? 5 : 1.7);
        line(
          c,
          radius * cos(angle),
          radius * sin(angle),
          end * cos(angle),
          end * sin(angle),
          i % 5 === 0 ? color : '#939ba3',
          0.85
        );
      }
      c.textAlign = 'center';
      c.fillStyle = color;
      c.font = '500 ' + clamp(size * 0.115, 9, 23) + 'px "JetBrains Mono",monospace';
      c.fillText(meter.dataset.value + '%', 0, 0);
      c.restore();
    }
  }
  function trace(signal) {
    const f = fit(vector);
    if (!f) return;
    const { w, h, c } = f;
    const y = Math.round(h / 2) + 0.5,
      height = h * 0.416;
    line(c, 0, y, w, y, '#808992');
    for (let i = 0; i <= 96; i++) {
      const x = Math.round(((w - 1) * i) / 96) + 0.5;
      const t = i % 12 === 0 ? 5 : i % 3 === 0 ? 2.5 : 1;
      line(c, x, y - t, x, y + t, i % 12 === 0 ? '#4b535c' : '#8b929a');
    }
    const at = (s, p) => y - height * Math.sin(s * tau * 1.5 + phase + p);
    for (let j = 0; j < (locked ? 1 : channels.length); j++) {
      c.beginPath();
      for (let i = 0; i <= 180; i++) c.lineTo((i * w) / 180, at(i / 180, channels[j].x));
      c.strokeStyle = signal ? '#d31424' : '#080a0e';
      c.globalAlpha = locked ? 1 : 0.82 - 0.09 * Math.abs(j - 6.5);
      c.lineWidth = locked ? 1.75 : 1;
      c.stroke();
    }
    c.globalAlpha = 1;
    if (pointer || pinned) {
      const x = probe * w,
        v = at(probe, channels[6].x);
      line(c, x, 0, x, h, signal ? '#d31424' : '#858e98', 0.8);
      c.fillStyle = signal ? '#d31424' : '#0b0e12';
      c.fillRect(x - 2.5, v - 2.5, 5, 5);
    }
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
    const q = pointer ? clamp(pointer.x / w, 0, 1) : 0.5;
    probe = motion.matches ? q : probe + (q - probe) * (1 - Math.exp(-14 * dt));
    ribbon(c, w, h, error, dt, now);
    trace(signal);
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
  // Seven radial sections: the bit-reversed input and six butterfly stages.
  // A blade's extension is proportional to its normalized coefficient.
  const drum = document.createElement('canvas');
  const red = '#ff2929';
  let faces = [],
    selected;
  function engravedFFT(c, w, h, impact) {
    const { sin, cos, abs } = Math,
      angle = 0.84,
      ca = cos(angle),
      sa = sin(angle);
    const size = Math.min(w * 0.259, h * 0.283);
    const thickness = 0.078,
      inner = 0.345,
      arc = tau / n - 0.002;
    const black = '#050505',
      white = '#fff';
    const regions = [];
    function polygon(corners, fill, stroke, width = 0.7) {
      const path = new Path2D();
      for (const [x, y] of corners) path.lineTo(x, y);
      path.closePath();
      c.fillStyle = fill;
      c.fill(path);
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke(path);
      return path;
    }
    let prev;
    for (let s = depth; s >= 0; s--) {
      const layer = stages[s].map(([a, b], i) => {
        const mag = Math.hypot(a, b) / (1 << s);
        const group = ((i >> 4) * Math.PI) / 2 + Math.PI / 4;
        const u = (tau * i) / n + 0.038 * s;
        const r = 1 + mag * 0.22;
        const gap = 0.228 + impact * (0.38 + 0.04 * s);
        const side = cos(u + angle) * 0.32 + 0.5 < cut ? -1 : 1;
        const split = impact * side * (0.26 + 0.12 * (s % 3));
        function point(t, radius, z) {
          const x = radius * cos(t) + gap * cos(group) - (s - 3) * 0.052;
          const y = 0.47 * (radius * sin(t) + gap * sin(group)) + (s - 3) * (0.24 + 0.12 * impact) + z;
          return [w * 0.48 + size * (ca * x - sa * y + split), h * 0.51 + size * (sa * x + ca * y)];
        }
        return {
          s,
          i,
          mag,
          u,
          r,
          point,
          center: point(u + arc / 2, (r + inner) / 2, 0),
          z: sin(u + arc / 2)
        };
      });
      // Actual radix-2 wiring across the cut. The i-th bin feeds its
      // counterpart and exactly one other bin, differing in bit s.
      if (prev)
        for (const p of layer)
          for (const i of [p.i, p.i ^ (1 << s)]) {
            line(c, ...p.center, ...prev[i].center, impact > 0.12 && p.i % 8 === 0 ? red : '#aaa', 0.58);
          }
      for (const blade of layer.slice().sort((a, b) => a.z - b.z)) {
        const { i, u, r, point, mag, z } = blade;
        const side = z > 0 ? r : inner;
        const top = [point(u, inner, 0), point(u, r, 0), point(u + arc, r, 0), point(u + arc, inner, 0)];
        const bottom = [
          point(u, inner, thickness),
          point(u, r, thickness),
          point(u + arc, r, thickness),
          point(u + arc, inner, thickness)
        ];
        const edge = cos(u * 2) > 0.53 ? white : black;
        const area = new Path2D();
        for (const [j, k] of [[0, 1], [2, 3], z > 0 ? [1, 2] : [0, 3]]) {
          area.addPath(
            polygon([top[j], top[k], bottom[k], bottom[j]], j === 0 || j === 2 ? edge : black, '#969696', 0.6)
          );
        }
        for (let j = 1; j < thickness * size; j += 1.95) {
          const t = j / size;
          line(
            c,
            ...point(u, side, t),
            ...point(u + arc, side, t),
            white,
            clamp(0.5 + 0.74 * cos(u * 2 + 0.5), 0.28, 2)
          );
        }
        const light = mag > 0.76;
        const torn = impact > 0.12 && (i + 3 * s) % 17 === 0;
        area.addPath(polygon(top, torn ? red : light ? white : black, white, 0.6));
        const density = w < 470 ? 5 : 9;
        for (let j = 1; j < density; j++) {
          const v = u + (arc * j) / density;
          line(
            c,
            ...point(v, inner, 0),
            ...point(v, r, 0),
            light ? black : white,
            light ? 0.58 : 0.16 + abs(sin(u * 2)) ** 6 * 0.97
          );
        }
        regions.push({ s, i, area, center: blade.center });
      }
      prev = layer;
    }
    return regions;
  }
  function stack(c, w, h, impact) {
    if (impact > 0) {
      engravedFFT(c, w, h, impact);
      return;
    }
    // Cache the etching between fractures; picking only paints an overlay.
    if (drum.width !== canvas.width || drum.height !== canvas.height || !faces.length) {
      drum.width = canvas.width;
      drum.height = canvas.height;
      const ink = drum.getContext('2d');
      ink.setTransform(c.getTransform());
      faces = engravedFFT(ink, w, h, 0);
    }
    c.drawImage(drum, 0, 0, w, h);
    if (!pointer && !pinned) return;
    if (pointer) {
      const scale = c.getTransform().a;
      let distance = Infinity;
      // Last painted face wins even where successive sections overlap.
      for (let i = faces.length - 1; i >= 0; i--) {
        const p = faces[i];
        if (c.isPointInPath(p.area, pointer.x * scale, pointer.y * scale)) {
          selected = p;
          break;
        }
        const d = Math.hypot(p.center[0] - pointer.x, p.center[1] - pointer.y);
        if (d < distance) {
          distance = d;
          selected = p;
        }
      }
      selectedStage = selected.s;
      selectedNode = selected.i;
    } else selected = faces.find((p) => p.s === selectedStage && p.i === selectedNode);
    const {
      s,
      i,
      area,
      center: [cx, cy]
    } = selected;
    const label = 'S' + pad(s) + ' / ' + pad(i) + '   |z| ' + Math.hypot(...stages[s][i]).toFixed(3);
    const width = c.measureText(label).width + 16;
    const x = clamp(cx + (cx > w * 0.5 ? -1 : 1) * (width * 0.5 + 28), width / 2, w - width / 2);
    const y = cy > h * 0.5 ? cy - 34 : cy + 34;
    c.strokeStyle = red;
    c.lineWidth = 1.4;
    c.fillStyle = '#ff1919aa';
    c.fill(area);
    c.stroke(area);
    line(c, cx, cy, x, y, red, 1.2);
    c.fillStyle = 'white';
    c.fillRect(x - width * 0.5, y - 10, width, 20);
    c.fillStyle = 'black';
    c.textAlign = 'center';
    c.fillText(label, x, y);
  }
  function spectrumPlot() {
    const f = fit(vector);
    if (!f) return;
    const { c, w, h } = f;
    const mid = Math.floor(h * 0.5) + 0.5;
    const dx = w / n;
    for (let i = 0; i < n; i++) {
      const x = dx * (i + 0.5);
      const height = Math.max(1.5, spectrum[i] * (h - 4));
      const v = input[i] * h * 0.23;
      line(c, x, mid, x, mid - v, '#919191', 1.5);
      line(c, x, mid - height, x, mid + height, '#fff', Math.max(1.1, dx * 0.27));
    }
  }
  function butterfly(c, w, h, now) {
    const t = now - rupture;
    const impact = motion.matches ? 0 : clamp(1 - t / 670, 0, 1) ** 2.6;
    const takeover = motion.matches ? 0 : clamp(1 - (now - flip) / 180, 0, 1);
    stack(c, w, h, impact || takeover * 0.54);
    if (impact > 0 || takeover > 0) {
      const power = impact || takeover;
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
    spectrumPlot();
    if (meter.dataset.value !== 'fft') {
      meter.textContent = Math.max(...spectrum).toFixed(5);
      meter.dataset.value = 'fft';
    }
    metric.textContent = '64 PT / 6 STAGES';
    state.textContent = impact ? 'SPLIT' : pointer || pinned ? 'LOCKED' : 'SPECTRUM';
    hero.classList.toggle('pulse', impact > 0);
    return !motion.matches && (t < 695 || now - flip < 205);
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
    const dt = clamp((now - (last ?? now)) / 1000, 0, 0.06);
    last = now;
    if ((dark ? butterfly : waves)(f.c, f.w, f.h, now, dt)) wake();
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
  function track(e) {
    if (e.pointerType === 'touch') return;
    const p = {
      x: (e.offsetX / e.currentTarget.clientWidth) * canvas.clientWidth,
      y: (e.offsetY / e.currentTarget.clientHeight) * canvas.clientHeight,
      t: e.timeStamp
    };
    if (ai() && pointer && performance.now() - rupture > 670 && performance.now() - flip > 200) {
      const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      if (d > 26 && d > 1.4 * (p.t - pointer.t)) inject(p.x);
    }
    pointer = p;
    wake();
  }
  for (const target of [canvas, vector]) {
    target.addEventListener('pointermove', track);
    target.addEventListener('pointerenter', track);
    target.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      pointer = null;
      wake();
    });
    target.addEventListener('click', (e) => {
      const x = (e.offsetX / target.clientWidth) * canvas.clientWidth;
      if (e.pointerType === 'touch' || !pointer) {
        if (ai()) {
          pointer = { x, y: (e.offsetY / target.clientHeight) * canvas.clientHeight, t: e.timeStamp };
        } else pinned = !pinned;
      }
      inject(x);
    });
  }
  canvas.addEventListener('keydown', (e) => {
    if (ai() && e.key.startsWith('Arrow')) {
      e.preventDefault();
      pinned = true;
      pointer = null;
      selectedStage = clamp(
        selectedStage + Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
        0,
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
    pointer = null;
    wake();
  });
  document.addEventListener('modechange', () => {
    pinned = false;
    pointer = null;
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
  }).observe(canvas);
})();

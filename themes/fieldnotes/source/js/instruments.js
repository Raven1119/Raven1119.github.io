(() => {
  'use strict';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  motion.addEventListener('change', () => {
    reduced = motion.matches;
  });

  function observeCanvas(canvas, draw) {
    let visible = false;
    let pending = 0;
    let settle;
    function wake() {
      if (visible && !document.hidden && !pending) pending = requestAnimationFrame(paint);
    }
    function paint() {
      pending = 0;
      if (!visible || document.hidden) return;
      draw();
      if (!reduced) wake();
    }
    function interact() {
      wake();
      if (reduced) {
        clearTimeout(settle);
        settle = setTimeout(wake, 1550);
      }
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    }).observe(canvas);
    new ResizeObserver(wake).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    document.addEventListener('modechange', wake);
    motion.addEventListener('change', wake);
    for (const event of ['click', 'keydown', 'pointerenter', 'pointermove', 'pointerleave']) {
      canvas.addEventListener(event, interact, { passive: true });
    }
    document.fonts.ready.then(wake);
  }
  function fitCanvas(canvas) {
    const r = canvas.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    const dpr = Math.min(devicePixelRatio || 1, 2),
      w = Math.round(r.width * dpr),
      h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: r.width, h: r.height, dpr };
  }

  /* A. One canvas, two physical worlds: phase coupling or topological severance. */
  function startHero(canvas) {
    const particles = [],
      edges = [],
      faces = [],
      cloudPoints = [],
      channels = [];
    const pointer = { x: 0, y: 0, inside: false },
      carrier = { x: 0, v: 0 },
      probe = { x: 0.5, v: 0 };
    let lastTime = performance.now(),
      lastMetric = -Infinity,
      syncLatched = false,
      syncPulse = -Infinity,
      injectionPulse = -Infinity,
      keyboardLock = false;
    let angle = -0.48,
      lockedAngle = angle,
      lastPointer = null,
      fracture = null,
      lastCut = 0,
      fractureCount = 0;

    function dot3(a, b) {
      return a.x * b.x + a.y * b.y + a.z * b.z;
    }
    function cross3(a, b) {
      return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
    }
    function normalize3(a) {
      const l = Math.hypot(a.x, a.y, a.z) || 1;
      return { x: a.x / l, y: a.y / l, z: a.z / l };
    }
    for (let i = 0; i < 14; i++) {
      const home = clamp((i - 6.5) * 0.17 + Math.sin(i * 1.91) * 0.11, -1.35, 1.35);
      channels.push({ home, x: home, v: 0, kick: (i % 2 ? -1 : 1) * (3.1 + (i % 5) * 0.24) });
    }
    const phi = (1 + Math.sqrt(5)) / 2,
      inversePhi = 1 / phi;
    for (const v of [
      [1, 1, 1],
      [1, 1, -1],
      [1, -1, 1],
      [1, -1, -1],
      [-1, 1, 1],
      [-1, 1, -1],
      [-1, -1, 1],
      [-1, -1, -1]
    ])
      particles.push(normalize3({ x: v[0], y: v[1], z: v[2] }));
    for (const s of [-1, 1])
      for (const t of [-1, 1]) particles.push(normalize3({ x: 0, y: s * phi, z: t * inversePhi }));
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        particles.push(normalize3({ x: s * inversePhi, y: 0, z: t * phi }));
        particles.push(normalize3({ x: s * phi, y: t * inversePhi, z: 0 }));
      }
    const faceMap = new Map();
    for (let i = 0; i < particles.length - 2; i++)
      for (let j = i + 1; j < particles.length - 1; j++)
        for (let k = j + 1; k < particles.length; k++) {
          const a = particles[i],
            b = particles[j],
            c = particles[k],
            ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z },
            ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
          let normal = cross3(ab, ac);
          if (Math.hypot(normal.x, normal.y, normal.z) < 1e-7) continue;
          normal = normalize3(normal);
          let offset = dot3(normal, a);
          let distances = particles.map((p) => dot3(normal, p) - offset);
          if (Math.max(...distances) > 1e-6) {
            normal = { x: -normal.x, y: -normal.y, z: -normal.z };
            offset = -offset;
            distances = particles.map((p) => dot3(normal, p) - offset);
          }
          if (distances.some((d) => d > 1e-6)) continue;
          const on = [];
          distances.forEach((d, index) => {
            if (Math.abs(d) < 1e-6) on.push(index);
          });
          if (on.length !== 5) continue;
          const key = [normal.x, normal.y, normal.z, offset].map((n) => Math.round(n * 10000)).join(':');
          if (!faceMap.has(key)) faceMap.set(key, { ids: on, normal });
        }
    let faceId = 0;
    for (const data of faceMap.values()) {
      const center = data.ids.reduce(
        (a, index) => ({
          x: a.x + particles[index].x / 5,
          y: a.y + particles[index].y / 5,
          z: a.z + particles[index].z / 5
        }),
        { x: 0, y: 0, z: 0 }
      );
      const normal =
        dot3(data.normal, center) >= 0
          ? data.normal
          : { x: -data.normal.x, y: -data.normal.y, z: -data.normal.z };
      const first = {
          x: particles[data.ids[0]].x - center.x,
          y: particles[data.ids[0]].y - center.y,
          z: particles[data.ids[0]].z - center.z
        },
        u = normalize3(first),
        v = normalize3(cross3(normal, u));
      const ids = [...data.ids].sort((ia, ib) => {
        const a = particles[ia],
          b = particles[ib],
          da = { x: a.x - center.x, y: a.y - center.y, z: a.z - center.z },
          db = { x: b.x - center.x, y: b.y - center.y, z: b.z - center.z };
        return Math.atan2(dot3(da, v), dot3(da, u)) - Math.atan2(dot3(db, v), dot3(db, u));
      });
      faces.push({ id: faceId++, vertices: ids, normal, center });
    }
    const edgeSet = new Set();
    for (const face of faces)
      for (let i = 0; i < face.vertices.length; i++) {
        const a = face.vertices[i],
          b = face.vertices[(i + 1) % face.vertices.length],
          key = `${Math.min(a, b)}:${Math.max(a, b)}`;
        if (!edgeSet.has(key)) {
          edgeSet.add(key);
          edges.push({ a, b });
        }
      }
    const subdivisions = 9;
    for (const face of faces)
      for (let corner = 1; corner < face.vertices.length - 1; corner++) {
        const a = particles[face.vertices[0]],
          b = particles[face.vertices[corner]],
          c = particles[face.vertices[corner + 1]];
        for (let i = 0; i <= subdivisions; i++)
          for (let j = 0; j <= subdivisions - i; j++) {
            const u = i / subdivisions,
              v = j / subdivisions,
              w = 1 - u - v;
            cloudPoints.push({
              face: face.id,
              x: a.x * w + b.x * u + c.x * v,
              y: a.y * w + b.y * u + c.y * v,
              z: a.z * w + b.z * u + c.z * v
            });
          }
      }
    canvas.dataset.particles = String(cloudPoints.length);
    canvas.dataset.vertices = String(particles.length);
    canvas.dataset.faces = String(faces.length);
    canvas.dataset.edges = String(edges.length);

    function localPoint(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() };
    }
    function spring(o, target, omega, zeta, dt) {
      if (reduced) {
        o.x = target;
        o.v = 0;
        return;
      }
      const d = o.x - target,
        a = omega * zeta,
        e = Math.exp(-a * dt);
      if (Math.abs(zeta - 1) < 0.0001) {
        const b = o.v + omega * d;
        o.x = target + (d + b * dt) * e;
        o.v = (o.v - omega * b * dt) * e;
        return;
      }
      const q = omega * Math.sqrt(Math.abs(1 - zeta * zeta)),
        b = (o.v + a * d) / q;
      if (zeta < 1) {
        const c = Math.cos(q * dt),
          s = Math.sin(q * dt),
          x = d * c + b * s;
        o.x = target + e * x;
        o.v = e * (q * (b * c - d * s) - a * x);
      } else {
        const c = Math.cosh(q * dt),
          s = Math.sinh(q * dt),
          x = d * c + b * s;
        o.x = target + e * x;
        o.v = e * (q * (b * s + d * c) - a * x);
      }
    }
    function rotate3(p, view) {
      const cy = Math.cos(view),
        sy = Math.sin(view),
        tilt = 0.18,
        cx = Math.cos(tilt),
        sx = Math.sin(tilt),
        x = p.x * cy - p.z * sy,
        z = p.x * sy + p.z * cy;
      return { x, y: p.y * cx - z * sx, z: p.y * sx + z * cx };
    }
    function unrotate3(p, view) {
      const cy = Math.cos(view),
        sy = Math.sin(view),
        tilt = 0.18,
        cx = Math.cos(tilt),
        sx = Math.sin(tilt);
      const y = p.y * cx + p.z * sx,
        z = -p.y * sx + p.z * cx;
      return { x: p.x * cy + z * sy, y, z: -p.x * sy + z * cy };
    }
    function project3(p, view, w, h) {
      const r = rotate3(p, view),
        scale = Math.min(w, h) * 0.42,
        perspective = 4.6 / (4.6 + r.z + 1.05);
      return {
        x: w * 0.5 + r.x * scale * perspective,
        y: h * 0.49 + r.y * scale * perspective,
        z: r.z,
        s: perspective
      };
    }
    function cut(x1, y1, x2, y2, energy = 1.18) {
      const now = performance.now();
      if (now - lastCut < 360) return;
      const dx = x2 - x1,
        dy = y2 - y1,
        len = Math.hypot(dx, dy) || 1,
        power = clamp(energy, 0.85, 1.8),
        view = pointer.inside ? lockedAngle : angle;
      const r = canvas.getBoundingClientRect(),
        scale = Math.min(r.width, r.height) * 0.42;
      const normal = normalize3(unrotate3({ x: -dy / len, y: dx / len, z: 0 }, view));
      const tangent = normalize3(unrotate3({ x: dx / len, y: dy / len, z: 0 }, view));
      const point = unrotate3(
        {
          x: ((x1 + x2) * 0.5 - r.width * 0.5) / scale,
          y: ((y1 + y2) * 0.5 - r.height * 0.49) / scale,
          z: 0
        },
        view
      );
      lastCut = now;
      fracture = {
        normal,
        point,
        tangent,
        direction: { x: dx / len, y: dy / len },
        offset: dot3(normal, point),
        view,
        start: now,
        duration: reduced ? 100 : 460,
        energy: power
      };
      canvas.dataset.fractures = String(++fractureCount);
      canvas.dataset.peak = String(Math.round(power * 96)).padStart(3, '0');
      canvas.dataset.cutAngle = ((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(3);
    }
    function cutAt(x, y) {
      const r = canvas.getBoundingClientRect(),
        reach = Math.max(r.width, r.height) * 0.9;
      cut(x - reach * 0.64, y + reach * 0.38, x + reach * 0.64, y - reach * 0.38);
    }
    function detune() {
      const now = performance.now();
      injectionPulse = now;
      syncPulse = -Infinity;
      syncLatched = false;
      channels.forEach((p, i) => {
        p.v += p.kick * 1.15;
        p.x += p.home * 0.18 + Math.sin(i * 2.17) * 0.08;
      });
    }

    canvas.addEventListener('pointerenter', (e) => {
      const p = localPoint(e);
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.inside = true;
      lockedAngle = angle;
      lastPointer = p;
      syncLatched = false;
    });
    canvas.addEventListener(
      'pointermove',
      (e) => {
        const p = localPoint(e);
        pointer.x = p.x;
        pointer.y = p.y;
        if (!pointer.inside) {
          pointer.inside = true;
          lockedAngle = angle;
        }
        if (document.documentElement.dataset.mode === 'ai' && lastPointer) {
          const elapsed = Math.max(1, p.t - lastPointer.t),
            dist = Math.hypot(p.x - lastPointer.x, p.y - lastPointer.y),
            speed = (dist / elapsed) * 1000;
          if (speed > 600 && dist > 28) cut(lastPointer.x, lastPointer.y, p.x, p.y, speed / 900);
        }
        lastPointer = p;
      },
      { passive: true }
    );
    canvas.addEventListener('pointerleave', () => {
      pointer.inside = false;
      angle = lockedAngle;
      lastPointer = null;
    });
    canvas.addEventListener('click', (e) => {
      const p = localPoint(e);
      document.documentElement.dataset.mode === 'science' ? detune() : cutAt(p.x, p.y);
    });
    canvas.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      if (document.documentElement.dataset.mode === 'science') {
        keyboardLock = !keyboardLock;
        pointer.x = r.width * 0.5;
        pointer.y = r.height * 0.5;
        if (!keyboardLock) detune();
      } else cutAt(r.width * 0.5, r.height * 0.5);
    });

    function drawScience(ctx, w, h, now, dt) {
      const active = pointer.inside || keyboardLock;
      for (const p of channels) spring(p, active ? 0 : p.home, active ? 6.2 : 3.4, 1, dt);
      spring(carrier, active ? (pointer.x / w - 0.5) * 0.32 : 0, 5, 1, dt);
      spring(probe, active ? pointer.x / w : 0.5, 7.6, 1, dt);

      let re = 0,
        im = 0,
        rms = 0,
        lockedChannels = 0,
        lastError = 0,
        lastChannel = 0;
      channels.forEach((p, i) => {
        re += Math.cos(p.x);
        im += Math.sin(p.x);
        rms += p.x * p.x;
        if (Math.abs(p.x) < 0.035) lockedChannels++;
        if (Math.abs(p.x) > lastError) {
          lastError = Math.abs(p.x);
          lastChannel = i;
        }
      });
      const coherence = Math.hypot(re, im) / channels.length;
      rms = Math.sqrt(rms / channels.length);
      if (coherence < 0.94) syncLatched = false;
      if (!reduced && active && coherence > 0.996 && !syncLatched && now - injectionPulse > 180) {
        syncPulse = now;
        syncLatched = true;
      }
      if (reduced || now - lastMetric > 80) {
        canvas.dataset.sync = coherence.toFixed(5);
        canvas.dataset.lockedChannels = String(lockedChannels);
        lastMetric = now;
      }

      const left = 34,
        right = w - 30,
        top = 58,
        bottom = h - 102,
        axis = (top + bottom) * 0.5,
        amp = Math.min(70, (bottom - top) * 0.29, h * 0.12);
      const time = reduced ? 0 : now * 0.00034,
        samples = clamp(Math.floor(w * 1.4), 340, 820);
      const wave = (u, p) => axis - Math.sin(u * Math.PI * 2 * 1.18 + time + carrier.x + p) * amp;
      const flash = reduced ? 0 : Math.pow(clamp(1 - (now - syncPulse) / 680, 0, 1), 2),
        injected = reduced ? 0 : clamp(1 - (now - injectionPulse) / 420, 0, 1);
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      ctx.font = '500 9px "JetBrains Mono",monospace';

      ctx.strokeStyle = 'rgba(17,17,17,.18)';
      ctx.fillStyle = '#6E6E6A';
      ctx.lineWidth = 0.65;
      ctx.globalAlpha = 1;
      for (const [x, y, sx, sy] of [
        [left, top, 1, 1],
        [right, top, -1, 1],
        [left, bottom, 1, -1],
        [right, bottom, -1, -1]
      ]) {
        ctx.beginPath();
        ctx.moveTo(x + sx * 11, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + sy * 11);
        ctx.stroke();
        ctx.globalAlpha = 0.35;
        ctx.fillRect(sx > 0 ? x : x - 2, y + sy * 14, 2, 2);
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      ctx.moveTo(left, axis);
      ctx.lineTo(right, axis);
      ctx.stroke();
      for (let i = 0; i <= 72; i++) {
        const x = left + ((right - left) * i) / 72,
          major = i % 6 === 0,
          tick = major ? 7 : 2.5;
        ctx.globalAlpha = major ? 0.48 : 0.2;
        ctx.beginPath();
        ctx.moveTo(x, axis - tick);
        ctx.lineTo(x, axis + tick);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.moveTo(left - 12, axis - amp);
      ctx.lineTo(left - 12, axis + amp);
      ctx.stroke();
      for (const [y, label] of [
        [axis - amp, '+1'],
        [axis, '0'],
        [axis + amp, '−1']
      ]) {
        ctx.beginPath();
        ctx.moveTo(left - 16, y);
        ctx.lineTo(left - 8, y);
        ctx.stroke();
        ctx.fillText(label, 2, y + 3);
      }

      if (active) {
        const x = left + (right - left) * probe.x;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 0.6;
        ctx.globalAlpha = 0.075;
        for (const px of [x - 12, x + 12]) {
          ctx.beginPath();
          ctx.moveTo(px, top);
          ctx.lineTo(px, bottom);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = flash > 0.02 ? '#D91E1E' : '#111111';
        ctx.fillRect(x - 1, top - 4, 2, 8);
        ctx.beginPath();
        ctx.moveTo(x - 5, axis - 10);
        ctx.lineTo(x + 5, axis - 10);
        ctx.moveTo(x - 5, axis + 10);
        ctx.lineTo(x + 5, axis + 10);
        ctx.stroke();
      }

      for (let pass = 0; pass < 2; pass++)
        for (let ch = 0; ch < channels.length; ch++) {
          if ((ch === 6) !== (pass === 1)) continue;
          const p = channels[ch],
            primary = ch === 6,
            major = ch % 4 === 0;
          ctx.strokeStyle = '#111111';
          ctx.globalAlpha = primary ? 0.58 : major ? 0.18 : 0.12;
          ctx.lineWidth = primary ? 0.82 : major ? 0.62 : 0.52;
          ctx.beginPath();
          for (let j = 0; j <= samples; j++) {
            const u = j / samples,
              x = left + (right - left) * u,
              y = wave(u, p.x);
            j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.stroke();
        }

      for (let i = 0; i < channels.length; i++) {
        const p = channels[i],
          y = top + ((bottom - top) * i) / (channels.length - 1),
          error = clamp(Math.abs(p.x) / 1.4, 0, 1),
          length = 3 + error * 10;
        const finalChannel = i === lastChannel && active && lockedChannels >= 12 && coherence < 0.9999;
        ctx.strokeStyle = finalChannel || (flash > 0.02 && i === lastChannel) ? '#D91E1E' : '#111111';
        ctx.globalAlpha = finalChannel ? 1 : 0.18 + (1 - error) * 0.42;
        ctx.lineWidth = finalChannel ? 1.2 : 0.65;
        ctx.beginPath();
        ctx.moveTo(right + 9 - length, y);
        ctx.lineTo(right + 9, y);
        ctx.stroke();
      }

      if (flash > 0) {
        const center = left + (right - left) * probe.x,
          half = 28 + flash * 16,
          p = channels[6].x;
        ctx.strokeStyle = '#D91E1E';
        ctx.globalAlpha = flash;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let j = 0; j <= 48; j++) {
          const x = center - half + (half * 2 * j) / 48,
            u = (x - left) / (right - left),
            y = wave(u, p);
          j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.globalAlpha = flash * 0.8;
        ctx.fillRect(right - 30, 37, 30, 2);
        for (const x of [center - half, center + half]) {
          ctx.beginPath();
          ctx.moveTo(x, axis - 5);
          ctx.lineTo(x, axis + 5);
          ctx.stroke();
        }
      }

      const locked = active && coherence > 0.996;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#6E6E6A';
      ctx.font = '500 9px "JetBrains Mono",monospace';
      ctx.fillText('NEURAL INTERFACE / SYNC ARRAY', left, 25);
      ctx.textAlign = 'right';
      ctx.fillText('14 CH / ζ 1.000', right, 25);
      ctx.textAlign = 'left';
      ctx.fillText('PHASE COHERENCE', left, h - 62);
      ctx.font = '500 30px "JetBrains Mono",monospace';
      ctx.fillStyle = flash > 0.02 || injected > 0.08 ? '#D91E1E' : '#111111';
      const value = (coherence * 100).toFixed(3),
        valueWidth = ctx.measureText(value).width;
      ctx.fillText(value, left, h - 22);
      ctx.font = '500 10px "JetBrains Mono",monospace';
      ctx.fillText('%', left + valueWidth + 8, h - 22);
      ctx.textAlign = 'right';
      ctx.fillStyle = injected > 0.02 ? '#D91E1E' : '#6E6E6A';
      ctx.font = '500 9px "JetBrains Mono",monospace';
      ctx.fillText(
        locked ? 'PHASE LOCK' : injected > 0.02 ? 'CONTROLLED DETUNE' : active ? 'ACQUIRING' : 'PHASE DRIFT',
        right,
        h - 40
      );
      ctx.fillText(
        `${String(lockedChannels).padStart(2, '0')} / 14 LOCKED · ΔΦ ${rms.toFixed(4)}`,
        right,
        h - 22
      );
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    function ruptureStrength(age) {
      if (reduced || age >= 300) return 0;
      if (age < 70) return 0;
      if (age < 112) return 1;
      return Math.pow(1 - clamp((age - 112) / 188, 0, 1), 2);
    }
    function planeDistance(p, f) {
      return dot3(f.normal, p) - f.offset;
    }
    function offsetPoint(p, side, f, strength) {
      if (!side) return p;
      const amount = 0.34 * strength * f.energy;
      return {
        x: p.x + f.normal.x * side * amount + f.tangent.x * side * amount * 0.28,
        y: p.y + f.normal.y * side * amount + f.tangent.y * side * amount * 0.28,
        z: p.z + f.normal.z * side * amount + f.tangent.z * side * amount * 0.28
      };
    }
    function clipFace(points, side, f, section) {
      const output = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i],
          b = points[(i + 1) % points.length],
          da = planeDistance(a, f),
          db = planeDistance(b, f);
        const ina = side * da >= -1e-7,
          inb = side * db >= -1e-7;
        if (ina) output.push(a);
        if (ina !== inb) {
          const p = {
            x: a.x + ((b.x - a.x) * da) / (da - db),
            y: a.y + ((b.y - a.y) * da) / (da - db),
            z: a.z + ((b.z - a.z) * da) / (da - db)
          };
          output.push(p);
          section.push(p);
        }
      }
      return output;
    }
    function orderedSection(points, f) {
      const unique = [];
      for (const p of points)
        if (!unique.some((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.0001)) unique.push(p);
      if (unique.length < 3) return [];
      const center = unique.reduce(
        (a, p) => ({
          x: a.x + p.x / unique.length,
          y: a.y + p.y / unique.length,
          z: a.z + p.z / unique.length
        }),
        { x: 0, y: 0, z: 0 }
      );
      const vertical = normalize3(cross3(f.normal, f.tangent));
      return unique.sort((a, b) => {
        const da = { x: a.x - center.x, y: a.y - center.y, z: a.z - center.z },
          db = { x: b.x - center.x, y: b.y - center.y, z: b.z - center.z };
        return (
          Math.atan2(dot3(da, vertical), dot3(da, f.tangent)) -
          Math.atan2(dot3(db, vertical), dot3(db, f.tangent))
        );
      });
    }
    function insideTriangle(x, y, a, b, c) {
      const d1 = (x - b.x) * (a.y - b.y) - (a.x - b.x) * (y - b.y),
        d2 = (x - c.x) * (b.y - c.y) - (b.x - c.x) * (y - c.y),
        d3 = (x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    }
    function taperedBlade(ctx, a, b, offset, width) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        length = Math.hypot(dx, dy) || 1,
        nx = -dy / length,
        ny = dx / length,
        left = [],
        right = [];
      for (let i = 0; i <= 48; i++) {
        const t = i / 48,
          profile = Math.pow(Math.sin(Math.PI * t), 0.55) * (0.68 + 0.5 * t),
          x = a.x + dx * t + nx * offset,
          y = a.y + dy * t + ny * offset,
          half = width * profile * 0.5;
        left.push({ x: x + nx * half, y: y + ny * half });
        right.push({ x: x - nx * half, y: y - ny * half });
      }
      ctx.beginPath();
      [...left, ...right.reverse()].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
    }
    function drawSlashFlash(ctx, f, cap, view, w, h, age) {
      const center = project3(f.point, view, w, h),
        tip = project3(
          { x: f.point.x + f.tangent.x, y: f.point.y + f.tangent.y, z: f.point.z + f.tangent.z },
          view,
          w,
          h
        );
      let tx = tip.x - center.x,
        ty = tip.y - center.y;
      const directionLength = Math.hypot(tx, ty) || 1;
      tx /= directionLength;
      ty /= directionLength;
      canvas.dataset.bladeAngle = ((Math.atan2(ty, tx) * 180) / Math.PI).toFixed(3);
      const reach = Math.hypot(w, h) * 1.4,
        fullA = { x: center.x - tx * reach * 0.58, y: center.y - ty * reach * 0.58 },
        fullB = { x: center.x + tx * reach * 0.72, y: center.y + ty * reach * 0.72 },
        nx = -ty,
        ny = tx;
      const extension = age < 34 ? 1 - Math.pow(1 - clamp(age / 34, 0, 1), 4) : 1,
        snap = clamp((age - 70) / 34, 0, 1),
        segments = snap > 0 ? 5 : 1;
      canvas.dataset.bladeStage = snap > 0 ? 'fracture' : age < 34 ? 'extend' : 'lock';
      ctx.lineCap = 'butt';
      ctx.globalAlpha = 1;
      cap.forEach((point, i) => {
        const p = project3(point, view, w, h),
          sign = i % 2 ? -1 : 1,
          length = (12 + (i % 4) * 4 + f.energy * 5) * (1 - snap * 0.55);
        let dx = nx * sign + tx * ((i % 3) - 1) * 0.32,
          dy = ny * sign + ty * ((i % 3) - 1) * 0.32;
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
        ctx.strokeStyle = i % 2 ? '#FF1E1E' : '#FFFFFF';
        ctx.lineWidth = i % 3 === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(p.x - dx * 3, p.y - dy * 3);
        ctx.lineTo(p.x + dx * length, p.y + dy * length);
        ctx.stroke();
        ctx.fillStyle = i % 2 ? '#FF1E1E' : '#FFFFFF';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      });
      for (let i = 0; i < segments; i++) {
        const gap = 0.012 * snap,
          t0 = segments === 1 ? 0 : i / segments + gap,
          t1 = segments === 1 ? 1 : (i + 1) / segments - gap;
        const rawA = { x: fullA.x + (fullB.x - fullA.x) * t0, y: fullA.y + (fullB.y - fullA.y) * t0 },
          rawB = { x: fullA.x + (fullB.x - fullA.x) * t1, y: fullA.y + (fullB.y - fullA.y) * t1 };
        const a = {
            x: center.x + (rawA.x - center.x) * extension,
            y: center.y + (rawA.y - center.y) * extension
          },
          b = {
            x: center.x + (rawB.x - center.x) * extension,
            y: center.y + (rawB.y - center.y) * extension
          };
        const shift = (i - (segments - 1) / 2) * snap * 3.2,
          width = (age < 34 ? 0.55 + extension * 0.55 : 1.18) * (1 - snap * 0.8);
        ctx.fillStyle = '#FF1E1E';
        taperedBlade(ctx, a, b, 3.2 + shift, (9 + f.energy * 1.4) * width);
        ctx.fillStyle = '#050505';
        taperedBlade(ctx, a, b, shift, 4.6 * width);
        ctx.fillStyle = '#FFFFFF';
        taperedBlade(ctx, a, b, -3 + shift, 3 * width);
      }
      if (!snap && extension > 0.35) {
        const b = {
            x: center.x + (fullB.x - center.x) * extension,
            y: center.y + (fullB.y - center.y) * extension
          },
          tipLength = 15 + f.energy * 7,
          tipX = b.x + tx * tipLength,
          tipY = b.y + ty * tipLength,
          baseX = b.x - tx * 12,
          baseY = b.y - ty * 12;
        ctx.fillStyle = '#FF1E1E';
        ctx.beginPath();
        ctx.moveTo(baseX + nx * 4.2, baseY + ny * 4.2);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(baseX - nx * 4.2, baseY - ny * 4.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(b.x - tx * 7 + nx * 1.3, b.y - ty * 7 + ny * 1.3);
        ctx.lineTo(b.x + tx * (tipLength + 3), b.y + ty * (tipLength + 3));
        ctx.lineTo(b.x - tx * 7 - nx * 1.3, b.y - ty * 7 - ny * 1.3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawAI(ctx, w, h, now, dt) {
      const active = !!fracture && now - fracture.start < fracture.duration;
      if (!pointer.inside && !active && !reduced) angle += dt * 0.04;
      const view = active ? fracture.view : pointer.inside ? lockedAngle : angle,
        age = active ? now - fracture.start : 0;
      const timeStop = active && !reduced && age < 56,
        strength = active ? ruptureStrength(age) : 0,
        impact = active && !timeStop && age < 156;
      const baseColor = '#FFFFFF',
        muted = '#737373',
        f = active ? fracture : null;
      canvas.dataset.fractureActive = active ? '1' : '0';
      canvas.dataset.phase = timeStop ? 'timestop' : active ? 'sever' : 'idle';

      let selectedFace = null,
        bestDepth = Infinity,
        nearest = Infinity;
      if (pointer.inside)
        for (const face of faces) {
          const projected = face.vertices.map((index) => project3(particles[index], view, w, h)),
            center = project3(face.center, view, w, h);
          let inside = false;
          for (let i = 1; i < projected.length - 1; i++)
            if (insideTriangle(pointer.x, pointer.y, projected[0], projected[i], projected[i + 1])) {
              inside = true;
              break;
            }
          if (inside) {
            const depth = projected.reduce((sum, p) => sum + p.z, 0) / projected.length;
            if (depth < bestDepth) {
              bestDepth = depth;
              selectedFace = face.id;
            }
          }
          const distance = Math.hypot(center.x - pointer.x, center.y - pointer.y);
          if (distance < nearest) {
            nearest = distance;
            if (selectedFace === null) selectedFace = face.id;
          }
        }

      const section = [];
      if (active)
        for (const face of faces) {
          const points = face.vertices.map((index) => particles[index]);
          clipFace(points, 1, f, section);
          clipFace(points, -1, f, section);
        }
      const cap = active ? orderedSection(section, f) : [];
      canvas.dataset.sectionPoints = String(cap.length);

      const raw = cloudPoints
        .map((point, id) => {
          const d = active ? planeDistance(point, f) : 0,
            side = active ? (d >= 0 ? 1 : -1) : 0,
            world = active ? offsetPoint(point, side, f, strength) : point;
          return { ...project3(world, view, w, h), d, side, face: point.face, id };
        })
        .sort((a, b) => b.z - a.z);

      if (selectedFace !== null && pointer.inside && !active) {
        const face = faces[selectedFace],
          points = face.vertices.map((index) => project3(particles[index], view, w, h));
        ctx.beginPath();
        points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      for (const p of raw) {
        const selected = p.face === selectedFace,
          hot = active && !timeStop && Math.abs(p.d) < 0.05;
        let alpha = clamp(0.46 + (1.2 - p.z) * 0.28, 0.3, 0.95);
        if (pointer.inside) alpha *= selected ? 1.3 : 0.52;
        if (timeStop) alpha *= 0.48;
        if (impact && p.side < 0) alpha *= 0.34;
        ctx.fillStyle = hot ? '#FF1E1E' : baseColor;
        ctx.globalAlpha = hot ? 1 : alpha;
        const size = (p.id % 13 === 0 ? 1.55 : 0.92) * p.s + (hot ? 0.75 : 0);
        ctx.fillRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
      }
      const beacons = [
        ...particles,
        ...edges.map((edge) => {
          const a = particles[edge.a],
            b = particles[edge.b];
          return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
        })
      ];
      beacons.forEach((point, i) => {
        const d = active ? planeDistance(point, f) : 0,
          side = active ? (d >= 0 ? 1 : -1) : 0,
          world = active ? offsetPoint(point, side, f, strength) : point,
          p = project3(world, view, w, h),
          size = i < particles.length ? 1.9 : 1.15;
        ctx.fillStyle = baseColor;
        ctx.globalAlpha = (timeStop ? 0.65 : 0.88) * (impact && side < 0 ? 0.3 : 1);
        ctx.fillRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
      });

      if (active && !timeStop && cap.length >= 3) {
        const fade = clamp(1 - (age - 56) / 360, 0, 1);
        for (const side of [-1, 1])
          for (let i = 0; i < cap.length; i++) {
            const a = cap[i],
              b = cap[(i + 1) % cap.length];
            for (let k = 0; k < 12; k++) {
              const t = k / 12,
                point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t },
                world = offsetPoint(point, side, f, strength),
                p = project3(world, view, w, h);
              ctx.fillStyle = side < 0 ? '#FF1E1E' : '#FFFFFF';
              ctx.globalAlpha = fade * 0.92;
              ctx.fillRect(p.x - 0.65, p.y - 0.65, 1.3, 1.3);
            }
          }
      }

      if (active && !reduced && age < 104) drawSlashFlash(ctx, f, cap, view, w, h, age);

      if (selectedFace !== null && pointer.inside && !timeStop) {
        const face = faces[selectedFace],
          side = active ? (planeDistance(face.center, f) >= 0 ? 1 : -1) : 0,
          center = active ? offsetPoint(face.center, side, f, strength) : face.center;
        const a = project3(center, view, w, h),
          b = project3(
            {
              x: center.x + face.normal.x * 0.42,
              y: center.y + face.normal.y * 0.42,
              z: center.z + face.normal.z * 0.42
            },
            view,
            w,
            h
          );
        ctx.strokeStyle = '#FF1E1E';
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.fillStyle = '#FF1E1E';
        ctx.fillRect(a.x - 2, a.y - 2, 4, 4);
        ctx.fillRect(b.x - 1, b.y - 1, 2, 2);
        ctx.strokeStyle = baseColor;
        ctx.globalAlpha = 0.9;
        for (const [sx, sy] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1]
        ]) {
          ctx.beginPath();
          ctx.moveTo(pointer.x + sx * 12, pointer.y + sy * 5);
          ctx.lineTo(pointer.x + sx * 12, pointer.y + sy * 12);
          ctx.lineTo(pointer.x + sx * 5, pointer.y + sy * 12);
          ctx.stroke();
        }
      }

      ctx.font = '500 9px "JetBrains Mono",monospace';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = 0.3;
      for (const [x, y, sx, sy] of [
        [18, 44, 1, 1],
        [w - 18, 44, -1, 1],
        [18, h - 38, 1, -1],
        [w - 18, h - 38, -1, -1]
      ]) {
        ctx.beginPath();
        ctx.moveTo(x + sx * 8, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + sy * 8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = muted;
      ctx.fillText(`DODECAHEDRAL CLOUD / ${cloudPoints.length} PTS`, 18, 24);
      ctx.textAlign = 'right';
      ctx.fillStyle = active ? '#FF1E1E' : muted;
      ctx.fillText(
        timeStop
          ? 'IAI / TIME HELD'
          : active
            ? `SECTION / ${String(Math.floor(age)).padStart(3, '0')} MS`
            : selectedFace !== null && pointer.inside
              ? `FACE ${String(selectedFace).padStart(2, '0')} / LOCKED`
              : '12 FACES / 30 EDGES',
        w - 18,
        24
      );
      ctx.textAlign = 'left';
      ctx.fillStyle = muted;
      ctx.fillText(
        selectedFace !== null && pointer.inside ? 'PLANE NORMAL / ENGAGED' : 'SURFACE POINTS / NO SOLID FILL',
        18,
        h - 15
      );
      if (fractureCount) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FF1E1E';
        ctx.fillText(
          `SECTION ${String(fractureCount).padStart(2, '0')} / PEAK ${canvas.dataset.peak}`,
          w - 18,
          h - 15
        );
        ctx.textAlign = 'left';
      }
      ctx.globalAlpha = 1;
      if (!active && fracture) fracture = null;
    }

    function frame() {
      const now = performance.now();
      const dt = clamp((now - lastTime) / 1000, 0, 0.05);
      lastTime = now;

      const f = fitCanvas(canvas);
      if (!f) return;
      const { ctx, w, h } = f;
      ctx.clearRect(0, 0, w, h);
      document.documentElement.dataset.mode === 'science'
        ? drawScience(ctx, w, h, now, dt)
        : drawAI(ctx, w, h, now, dt);
    }
    observeCanvas(canvas, frame);
  }

  /* B. Featured critical boundary: a continuous flow field with a damped, one-dimensional membrane. */
  function startPhase(canvas) {
    const count = 72,
      displacement = new Float64Array(count),
      velocity = new Float64Array(count);
    const pointer = { x: 0, y: 0, inside: false };
    let pulse = null,
      lastTime = performance.now(),
      width = 1,
      height = 1,
      lastMetric = -Infinity;
    function point(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function inject(x, y) {
      pulse = { x, y, start: performance.now() };
      if (document.documentElement.dataset.mode === 'science' && !reduced)
        for (let i = 0; i < count; i++) {
          const d = ((i / (count - 1)) * height - y) / 54;
          velocity[i] += Math.exp(-d * d) * 170;
        }
    }
    canvas.addEventListener('pointerenter', (e) => {
      const p = point(e);
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.inside = true;
    });
    canvas.addEventListener(
      'pointermove',
      (e) => {
        const p = point(e);
        pointer.x = p.x;
        pointer.y = p.y;
        pointer.inside = true;
      },
      { passive: true }
    );
    canvas.addEventListener('pointerleave', () => (pointer.inside = false));
    canvas.addEventListener('click', (e) => {
      const p = point(e);
      inject(p.x, p.y);
    });
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        inject(r.width * 0.58, r.height * 0.5);
      }
    });

    function sample(y) {
      const p = clamp((y / Math.max(1, height)) * (count - 1), 0, count - 1),
        i = Math.floor(p),
        f = p - i;
      return displacement[i] * (1 - f) + displacement[Math.min(count - 1, i + 1)] * f;
    }
    function boundaryX(y, now, w) {
      const breath =
        document.documentElement.dataset.mode === 'science' && !reduced
          ? Math.sin(now * 0.00043) * 4 + Math.sin(now * 0.00017 + 1.2) * 2
          : 0;
      return w * 0.56 + sample(y) + breath;
    }
    function stepField(now, dt) {
      const science = document.documentElement.dataset.mode === 'science',
        steps = Math.max(1, Math.ceil(dt / (1 / 120))),
        d = dt / steps;
      for (let n = 0; n < steps; n++)
        for (let i = 0; i < count; i++) {
          const y = (i / (count - 1)) * height,
            influence = pointer.inside ? Math.exp(-Math.pow((y - pointer.y) / 92, 2)) : 0;
          let target = pointer.inside ? clamp((pointer.x - width * 0.56) * 0.38, -46, 46) * influence : 0;
          if (!science) target = Math.round(target / 3) * 3;
          if (reduced) {
            displacement[i] = target;
            velocity[i] = 0;
            continue;
          }
          const left = displacement[Math.max(0, i - 1)],
            right = displacement[Math.min(count - 1, i + 1)],
            lap = left - 2 * displacement[i] + right;
          const omega = science ? 8.2 : 18,
            zeta = science ? 0.88 : 1;
          velocity[i] +=
            ((target - displacement[i]) * omega * omega +
              lap * (science ? 34 : 72) -
              2 * zeta * omega * velocity[i]) *
            d;
          displacement[i] += velocity[i] * d;
        }
    }
    function traceY(x, i, w, h, now) {
      const u = x / w,
        time = reduced ? 0 : now * 0.001,
        base = h * 0.5 + (i - 5) * h * 0.031 * (0.74 + 0.26 * u),
        boundary = boundaryX(base, now, w);
      const after = clamp((x - boundary) / Math.max(1, w - boundary), 0, 1),
        science = document.documentElement.dataset.mode === 'science';
      return (
        base +
        Math.sin(u * 8 + i * 0.58 + time * (science ? 0.72 : 0.18)) * (science ? 3.2 : 1.25) * (1 - u * 0.6) +
        Math.sin(u * 21 - time * 0.38 + i) * 0.9 +
        (i - 5) * Math.pow(after, 1.35) * 2.8 +
        sample(base) * Math.sin(u * Math.PI) * 0.11
      );
    }
    function stress() {
      let energy = 0;
      for (let i = 0; i < count; i++)
        energy += displacement[i] * displacement[i] * 0.018 + velocity[i] * velocity[i] * 0.0008;
      return Math.sqrt(energy / count);
    }

    function drawField(ctx, w, h, now, override = null, alphaScale = 1, ghost = false) {
      const science = document.documentElement.dataset.mode === 'science',
        accent = science ? '#D91E1E' : '#FF1E1E',
        ordinary = science ? '#111111' : '#FFFFFF',
        muted = science ? '#777771' : '#686868';
      const samples = clamp(Math.floor(w / 3), 140, 280),
        time = reduced ? 0 : now * 0.001;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      ctx.lineWidth = science ? 0.72 : 0.65;
      for (let i = 0; i < 11; i++) {
        ctx.strokeStyle = override || (i % 2 ? muted : ordinary);
        ctx.globalAlpha = alphaScale * (override ? 0.75 : i % 2 ? 0.42 : 0.62);
        ctx.beginPath();
        for (let j = 0; j <= samples; j++) {
          const x = (j / samples) * w,
            y = traceY(x, i, w, h, now);
          j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
        if (!ghost && i % 2 === 0) {
          const flow = science ? time * 0.045 + i * 0.091 : Math.floor(time * 5 + i * 13) / 96,
            u = ((flow % 1) + 1) % 1,
            x = u * w,
            y = traceY(x, i, w, h, now);
          ctx.strokeStyle = override || ordinary;
          ctx.globalAlpha = alphaScale * 0.8;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x - 3, y);
          ctx.lineTo(x + 3, traceY(Math.min(w, x + 3), i, w, h, now));
          ctx.stroke();
          ctx.lineWidth = science ? 0.72 : 0.65;
        }
      }
      const critical = pointer.inside || pulse;
      ctx.strokeStyle = override || (critical ? accent : muted);
      ctx.globalAlpha = alphaScale * (critical ? 0.88 : 0.38);
      ctx.lineWidth = critical ? 1 : 0.65;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const y = 28 + ((h - 56) * i) / (count - 1),
          x = boundaryX(y, now, w);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      if (ghost) {
        ctx.globalAlpha = 1;
        return;
      }

      ctx.font = '500 9px "JetBrains Mono",monospace';
      ctx.fillStyle = override || muted;
      ctx.globalAlpha = alphaScale;
      ctx.fillText('CRITICAL BOUNDARY / LIVE FIELD', 18, 20);
      ctx.textAlign = 'right';
      ctx.fillText(
        pulse
          ? science
            ? `σ ${stress().toFixed(3)} / DAMPED`
            : 'FRAME SEVER / EXECUTED'
          : pointer.inside
            ? 'BOUNDARY COUPLED'
            : 'FLOW 0.045 / CONTINUOUS',
        w - 18,
        20
      );
      ctx.textAlign = 'left';
      ctx.strokeStyle = override || muted;
      ctx.globalAlpha = alphaScale * 0.34;
      ctx.lineWidth = 0.6;
      for (let i = 0; i <= 12; i++) {
        const x = 18 + ((w - 36) * i) / 12;
        ctx.beginPath();
        ctx.moveTo(x, 30);
        ctx.lineTo(x, 30 + (i % 3 === 0 ? 6 : 3));
        ctx.stroke();
      }
      if (pointer.inside) {
        const y = clamp(pointer.y, 28, h - 28),
          x = boundaryX(y, now, w);
        ctx.strokeStyle = override || accent;
        ctx.globalAlpha = alphaScale;
        ctx.beginPath();
        ctx.moveTo(x - 9, y);
        ctx.lineTo(x + 9, y);
        ctx.moveTo(pointer.x - 5, y);
        ctx.lineTo(pointer.x + 5, y);
        ctx.stroke();
        ctx.fillRect(pointer.x - 0.5, y - 0.5, 2, 2);
      }
      if (pulse && science) {
        const age = now - pulse.start,
          alpha = clamp(1 - age / 900, 0, 1),
          y1 = clamp(pulse.y - 42, 28, h - 28),
          y2 = clamp(pulse.y + 42, 28, h - 28);
        ctx.strokeStyle = override || accent;
        ctx.globalAlpha = alphaScale * alpha;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let j = 0; j <= 18; j++) {
          const y = y1 + ((y2 - y1) * j) / 18,
            x = boundaryX(y, now, w);
          j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
        for (const y of [y1, y2]) {
          const x = boundaryX(y, now, w);
          ctx.beginPath();
          ctx.moveTo(x - 5, y);
          ctx.lineTo(x + 5, y);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    function splitHalf(ctx, w, h, now, side, dx, dy, color, alpha) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(side < 0 ? 0 : pulse.x, 0, side < 0 ? pulse.x : w - pulse.x, h);
      ctx.clip();
      ctx.translate(dx, dy);
      drawField(ctx, w, h, now, color, alpha, !!color);
      ctx.restore();
    }

    function frame() {
      const now = performance.now();
      const dt = clamp((now - lastTime) / 1000, 0, 0.05);
      lastTime = now;

      const f = fitCanvas(canvas);
      if (!f) return;
      const { ctx, w, h } = f;
      width = w;
      height = h;
      stepField(now, dt);
      ctx.clearRect(0, 0, w, h);
      const science = document.documentElement.dataset.mode === 'science',
        age = pulse ? now - pulse.start : Infinity;
      if (pulse && ((science && age > 1500) || (!science && age > 300))) pulse = null;
      canvas.dataset.fractureActive = pulse && !science && age < 300 ? '1' : '0';
      if (pulse && !science && !reduced) {
        const strength = reduced ? 0 : age < 38 ? 1 : Math.pow(1 - clamp((age - 38) / 170, 0, 1), 2);
        splitHalf(ctx, w, h, now, -1, -36 * strength, 0, '#FF1E1E', 0.5);
        splitHalf(ctx, w, h, now, 1, 32 * strength, 3 * strength, '#FFFFFF', 0.32);
        splitHalf(ctx, w, h, now, -1, -26 * strength, 0, null, 1);
        splitHalf(ctx, w, h, now, 1, 30 * strength, 4 * strength, null, 1);
        ctx.strokeStyle = '#FF1E1E';
        ctx.globalAlpha = 1 - age / 300;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pulse.x - 26 * strength, pulse.y - 90);
        ctx.lineTo(pulse.x - 26 * strength, pulse.y + 90);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pulse.x + 30 * strength, pulse.y - 70);
        ctx.lineTo(pulse.x + 30 * strength, pulse.y + 70);
        ctx.stroke();
        if (age < 70) {
          ctx.globalAlpha = (1 - age / 70) * 0.55;
          ctx.strokeStyle = '#FF1E1E';
          ctx.beginPath();
          ctx.moveTo(0, pulse.y);
          ctx.lineTo(w, pulse.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else drawField(ctx, w, h, now);
      if (reduced || now - lastMetric > 100) {
        canvas.dataset.stress = stress().toFixed(5);
        lastMetric = now;
      }
    }
    observeCanvas(canvas, frame);
  }

  const hero = document.getElementById('hero-canvas');
  const phase = document.getElementById('phase-canvas');
  if (hero) startHero(hero);
  if (phase) startPhase(phase);
})();

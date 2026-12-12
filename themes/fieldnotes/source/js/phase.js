(() => {
  'use strict';
  const ai = () => document.documentElement.dataset.mode === 'ai';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pi = Math.PI,
    tau = 2 * pi;
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const rate = (x, w, k) => w - k * Math.sin(x);
  function step(x, w, k, h) {
    const a = rate(x, w, k);
    const b = rate(x + (h * a) / 2, w, k);
    const c = rate(x + (h * b) / 2, w, k);
    const d = rate(x + h * c, w, k);
    return x + (h * (a + 2 * b + 2 * c + d)) / 6;
  }
  function plot(canvas) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const d = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(w * d)) canvas.width = Math.round(w * d);
    if (canvas.height !== Math.round(h * d)) canvas.height = Math.round(h * d);
    const c = canvas.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    c.font = '500 ' + (w < 420 ? 9 : 11) + 'px "JetBrains Mono",monospace';
    const fg = ai() ? '#fff' : '#0b0e12',
      mid = ai() ? '#aaa' : '#525c69',
      rule = ai() ? '#535353' : '#a4afbe';
    function line(x, y, u, v, color = rule) {
      c.strokeStyle = color;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
    }
    function label(text, x, y, align = 'left', color = mid) {
      c.fillStyle = color;
      c.textAlign = align;
      c.fillText(text, x, y);
    }
    return { c, w, h, fg, mid, rule, line, label };
  }
  function featured(canvas) {
    let elapsed = 0,
      previous,
      visible = false,
      request = 0,
      over = false,
      x = 0.46,
      detune = 0.72,
      until = -Infinity;
    function wake() {
      if (visible && !request && !document.hidden) request = requestAnimationFrame(draw);
    }
    function draw(now) {
      request = 0;
      if (document.hidden) return;
      const dt = clamp((now - (previous ?? now)) / 1000, 0, 0.08);
      elapsed += dt;
      previous = now;
      const { c, w, h, fg, line, label } = plot(canvas);
      const dark = ai(),
        pulse = now < until;
      const target = pulse
        ? 1.46
        : over
          ? 0.25 + x * 1.15
          : dark || motion.matches
            ? 0.72
            : 0.72 + 0.09 * Math.sin(elapsed * 0.58);
      detune = dark || motion.matches ? target : detune + (target - detune) * (1 - Math.exp(-8 * dt));
      canvas.dataset.detuning = detune.toFixed(4);
      canvas.dataset.fractureActive = Number(pulse && dark);
      const top = 40,
        bot = h - 26,
        left = 26,
        right = w - 12,
        span = right - left;
      const y = (phi) => bot - ((phi + pi) * (bot - top)) / (4 * pi);
      label('φ(t)  /  K = 1', 0, 14);
      label('Δω = ' + detune.toFixed(3), w - 2, 14, 'right');
      for (let i = -1; i <= 3; i++) {
        label(['−π', '0', 'π', '2π', '3π'][i + 1], 0, y(i * pi) + 3);
        line(left - 4, y(i * pi), left + 2, y(i * pi));
      }
      line(left, top, left, bot);
      line(left, bot, right, bot);
      for (let i = 0; i <= 6; i++) {
        const xx = left + (span * i) / 6;
        line(xx, bot, xx, bot + 5);
        label(i === 6 ? '6 s' : String(i), xx, bot + 20, 'center');
      }
      c.save();
      c.beginPath();
      c.rect(left, top, span, bot - top);
      c.clip();
      // Both periods of the displayed domain have initial conditions.
      const traces = w < 450 ? 64 : 100;
      for (let j = 0; j <= traces; j++) {
        let p = -pi + (2 * j * tau) / traces;
        const weight = 0.5 + 0.5 * Math.cos((4 * pi * j) / traces);
        c.beginPath();
        c.moveTo(left, y(p));
        for (let i = 1; i <= 240; i++) {
          p = step(p, detune, 1, 1 / 40);
          const offset =
            pulse && dark && !motion.matches && i > 115
              ? (Math.sign(j - traces / 2) * 14 * (until - now)) / 390
              : 0;
          c.lineTo(left + (span * i) / 240 + offset, y(p));
        }
        c.strokeStyle = dark && pulse && j % 7 === 0 ? '#ff2222' : fg;
        c.globalAlpha = j % (traces / 4) === 0 ? 1 : 0.22 + 0.57 * weight;
        c.lineWidth = j % (traces / 4) === 0 ? 1.8 : 0.88;
        c.stroke();
      }
      c.restore();
      if (!motion.matches && (!dark || pulse)) wake();
    }
    canvas.addEventListener('pointermove', (e) => {
      over = true;
      x = e.offsetX / canvas.clientWidth;
      wake();
    });
    canvas.addEventListener('pointerleave', () => {
      over = false;
      wake();
    });
    function impulse() {
      if (motion.matches) {
        over = !over;
        x = 1;
      } else until = performance.now() + 390;
      wake();
    }
    canvas.addEventListener('click', impulse);
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        impulse();
      }
    });
    document.addEventListener('modechange', () => {
      until = -Infinity;
      if (!visible) draw(performance.now());
      else wake();
    });
    motion.addEventListener('change', wake);
    document.addEventListener('visibilitychange', wake);
    document.fonts.ready.then(() => {
      if (!visible) draw(performance.now());
      else wake();
    });
    new ResizeObserver(wake).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    }).observe(canvas);
  }

  function lab(box) {
    const get = (s) => box.querySelector(s),
      canvas = get('canvas'),
      bar = get('.lock-bar');
    const en = document.documentElement.lang === 'en';
    const [delta, gain] = box.querySelectorAll('input');
    const states = en ? ['Stable', 'Critical', 'Slipping'] : ['稳定锁相', '临界', '相位滑移'];
    const values = new Float64Array(2401);
    let i = 480,
      frozen = false,
      w,
      k;
    function solve(animate = true) {
      w = Number(delta.value);
      k = Number(gain.value);
      for (const el of [delta, gain]) el.nextElementSibling.value = (+el.value).toFixed(2);
      for (let t = 1; t < values.length; t++) values[t] = step(values[t - 1], w, k, 0.01);
      const r = w / k;
      const critical = w === k;
      get('[data-state]').textContent = states[1 + Math.sign(w - k)];
      get('[data-result]').textContent =
        r < 1
          ? 'φₛ = ' + Math.asin(r).toFixed(4) + ' rad'
          : critical
            ? 'φ* = π/2'
            : 'T = ' + (tau / Math.sqrt(w * w - k * k)).toFixed(4) + ' s';
      box.dataset.regime = r < 1 ? 'stable' : critical ? 'critical' : 'slip';
      box.dataset.risk = ai() && r >= 0.93 ? 'high' : 'low';
      if (!frozen && ai() && w > k) {
        frozen = true;
        bar.hidden = false;
        delta.disabled = gain.disabled = true;
        if (animate && !motion.matches && !document.querySelector('.mode-shutter.active')) {
          // Offset independent horizontal bands once. No temporal filters or page overlay.
          for (let j = 0; j < 4; j++) {
            const slice = document.createElement('canvas');
            slice.width = canvas.width;
            slice.height = canvas.height;
            slice.style.clipPath = 'inset(' + (12 + j * 22) + '% 0 ' + (81 - j * 22) + '% 0)';
            slice.getContext('2d').drawImage(canvas, 0, 0);
            canvas.after(slice);
            slice
              .animate(
                [
                  { transform: 'translateX(0)' },
                  { transform: 'translateX(' + (j % 2 ? -45 : 35) + 'px)' },
                  { transform: 'none' }
                ],
                { duration: 180, easing: 'steps(3)' }
              )
              .finished.then(() => slice.remove());
          }
        }
      }
      box.dataset.frozen = String(frozen);
      inspect();
    }
    function inspect() {
      const { c, w: width, h, fg, rule, line, label } = plot(canvas);
      const l = 36,
        right = width - 16,
        span = right - l;
      const top = 42,
        base = h * 0.42,
        y0 = h * 0.63,
        bottom = h - 28;
      const angle = values[i],
        phase = angle % tau,
        speed = rate(angle, w, k);
      const ink = ai() && box.dataset.risk === 'high' ? '#ff3333' : fg;
      const ux = (p) => l + (span * p) / tau;
      const uy = (v) => base - ((base - top) * (v - Math.min(0, w - k))) / (w + k - Math.min(0, w - k));
      const tx = (t) => l + (span * t) / 2400;
      const max = pi * Math.max(1, Math.ceil(values[2400] / pi));
      const ty = (v) => bottom - (v * (bottom - y0)) / max;
      const zero = uy(0);
      label('dφ/dt   [rad/s]', 0, 16);
      label('φ   [rad]', right, 16, 'right');
      line(l, top, l, Math.max(base, zero));
      line(l, zero, right, zero);
      label('0', l - 8, zero + 4, 'right');
      for (let j = 0; j < 5; j++) {
        const x = ux((j * pi) / 2);
        line(x, zero - 3, x, zero + 3);
        label(['0', 'π/2', 'π', '3π/2', '2π'][j], x, base + 20, 'center');
      }
      c.beginPath();
      for (let j = 0; j <= 360; j++) c.lineTo(ux((j * tau) / 360), uy(rate((j * tau) / 360, w, k)));
      c.strokeStyle = ink;
      c.lineWidth = 1.65;
      c.stroke();
      if (w <= k) {
        const a = Math.asin(w / k);
        c.fillStyle = fg;
        c.fillRect(ux(a) - 3.5, zero - 3.5, 7, 7);
        if (w < k) {
          c.strokeStyle = fg;
          c.strokeRect(ux(pi - a) - 3.5, zero - 3.5, 7, 7);
        }
      }
      label('φ(t)   [rad]', 0, y0 - 18);
      label('t   [s]', right, y0 - 18, 'right');
      line(l, y0, l, bottom);
      line(l, bottom, right, bottom);
      label('0', l - 8, bottom + 3, 'right');
      label(Math.round(max / pi) + 'π', l - 8, y0 + 3, 'right');
      for (let j = 0; j <= 6; j++) {
        const x = tx(j * 400);
        line(x, bottom, x, bottom + 5);
        label(String(4 * j), x, bottom + 20, 'center');
      }
      c.beginPath();
      for (let j = 0; j < values.length; j += 3) c.lineTo(tx(j), ty(values[j]));
      c.strokeStyle = ink;
      c.lineWidth = 1.65;
      c.stroke();
      for (const [x, y, start, end] of [
        [ux(phase), uy(speed), top, base],
        [tx(i), ty(angle), y0, bottom]
      ]) {
        c.setLineDash([3, 3]);
        line(x, start, x, end, rule);
        c.setLineDash([]);
        c.fillStyle = fg;
        c.beginPath();
        c.arc(x, y, 4, 0, tau);
        c.fill();
      }
      get('[data-clock]').textContent = 't ' + (i / 100).toFixed(2);
      get('[data-angle]').textContent = 'φ ' + angle.toFixed(3);
      get('[data-speed]').textContent = 'dφ/dt ' + speed.toFixed(3);
    }
    function select(e) {
      if (frozen) return;
      const u = clamp((e.offsetX - 36) / (canvas.clientWidth - 52), 0, 1);
      if (e.offsetY > canvas.clientHeight / 2) i = Math.round(u * 2400);
      else {
        let best = Infinity;
        for (let j = 0; j < values.length; j++) {
          const error = Math.abs((values[j] % tau) - u * tau);
          if (error < best) {
            i = j;
            best = error;
          }
        }
      }
      inspect();
    }
    canvas.addEventListener('pointermove', select);
    canvas.addEventListener('pointerdown', select);
    canvas.addEventListener('keydown', (e) => {
      if (!frozen && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        i = clamp(i + (e.key === 'ArrowRight' ? 10 : -10), 0, 2400);
        inspect();
      }
    });
    get('button').onclick = () => {
      delta.value = 0.75;
      gain.value = 1;
      i = 480;
      delta.disabled = gain.disabled = frozen = false;
      bar.hidden = true;
      solve();
    };
    delta.oninput = gain.oninput = solve;
    box.hidden = false;
    solve();
    document.addEventListener('modechange', () => solve(false));
    new ResizeObserver(inspect).observe(canvas);
    document.fonts.ready.then(inspect);
  }
  const tile = document.getElementById('phase-canvas');
  if (tile) featured(tile);
  const box = document.querySelector('[data-lab]');
  if (box) lab(box);
})();

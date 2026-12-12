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
  function lab(box) {
    const get = (s) => box.querySelector(s),
      canvas = get('canvas');
    const en = document.documentElement.lang === 'en';
    const [delta, gain] = box.querySelectorAll('input');
    const states = en ? ['Stable', 'Critical', 'Slipping'] : ['稳定锁相', '临界', '相位滑移'];
    const values = new Float64Array(2401);
    let i = 480,
      lastTear = -Infinity,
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
      const crossed = box.dataset.regime !== 'slip' && w > k;
      box.dataset.regime = r < 1 ? 'stable' : critical ? 'critical' : 'slip';
      box.dataset.risk = ai() && r >= 0.93 ? 'high' : 'low';
      inspect();
      // Fire once per upward crossing. The live plot and both inputs remain interactive.
      if (
        crossed &&
        animate &&
        ai() &&
        !motion.matches &&
        !document.querySelector('.mode-shutter.active') &&
        performance.now() - lastTear > 250
      ) {
        lastTear = performance.now();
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
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        i = clamp(i + (e.key === 'ArrowRight' ? 10 : -10), 0, 2400);
        inspect();
      }
    });
    get('button').onclick = () => {
      delta.value = 0.75;
      gain.value = 1;
      i = 480;
      solve();
    };
    delta.oninput = gain.oninput = () => solve();
    box.hidden = false;
    solve();
    document.addEventListener('modechange', () => solve(false));
    new ResizeObserver(inspect).observe(canvas);
    document.fonts.ready.then(inspect);
  }
  const box = document.querySelector('[data-lab]');
  if (box) lab(box);
})();

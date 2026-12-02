(() => {
  'use strict';
  const canvas = document.getElementById('probe-plot');
  if (!canvas) return;
  const count = document.getElementById('probe-count');
  const spacing = document.getElementById('probe-spacing');
  const result = document.getElementById('probe-result');
  const max = Number(spacing.max);
  function coherence(n, delta) {
    let x = 0,
      y = 0;
    for (let j = 0; j < n; j++) {
      x += Math.cos(j * delta);
      y += Math.sin(j * delta);
    }
    return Math.hypot(x, y) / n;
  }
  function paint() {
    const n = Number(count.value),
      delta = Number(spacing.value);
    const R = coherence(n, delta);
    document.getElementById('probe-count-value').value = n;
    document.getElementById('probe-spacing-value').value = delta.toFixed(2);
    result.value = 'R = ' + R.toFixed(4);
    const { width, height } = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const style = getComputedStyle(canvas);
    const color = (token) => style.getPropertyValue(token).trim();
    const left = 38,
      top = 28,
      right = width - 22,
      bottom = height - 36;
    const x = (d) => left + ((right - left) * d) / max;
    const y = (r) => bottom - (bottom - top) * r;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.strokeStyle = color('--strong-line');
    ctx.fillStyle = color('--muted');
    for (const value of [0, 0.5, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, y(value));
      ctx.lineTo(right, y(value));
      ctx.stroke();
      ctx.fillText(String(value), 8, y(value) + 4);
    }
    for (const [d, label] of [
      [0, '0'],
      [Math.PI, 'π'],
      [max, '2π']
    ])
      ctx.fillText(label, x(d) - 4, bottom + 20);
    ctx.strokeStyle = color('--fg');
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 480; i++) {
      const d = (max * i) / 480;
      const ordinate = y(coherence(n, d));
      if (i) ctx.lineTo(x(d), ordinate);
      else ctx.moveTo(x(d), ordinate);
    }
    ctx.stroke();
    ctx.strokeStyle = ctx.fillStyle = color('--accent');
    ctx.beginPath();
    ctx.moveTo(x(delta), top);
    ctx.lineTo(x(delta), bottom);
    ctx.stroke();
    ctx.fillRect(x(delta) - 2.5, y(R) - 2.5, 5, 5);
  }
  function setDelta(value) {
    spacing.value = Math.max(0, Math.min(max, value)).toFixed(2);
    paint();
  }
  function inspect(event) {
    const rect = canvas.getBoundingClientRect();
    setDelta(((event.clientX - rect.left - 38) / (rect.width - 60)) * max);
  }
  canvas.addEventListener('pointerdown', inspect);
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons === 1) inspect(event);
  });
  canvas.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    setDelta(Number(spacing.value) + (event.key === 'ArrowRight' ? 0.01 : -0.01));
  });
  document
    .getElementById('probe-step')
    .addEventListener('click', () =>
      setDelta(Number(spacing.value) >= max ? 0 : Number(spacing.value) + 0.05)
    );
  document.getElementById('probe-reset').addEventListener('click', () => {
    count.value = count.defaultValue;
    setDelta(Number(spacing.defaultValue));
  });
  count.addEventListener('input', paint);
  spacing.addEventListener('input', paint);
  document.addEventListener('modechange', paint);
  new ResizeObserver(paint).observe(canvas);
  document.fonts.ready.then(paint);
  paint();
})();

// Rebuild the cover pair and the four article crops. The site only serves the WebP prints.
// Run from the repository root with node tools/render-plates.mjs after installing Chromium.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const specs = [
    ['phase', 1960, 1440, 0.94, [[0.4, 1.76, 3.54, 1.5, 0.98, 0.67]]],
    ['fault', 1536, 1118, 0.88, [[1.7, 1.25, -0.4, 2.45, 0.76, 0.5]]],
    [
      'folio',
      780,
      260,
      0.91,
      [
        [0, 1.25, 0.7, 1.15, 0.42, 0.48],
        [0, 1.76, 3.54, 1.5, 0.2, 0.61],
        [0.27, 2.4, -2.9, 1.85, -0.27, 0.31, 1],
        [0.15, 1.2, 0, 2.8, 0.1, 0.3, -1.8]
      ]
    ]
  ];
  for (const spec of specs) {
    const image = await page.evaluate(([name, w, h, quality, projections]) => {
      function paint(c, W, H, [v, rot, bend, inc, tilt, k, fold = 0], name) {
        const { sin, cos, PI, abs, pow, min, max, exp, floor } = Math,
          nw = W * 2,
          nh = H * 2,
          pi = PI;
        const a = new Uint8ClampedArray(nw * nh * 4),
          zbuf = new Float32Array(nw * nh).fill(-999),
          image = new ImageData(a, nw, nh);
        let m = 1202,
          rand = () => (m = (Math.imul(1664525, m) + 1013904223) >>> 0) / 4294967296;
        const co = cos(tilt),
          si = sin(tilt);
        const macro = name === 'folio';
        for (let i = 0; i < nw; i++) {
          const u = i / nw;
          let ys, zs;
          const y0 = 0.18 * sin(2 * pi * u + 1.44 + bend) * sin(u * pi) + 0.12 * (u - 0.7);
          const env = pow(sin(u * 0.63 * pi), 1.12) * 1.13;
          const r = rot * pi * u + inc;
          const x = (u - 0.5) * 1.42;
          for (let j = 0; j < nh; j++) {
            const f = j / nh,
              b = 2 * f - 1;
            const s = r + b * v + sin(3.9 * pi * u - 1) * 0.24;
            const fl = 0.045 * sin(pi * (4 * f + 2 * u + 0.13)) + fold * 0.08 * sin(5 * pi * (f + u));
            const channel = floor(f * 14) / 14,
              q = channel - 0.5,
              mod = (f * 14) % 1;

            const p = (0.31 * b + 0.065 * q) * env;
            const splay = (1.5 * q + 0.035 * cos(q * 52)) * pow(1 - u, 1.3);
            const y = y0 + p * cos(s) + fl * env * sin(s) + splay * 0.066,
              z = p * sin(s) - fl * env * cos(s) + 0.05 * cos(u * 12);
            const x0 = x - (macro ? 0.17 : 0);
            const xx =
              (macro ? 0.53 : 0.55) + (co * x0 * 0.81 + si * y * 0.86 + 0.13 * splay) * (macro ? 1.48 : 1);
            const yy = (macro ? 0.51 : 0.49) + (-si * x0 + co * y) * (macro ? 2.58 : 1.17);
            // Place traced rulings in an orthographic depth buffer.
            const A = (xx * nw) | 0,
              B = (yy * nh) | 0;
            const dy = (y - ys) * nh,
              d = (z - zs) * nh;
            ys = y;
            zs = z;
            if (!j || B < 0 || B >= nh || A < 0 || A >= nw) continue;

            if (
              mod < k * (0.67 * pow(u, 2) + pow(1 - u, 1.5)) ||
              i / nw < 0.17 * (1 - mod) + 0.27 * (0.5 + q)
            )
              continue;
            const omega = Math.atan2(d, dy);
            const e = omega * 2 + u * 4.45 + 1.45;
            const beam = (x, t) => exp(-t * x * x);
            let grey =
              0.05 +
              0.04 * sin(e * 3) +
              0.27 * (0.5 + 0.5 * cos(e + 0.4)) +
              0.53 * beam(sin(0.5 * e + 0.7), 11) +
              0.53 * beam(sin(e + 0.28), 21) +
              0.67 * beam(sin(0.5 * e - 1), 8);
            grey -= 0.24 * beam(sin(e * 1.5 + 1.24), 8);
            grey = grey * (0.82 + 0.22 * b) + 0.1 * z;
            if (mod < 0.028) grey *= 0.39;
            if (mod > 0.982) grey += 0.42;
            grey += rand() * 0.04;
            grey = 0.5 + (-0.095 + grey - 0.5) * 1.1;
            grey += 0.065 * sin(f * 970) + 0.07 * cos(f * 97);
            const lum = min(1, max(0.027, grey)) * 247;
            for (let ii = B; ii < min(nh, B + 3); ii++)
              for (let jj = A; jj < min(nw, A + 3); jj++) {
                const index = ii * nw + jj;
                if (z < zbuf[index]) continue;
                zbuf[index] = z;
                a[4 * index] = lum;
                a[4 * index + 1] = lum * 1.006 + 2;
                a[4 * index + 2] = lum * 1.008 + 5;
                a[4 * index + 3] = 255;
              }
          }
        }
        const l = document.createElement('canvas');
        l.width = nw;
        l.height = nh;
        l.getContext('2d').putImageData(image, 0, 0);
        c.drawImage(l, 0, 0, W, H);
        if (name === 'fault') fracture(c, W, H, c.getImageData(0, 0, W, H));
      }
      function fracture(c, W, H, image) {
        const amp = 0.75,
          redness = 0.47;
        c.fillStyle = '#050505';
        c.fillRect(0, 0, W, H);
        const data = image.data,
          out = c.getImageData(0, 0, W, H),
          bin = out.data,
          { abs, sin, exp, pow, floor } = Math;
        let seed = 1823,
          r = () => (seed = Math.imul(16807, seed) >>> 0) / 2 ** 32;
        // Projection of each sample into an oblique fault plane.
        const put = (x, y, col, z) => {
          const i = 4 * (floor(x * W) + floor(y * H) * W);
          if (x <= 0 || y <= 0 || x >= 1 || y >= 1) return;
          if (bin[i] > col * 0.85 && r() < 0.7) return;
          bin[i + 3] = 255;
          bin[i] = col;
          bin[i + 1] = z ? 12 : col;
          bin[i + 2] = z ? 15 : col;
        };
        for (let y = 0, i = 0; y < H; y++)
          for (let x = 0; x < W; x++, i += 4) {
            if (!data[i + 3]) continue;
            const u = x / W,
              v = y / H;
            const z = v + u * 0.858 - 0.957;
            const sign = z > 0 ? 1 : -1,
              h = abs(z);
            const val = (255 - data[i]) / 255;
            const linear = 1 - abs(v - 0.5) * 2;
            const kick = amp * 0.15 * exp(-h * 6) * (1 + 0.35 * sin(v * 9 + 1));
            const grain = 0.15 * r() ** 14 + 0.009 * r() ** 3;
            let X = u + sign * kick,
              Y = v + sign * 0.03 * amp;
            const ink = (val - 0.23) * 1.4 + 0.25;
            const tear = (sin(floor(v * 244) * 28) + sin(floor(v * 931) * 0.7)) * 0.5;
            X += tear ** 9 * 0.146 * amp;
            const s = (0.25 + linear * 0.85) * grain * (r() - 0.46);
            X += s * 2;
            Y -= s * 2.26;
            X += (floor(h * 15) % 2) * 0.042 * amp;
            Y += r() ** 8 * h * 0.12;
            if (r() < 0.025) continue;
            const pattern = sin((x * 0.91 + y * 0.48) * 1.5) + sin((x * 0.48 - y * 0.91) * 1.5);
            const col = ink + pattern * 0.16 + 0.62 * (r() - 0.5);
            const lum = col > 0.57 ? 255 : col * 158;
            const red = h < redness * pow(u, 0.6) * 0.19 || s > 0.042;
            put(X, Y, lum, red);
            if (lum > 210 && r() > 0.09) put(X + 1 / W, Y, lum, red);
            if (lum > 180 && r() < 0.04) put(X + r() * 0.33 - 0.15, Y - 0.01, lum, red);
          }
        c.putImageData(out, 0, 0);
        c.fillStyle = '#f20e1a';
        c.beginPath();
        c.moveTo(0.045 * W, 0.925 * H);
        c.lineTo(W, H * 0.073);
        c.lineTo(W, H * 0.128);
        c.fill();
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h * projections.length;
      const ctx = canvas.getContext('2d');
      for (const projection of projections) {
        paint(ctx, w, h, projection, name);
        ctx.translate(0, h);
      }
      return canvas.toDataURL('image/webp', quality).split(',')[1];
    }, spec);
    await writeFile('source/images/' + spec[0] + '.webp', Buffer.from(image, 'base64'));
  }
} finally {
  await browser.close();
}

'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Publish only the local assets referenced by each stylesheet, alongside their licenses.
hexo.extend.generator.register('typefaces', () => {
  const routes = [];
  const packages = [
    ['@fontsource-variable/inter', 'wght.css', 'inter', 'Inter'],
    ['@fontsource-variable/jetbrains-mono', 'wght.css', 'mono', 'JetBrains Mono'],
    ['@fontsource-variable/noto-sans-sc', 'wght.css', 'noto', 'Noto Sans SC'],
    ['katex', 'dist/katex.min.css', 'katex']
  ];
  for (const [pkg, file, id, family] of packages) {
    const base = path.dirname(require.resolve(pkg + '/package.json'));
    const filename = path.join(base, file);
    const prefix = 'fonts/' + id + '/';
    let css = fs.readFileSync(filename, 'utf8');
    if (family) css = css.replaceAll(family + ' Variable', family);
    const assets = new Set(
      Array.from(css.matchAll(/url\(([^)]+)\)/g), (match) =>
        match[1].replace(/['"]/g, '').replace(/^\.\//, '')
      )
    );
    for (const asset of assets) {
      routes.push({
        path: prefix + asset,
        data: () => fs.createReadStream(path.join(path.dirname(filename), asset))
      });
    }
    routes.push({ path: prefix + 'style.css', data: css });
    routes.push({ path: prefix + 'LICENSE.txt', data: fs.readFileSync(path.join(base, 'LICENSE'), 'utf8') });
  }
  return routes;
});

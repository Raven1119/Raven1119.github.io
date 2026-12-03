import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  unlink,
  writeFile
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { chromium } from 'playwright-core';
import { servePages } from './test-server.mjs';

const directory = await mkdtemp(path.join(os.tmpdir(), 'raven-authoring-'));
const modules = path.join(directory, 'node_modules');
const posts = path.join(directory, 'source/_posts');
const cli = createRequire(import.meta.url).resolve('hexo-cli/bin/hexo');
function run(args, cwd = directory) {
  const result = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
}
let server, browser;
try {
  for (const name of ['package.json', '_config.yml', 'themes', 'scripts', 'source', 'scaffolds']) {
    await cp(name, path.join(directory, name), { recursive: true });
  }
  await symlink(path.resolve('node_modules'), modules, process.platform === 'win32' ? 'junction' : 'dir');
  run([cli, 'new', 'post', 'qa-length']);
  const note = path.join(posts, 'qa-length.md');
  assert.match(await readFile(note, 'utf8'), /title: qa-length/);
  await mkdir(path.join(posts, 'qa-length'), { recursive: true });
  await cp('source/images/raven-field-notes.png', path.join(posts, 'qa-length', 'plot.png'));
  const front =
    '---\ntitle: Authoring fixture\ndate: 2025-01-01 12:00:00\ncategories: [Pagination]\ntags: [Stress]\n---\n';
  const fence = String.fromCharCode(96).repeat(3);
  const long = 'abcdefghij'.repeat(80);
  const body = [
    '## Reading',
    'Paragraph. '.repeat(500),
    '## Reading',
    '![Local plot](plot.png)',
    fence + 'js',
    'const value = "' + long + '";',
    fence,
    '$$',
    'F(x)=' + Array(22).fill('\\frac{x^2}{2}').join('+'),
    '$$',
    '| A | B |',
    '| --- | --- |',
    '| wide | ' + long + ' |'
  ].join('\n\n');
  await writeFile(note, front + body);
  const translation = path.join(directory, 'source/en/notes/qa-length');
  await mkdir(translation, { recursive: true });
  await writeFile(path.join(translation, 'index.md'),
    '---\nlayout: translation\ntranslation_of: qa-length\ntitle: English fixture\nsummary: Translation check\n---\n## English reading\nTranslated body.');
  for (let i = 0; i < 12; i++) await writeFile(path.join(posts, 'qa-' + i + '.md'), front + 'A short note.');
  run([cli, 'generate']);
  run(['tools/check-links.mjs', path.join(directory, 'public')], process.cwd());
  for (const url of ['archives', 'categories/Pagination', 'tags/Stress']) {
    const doc = new JSDOM(await readFile(path.join(directory, 'public', url, 'page/2/index.html'), 'utf8'))
      .window.document;
    assert.equal(doc.querySelector('.archive-row .num').textContent, '13');
  }
  server = await servePages(path.join(directory, 'public'));
  browser = await chromium.launch({
    headless: true,
    channel: process.env.RAVEN_BROWSER_CHANNEL || undefined
  });
  const page = await browser.newPage({
    viewport: { width: 320, height: 700 },
    isMobile: true,
    hasTouch: true
  });
  await page.goto(server.url + '/notes/qa-length/');
  const img = page.locator('.prose img');
  await img.scrollIntoViewIfNeeded();
  await img.evaluate((el) => el.decode());
  assert.ok(await img.evaluate((el) => el.naturalWidth > 0));
  assert.ok(await page.locator('.prose figure.highlight .keyword').count());
  assert.ok(await page.locator('.prose .katex math').count());
  assert.equal(new URL(await img.getAttribute('src'), server.url).pathname, '/notes/qa-length/plot.png');
  assert.ok(await page.locator('.prose #Reading-1').count());
  for (const selector of ['.highlight', '.katex-display']) {
    assert.ok(
      await page
        .locator(selector)
        .evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === 'auto'),
      selector
    );
  }
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= 320 && document.documentElement.scrollHeight > innerHeight * 5
    )
  );
  await page.locator('[data-lang-set=en]').click();
  await page.waitForURL(server.url + '/en/notes/qa-length/');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('.prose').getAttribute('lang'), 'en');
  assert.match(await page.locator('.prose').innerText(), /Translated body/);
  await page.locator('.brand').click();
  await page.waitForURL(server.url + '/');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.goto(server.url + '/en/notes/qa-length/');
  await page.locator('[data-lang-set=zh]').click();
  await page.waitForURL(server.url + '/notes/qa-length/');
  assert.equal(await page.locator('.prose').getAttribute('lang'), 'zh-CN');
  for (const name of await readdir(posts, { withFileTypes: true })) {
    if (name.isFile() && name.name.endsWith('.md')) await unlink(path.join(posts, name.name));
  }
  run([cli, 'clean']);
  run([cli, 'generate']);
  run(['tools/check-links.mjs', path.join(directory, 'public')], process.cwd());
  const emptyIndex = JSON.parse(await readFile(path.join(directory, 'public/search.json'), 'utf8'));
  assert.ok(!emptyIndex.some((entry) => entry.meta === 'NOTE'));
  const emptyMap = await readFile(path.join(directory, 'public/sitemap.xml'), 'utf8');
  assert.ok(!emptyMap.includes('/en/notes/'));
  console.log(
    'PASS — Markdown creation, relative image, duplicate headings, highlighted code, math, translation navigation and removal, pagination and empty archive/feed.'
  );
} finally {
  await browser?.close();
  await server?.close();
  // Detach the dependency junction before removing the isolated, freshly created fixture.
  if ((await lstat(modules).catch(() => null))?.isSymbolicLink()) await unlink(modules);
  if (
    path.dirname(directory) === path.resolve(os.tmpdir()) &&
    path.basename(directory).startsWith('raven-authoring-')
  ) {
    await rm(directory, { recursive: true, force: true });
  }
}

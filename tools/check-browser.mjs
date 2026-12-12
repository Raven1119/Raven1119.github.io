import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { servePages } from './test-server.mjs';
import { checkNoteFigures, checkStaticFigures } from './check-note-figures.mjs';

const directory = process.env.RAVEN_PUBLIC_DIR || 'public';
const server = await servePages(directory);
const screenshotDir = process.env.RAVEN_SCREENSHOTS;
const errors = new Set();
const index = JSON.parse(await readFile(path.join(directory, 'search.json'), 'utf8'));
const project = index.find((item) => item.meta === 'PROJECT');
const note = index.find((item) => item.meta === 'NOTE');
const translated = index.find((item) => item.urlEn);
const category = index.find((item) => item.meta === 'CATEGORY');
const tag = index.find((item) => item.meta === 'TAG');
const missing = '/unknown-raven-page/';
let browser;

async function capture(page, name) {
  if (!screenshotDir) return;
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, name + '.png') });
}
async function ready(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.locator('main h1').first().waitFor();
  await page
    .locator('main')
    .evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
}
async function goto(page, route) {
  const response = await page.goto(new URL(route, server.url).href);
  assert.equal(response.status(), route === missing ? 404 : 200, route);
  await ready(page);
}
async function expectMode(page, mode) {
  await page.waitForFunction(
    (value) =>
      document.documentElement.dataset.mode === value && !document.querySelector('.mode-shutter.active'),
    mode
  );
  assert.equal(await page.locator('[data-mode-set="' + mode + '"]').getAttribute('aria-pressed'), 'true');
}
async function fits(page) {
  const problems = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const bad = [];
    if (document.documentElement.scrollWidth > width + 1) bad.push('document');
    for (const node of document.querySelectorAll(
      '.hero-copy,.hero-canvas-wrap,.featured-copy,.article-column,.prose img,.row-title,.toc-panel,.site-header button,.article-header h1,.simple-view h1,.note-figure,.nf-diagram,.nf-values dd,.note-figure button'
    )) {
      const rect = node.getBoundingClientRect();
      if (rect.width && (rect.left < -1 || rect.right > width + 1)) bad.push(node.className || node.tagName);
    }
    return bad;
  });
  assert.deepEqual(problems, [], page.url() + ' overflow at ' + page.viewportSize().width);
}
async function openMenu(page) {
  await page.locator('#menu-toggle').click();
  await page.locator('#menu-panel.open').waitFor();
}
function monitor(page) {
  page.on('pageerror', (error) => errors.add(page.url() + ' ' + error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (message.location().url === server.url + missing && message.text().includes('404')) return;
    errors.add(page.url() + ' ' + message.text());
  });
  page.on('requestfailed', (request) => {
    if (!request.failure()?.errorText.includes('ERR_ABORTED'))
      errors.add(request.url() + ' ' + request.failure()?.errorText);
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && new URL(response.url()).pathname !== missing)
      errors.add(response.status() + ' ' + response.url());
    if (new URL(response.url()).origin !== server.url)
      errors.add('Non-local runtime resource: ' + response.url());
  });
}

try {
  browser = await chromium.launch({
    headless: true,
    channel: process.env.RAVEN_BROWSER_CHANNEL || undefined
  });
  console.log('Chromium ' + browser.version());
  for (const [device, width, height] of [
    ['desktop', 1440, 900],
    ['tablet', 820, 1180],
    ['mobile', 390, 844],
    ['small', 320, 700]
  ]) {
    const mobile = width <= 820;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      hasTouch: mobile,
      isMobile: mobile
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    monitor(page);
    await goto(page, '/');
    await fits(page);
    await page.waitForFunction(() => Number(document.querySelector('#hero-canvas').dataset.sync) > 0);
    await page.waitForTimeout(380);
    await capture(page, device + '-home');
    const chart = page.locator('#hero-canvas');
    const print = page.locator('.cover-art');
    await print.locator('img.science-only').evaluate((img) => img.decode());
    if (!mobile) {
      await print.hover();
      await page.waitForFunction(() => document.querySelector('.hero').classList.contains('converged'));
      await chart.hover();
      await page.waitForFunction(() => Number(document.querySelector('#hero-canvas').dataset.sync) > 0.995);
      await chart.click();
      await page.waitForFunction(() => Number(document.querySelector('#hero-canvas').dataset.sync) < 0.99);
    }
    const geometry = () =>
      page.evaluate(() =>
        [
          '.site-header',
          '#hero-title',
          '.meter',
          '.plate-label > div',
          '.cover-art',
          '#featured-heading small',
          '#notes-index small',
          '#metric',
          '#vector',
          '#hero-canvas',
          '.rail',
          '.featured-copy',
          '.archive-row',
          '.footer'
        ].map((selector) => {
          const rect = document.querySelector(selector)?.getBoundingClientRect();
          return rect && [rect.x, rect.y, rect.height];
        })
      );
    const before = await geometry();
    await page.locator('[data-mode-set=ai]').click();
    await expectMode(page, 'ai');
    assert.deepEqual(await geometry(), before, 'Protocol switch moved the page');
    assert.equal(await chart.getAttribute('data-fft-size'), '64');
    assert.equal(await page.locator('#meter-value').innerText(), '0.50000');
    await page.evaluate(() => window.scrollTo(0, 0));
    await print.locator('img.ai-only').first().evaluate((img) => img.decode());
    await capture(page, device + '-ai');
    await chart.focus();
    await chart.press('ArrowRight');
    await page.waitForFunction(() => !!document.querySelector('#hero-canvas').dataset.selection);
    const [channel, sample] = (await chart.getAttribute('data-selection')).split('/').map(Number);
    assert.ok(channel > 0 && channel <= 14 && sample >= 0 && sample < 64);
    await chart.press('ArrowDown');
    await page.waitForFunction(
      (index) => Number(document.querySelector('#hero-canvas').dataset.selection.split('/')[1]) === index,
      sample + 1
    );
    await chart.press('Enter');
    await page.waitForFunction(() => Number(document.querySelector('#hero-canvas').dataset.fractures) > 0);
    if (await page.locator('#phase-canvas').count()) {
      const field = page.locator('#phase-canvas');
      await field.scrollIntoViewIfNeeded();
      await field.focus();
      await field.press('Enter');
      await page.waitForFunction(
        () => document.querySelector('#phase-canvas').dataset.fractureActive === '1'
      );
    }
    await openMenu(page);
    await page.locator('#menu-panel [data-about]').click();
    await page.locator('#about-overlay[open]').waitFor();
    await page.keyboard.press('Escape');
    await goto(page, '/about/');
    await expectMode(page, 'ai');
    await page.locator('[data-mode-set=science]').click();
    await expectMode(page, 'science');
    await fits(page);
    await capture(page, device + '-about');
    assert.match(await page.locator('main a[href^="mailto:"]').getAttribute('href'), /^mailto:.+@/);
    await openMenu(page);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');
    await openMenu(page);
    await page.locator('#menu-panel a[href="/projects/"]').click();
    await ready(page);
    await fits(page);
    await capture(page, device + '-projects');
    if (project) {
      await page.locator('.project-entry .read-action').first().click();
      await ready(page);
      assert.equal(await page.locator('h1').innerText(), project.zh);
      await fits(page);
      assert.equal(
        new URL(await page.locator('main a', { hasText: 'GitHub' }).getAttribute('href')).hostname,
        'github.com'
      );
      await capture(page, device + '-project-detail');
      await page.goBack();
      await ready(page);
    }
    await page.keyboard.press('Control+k');
    await page.locator('dialog[open] input').fill('no match zzz 1234');
    await page.locator('.command-empty').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#command-open').click();
    const search = page.locator('#command-input');
    await search.fill(note ? note.zh : 'archives');
    if (note) {
      await page.locator('.command-item').first().waitFor();
      await Promise.all([page.waitForURL(new URL(note.url, server.url).href), page.keyboard.press('Enter')]);
      await ready(page);
      assert.equal(decodeURI(new URL(page.url()).pathname), decodeURI(note.url));
      await page.reload();
      await ready(page);
      await fits(page);
      await capture(page, device + '-article');
      const toc = page.locator('.toc-panel');
      if (await toc.count()) {
        if (!(await toc.evaluate((el) => el.open))) await toc.locator('summary').click();
        await toc.locator('a').first().click();
        assert.ok(new URL(page.url()).hash);
        await page.waitForFunction(() => window.scrollY > 0);
      }
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForFunction(() =>
        getComputedStyle(document.querySelector('#reading-progress')).transform.startsWith('matrix(1,')
      );
    } else await page.keyboard.press('Escape');
    await goto(page, '/archives/');
    await fits(page);
    await capture(page, device + '-archive');
    for (const href of ['/categories/', category?.url, tag?.url, '/tags/'].filter(Boolean)) {
      await goto(page, href);
      await fits(page);
    }
    if (translated) {
      await goto(page, translated.url);
      await page.locator('[data-lang-set=en]').click();
      await ready(page);
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      assert.equal(await page.locator('.prose').getAttribute('lang'), 'en');
      await page.locator('.brand').click();
      await ready(page);
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      await page.locator('[data-lang-set=zh]').click();
    }
    for (const item of index.filter((entry) => entry.urlEn)) {
      await goto(page, item.urlEn);
      assert.doesNotMatch(await page.locator('main').innerText(), /[\u3400-\u9fff]/);
      await fits(page);
    }
    if (index.some((item) => item.url === '/notes/phase-lock/')) {
      await goto(page, '/notes/phase-lock/');
      const lab = page.locator('[data-lab]');
      const slider = lab.locator('input').first();
      await page.locator('[data-mode-set=science]').click();
      await slider.fill('1');
      assert.equal(await lab.getAttribute('data-regime'), 'critical');
      await slider.fill('1.25');
      assert.match(await lab.locator('[data-result]').innerText(), /8\.3776/);
      assert.equal(await slider.isDisabled(), false);
      await lab.locator('button').click();
      await page.locator('[data-mode-set=ai]').click();
      await expectMode(page, 'ai');
      await slider.fill('1.01');
      assert.equal(await slider.isDisabled(), true);
      assert.ok(await lab.locator('.lock-bar').isVisible());
      await lab.locator('button').click();
      assert.equal(await slider.isDisabled(), false);
      assert.equal(await lab.getAttribute('data-regime'), 'stable');
      await fits(page);
    }
    await checkNoteFigures({ page, index, device, touch: mobile, goto, capture, fits, expectMode });
    await goto(page, missing);
    await capture(page, device + '-404');
    await page.locator('main a[href="/"]').click();
    await ready(page);
    await context.close();
    console.log(
      'PASS ' +
        device +
        ' ' +
        width +
        '×' +
        height +
        ' — navigation, both protocols, search, reading, languages, 404'
    );
  }
  const quiet = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  const page = await quiet.newPage();
  monitor(page);
  await goto(page, '/');
  const chart = page.locator('#hero-canvas');
  await chart.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !!document.querySelector('#hero-canvas').dataset.sync);
  const initial = await chart.evaluate((el) => el.toDataURL());
  await page.waitForTimeout(300);
  assert.equal(
    await chart.evaluate((el) => el.toDataURL()),
    initial,
    'Reduced motion should stop idle animation'
  );
  await page.locator('[data-mode-set=ai]').click();
  assert.equal(await page.locator('.mode-shutter.active').count(), 0);
  await expectMode(page, 'ai');
  await page.locator('[data-mode-set=science]').click();
  for (const item of index.filter((entry) => entry.meta === 'NOTE')) {
    await goto(page, item.url);
    assert.equal(
      await page
        .locator('.note-figure')
        .evaluateAll(
          (figures) => figures.flatMap((figure) => figure.getAnimations({ subtree: true })).length
        ),
      0
    );
  }
  // A static first frame may arrive before either instrument's normal metrics interval.
  const early = await quiet.newPage();
  monitor(early);
  await early.addInitScript(() => {
    performance.now = () => 40;
  });
  await goto(early, '/');
  for (const [selector, metric] of [
    ['#hero-canvas', 'sync'],
    ['#phase-canvas', 'detuning']
  ]) {
    const canvas = early.locator(selector);
    if (!(await canvas.count())) continue;
    await canvas.scrollIntoViewIfNeeded();
    await early.waitForFunction(
      ([selector, metric]) => document.querySelector(selector).dataset[metric] !== undefined,
      [selector, metric]
    );
  }
  await quiet.close();
  const plain = await browser.newContext({ javaScriptEnabled: false });
  const noJs = await plain.newPage();
  await noJs.goto(server.url);
  await noJs.locator('.no-script-nav a[href="/archives/"]').click();
  assert.ok(await noJs.locator('main h1').isVisible());
  await checkStaticFigures(noJs, index, server.url);
  await plain.close();
  assert.deepEqual([...errors], [], 'Browser/runtime failures');
  console.log('PASS reduced motion, no-JavaScript navigation, local fonts and runtime resources');
} finally {
  await browser?.close();
  await server.close();
}

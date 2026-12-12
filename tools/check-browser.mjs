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
      '.hero-copy,.cover-art,.meter,.featured-copy,.slip-print,.lettering,.article-column,.prose img,.row-title,.toc-panel,.site-header button,.article-header h1,.simple-view h1,.note-figure,.nf-diagram,.nf-values dd,.note-figure button'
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
    assert.equal(await page.locator('#phase-canvas').count(), 0);
    if (!mobile) {
      await chart.hover();
      await page.waitForFunction(() => document.querySelector('#regime').textContent === 'LOCKED');
      await page.waitForFunction(() => Number(document.querySelector('#hero-canvas').dataset.sync) > 0.995);
      assert.equal(await page.locator('main').getAttribute('data-imprint'), 'lock');
      assert.ok(await page.locator('#hero-title .fused').isVisible());
      assert.ok(
        await page.locator('.optics use').evaluateAll((rings) => {
          const bounds = rings.map((ring) => ring.getBoundingClientRect());
          return (
            bounds.length === 3 &&
            bounds.every(
              (r) => r.width > 0 && r.x === bounds[0].x && r.y === bounds[0].y && r.width === bounds[0].width
            )
          );
        }),
        'The three rings must register when the phase locks'
      );
      assert.ok(
        await chart.evaluate((el) => {
          const now = Date.now();
          return [now, now - 1000].some((t) => new Date(t).toTimeString().slice(0, 8) === el.dataset.time);
        }),
        'Locked hands should read the local time'
      );
      await chart.click();
      await page.waitForFunction(() => Number(document.querySelector('#hero-canvas').dataset.sync) < 0.99);
    }
    const print = page.locator('.slip-print');
    if (await print.count()) {
      const period = (2 * Math.PI) / Math.sqrt(1.01 ** 2 - 1);
      assert.equal(await print.innerText(), period.toFixed(2) + ' s');
      assert.equal(
        await print.locator('path').evaluate((path) => path.getAttribute('d').split('M').length - 1),
        108
      );
    }
    const geometry = () =>
      page.evaluate(() =>
        [
          '.site-header',
          '#hero-title',
          '.plate-label',
          '.cover-art',
          '#featured-heading',
          '#notes-index small',
          '.featured-copy',
          '.slip-print',
          '.archive-row',
          '.lettering',
          '.row-title',
          '.intaglio',
          '.footer .mark',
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
    assert.equal(await chart.isVisible(), false);
    const fault = page.locator('.fault');
    await page.mouse.move(2, 2);
    await page.evaluate(() => window.scrollTo(0, 0));
    await fault.locator('img').evaluate((img) => img.decode());
    await page.waitForFunction(() => {
      const plate = document.getElementById('incision');
      const [x, y] = plate.height > plate.width ? [0.6476, 0.66] : [0.76, 0.2];
      return plate.getContext('2d').getImageData(plate.width * x, plate.width * y, 1, 1).data[3] === 255;
    });
    await capture(page, device + '-ai');
    await fault.press('Enter');
    await page.waitForFunction(() => Number(document.querySelector('.fault').dataset.fractures) > 0);
    assert.equal(await page.locator('main').getAttribute('data-imprint'), 'strike');
    assert.deepEqual(await geometry(), before, 'Tear moved the page');
    if (!mobile) {
      const timecode = page.locator('.timecode');
      await timecode.waitFor({ state: 'visible' });
      const stamp = await timecode.innerText();
      await page.waitForFunction((value) => {
        const next = document.querySelector('.timecode').textContent;
        return next && next !== value;
      }, stamp);
      await timecode.waitFor({ state: 'hidden' });
      await fault.press('Enter');
      await timecode.waitFor({ state: 'visible' });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await timecode.waitFor({ state: 'hidden', timeout: 1000 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    const row = page.locator('.archive-row').first();
    const title = row.locator('.row-title');
    const text = await title.textContent();
    assert.ok(
      await row.evaluate((link) => {
        link.focus();
        return !!link.querySelector('.row-title .title-noise');
      })
    );
    assert.equal(await title.textContent(), text);
    await title.locator('.title-noise').waitFor({ state: 'detached' });
    assert.equal(await title.textContent(), text);
    const prints = page.locator('.intaglio img');
    await prints.first().scrollIntoViewIfNeeded();
    assert.equal(await prints.count(), 2);
    await prints.evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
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
      const gain = lab.locator('input').nth(1);
      assert.equal(await lab.getAttribute('data-regime'), 'slip');
      assert.ok((await slider.isEnabled()) && (await gain.isEnabled()));
      await slider.fill('1.25');
      assert.match(await lab.locator('[data-result]').innerText(), /8\.3776/);
      await gain.fill('1.25');
      assert.equal(await lab.getAttribute('data-regime'), 'critical');
      await gain.fill('1.5');
      assert.equal(await lab.getAttribute('data-regime'), 'stable');
      await slider.fill('1.75');
      assert.equal(await lab.getAttribute('data-regime'), 'slip');
      await slider.fill('0.75');
      assert.equal(await lab.getAttribute('data-regime'), 'stable');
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
  await page.locator('.fault').press('Enter');
  assert.equal(await page.locator('.fault').getAttribute('data-fractures'), null);
  assert.equal(await page.locator('.timecode').textContent(), '');
  assert.equal(await page.locator('main').getAttribute('data-imprint'), null);
  await page.locator('.archive-row').first().focus();
  assert.equal(await page.locator('.title-noise').count(), 0);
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
  // Reduced motion still renders a complete first frame.
  const early = await quiet.newPage();
  monitor(early);
  await early.addInitScript(() => {
    performance.now = () => 40;
  });
  await goto(early, '/');
  await early.waitForFunction(() => Number(document.querySelector('#hero-canvas').dataset.sync) > 0);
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

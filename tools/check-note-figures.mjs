import assert from 'node:assert/strict';

const notes = [
  ['lumina', '/notes/lumina-2-intro/'],
  ['acrospire', '/notes/acrospire-intro/'],
  ['relic', '/notes/relic-intro/']
];

async function checkLumina(figure, activate) {
  for (const [scenario, count] of [['chat', 4], ['task', 6]]) {
    await activate(figure.locator('[data-scenario="' + scenario + '"]'));
    const next = figure.locator('[data-next]');
    const story = figure.locator('[data-story]:visible');
    assert.equal(await story.getAttribute('data-story'), scenario);
    const outputs = new Set();
    for (let i = 0; i < count; i++) {
      const step = story.locator('[data-step]:visible');
      const nodes = (await step.getAttribute('data-nodes')).split(' ');
      const highlighted = await figure.locator('[data-node].is-active').evaluateAll((items) =>
        items.map((item) => item.dataset.node));
      assert.deepEqual(highlighted.sort(), nodes.sort());
      const values = await step.locator('dd').allTextContents();
      assert.equal(values.length, 2);
      assert.ok(values.every((text) => text.trim().length));
      outputs.add(values[1]);
      assert.match(await figure.locator('[data-status]').innerText(), new RegExp('^' + (i + 1) + ' / ' + count));
      if (i < count - 1) await activate(next);
    }
    assert.equal(outputs.size, count);
    assert.ok(await next.isDisabled());
    await activate(figure.locator('[data-reset]'));
    assert.ok(await figure.locator('[data-reset]').isDisabled());
    assert.match(await figure.locator('[data-status]').innerText(), /^1 \//);
  }
  await activate(figure.locator('[data-next]'));
  await activate(figure.locator('[data-next]'));
}

async function checkAcrospire(figure, activate) {
  for (const [n, cost, budget, verdict] of [
    ['14', '1.10821%', '581.28', '更新冠军'],
    ['15', '无有效成本', '0 求解 CPU 秒', '拒绝候选'],
    ['19', '1.16789%', '2,906.50', '获得接受']
  ]) {
    const button = figure.locator('[data-candidate="' + n + '"]');
    await activate(button);
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    const record = figure.locator('[data-record]:visible');
    assert.equal(await record.getAttribute('data-record'), n);
    const rows = await record.locator('dd').allTextContents();
    assert.ok(rows[0].includes(n === '15' ? '1,200' : '核验'));
    for (const [index, value] of [[1, cost], [2, budget], [3, verdict]]) assert.ok(rows[index].includes(value));
    assert.equal(await figure.locator('[data-node].is-active').count(), 2);
  }
  await activate(figure.locator('[data-candidate="15"]'));
}

async function checkRelic(figure, activate, touch) {
  await activate(figure.locator('[data-view="issues"]'));
  const impacts = new Set();
  for (const id of ['identity', 'quality', 'drift']) {
    await activate(figure.locator('[data-issue="' + id + '"]'));
    assert.equal(await figure.locator('[data-effect]:visible').getAttribute('data-effect'), id);
    const impact = figure.locator('[data-impact]:visible');
    assert.equal(await impact.getAttribute('data-impact'), id);
    impacts.add((await impact.locator('dd').allTextContents()).join(' '));
  }
  assert.equal(impacts.size, 3);
  await activate(figure.locator('[data-view="target"]'));
  for (const n of ['1', '3', '2']) {
    const pair = figure.locator('[data-diagram-pair="' + n + '"]');
    const button = figure.locator('[data-pair="' + n + '"]');
    const endpoint = n === '3' ? pair.locator('.nf-cell') : pair.locator('.nf-electrode');
    if (n === '2') {
      await activate(button);
    } else {
      await pair.evaluate((row) => row.scrollIntoView({ block: 'center' }));
      const point = await endpoint.evaluate((shape) => {
        const box = shape.getBBox();
        const center = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2);
        const { x, y } = center.matrixTransform(shape.getScreenCTM());
        const hit = document.elementFromPoint(x, y)?.closest('[data-diagram-pair]');
        return { x, y, hit: hit?.dataset.diagramPair };
      });
      assert.equal(point.hit, n);
      if (touch) await figure.page().touchscreen.tap(point.x, point.y);
      else await figure.page().mouse.click(point.x, point.y);
    }
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal(await figure.locator('[data-diagram-pair].is-active').getAttribute('data-diagram-pair'), n);
    const details = await figure.locator('[data-connection]:visible dd').allTextContents();
    assert.ok(details[0].startsWith('N' + n) && details[0].includes('E' + n));
    assert.ok(details[1].startsWith('E' + n) && details[1].includes('N' + n));
    const directions = await pair.locator('[data-direction]').evaluateAll((paths) => paths.map((path) =>
      Math.sign(path.getPointAtLength(path.getTotalLength()).x - path.getPointAtLength(0).x)));
    assert.deepEqual(directions, [-1, 1]);
  }
  await activate(figure.locator('[data-view="issues"]'));
  assert.ok(await figure.locator('[data-impact="drift"]').isVisible());
  await activate(figure.locator('[data-view="target"]'));
  assert.ok(await figure.locator('[data-connection="2"]').isVisible());
}

export async function checkNoteFigures({ page, index, device, touch, goto, capture, fits, expectMode }) {
  const activate = touch ? (button) => button.tap() : (button) => button.press('Enter');
  for (const [name, url] of notes.filter(([, route]) => index.some((item) => item.url === route))) {
    await goto(page, url);
    const figure = page.locator('[data-note-figure="' + name + '"]');
    assert.equal(await figure.count(), 1);
    for (const mode of ['science', 'ai']) {
      await page.locator('[data-mode-set="' + mode + '"]').click();
      await expectMode(page, mode);
      await page.evaluate(() => scrollTo(0, 0));
      await fits(page);
      const save = device === 'desktop' || device === 'mobile';
      if (save) await capture(page, device + '-' + name + '-' + mode + '-article');
      if (name === 'lumina') await checkLumina(figure, activate);
      if (name === 'acrospire') await checkAcrospire(figure, activate);
      if (name === 'relic') await checkRelic(figure, activate, touch);
      await fits(page);
      if (save) await capture(figure, device + '-' + name + '-' + mode + '-figure');
    }
    if (!index.find((item) => item.url === url)?.urlEn) {
      await page.locator('[data-lang-set=en]').click();
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      assert.equal(await page.locator('.prose').getAttribute('lang'), 'zh-CN');
      assert.equal(new URL(page.url()).pathname, url);
      await page.locator('[data-lang-set=zh]').click();
    }
  }
}

export async function checkStaticFigures(page, index, origin) {
  for (const [name, url] of notes.filter(([, route]) => index.some((item) => item.url === route))) {
    await page.goto(new URL(url, origin).href);
    const figure = page.locator('[data-note-figure="' + name + '"]');
    assert.equal(await figure.locator('[data-controls]:visible').count(), 0);
    assert.ok(await figure.locator('svg').first().isVisible());
    if (name === 'lumina') assert.equal(await figure.locator('[data-step]:visible').count(), 10);
    if (name === 'acrospire') assert.equal(await figure.locator('[data-record]:visible').count(), 3);
    if (name === 'relic') {
      assert.equal(await figure.locator('[data-impact]:visible').count(), 3);
      assert.equal(await figure.locator('[data-connection]:visible').count(), 3);
      assert.equal(await figure.locator('svg:visible').count(), 2);
    }
  }
}

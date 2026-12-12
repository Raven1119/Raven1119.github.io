// Run after npm run build. Both article translations use the same bilingual print.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import render from 'hexo-renderer-ejs/lib/renderer.js';
import { servePages } from './test-server.mjs';

const editions = JSON.parse(await readFile('source/_data/editions.json', 'utf8'));
const index = JSON.parse(await readFile('public/search.json', 'utf8'));
const path = 'themes/fieldnotes/layout/_partial/plate.ejs';
const sheet = { path, text: await readFile(path, 'utf8') };
const server = await servePages();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await page.goto(server.url);
  await page.addStyleTag({
    content:
      '.site-header,.featured-copy,.editions,.intaglio,.footer{display:none} .hero{margin-top:45px}'
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => +document.querySelector('#hero-canvas').dataset.sync > 0);
  await page.screenshot({ path: 'source/images/raven-field-notes.png' });
  for (const [slug, { number, mode }] of Object.entries(editions)) {
    const note = index.find((item) => item.url === '/notes/' + slug + '/');
    await page.goto(new URL(note.url, server.url).href);
    const drawing = render(sheet, { slug, size: 'print' });
    await page.addStyleTag({ content: printCSS() });
    await page.evaluate(
      ({ drawing, number, mode, note }) => {
        const type = document.querySelector('.brand .wordmark');
        const date = document.querySelector('.article-header time').textContent;
        document.documentElement.dataset.mode = mode;
        document.body.innerHTML =
          '<header><span>Independent Research Archive</span><time></time></header><div class="print-folio"><div class="serial"></div></div><footer><h1></h1><p></p></footer>';
        document.querySelector('header').prepend(type);
        document.querySelector('time').textContent = date;
        document.querySelector('.print-folio').insertAdjacentHTML('beforeend', drawing);
        document.querySelector('.serial').textContent = number;
        document.querySelector('h1').textContent = note.zh;
        document.querySelector('p').textContent = note.en;
      },
      { drawing, number, mode, note }
    );
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => {
      const title = document.querySelector('h1');
      for (let size = 60; size >= 38 && title.scrollWidth > title.clientWidth; size--)
        title.style.fontSize = size + 'px';
      if (
        title.scrollWidth > title.clientWidth ||
        document.body.scrollWidth > 1200 ||
        document.body.scrollHeight > 630
      )
        throw new Error('Print title too wide');
    });
    await page.screenshot({ path: 'source/images/' + slug + '.png' });
  }
} finally {
  await browser.close();
  await server.close();
}

function printCSS() {
  return [
    'body{width:1200px;height:630px;margin:0;padding:0 56px;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:94px 360px auto}',
    'header{display:flex;align-items:center;border-bottom:1px solid;gap:34px;font:500 16px/1 var(--mono);letter-spacing:.04em;text-transform:uppercase}',
    'header .wordmark{width:163px} time{margin-left:auto}',
    '.print-folio{display:flex;align-items:center;justify-content:space-between;position:relative}',
    '.print-folio .plate{width:837px;max-width:none}.print-folio .echo{opacity:1}',
    '.serial{font:475 170px/1 var(--sans);letter-spacing:-.074em;align-self:flex-start;margin:14px 0 0 -8px}',
    'html[data-mode="ai"] .serial{font-weight:810;letter-spacing:-.059em}',
    'html[data-mode="ai"] .plate .echo{stroke:var(--accent);stroke-width:1.85}',
    'footer{border-top:1px solid;padding-top:23px}',
    'h1{font:620 61px/1.2 var(--sans);letter-spacing:-.038em;white-space:nowrap;margin:0}',
    'p{font:450 26px/1.1 var(--sans);letter-spacing:-.015em;margin:12px 0 0;}'
  ].join('\n');
}

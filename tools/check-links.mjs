import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

const origin = 'https://raven1119.github.io';
const root = path.resolve(process.argv[2] || 'public');
const errors = new Set();
const contents = new Map();
const ids = new Map();
let checked = 0;
function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = path.join(directory, entry.name);
    return entry.isDirectory() ? files(name) : [name];
  });
}
for (const file of files(root)) contents.set(path.relative(root, file).split(path.sep).join('/'), file);
const htmlPages = [...contents.keys()].filter((name) => name.endsWith('.html'));
function check(raw, from, fragment = true) {
  if (raw == null) return;
  if (!raw.trim()) {
    errors.add(from + ' has an empty URL');
    return;
  }
  try {
    const url = new URL(raw, new URL(from, origin));
    if (['localhost', '127.0.0.1', 'example.com', 'kestrel.dev'].includes(url.hostname)) {
      errors.add(from + ' references ' + url.href);
      return;
    }
    if (url.origin !== origin) return;
    let name = decodeURIComponent(url.pathname.slice(1));
    if (!name || name.endsWith('/')) name += 'index.html';
    if (!contents.has(name) && contents.has(name + '/index.html')) name += '/index.html';
    checked++;
    if (!contents.has(name)) errors.add(from + ' → missing ' + raw);
    else if (
      fragment &&
      url.hash &&
      name.endsWith('.html') &&
      !ids.get(name)?.has(decodeURIComponent(url.hash.slice(1)))
    ) {
      errors.add(from + ' → missing anchor ' + raw);
    }
  } catch (error) {
    errors.add(from + ' → ' + raw + ' (' + error.message + ')');
  }
}

const documents = new Map();
for (const name of htmlPages) {
  const document = new JSDOM(readFileSync(contents.get(name), 'utf8')).window.document;
  documents.set(name, document);
  const anchors = [...document.querySelectorAll('[id]')].map((node) => node.id);
  ids.set(name, new Set(anchors));
  if (new Set(anchors).size !== anchors.length) errors.add(name + ' has duplicate IDs');
}
for (const [name, doc] of documents) {
  if (doc.querySelectorAll('h1').length !== 1 || !doc.querySelector('main'))
    errors.add(name + ' is missing a unique main heading');
  const canonical = new URL(name.replace(/(^|\/)index\.html$/, '$1'), origin).href;
  if (doc.querySelector('[rel=canonical]')?.href !== canonical)
    errors.add(name + ' has an incorrect canonical URL');
  for (const selector of [
    'title',
    'meta[name=description]',
    'meta[property="og:image"]',
    'meta[property="og:title"]',
    'meta[property="og:url"]',
    'meta[name="twitter:card"]',
    'link[type="application/rss+xml"]'
  ]) {
    if (!doc.querySelector(selector)) errors.add(name + ' is missing ' + selector);
  }
  for (const el of doc.querySelectorAll('[href],[src],[data-en-url],[data-href]')) {
    for (const key of ['href', 'src', 'data-en-url', 'data-href']) check(el.getAttribute(key), name);
  }
  for (const el of doc.querySelectorAll('[srcset]')) {
    for (const candidate of el.getAttribute('srcset').split(','))
      check(candidate.trim().split(/\s+/)[0], name);
  }
  check(doc.querySelector('meta[property="og:image"]')?.content, name);
  check(doc.querySelector('meta[property="og:url"]')?.content, name);
  for (const img of doc.querySelectorAll('main img'))
    if (!img.hasAttribute('alt')) errors.add(name + ' image missing alt text');
  if (doc.querySelector('.katex-error')) errors.add(name + ' has an invalid formula');
}
for (const [name, file] of contents) {
  if (!name.endsWith('.css')) continue;
  const css = readFileSync(file, 'utf8');
  for (const match of css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) check(match[2], name, false);
}
function xml(name) {
  return new JSDOM(readFileSync(path.join(root, name), 'utf8'), { contentType: 'application/xml' }).window
    .document;
}
const sitemap = xml('sitemap.xml');
const locations = [...sitemap.querySelectorAll('url > loc')].map((el) => el.textContent);
const expected = htmlPages
  .filter((name) => name !== '404.html')
  .map((name) => new URL(name.replace(/(^|\/)index\.html$/, '$1'), origin).href);
if (locations.length !== expected.length || expected.some((url) => !locations.includes(url)))
  errors.add('Sitemap coverage differs from generated public pages');
locations.forEach((url) => check(url, 'sitemap.xml'));
const feed = xml('rss.xml');
if (feed.documentElement.tagName !== 'rss') errors.add('Expected an RSS feed');
feed.querySelectorAll('channel > link,item > link').forEach((node) => check(node.textContent, 'rss.xml'));
const entries = JSON.parse(readFileSync(path.join(root, 'search.json'), 'utf8'));
entries.forEach((item) => {
  check(item.url, 'search.json');
  if (item.urlEn) check(item.urlEn, 'search.json');
});
if (!readFileSync(path.join(root, 'robots.txt'), 'utf8').includes(origin + '/sitemap.xml'))
  errors.add('Missing sitemap in robots.txt');
for (const file of [...files('tools'), ...files('scripts'), ...files('themes/fieldnotes/source/js')].filter(
  (name) => /\.[cm]?js$/.test(name)
)) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) errors.add(file + ': ' + result.stderr);
}
if (errors.size) {
  console.error([...errors].join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    'PASS — ' +
      htmlPages.length +
      ' HTML pages, ' +
      checked +
      ' internal references, ' +
      locations.length +
      ' sitemap URLs, ' +
      feed.querySelectorAll('item').length +
      ' RSS items. JavaScript syntax and metadata verified.'
  );
}

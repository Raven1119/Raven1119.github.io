(() => {
  'use strict';
  const root = document.documentElement;
  const byId = (id) => document.getElementById(id);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const menu = byId('menu-panel');
  const toggle = byId('menu-toggle');
  const dialog = byId('command-overlay');
  const input = byId('command-input');
  const list = byId('command-list');
  const about = byId('about-overlay');
  const pageTitle = document.title;
  const titleEn = document.querySelector('title').dataset.titleEn;
  const strings = [...document.querySelectorAll('[data-en]')].map((node) => [node, node.textContent]);
  const links = [...document.querySelectorAll('[data-en-url]')].map((node) => [
    node,
    node.getAttribute('href')
  ]);
  const english = () => root.lang === 'en';
  function save(key, value) {
    try {
      localStorage.setItem('raven-' + key, value);
    } catch {}
  }
  function localize() {
    document.querySelectorAll('.title-noise').forEach((node) => node.remove());
    const en = english();
    document.title = en ? titleEn : pageTitle;
    for (const [node, zh] of strings) node.textContent = en ? node.dataset.en : zh;
    for (const [node, zh] of links) node.setAttribute('href', en ? node.dataset.enUrl : zh);
    document.querySelectorAll('[data-lang-set]').forEach((button) => {
      button.setAttribute('aria-pressed', (button.dataset.langSet === 'en') === en);
    });
    input.placeholder = en ? 'Type a command or search research…' : '搜索文章、项目或命令…';
  }
  function setLanguage(lang) {
    save('lang', lang);
    const target = document.querySelector('[data-lang-set="' + lang + '"]').dataset.href;
    if (target) {
      location.assign(target);
      return;
    }
    root.lang = lang === 'en' ? 'en' : 'zh-CN';
    localize();
  }
  function applyMode(mode) {
    document.querySelectorAll('.title-noise').forEach((node) => node.remove());
    root.dataset.mode = mode;
    document.querySelector('meta[name="theme-color"]').content = mode === 'ai' ? '#050505' : '#f8f9fb';
    document
      .querySelectorAll('[data-mode-set]')
      .forEach((button) => button.setAttribute('aria-pressed', button.dataset.modeSet === mode));
    document.dispatchEvent(new Event('modechange'));
  }
  let shutterTimer;
  function setMode(mode) {
    if (mode === root.dataset.mode) return;
    clearTimeout(shutterTimer);
    const shutter = byId('mode-shutter');
    shutter.classList.remove('active');
    document.querySelectorAll('.scramble').forEach((node) => {
      clearTimeout(masks.get(node));
      masks.delete(node);
      node.removeAttribute('data-mask');
      node.classList.remove('scramble');
    });
    save('mode', mode);
    applyMode(mode);
    if (mode === 'ai' && !motion.matches) {
      shutter.classList.add('active');
      shutterTimer = setTimeout(() => shutter.classList.remove('active'), 190);
    }
  }
  // Paint a short, width-independent mask over eligible monospaced labels only.
  const selector =
    '.cipher, .protocol button, .lang-control button, #menu-toggle, #command-open, .command-index';
  const masks = new WeakMap();
  function scramble(event) {
    if (root.dataset.mode !== 'ai' || motion.matches || byId('mode-shutter').classList.contains('active'))
      return;
    const node =
      event.target.closest(selector) ||
      event.target.closest('a,button,.command-item')?.querySelector('.cipher,.command-index');
    if (!node || masks.has(node) || /[㐀-鿿]/.test(node.textContent)) return;
    const text = node.textContent;
    let step = 0;
    const tick = () => {
      if (++step > 3 || motion.matches || root.dataset.mode !== 'ai') {
        node.classList.remove('scramble');
        node.removeAttribute('data-mask');
        masks.delete(node);
        return;
      }
      node.dataset.mask = text.replace(/[A-Za-z0-9]/g, (ch, i) =>
        (i + step) % 3 ? '#<>^/|~*%{}'[(i * 7 + step) % 11] : ch
      );
      node.classList.add('scramble');
      masks.set(node, setTimeout(tick, 32));
    };
    tick();
  }
  document.addEventListener('pointerover', scramble);
  document.addEventListener('focusin', scramble);
  // Use actual glyph positions so proportional Latin and wrapped Chinese lines never reflow.
  function scrambleTitle(event) {
    if (root.dataset.mode !== 'ai' || motion.matches || byId('mode-shutter').classList.contains('active'))
      return;
    const item = event.target.closest('.archive-row, .featured-copy, .article-header h1');
    if (!item || item.contains(event.relatedTarget)) return;
    const title = item.querySelector('.row-title, #featured-heading') || item;
    if (title.querySelector('.title-noise')) return;
    const text = (title.querySelector('[data-en]') || title).firstChild;
    if (!text || text.nodeType !== Node.TEXT_NODE) return;
    const box = title.getBoundingClientRect();
    const range = document.createRange();
    const cells = [];
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text.data[i])) continue;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const { x, y, width, height } = range.getBoundingClientRect();
      if (width > 1) cells.push([x - box.x, y - box.y, width, height]);
    }
    const mask = document.createElement('canvas');
    mask.className = 'title-noise';
    mask.setAttribute('aria-hidden', 'true');
    const d = Math.min(2, devicePixelRatio);
    mask.width = Math.ceil(box.width * d);
    mask.height = Math.ceil(box.height * d);
    const c = mask.getContext('2d');
    c.scale(d, d);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const style = getComputedStyle(title);
    c.font = '600 ' + style.fontSize + ' ' + style.getPropertyValue('--mono');
    const glyphs = '{}!%#≠/01<>+?';
    title.append(mask);
    let frame = 0;
    function paint() {
      if (frame >= 5 || motion.matches || !mask.isConnected || root.dataset.mode !== 'ai') {
        mask.remove();
        return;
      }
      c.clearRect(0, 0, box.width, box.height);
      cells.forEach(([x, y, w, h], i) => {
        if ((i * 17 + frame * 9) % 13 >= 9 - frame * 2) return;
        c.fillStyle = '#050505';
        c.fillRect(x, y, w, h);
        c.fillStyle = (i + frame) % 5 === 0 ? '#ff2434' : '#fff';
        c.fillText(glyphs[(i * 7 + frame * 3) % glyphs.length], x + w / 2, y + h / 2, w * 0.92);
        if ((i + frame) % 4 === 0) c.fillRect(x - w * 0.32, y + h * 0.62, w * 1.5, 1.5);
      });
      frame++;
      setTimeout(paint, 38);
    }
    paint();
  }
  document.addEventListener('pointerover', scrambleTitle);
  document.addEventListener('focusin', scrambleTitle);
  let menuTimer;
  function closeMenu(restore = false) {
    if (menu.hidden) return;
    toggle.setAttribute('aria-expanded', 'false');
    menu.classList.remove('open');
    menu.inert = true;
    if (restore) toggle.focus();
    clearTimeout(menuTimer);
    menuTimer = setTimeout(
      () => {
        menu.hidden = true;
      },
      motion.matches || root.dataset.mode === 'ai' ? 0 : 240
    );
  }
  toggle.addEventListener('click', () => {
    if (toggle.getAttribute('aria-expanded') === 'true') return closeMenu(true);
    clearTimeout(menuTimer);
    menu.hidden = menu.inert = false;
    toggle.setAttribute('aria-expanded', 'true');
    void menu.offsetWidth;
    menu.classList.add('open');
  });
  document.addEventListener('click', (event) => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    const mode = event.target.closest('[data-mode-set]');
    const lang = event.target.closest('[data-lang-set]');
    if (event.target.closest('[data-about]') && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      closeMenu(true);
      about.showModal();
    }
    if (mode) setMode(mode.dataset.modeSet);
    if (lang) setLanguage(lang.dataset.langSet);
  });
  document.addEventListener('focusin', (event) => {
    if (!menu.contains(event.target) && event.target !== toggle && menu.classList.contains('open'))
      closeMenu();
  });

  about.querySelector('[data-close]').addEventListener('click', () => about.close());
  about.addEventListener('click', (event) => {
    const b = about.getBoundingClientRect();
    if (
      event.clientX < b.left ||
      event.clientX > b.right ||
      event.clientY < b.top ||
      event.clientY > b.bottom
    )
      about.close();
  });

  let index,
    loading,
    loadError = false,
    selected = 0,
    filtered = [],
    opener;
  const navigation = [...menu.querySelectorAll('a')].map((link) => ({
    zh: link.dataset.navZh || 'GitHub',
    en: link.dataset.navEn || 'GitHub',
    url: link.getAttribute('href'),
    run: link.hasAttribute('data-about') ? () => about.showModal() : undefined,
    meta: 'ROUTE'
  }));
  const controls = [
    {
      zh: 'SCIENCE · 浅色',
      en: 'SCIENCE protocol',
      search: 'light 科学',
      meta: 'MODE',
      run: () => setMode('science')
    },
    { zh: 'AI · 深色', en: 'AI protocol', search: 'dark 人工智能', meta: 'MODE', run: () => setMode('ai') },
    {
      zh: '切换至中文',
      en: 'Switch to Chinese',
      search: 'zh 中文',
      meta: 'LANG',
      run: () => setLanguage('zh')
    },
    {
      zh: 'Switch to English',
      en: 'Switch to English',
      search: 'en 英文',
      meta: 'LANG',
      run: () => setLanguage('en')
    }
  ];
  function render() {
    const q = input.value.trim().toLowerCase();
    filtered = [...(index || []), ...navigation, ...controls].filter((item) =>
      [item.zh, item.en, item.search, item.meta].join(' ').toLowerCase().includes(q)
    );
    selected = Math.max(0, Math.min(selected, filtered.length - 1));
    list.replaceChildren();
    filtered.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'command-item' + (i === selected ? ' selected' : '');
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', i === selected);
      row.id = 'command-option-' + i;
      row.dataset.index = i;
      for (const [tag, label, cls] of [
        ['span', String(i + 1).padStart(2, '0'), 'command-index'],
        ['span', (english() && item.en) || item.zh, ''],
        ['small', item.meta, '']
      ]) {
        const child = document.createElement(tag);
        child.textContent = label;
        child.className = cls;
        row.append(child);
      }
      list.append(row);
    });
    input.removeAttribute('aria-activedescendant');
    if (filtered.length) {
      const active = list.children[selected];
      input.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    } else {
      const message = document.createElement('div');
      message.className = 'command-empty';
      message.textContent = loadError
        ? english()
          ? 'Search index unavailable.'
          : '搜索索引暂时无法加载。'
        : english()
          ? 'No matching commands.'
          : '没有匹配的命令。';
      list.append(message);
    }
  }
  async function loadIndex() {
    if (index || loading) return;
    loading = true;
    try {
      const response = await fetch(document.body.dataset.index);
      if (!response.ok) throw new Error(String(response.status));
      index = await response.json();
      loadError = false;
    } catch {
      loadError = true;
    } finally {
      loading = false;
      if (dialog.open) render();
    }
  }
  function openDialog() {
    if (dialog.open) return;
    if (about.open) about.close();
    opener = menu.contains(document.activeElement) ? toggle : document.activeElement;
    closeMenu();
    dialog.showModal();
    input.value = '';
    selected = 0;
    render();
    input.focus();
    loadIndex();
  }
  function run(i) {
    const item = filtered[i];
    if (!item) return;
    dialog.close();
    if (item.run) item.run();
    else location.assign((english() && item.urlEn) || item.url);
  }
  byId('command-open').addEventListener('click', openDialog);
  menu.querySelector('[data-command-open]').addEventListener('click', openDialog);
  input.addEventListener('input', () => {
    selected = 0;
    render();
  });
  list.addEventListener('click', (event) => {
    const row = event.target.closest('[data-index]');
    if (row && list.contains(row)) run(Number(row.dataset.index));
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const editing = event.target.matches('input, textarea, [contenteditable="true"]');
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      dialog.open ? dialog.close() : openDialog();
      return;
    }
    if (!dialog.open) {
      if (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        openDialog();
      }
      if (event.key === 'Escape') closeMenu(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      selected += event.key === 'ArrowDown' ? 1 : -1;
      render();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(selected);
    }
  });
  const progress = byId('reading-progress');
  if (progress) {
    const update = () => {
      const range = document.documentElement.scrollHeight - innerHeight;
      progress.style.transform =
        'scaleX(' + (range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 1) + ')';
    };
    addEventListener('scroll', update, { passive: true });
    update();
    new ResizeObserver(update).observe(document.body);
  }
  const toc = document.querySelector('.toc-panel');
  if (toc) {
    const small = matchMedia('(max-width: 1100px)');
    const placeToc = () => {
      toc.open = !small.matches;
    };
    placeToc();
    small.addEventListener('change', placeToc);
  }
  addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    closeMenu();
    try {
      applyMode(localStorage.getItem('raven-mode') === 'ai' ? 'ai' : 'science');
      root.lang = root.dataset.readingLang || (localStorage.getItem('raven-lang') === 'en' ? 'en' : 'zh-CN');
      localize();
    } catch {}
  });
  if (root.dataset.readingLang) save('lang', english() ? 'en' : 'zh');
  localize();
  applyMode(root.dataset.mode);
})();

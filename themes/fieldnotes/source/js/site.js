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
    const en = english();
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
    root.dataset.mode = mode;
    document.querySelector('meta[name="theme-color"]').content = mode === 'ai' ? '#050505' : '#F4F4F0';
    document
      .querySelectorAll('[data-mode-set]')
      .forEach((button) => button.setAttribute('aria-pressed', button.dataset.modeSet === mode));
    const canvas = byId('hero-canvas');
    if (canvas)
      canvas.setAttribute(
        'aria-label',
        mode === 'ai'
          ? '十二面体点云。点击、划动或按回车观察截面。Click, swipe or press Enter to section the point cloud.'
          : '十四路模拟信号。移入或按回车以同步，点击扰动。Hover or press Enter to lock. Click to detune.'
      );
    document.dispatchEvent(new Event('modechange'));
  }
  let timers = [];
  let pendingMode;
  function setMode(mode) {
    if (mode === (pendingMode || root.dataset.mode)) return;
    timers.forEach(clearTimeout);
    const shutter = byId('mode-shutter');
    shutter.className = 'mode-shutter';
    save('mode', mode);
    if (motion.matches || mode === root.dataset.mode) {
      pendingMode = null;
      applyMode(mode);
      return;
    }
    pendingMode = mode;
    shutter.querySelector('span').textContent =
      mode === 'ai' ? 'EXECUTION / AI / BURN PROTOCOL' : 'EXPOSURE / SCIENCE / 5600 K';
    const duration = mode === 'ai' ? 280 : 420;
    void shutter.offsetWidth;
    shutter.classList.add('to-' + mode, 'active');
    timers = [
      setTimeout(() => applyMode(mode), duration * 0.44),
      setTimeout(() => {
        shutter.className = 'mode-shutter';
        pendingMode = null;
      }, duration)
    ];
  }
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
    if (mode) setMode(mode.dataset.modeSet);
    if (lang) setLanguage(lang.dataset.langSet);
  });
  document.addEventListener('focusin', (event) => {
    if (!menu.contains(event.target) && event.target !== toggle && menu.classList.contains('open'))
      closeMenu();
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
  document.querySelector('[data-copy]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = '[ COPIED ]';
    } catch {
      button.textContent = english() ? 'Select the email to copy' : '可选中邮箱地址复制';
    }
    setTimeout(() => {
      button.textContent = '[ COPY ]';
    }, 1800);
  });
  const progress = byId('reading-progress');
  if (progress) {
    const update = () => {
      const range = document.documentElement.scrollHeight - innerHeight;
      progress.style.transform =
        'scaleX(' + (range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 1) + ')';
    };
    addEventListener('scroll', update, { passive: true });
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
  localize();
  applyMode(root.dataset.mode);
})();

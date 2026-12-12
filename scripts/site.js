'use strict';

// Keep archive grouping and the rendered local date on the same calendar.
if (hexo.config.timezone) process.env.TZ = hexo.config.timezone;
const markedKatex = require('marked-katex-extension');
const { escapeHTML, url_for } = require('hexo-util');

hexo.extend.filter.register('marked:extensions', (extensions) => {
  extensions.push(...markedKatex({ nonStandard: true, throwOnError: true }).extensions);
});

hexo.extend.helper.register('tr', (zh, en) => {
  const value = escapeHTML(String(zh ?? ''));
  if (!en || zh === en) return value;
  return '<span data-en="' + escapeHTML(String(en)) + '">' + value + '</span>';
});

const topics = {
  项目手记: 'Dissections',
  算法搜索: 'Algorithm search',
  组合优化: 'Combinatorial optimization',
  智能体: 'Agents',
  长期记忆: 'Long-term memory',
  界面材料: 'Interface materials',
  神经接口: 'Neural interfaces',
  相位动力学: 'Phase dynamics',
  非线性系统: 'Nonlinear systems',
  锁相: 'Phase locking',
  理论分析: 'Analysis',
  研究手记: 'Essays',
  关于: 'About',
  分类与标签: 'Subjects',
  标签: 'Tags',
  项目: 'Dissections',
  页面未找到: 'Page not found'
};
hexo.extend.helper.register('topic_en', (name) => topics[name]);

hexo.extend.helper.register('note_english', function (post) {
  return this.site.pages.findOne({ translation_of: post.slug });
});

hexo.extend.helper.register('periods', function () {
  const months = new Set(this.site.posts.sort('-date').map((post) => post.date.format('YYYY/MM')));
  return Array.from(months);
});

hexo.extend.generator.register('field-notes', function (locals) {
  const projects = locals.data.projects || [];
  const entries = [];
  const pages = [];
  for (const project of projects) {
    const path = 'projects/' + project.slug + '/';
    pages.push({
      path: path + 'index.html',
      layout: 'project',
      data: {
        title: project.name,
        summary: project.description,
        project
      }
    });
    entries.push({
      zh: project.name,
      meta: 'PROJECT',
      search: [project.field, project.description, project.description_en].join(' '),
      url: '/' + path
    });
  }
  for (const post of locals.posts.sort('-date').toArray()) {
    const translated = locals.pages.findOne({ translation_of: post.slug });
    entries.push({
      zh: post.title,
      en: translated?.title || post.title_en,
      meta: 'NOTE',
      search: [
        post.summary,
        translated?.summary,
        ...post.categories.map((item) => item.name),
        ...post.tags.map((item) => item.name)
      ].join(' '),
      url: url_for.call(this, post.path),
      urlEn: translated && url_for.call(this, translated.path)
    });
  }
  for (const [collection, meta] of [
    [locals.categories, 'CATEGORY'],
    [locals.tags, 'TAG']
  ]) {
    collection.forEach((item) =>
      entries.push({ zh: item.name, en: topics[item.name], meta, url: '/' + item.path })
    );
  }
  // Archive and feed plugins skip their routes when the author has no published posts.
  if (!locals.posts.length) {
    pages.push({
      path: 'archives/index.html',
      layout: 'archive',
      data: { archive: true, posts: locals.posts }
    });
    const url = escapeHTML(this.config.url + '/');
    pages.push({
      path: 'rss.xml',
      data:
        '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>' +
        escapeHTML(this.config.title) +
        '</title><link>' +
        url +
        '</link><description>' +
        escapeHTML(this.config.description) +
        '</description></channel></rss>'
    });
  }
  pages.push({ path: 'search.json', data: JSON.stringify(entries) });
  return pages;
});

hexo.extend.filter.register('after_generate', function () {
  const origin = this.config.url + '/';
  const published = new Set(this.locals.get('posts').map((post) => post.slug));
  this.locals.get('pages').forEach((page) => {
    if (page.translation_of && !published.has(page.translation_of)) this.route.remove(page.path);
  });
  const pages = this.route
    .list()
    .filter((path) => path.endsWith('.html') && path !== '404.html')
    .sort();
  const entries = pages.map((path) => {
    const url = new URL(path.replace(/(^|\/)index\.html$/, '$1'), origin);
    return '  <url><loc>' + url.href.replaceAll('&', '&amp;') + '</loc></url>';
  });
  this.route.set(
    'sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      entries.join('\n') +
      '\n</urlset>\n'
  );
  this.route.set('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + 'sitemap.xml\n');
});

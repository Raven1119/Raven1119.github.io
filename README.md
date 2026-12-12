# Raven / 独立研究档案

Raven 的材料研究、科研智能体与项目开发记录。正式站点为 [raven1119.github.io](https://raven1119.github.io/)。

网站沿用 Hexo 7、Markdown 与 EJS。构建生成可独立访问的 HTML、RSS 和 Sitemap。SCIENCE 与 AI 两种界面使用同一套模板。字体、数学排版资源、信号图与搜索索引都随站点发布。

## 本地预览

CI 使用 Node.js 24。锁文件支持 Node.js 20.19 及以上版本。

```sh
npm ci
npm run dev
```

## 编辑内容

| 内容 | 文件 |
| --- | --- |
| 站点代号与联系方式 | `source/_data/profile.yml` |
| 项目简介、详情、顺序与仓库链接 | `source/_data/projects.yml` |
| 手记 | `source/_posts/*.md` |
| 站点名称、域名、时区和归档分页 | `_config.yml` |
| 菜单 | `themes/fieldnotes/_config.yml` |
| 页面、阅读样式与 Canvas 交互 | `themes/fieldnotes/layout/`、`themes/fieldnotes/source/` |

每个项目使用一个稳定且唯一的 `slug` 生成 `/projects/<slug>/`。文章沿用 `/notes/<slug>/`。更改标题时可以保留文件名，已分享的文章地址会继续可用。

### 写手记

```sh
npm run new -- "第一篇研究手记"
```

编辑生成文件的 `title`、`date`、`categories`、`tags` 和 `summary`。正文支持分级标题、带语言名的代码围栏、表格、行内公式 `$...$` 和独立成行的 `$$` 公式块。目录和代码高亮在构建时生成。可以将图片放入与 Markdown 文件同名的目录，在正文写 `![说明](图片名.png)`。把 `featured: true` 加在一篇文章的头部即可设置首页推荐，默认显示最新手记。

用 `npx hexo new draft "标题"` 创建草稿。`npm run dev -- --draft` 可以预览草稿，用 `npx hexo publish "标题"` 将它转为正式文章。

首页两种模式共用圆面构图。SCIENCE 的 14 路正弦信号在临界阻尼下同步，14 根指针随相位误差收敛为当地时间。首屏和空闲时的整分钟会短暂自动锁相。AI 的四段刻度以不同的速度和方向运动，移入圆面冻结，点击或按回车倒放 3.2 秒。封面内近期的指针坐标只在当前页面内存中短暂保留，离开首屏或切换主题时清除。减弱动画模式跳过开场和倒放。交互逻辑在 `themes/fieldnotes/source/js/instruments.js`。锁相文章用 `themes/fieldnotes/source/js/phase.js` 独立求解常失谐模型，越过临界点时两个滑块仍可连续调节。锁相文章的中英文文件均须保留 `lab: true` 和 `<!-- note-figure:phase -->`。文章边注使用 `margin` 和 `margin_label`。

三篇项目手记在正文中用 `<!-- note-figure:lumina -->` 这样的标记嵌入交互图。标记名对应 `themes/fieldnotes/layout/_partial/figures/` 下的 `lumina.ejs`、`acrospire.ejs` 和 `relic.ejs`。构建时模板会插入完整的静态图文，浏览器脚本负责切换展示状态。

运行 `node tools/render-plates.mjs` 可用 Playwright Chromium 重新生成 AI 封面 `source/images/fault.webp`。SCIENCE 字标的切缝宽度跟随最大相位误差，银色弧面与指针共用收敛系数。AI 字标与红盘共用一条切线，调整桌面或手机端的角度时，需同步修改 `fieldnotes.css` 的字标裁切和 `instruments.js` 的网点绘制。锁相和撕裂事件用首页的 `data-imprint` 连接字标、编号与分隔线。

顶栏、菜单、About 与页脚共用 `themes/fieldnotes/layout/_partial/mark.ejs` 的几何标记。首屏底纹和索引下方的两幅版画见[素材记录](docs/prints.md)。

索引、文章扉页和分享封面共用 `themes/fieldnotes/layout/_partial/plate.ejs` 的几何路径，按尺寸选择线条密度。新增版画时，在 `source/_data/editions.json` 用文章 slug 登记固定版号和封面模式。未登记的文章使用通用封面。修改插图或中英文标题后，依次执行 `npm run build`、`node tools/render-covers.mjs` 和 `npm run build`，更新并检查中英文共用的 1200 × 630 分享图。

首页的 44.32 秒版画由 `themes/fieldnotes/layout/_partial/slip.ejs` 根据锁相文章的方程生成。一周等分为 108 个相位间隔，各道斜线的横坐标对应通过该相位的时间。索引中已有的四个题签由 `_partial/lettering.ejs` 绘制，在 `editions.json` 里用 `label` 和 `subtitle_en` 关联。新手记默认直接使用原题，无需绘制字形。

### 英文版本

翻译为可选的 Markdown 页面，放在 `source/en/notes/<slug>/index.md`，头部使用 `layout: translation`、`translation_of: <原文 slug>`、`title` 和 `summary`。发布后，文章页的 ZH / EN 按钮连接两个独立地址。只有原文的手记保留原文内容。下架原文也会从发布产物中移除对应的译文。

## 本地验收

```sh
npm run clean
npm run build
npm run check
npx playwright-core install chromium --only-shell
npm run test:content
npm run test:browser
```

`check` 检查全部 HTML、锚点、站内资源、搜索条目、XML 和脚本语法。`test:content` 在临时目录中通过真实的新建文章与构建流程验证资源路径、分页、长内容及空归档。`test:browser` 启动静态服务器，在四种视口测试实际页面与交互。Linux 首次安装浏览器可加 `--with-deps`。使用已安装的 Chrome 时可设置 `RAVEN_BROWSER_CHANNEL=chrome`，设置 `RAVEN_SCREENSHOTS` 可以保存验收截图。

## 发布

`main` 上的推送触发 `.github/workflows/pages.yml`。构建任务安装锁定依赖、生成 `public/` 并执行静态检查和浏览器测试，部署任务将同一份通过检查的产物发布到 GitHub Pages。仓库的 Pages 发布来源为 **GitHub Actions**。构建产物由工作流上传，日常编辑只需提交源码。运行记录见 [Pages 工作流](https://github.com/Raven1119/Raven1119.github.io/actions/workflows/pages.yml)。

[验收记录](docs/VALIDATION.md) · [第三方许可说明](licenses/PACKAGE_SCOPE.md)

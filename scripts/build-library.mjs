import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import { parse as parseYaml } from 'yaml';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = path.join(projectDir, 'content', 'posts');
const collator = new Intl.Collator('zh-CN', { numeric: true });
const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
const encodePath = (value) => value.split('/').map(encodeURIComponent).join('/');
const diskPath = (base, relative) => path.join(base, ...relative.split('/'));
const rootFrom = (from) => path.posix.relative(from, '.') + '/';

const symbols = {
  lamp: '<path d="M5 13 8 4h8l3 9H5ZM12 13v7m-4 0h8m1-7v4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  book: '<path d="M3 5c3-1 6-.6 9 1.3C15 4.4 18 4 21 5v14c-3-1-6-.7-9 1.3C9 18.3 6 18 3 19V5Zm9 1.3v14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name]}</svg>`;

async function collectFiles(dir, prefix = '') {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => collator.compare(a.name, b.name))) {
    if (entry.name.startsWith('.')) continue;
    const relative = prefix + entry.name;
    if (entry.isDirectory()) files.push(...(await collectFiles(path.join(dir, entry.name), relative + '/')));
    if (entry.isFile()) files.push(relative);
  }
  return files;
}

function rewriteUrl(url, env) {
  if (!url || /^(?:[a-z][a-z\d+.-]*:|\/\/|#|\?)/i.test(url)) return url;
  if (url.startsWith('/')) return rootFrom(env.outPath) + url.slice(1);
  const [, pathname, suffix] = url.match(/^([^?#]*)([\s\S]*)$/);
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return url;
  }
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(env.source), decoded));
  if (target === '..' || target.startsWith('../')) return url;
  const isArticle = /\.md$/i.test(target);
  const destination = isArticle ? 'library/' + target.replace(/\.md$/i, '') : '_assets/posts/' + target;
  const relative = path.posix.relative(env.outPath, destination);
  return (encodePath(relative) || '.') + (isArticle ? '/' : '') + suffix;
}

const md = new MarkdownIt({ html: false, linkify: true, typographer: false });
for (const [rule, attribute] of [
  ['image', 'src'],
  ['link_open', 'href'],
]) {
  const original =
    md.renderer.rules[rule] ??
    ((tokens, index, options, env, self) => self.renderToken(tokens, index, options));
  md.renderer.rules[rule] = (tokens, index, options, env, self) => {
    const token = tokens[index];
    const value = token.attrGet(attribute);
    if (value) token.attrSet(attribute, rewriteUrl(value, env));
    if (rule === 'image') {
      token.attrSet('loading', 'lazy');
      token.attrSet('decoding', 'async');
    }
    return original(tokens, index, options, env, self);
  };
}

function inlineText(token) {
  return (token?.children ?? [])
    .map((part) => {
      if (part.type === 'image') return part.content;
      if (['text', 'code_inline'].includes(part.type)) return part.content;
      return part.type === 'softbreak' ? ' ' : '';
    })
    .join('')
    .trim();
}

async function readArticle(source) {
  const raw = (await readFile(diskPath(contentDir, source), 'utf8'))
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
  const header = raw.match(/^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m);
  const hasHeader = header?.index === 0;
  let meta;
  try {
    meta = hasHeader ? (parseYaml(header[1]) ?? {}) : {};
  } catch (error) {
    throw new Error(`无法解析 ${source} 的文章头信息: ${error.message}`);
  }
  const outPath = 'library/' + source.replace(/\.md$/i, '');
  const env = { source, outPath };
  const tokens = md.parse(hasHeader ? raw.slice(header[0].length) : raw, env);
  const firstHeading =
    tokens[0]?.type === 'heading_open' && tokens[0].tag === 'h1' ? inlineText(tokens[1]) : '';
  const title = String(meta.title || firstHeading || path.posix.basename(source).replace(/\.md$/i, ''));
  if (firstHeading && firstHeading === title) tokens.splice(0, 3);
  const firstPara = tokens.findIndex((token) => token.type === 'paragraph_open');
  const description = String(
    meta.description || (firstPara >= 0 ? inlineText(tokens[firstPara + 1]).slice(0, 100) : ''),
  );
  const category = path.posix.dirname(source) === '.' ? '' : path.posix.dirname(source);
  const headings = [];
  const ids = new Set();
  for (const [idx, token] of tokens.entries()) {
    if (token.type !== 'heading_open') continue;
    const text = inlineText(tokens[idx + 1]);
    const slug =
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .trim()
        .replace(/\s+/g, '-') || 'section';
    let id = slug;
    for (let n = 2; ids.has(id); n++) id = slug + '-' + n;
    ids.add(id);
    token.attrSet('id', id);
    if (['h2', 'h3'].includes(token.tag)) headings.push({ id, text, level: token.tag });
  }
  const plain = tokens
    .filter((t) => t.type === 'inline')
    .map(inlineText)
    .join(' ');
  const words = plain.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}]+/gu) || [];
  const date = String(meta.date || '').match(/^\d{4}-\d\d-\d\d/)?.[0] || '';
  return {
    title,
    description,
    category,
    date,
    minutes: Math.max(1, Math.ceil(words.length / 300)),
    url: encodePath(outPath) + '/',
    outPath,
    headings,
    html: md.renderer.render(tokens, md.options, env),
  };
}

const shell = ({ title, description, root, body }) => `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark light"><title>${escape(title)} · 浮光岛</title><meta name="description" content="${escape(description)}"><link rel="icon" href="${root}assets/lighthouse.svg" type="image/svg+xml"><link rel="stylesheet" href="${root}_assets/library.css"><script src="${root}_assets/library.js" defer></script></head>
<body><a class="skip" href="#main">跳转至内容</a><header class="mast"><div class="mast-inner"><a class="brand" href="${root}" aria-label="浮光岛，返回小岛"><img class="brand-mark" src="${root}assets/lighthouse.svg" alt="" width="41" height="41"><span>浮光岛<small>ISLE JOURNAL</small></span></a><nav aria-label="网站导航"><a href="${root}">岛屿地图</a><a class="current" href="${root}library/">图书馆</a></nav><button class="lamp" type="button" data-lamp aria-pressed="false" title="打开阅读灯" aria-label="打开阅读灯">${icon('lamp')}</button></div></header>
${body}<footer><span>浮光岛 <i>/</i> ISLE JOURNAL</span><a href="${root}">${icon('back')} 回到小岛</a></footer></body></html>`;

const categoryName = (category) => (category ? category.split('/').join(' / ') : '未分类');
const dateHtml = (date) => (date ? `<time datetime="${date}">${date.replaceAll('-', '.')}</time>` : '');

function libraryPage(posts, categories) {
  const filters = [{ value: '*', name: '全部文章', count: posts.length }, ...categories];
  const rows = posts
    .map(
      (post) =>
        `<a class="entry" href="../${post.url}" data-entry data-category="${escape(post.category)}" data-search="${escape([post.title, post.description, post.category].join(' '))}"><div class="entry-content"><div class="entry-meta"><span>${escape(categoryName(post.category))}</span>${dateHtml(post.date)}</div><h2>${escape(post.title)}</h2>${post.description ? `<p>${escape(post.description)}</p>` : ''}</div><span class="entry-arrow">${icon('arrow')}</span></a>`,
    )
    .join('');
  return shell({
    title: '岛屿图书馆',
    description: '浮光岛上的设计手记、岛居日常与灵感收藏。',
    root: '../',
    body: `<main id="main"><section class="lib-hero"><div class="hero-inner"><a class="back" href="../">${icon('back')} 返回小岛</a><p class="eyebrow"><span></span> THE ISLAND LIBRARY</p><h1>岛屿图书馆</h1><p class="intro">在这里，翻阅设计手记、岛居日常和沿途拾来的灵感。</p></div></section>
<div class="archive"><aside class="shelves" aria-label="文章分类"><h2>${icon('book')} 书架分类</h2><div class="filters">${filters.map((f) => `<button type="button" data-filter="${escape(f.value)}" aria-pressed="${f.value === '*'}" class="${f.value.includes('/') ? 'sub' : ''}">${escape(f.name)}<span>${f.count}</span></button>`).join('')}</div></aside><section class="collection" aria-label="文章列表"><div class="collection-bar"><h2>馆藏文章 <small aria-live="polite" data-total>${posts.length}</small></h2><label class="search">${icon('search')}<input type="search" placeholder="搜索文章" aria-label="搜索文章"></label></div><div>${rows}</div><p class="empty" data-empty ${posts.length ? 'hidden' : ''}>还没有找到文章。</p></section></div></main>`,
  });
}

function articlePage(post) {
  const root = rootFrom(post.outPath);
  const categories = post.category.split('/').filter(Boolean);
  const crumbs = categories
    .map(
      (_, idx) =>
        `<span aria-hidden="true">/</span><a href="${root}library/?category=${encodeURIComponent(categories.slice(0, idx + 1).join('/'))}">${escape(categories[idx])}</a>`,
    )
    .join('');
  const toc = post.headings.length
    ? `<aside class="toc"><p>文章目录</p>${post.headings.map((h) => `<a class="${h.level}" href="#${encodeURIComponent(h.id)}">${escape(h.text)}</a>`).join('')}</aside>`
    : '';
  return shell({
    title: post.title,
    description: post.description,
    root,
    body: `<main id="main" class="reader"><nav class="crumb" aria-label="面包屑"><a href="${root}library/">图书馆</a>${crumbs}</nav><header class="article-header"><p class="eyebrow"><span></span> ISLAND JOURNAL</p><h1>${escape(post.title)}</h1>${post.description ? `<p class="lead">${escape(post.description)}</p>` : ''}<div class="byline">${dateHtml(post.date)}<span>约 ${post.minutes} 分钟阅读</span></div></header><div class="reading-grid"><article class="prose">${post.html}<a class="back end-link" href="${root}library/">${icon('back')} 返回图书馆</a></article>${toc}</div></main>
<dialog class="lightbox" aria-label="图片灯箱" data-lightbox><div class="lightbox-inner"><button class="box-btn box-close" type="button" aria-label="关闭灯箱" data-close>${icon('close')}</button><button class="box-btn box-prev" type="button" aria-label="上一张图片" data-prev>${icon('back')}</button><figure><img data-full alt=""><figcaption data-caption></figcaption></figure><button class="box-btn box-next" type="button" aria-label="下一张图片" data-next>${icon('arrow')}</button></div></dialog>`,
  });
}

export async function buildLibrary(outDir) {
  const files = await collectFiles(contentDir);
  const posts = [];
  await mkdir(path.join(outDir, '_assets'), { recursive: true });
  await mkdir(path.join(outDir, 'library'), { recursive: true });
  for (const name of ['library.css', 'library.js']) {
    await copyFile(path.join(projectDir, 'public', name), path.join(outDir, '_assets', name));
  }
  for (const relative of files) {
    if (/\.md$/i.test(relative)) {
      posts.push(await readArticle(relative));
    } else {
      const dest = diskPath(path.join(outDir, '_assets', 'posts'), relative);
      await mkdir(path.dirname(dest), { recursive: true });
      await copyFile(diskPath(contentDir, relative), dest);
    }
  }
  posts.sort((a, b) => b.date.localeCompare(a.date) || collator.compare(a.title, b.title));
  const categorySet = new Set();
  for (const { category } of posts) {
    if (!category) {
      categorySet.add('');
      continue;
    }
    const parts = category.split('/');
    parts.forEach((_, idx) => categorySet.add(parts.slice(0, idx + 1).join('/')));
  }
  const categories = [...categorySet].sort(collator.compare).map((value) => ({
    value,
    name: categoryName(value),
    count: posts.filter((p) => p.category === value || (value && p.category.startsWith(value + '/'))).length,
  }));
  await writeFile(path.join(outDir, 'library', 'index.html'), libraryPage(posts, categories));
  for (const post of posts) {
    const folder = diskPath(outDir, post.outPath);
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, 'index.html'), articlePage(post));
  }
  return posts.map(({ title, description, date, category, url, minutes }) => ({
    title,
    description,
    date,
    category,
    url,
    minutes,
  }));
}

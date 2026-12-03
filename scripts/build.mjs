import { cp, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';
import { buildLibrary } from './build-library.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
const escape = (text) =>
  String(text ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const staging = await mkdtemp(path.join(root, '.isle-build-'));
const temporary = path.join(staging, 'next');
const previous = path.join(staging, 'previous');
try {
  await cp(path.join(root, 'public'), temporary, {
    recursive: true,
    filter: (file) => !['library.css', 'library.js'].includes(path.basename(file)),
  });
  await cp(path.join(root, 'room.html'), path.join(temporary, 'room.html'));
  await cp(path.join(root, 'node_modules/three/LICENSE'), path.join(temporary, 'assets/three-license.txt'));
  const posts = await buildLibrary(temporary);
  const latest = posts
    .slice(0, 3)
    .map(
      (post) =>
        `<a class="note-row" href="./${escape(post.url)}"><time class="note-date">${escape(post.date.replaceAll('-', '.'))}</time><span class="note-name">${escape(post.title)}</span><span class="note-category">${escape(post.category.split('/').join(' / ') || '未分类')}</span><svg aria-hidden="true"><use href="#i-ne"/></svg></a>`,
    )
    .join('\n');
  const home = await readFile(path.join(root, 'index.html'), 'utf8');
  await writeFile(
    path.join(temporary, 'index.html'),
    home.replace('<!-- LATEST_POSTS -->', latest || '<p>岛上的第一篇手记正在酝酿。</p>'),
  );
  await build({
    absWorkingDir: root,
    entryPoints: ['src/island-scene.js', 'src/room-scene.js'],
    outdir: temporary,
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2020',
    minify: true,
    legalComments: 'eof',
    chunkNames: '_assets/[name]-[hash]',
    logLevel: 'warning',
  });
  let hadPrevious = true;
  try {
    await rename(dist, previous);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    hadPrevious = false;
  }
  try {
    await rename(temporary, dist);
  } catch (error) {
    if (hadPrevious) await rename(previous, dist);
    throw error;
  }
  console.log(`已构建浮光岛与 ${posts.length} 篇文章 → dist/`);
} finally {
  await rm(staging, { recursive: true, force: true });
}

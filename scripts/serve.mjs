import http from 'node:http';
import { createReadStream } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { watch } from 'chokidar';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  const inline = args.find((arg) => arg.startsWith(name + '='));
  return inline
    ? inline.slice(name.length + 1)
    : index >= 0 && args[index + 1] && !args[index + 1].startsWith('--')
      ? args[index + 1]
      : fallback;
}
const port = Number(option('--port', process.env.PORT || 5173));
const host = option('--host', args.includes('--host') ? '0.0.0.0' : '127.0.0.1');
const rebuild = () =>
  new Promise((resolve, reject) => {
    const builder = spawn(process.execPath, ['scripts/build.mjs'], { cwd: root, stdio: 'inherit' });
    builder.on('error', reject);
    builder.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('构建未完成'))));
  });
const dev = args.includes('--watch');
let built = true;
try {
  await access(path.join(dist, 'index.html'));
} catch {
  built = false;
}
if (dev || !built) await rebuild();
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
};
const server = http.createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405).end();
      return;
    }
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    let file = path.resolve(dist, '.' + pathname);
    if (file !== dist && !file.startsWith(dist + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    let info = await stat(file);
    if (info.isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        res.writeHead(301, { Location: url.pathname + '/' + url.search }).end();
        return;
      }
      file = path.join(file, 'index.html');
      info = await stat(file);
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') res.end();
    else
      createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('没有找到这条岛屿路径。');
  }
});
server.listen(port, host, () => console.log(`浮光岛 http://${host}:${server.address().port}/`));
if (dev) {
  let busy = false,
    pending = false,
    timer;
  async function run() {
    if (busy) {
      pending = true;
      return;
    }
    busy = true;
    try {
      await rebuild();
    } catch (error) {
      console.error(error.message);
    }
    busy = false;
    if (pending) {
      pending = false;
      await run();
    }
  }
  watch(
    ['index.html', 'room.html', 'src', 'public', 'content', 'scripts/build.mjs', 'scripts/build-library.mjs'],
    { cwd: root, ignoreInitial: true, awaitWriteFinish: { stabilityThreshold: 130, pollInterval: 50 } },
  ).on('all', () => {
    clearTimeout(timer);
    timer = setTimeout(run, 100);
  });
}

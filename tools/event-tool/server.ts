// The event tool's server: the page, the game's images, and reading and writing
// event files. Listens on this machine only.
// Run: npm run events:tool  (PORT overrides 4318)

import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';
import { build } from 'esbuild';
import { listEvents, publishEvent, saveDraft } from './files';
import { addImage, readImages } from './images';

const ROOT = path.join(__dirname, '../..');
const images = {
  list: path.join(ROOT, 'src/data/eventImages.ts'),
  folder: path.join(ROOT, 'src/assets/images'),
};
/** Read each time, so an image just added is there. */
const folders = () => ({
  live: path.join(ROOT, 'src/data/packages'),
  drafts: path.join(__dirname, 'drafts'),
  images: Object.keys(readImages(images)),
});
const PORT = Number(process.env.PORT ?? 4318);

async function bundle(): Promise<string> {
  const result = await build({
    entryPoints: [path.join(__dirname, 'app.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    define: { __DEV__: 'false' },
    logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}

function send(res: http.ServerResponse, code: number, type: string, body: string | Buffer) {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}
const json = (res: http.ServerResponse, code: number, value: unknown) =>
  send(res, code, 'application/json', JSON.stringify(value));

function body(req: http.IncomingMessage): Promise<string> {
  // Room for a large picture, sent as text.
  const limit = 16 * 1024 * 1024;
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

http.createServer(async (req, res) => {
  try {
    // Another site's page must not be able to write files through this server:
    // the host check stops rebinding, the content type forces a preflight.
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host ?? '')) return json(res, 403, { error: 'local only' });
    const url = new URL(req.url ?? '/', 'http://localhost');

    if (req.method === 'POST') {
      if (req.headers['content-type'] !== 'application/json') return json(res, 415, { error: 'json only' });
      const { name, pkg, base, force, data } = JSON.parse(await body(req));
      if (url.pathname === '/api/image') return json(res, 200, { key: addImage(images, name, Buffer.from(data, 'base64')) });
      if (url.pathname === '/api/draft') return json(res, 200, saveDraft(folders(), name, pkg, base, force === true));
      if (url.pathname === '/api/publish') return json(res, 200, publishEvent(folders(), name, pkg, base));
    } else if (url.pathname === '/') {
      return send(res, 200, 'text/html; charset=utf-8', fs.readFileSync(path.join(__dirname, 'index.html')));
    } else if (url.pathname === '/app.js') {
      return send(res, 200, 'text/javascript; charset=utf-8', await bundle());
    } else if (url.pathname === '/api/state') {
      const now = folders();
      return json(res, 200, { events: listEvents(now), images: now.images });
    } else if (url.pathname.startsWith('/image/')) {
      const key = decodeURIComponent(url.pathname.slice('/image/'.length));
      const file = readImages(images)[key];
      if (file) return send(res, 200, file.endsWith('.jpg') ? 'image/jpeg' : 'image/png', fs.readFileSync(file));
    }
    json(res, 404, { error: 'not found' });
  } catch (error) {
    json(res, 500, { error: error instanceof Error ? error.message : String(error) });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Event tool: http://localhost:${PORT}`));

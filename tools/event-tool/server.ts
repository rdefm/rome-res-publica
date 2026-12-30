// The event tool's server: the page, the game's images, and reading and writing
// event files. Listens on this machine only.
// Run: npm run events:tool  (PORT overrides 4318)

import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';
import { build } from 'esbuild';

// The game names its images with require(); outside Metro that is the file path.
require.extensions['.png'] = (module: any, filename: string) => { module.exports = filename; };
const { EVENT_IMAGES } = require('../../src/data/eventImages') as { EVENT_IMAGES: Record<string, unknown> };
const { listEvents, publishEvent, saveDraft } = require('./files') as typeof import('./files');

const ROOT = path.join(__dirname, '../..');
const folders = {
  live: path.join(ROOT, 'src/data/packages'),
  drafts: path.join(__dirname, 'drafts'),
  images: Object.keys(EVENT_IMAGES),
};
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
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > 4 * 1024 * 1024) { reject(new Error('too large')); req.destroy(); } else chunks.push(chunk);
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
      const { name, pkg, base, force } = JSON.parse(await body(req));
      if (url.pathname === '/api/draft') return json(res, 200, saveDraft(folders, name, pkg, base, force === true));
      if (url.pathname === '/api/publish') return json(res, 200, publishEvent(folders, name, pkg, base));
    } else if (url.pathname === '/') {
      return send(res, 200, 'text/html; charset=utf-8', fs.readFileSync(path.join(__dirname, 'index.html')));
    } else if (url.pathname === '/app.js') {
      return send(res, 200, 'text/javascript; charset=utf-8', await bundle());
    } else if (url.pathname === '/api/state') {
      return json(res, 200, { events: listEvents(folders), images: folders.images });
    } else if (url.pathname.startsWith('/image/')) {
      const key = decodeURIComponent(url.pathname.slice('/image/'.length));
      const file = folders.images.includes(key) ? EVENT_IMAGES[key] as string : undefined;
      if (file) return send(res, 200, 'image/png', fs.readFileSync(file));
    }
    json(res, 404, { error: 'not found' });
  } catch (error) {
    json(res, 500, { error: error instanceof Error ? error.message : String(error) });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Event tool: http://localhost:${PORT}`));

// Builds app.js, the script index.html loads. The game's data and checks are
// compiled in, so build again after the game's code changes (the git hooks do
// after a commit or a pull).
// Run: npm run events:tool

import * as path from 'path';
import { build } from 'esbuild';

const shim = (name: string) => path.join(__dirname, 'browser', `${name}.ts`);

build({
  entryPoints: [path.join(__dirname, 'app.ts')],
  outfile: path.join(__dirname, 'app.js'),
  bundle: true,
  format: 'iife',
  charset: 'utf8',
  define: { __DEV__: 'false' },
  alias: { fs: shim('fs'), path: shim('path'), crypto: shim('crypto') },
  inject: [shim('buffer')],
  logLevel: 'warning',
}).then(
  () => console.log(`Event tool built. Open ${path.join(__dirname, 'index.html')} in Chrome.`),
  () => { process.exitCode = 1; },
);

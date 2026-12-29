// ─── Guard: no unseeded randomness (v2 ticket 03) ───────────────────────────
// Every chance outcome must come from the run seed, or a reload rerolls it.
// Engines take an rng argument; the store derives one with deriveRng.

import * as fs from 'fs';
import * as path from 'path';

const SRC = path.join(__dirname, '..', 'src');
const GUARDED = ['engine', 'data', 'state'];

/** Cosmetic-only uses, as 'engine/file.ts'. Say why on the same line. Nothing
 *  that changes game state belongs here. */
const ALLOWLIST: string[] = [];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

test('engines, data and the store never call Math.random', () => {
  const offenders = GUARDED.flatMap(dir => sourceFiles(path.join(SRC, dir)))
    .map(file => ({ name: path.relative(SRC, file).replace(/\\/g, '/'), text: fs.readFileSync(file, 'utf8') }))
    .filter(({ name, text }) => {
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      return !ALLOWLIST.includes(name) && /Math\s*(\.\s*random|\[\s*['"]random)/.test(code);
    })
    .map(({ name }) => name);

  expect(offenders).toEqual([]);
});

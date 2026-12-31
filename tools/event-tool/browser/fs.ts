// The part of Node's `fs` that files.ts and images.ts use, over a copy of the
// project files held in memory. disk.ts fills it from the chosen folder and
// writes the changes back.

/** Path → text. A file that is only checked for, such as a picture, is ''. */
export const files = new Map<string, string>();
/** What has changed since `reset`, in order. */
export const changes: Array<{ file: string; data?: string | Uint8Array }> = [];

export function reset() {
  files.clear();
  changes.length = 0;
}

export const existsSync = (file: string) =>
  files.has(file) || [...files.keys()].some(f => f.startsWith(`${file}/`));

export function readFileSync(file: string, _encoding?: string): string {
  const text = files.get(file);
  if (text === undefined) throw new Error(`${file} is missing`);
  return text;
}

export const readdirSync = (dir: string) => [...files.keys()]
  .filter(f => f.startsWith(`${dir}/`) && !f.slice(dir.length + 1).includes('/'))
  .map(f => f.slice(dir.length + 1));

export function writeFileSync(file: string, data: string | Uint8Array) {
  files.set(file, typeof data === 'string' ? data : '');
  changes.push({ file, data });
}

export function rmSync(file: string, _options?: { force?: boolean }) {
  if (files.delete(file)) changes.push({ file });
}

/** Folders are made as their files are written. */
export const mkdirSync = (_dir: string, _options?: { recursive?: boolean }) => {};

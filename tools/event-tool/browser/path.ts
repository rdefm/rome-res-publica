// The part of Node's `path` the tool uses. Every path starts at the project folder.

export const sep = '/';

export function join(...parts: string[]): string {
  const out: string[] = [];
  for (const part of parts.join('/').split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return `/${out.join('/')}`;
}

export const resolve = (from: string, to: string) => join(from, to);
export const dirname = (file: string) => file.slice(0, file.lastIndexOf('/')) || '/';

export function relative(from: string, to: string): string {
  const a = join(from).split('/').filter(Boolean);
  const b = join(to).split('/').filter(Boolean);
  let shared = 0;
  while (shared < a.length && a[shared] === b[shared]) shared++;
  return [...a.slice(shared).map(() => '..'), ...b.slice(shared)].join('/');
}

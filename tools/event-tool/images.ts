// The pictures events can show: the files in src/assets/images that
// data/eventImages.ts lists. Adding one copies it in and lists it.

import * as fs from 'fs';
import * as path from 'path';

export interface ImageFiles {
  /** data/eventImages.ts */
  list: string;
  /** The folder its require() paths lead to. */
  folder: string;
}

const ENTRY = /'([\w-]+)':\s*require\('([^']+)'\)/g;

/** Key → file on disk, as the list has it now. */
export function readImages({ list }: ImageFiles): Record<string, string> {
  return Object.fromEntries([...fs.readFileSync(list, 'utf8').matchAll(ENTRY)]
    .map(([, key, file]) => [key, path.resolve(path.dirname(list), file)]));
}

/** What the bytes are, whatever the file was called. */
export function imageType(bytes: Buffer): 'png' | 'jpg' | undefined {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  return undefined;
}

/** Copies a picture into the game under a name taken from its file's, never
 *  over an existing one, and returns its key. */
export function addImage(images: ImageFiles, fileName: string, bytes: Buffer): string {
  const type = imageType(bytes);
  if (!type) throw new Error('Choose a PNG or JPG picture.');
  const base = fileName.replace(/\.[^.]*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
  const listed = readImages(images);
  const taken = (key: string) =>
    key in listed || ['png', 'jpg'].some(ext => fs.existsSync(path.join(images.folder, `${key}.${ext}`)));
  let key = base;
  for (let n = 2; taken(key); n++) key = `${base}-${n}`;

  const source = fs.readFileSync(images.list, 'utf8');
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const end = source.lastIndexOf('};');
  if (end < 0) throw new Error('src/data/eventImages.ts is not laid out as expected');
  const from = path.relative(path.dirname(images.list), path.join(images.folder, `${key}.${type}`)).split(path.sep).join('/');
  fs.writeFileSync(path.join(images.folder, `${key}.${type}`), bytes);
  fs.writeFileSync(images.list, `${source.slice(0, end)}  '${key}': require('${from}'),${eol}${source.slice(end)}`);
  return key;
}

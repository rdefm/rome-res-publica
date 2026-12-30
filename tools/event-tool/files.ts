// The event tool's disk: drafts beside the tool, published events in the game's
// package folder. Nothing but `publishEvent` writes into the game.

import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { checkPackage } from './check';
import { formatPackage } from './model';

export interface Folders {
  /** The game's packages, with their index.ts. */
  live: string;
  drafts: string;
  /** Image keys the game can show. */
  images: string[];
}

export interface EventFile {
  /** File name without .json. */
  name: string;
  live: boolean;
  /** Saved changes not yet in the game. */
  draft: boolean;
  /** Changes whenever what is on disk does. */
  version: string;
  /** The draft if there is one, else the published file. */
  pkg: any;
  /** The id the game knows it by. */
  publishedId?: string;
  /** Why the file cannot be read; `pkg` is then empty. */
  error?: string;
}

export type WriteResult =
  | { ok: true; version: string }
  /** 'conflict': changed on disk since opened. 'problems': see the list. */
  | { ok: false; reason: 'conflict' | 'problems'; problems: string[] };

// Looser than the name a new event is given: any file already there must open.
const NAME = /^[\w-]+$/;

function fileIn(dir: string, name: string): string {
  if (!NAME.test(name)) throw new Error(`'${name}' is not a file name: use letters, numbers and dashes`);
  return path.join(dir, `${name}.json`);
}

const readIf = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined);
const hash = (text: string) => createHash('sha1').update(text.replace(/\r\n/g, '\n')).digest('hex');
const names = (dir: string) =>
  (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));

function parse(text: string | undefined): { pkg?: any; error?: string } {
  if (text === undefined) return {};
  try { return { pkg: JSON.parse(text) }; } catch (error) { return { error: (error as Error).message }; }
}

/** The ids in the game, leaving out the file being worked on. */
function liveIds(folders: Folders, except: string): string[] {
  return names(folders.live).filter(n => n !== except)
    .map(n => parse(readIf(fileIn(folders.live, n))).pkg?.id)
    .filter((id): id is string => typeof id === 'string');
}

export const problemsWith = (folders: Folders, name: string, pkg: any): string[] =>
  checkPackage(pkg, liveIds(folders, name), folders.images, parse(readIf(fileIn(folders.live, name))).pkg?.id);

export function readEvent(folders: Folders, name: string): EventFile | undefined {
  const published = readIf(fileIn(folders.live, name));
  const draft = readIf(fileIn(folders.drafts, name));
  if (draft === undefined && published === undefined) return undefined;
  const { pkg = {}, error } = parse(draft ?? published);
  return {
    name, pkg, error,
    live: published !== undefined,
    draft: draft !== undefined,
    // Both copies, so a change to the game's file is noticed beneath a draft.
    version: hash(JSON.stringify([published ?? null, draft ?? null].map(t => t && hash(t)))),
    publishedId: parse(published).pkg?.id,
  };
}

export function listEvents(folders: Folders): EventFile[] {
  return [...new Set([...names(folders.live), ...names(folders.drafts)])].sort()
    .map(name => readEvent(folders, name)!);
}

/** `base` is the version that was opened; absent for a new event. Returns the
 *  refusal, if the file has moved on since. */
function refusalIfMoved(folders: Folders, name: string, base: string | undefined): WriteResult | undefined {
  return readEvent(folders, name)?.version === base
    ? undefined : { ok: false, reason: 'conflict', problems: [] };
}

/** Writes the draft. Refuses to replace a good copy with a broken one unless
 *  `force`, which the writer gives after seeing the problems. */
export function saveDraft(
  folders: Folders, name: string, pkg: unknown, base: string | undefined, force = false,
): WriteResult {
  const stale = refusalIfMoved(folders, name, base);
  if (stale) return stale;
  const problems = problemsWith(folders, name, pkg);
  const before = readEvent(folders, name)?.pkg;
  if (problems.length && !force && before && problemsWith(folders, name, before).length === 0) {
    return { ok: false, reason: 'problems', problems };
  }
  const text = formatPackage(pkg);
  fs.mkdirSync(folders.drafts, { recursive: true });
  fs.writeFileSync(fileIn(folders.drafts, name), text);
  return { ok: true, version: readEvent(folders, name)!.version };
}

const RESERVED = new Set(('await break case catch class const continue debugger default delete do else enum export '
  + 'extends false finally for function if implements import in instanceof interface let new null package private '
  + 'protected public return static super switch this throw true try typeof var void while with yield').split(' '));

const camel = (name: string) => name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

/** index.ts with one more package imported and listed. */
export function addToIndex(source: string, name: string): string {
  if (source.includes(`'./${name}.json'`)) return source;
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  // A name that cannot be a variable is prefixed; a taken one is numbered.
  const bare = camel(name);
  const safe = /^\d/.test(bare) || RESERVED.has(bare) ? `event_${bare}` : bare;
  let id = safe;
  for (let n = 2; new RegExp(`\\bimport ${id} `).test(source); n++) id = `${safe}_${n}`;
  const imports = [...source.matchAll(/^import .* from '\.\/[\w-]+\.json';/gm)];
  const last = imports[imports.length - 1];
  const list = /(EVENT_PACKAGES = \[)([^\]]*)\]/;
  if (!last || !list.test(source)) throw new Error('src/data/packages/index.ts is not laid out as expected');
  const at = last.index! + last[0].length;
  return (source.slice(0, at) + `${eol}import ${id} from './${name}.json';` + source.slice(at))
    .replace(list, (_, open: string, items: string) => `${open}${items.trim() ? `${items}, ` : ''}${id}]`);
}

/** Puts a clean package into the game and drops its draft. */
export function publishEvent(folders: Folders, name: string, pkg: unknown, base: string | undefined): WriteResult {
  const stale = refusalIfMoved(folders, name, base);
  if (stale) return stale;
  const problems = problemsWith(folders, name, pkg);
  if (problems.length) return { ok: false, reason: 'problems', problems };
  const index = path.join(folders.live, 'index.ts');
  const listed = addToIndex(fs.readFileSync(index, 'utf8'), name);
  const text = formatPackage(pkg);
  fs.writeFileSync(fileIn(folders.live, name), text);
  fs.writeFileSync(index, listed);
  fs.rmSync(fileIn(folders.drafts, name), { force: true });
  return { ok: true, version: readEvent(folders, name)!.version };
}

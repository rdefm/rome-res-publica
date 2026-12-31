// The project folder, reached through Chrome's File System Access API, so the
// page works when index.html is opened from disk. The writer picks the folder
// once; the choice is kept, and Chrome may ask to allow it again.

import * as memory from './fs';
import { listEvents } from '../files';
import type { EventFile, Folders } from '../files';
import { addImage, readImages } from '../images';
import { PENDING_IMAGES } from '../../../src/data/pendingEventImages';
import { Buffer } from './buffer';

const LIVE = 'src/data/packages';
const DRAFTS = 'tools/event-tool/drafts';
const LIST = 'src/data/eventImages.ts';
const PICTURES = 'src/assets/images';

/** The parts of the API that TypeScript's DOM types leave out. */
type Folder = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
  queryPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
};
type Picker = (options: { id: string; mode: 'readwrite' }) => Promise<Folder>;

let project: Folder;
/** Picture file name → address the page can show it at. */
const urls = new Map<string, { url: string; modified: number }>();

const images = { list: `/${LIST}`, folder: `/${PICTURES}` };
const folders = (): Folders => ({
  live: `/${LIVE}`, drafts: `/${DRAFTS}`, images: [...new Set([...Object.keys(readImages(images)), ...PENDING_IMAGES])],
});

async function folderAt(parts: string[], create = false): Promise<Folder> {
  let folder = project;
  for (const part of parts) folder = await folder.getDirectoryHandle(part, { create }) as Folder;
  return folder;
}

async function filesIn(dir: string): Promise<Array<[string, File]>> {
  let folder: Folder;
  try { folder = await folderAt(dir.split('/')); } catch (error) {
    if ((error as DOMException).name === 'NotFoundError') return []; // no drafts yet
    throw error;
  }
  const out: Array<[string, File]> = [];
  for await (const [name, handle] of folder.entries()) {
    if (handle.kind === 'file') out.push([name, await (handle as FileSystemFileHandle).getFile()]);
  }
  return out;
}

/** Copies what is on disk now into memory. */
async function read() {
  const texts: Array<[string, string]> = [];
  for (const dir of [LIVE, DRAFTS]) {
    for (const [name, file] of await filesIn(dir)) texts.push([`/${dir}/${name}`, await file.text()]);
  }
  const list = await (await folderAt(LIST.split('/').slice(0, -1))).getFileHandle('eventImages.ts');
  texts.push([`/${LIST}`, await (await list.getFile()).text()]);
  for (const [name, file] of await filesIn(PICTURES)) {
    texts.push([`/${PICTURES}/${name}`, '']);
    if (urls.get(name)?.modified !== file.lastModified) {
      urls.set(name, { url: URL.createObjectURL(file), modified: file.lastModified });
    }
  }
  memory.reset();
  for (const [file, text] of texts) memory.files.set(file, text);
}

async function write() {
  for (const { file, data } of memory.changes) {
    const parts = file.split('/').filter(Boolean);
    const name = parts.pop()!;
    const folder = await folderAt(parts, true);
    if (data === undefined) { await folder.removeEntry(name); continue; }
    const out = await (await folder.getFileHandle(name, { create: true })).createWritable();
    await out.write(data);
    await out.close();
  }
}

/** Runs `work` against what is on disk now and writes back what it changed. */
async function onDisk<T>(work: () => T): Promise<T> {
  await read();
  const result = work();
  await write();
  await read();
  return result;
}

export const loadState = () => onDisk(() => ({ events: listEvents(folders()) as EventFile[], images: folders().images }));

export const withFolders = <T>(work: (f: Folders) => T) => onDisk(() => work(folders()));

export const addPicture = (name: string, bytes: ArrayBuffer) =>
  onDisk(() => addImage(images, name, Buffer.from(bytes) as any));

export function imageUrl(key: string): string {
  const file = readImages(images)[key];
  return (file && urls.get(file.slice(file.lastIndexOf('/') + 1))?.url) || '';
}

// ─── Choosing the folder ─────────────────────────────────────────────────────

function store<T>(mode: IDBTransactionMode, use: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('event-tool', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('folder');
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const request = use(opening.result.transaction('folder', mode).objectStore('folder'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    };
  });
}

async function isProject(folder: Folder): Promise<boolean> {
  try {
    let at = folder;
    for (const part of LIVE.split('/')) at = await at.getDirectoryHandle(part) as Folder;
    await at.getFileHandle('index.ts');
    return true;
  } catch { return false; }
}

/** Resolves once the project folder can be read and written, asking for a
 *  click where Chrome needs one. */
export async function connect(): Promise<void> {
  const pick = (window as unknown as { showDirectoryPicker?: Picker }).showDirectoryPicker;
  const note = document.createElement('p');
  note.style.margin = '24px';
  document.body.replaceChildren(note);
  if (!pick) {
    note.textContent = 'This browser cannot open folders. Use Chrome or Edge on a computer.';
    return new Promise(() => {});
  }
  const kept = await store<Folder | undefined>('readonly', s => s.get('project')).catch(() => undefined);
  if (kept && await kept.queryPermission({ mode: 'readwrite' }) === 'granted' && await isProject(kept)) {
    project = kept;
    return;
  }

  return new Promise(resolve => {
    const done = async (folder: Folder) => {
      project = folder;
      await store('readwrite', s => s.put(folder, 'project')).catch(() => {});
      resolve();
    };
    const add = (label: string, act: () => Promise<void>) => {
      const button = document.createElement('button');
      button.textContent = label;
      button.style.margin = '0 24px 8px';
      button.style.alignSelf = 'flex-start';
      button.onclick = () => act().catch(error => {
        if (error.name !== 'AbortError') note.textContent = `That did not work: ${error.message}`;
      });
      document.body.append(button);
    };
    note.textContent = 'Choose the res_publica project folder, so the tool can read and write its events.';
    if (kept) {
      add(`Allow access to ${kept.name}`, async () => {
        if (await kept.requestPermission({ mode: 'readwrite' }) === 'granted' && await isProject(kept)) await done(kept);
      });
    }
    add('Choose project folder…', async () => {
      const folder = await pick.call(window, { id: 'res-publica', mode: 'readwrite' });
      if (await isProject(folder)) await done(folder);
      else note.textContent = `'${folder.name}' is not the project folder: it has no ${LIVE}/index.ts.`;
    });
  });
}

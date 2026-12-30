// The page. It draws everything again after each change; edits go through
// `change`, which keeps the undo history.

import { COLORS } from '../../src/utils/theme';
import { STARTING_CLANS } from '../../src/data/startingClans';
import { DAY_BLOCKS } from '../../src/data/dayBlocks';
import { viewCard } from '../../src/engine/cardRunner';
import { splitEffect } from '../../src/engine/effectTokens';
import { fillEventText } from '../../src/utils/eventText';
import type {
  CastRole, EventPackage, Outcome, PackageCard, PackageChoice,
} from '../../src/models/eventPackage';
import { checkPackage } from './check';
import {
  NEW_FILE_NAME, SETTLEMENTS, addCard, addEffect, cardOfProblem, deleteCard, describeEffect, favourPeople, flowOf, formatPackage, freeId,
  newPackage, plainProblem, removeEffect, renameCard, setDinnerFavour, settleFavour, winFavour,
} from './model';
import type { Settlement } from './model';
import type { EventFile, WriteResult } from './files';
import { sampleCast, sampleState } from './sample';

const LEADERS = STARTING_CLANS.flatMap(c => c.leaders.map(l => ({ id: l.id, name: l.name })));
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const TABS = ['Card', 'Preview', 'Event', 'Problems'] as const;

let events: EventFile[] = [];
let images: string[] = [];
/** The event being edited; `base` is the version on disk it was opened from. */
let open: { name: string; pkg: EventPackage; base?: string; saved: string; publishedId?: string } | undefined;
/** Half-filled forms, kept across redraws. */
const forms = new Map<string, Record<string, string>>();
let cardId = '';
let tab: (typeof TABS)[number] = 'Card';
let history: string[] = [];
const preview = { denarii: 200, fides: 20, season: 0, owed: [] as string[] };

// ─── Elements ────────────────────────────────────────────────────────────────

type Child = Node | string | false | null | undefined;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Record<string, any> = {}, ...children: Array<Child | Child[]>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('data-')) node.setAttribute(key, value);
    else (node as any)[key] = value;
  }
  for (const child of children.flat()) if (child || child === '') node.append(child);
  return node;
}

const button = (text: string, onclick: () => void, props: Record<string, any> = {}) =>
  el('button', { type: 'button', onclick, ...props }, text);
const field = (label: string, control: Node) => el('label', {}, label, control);
const group = (title: string, ...children: Array<Child | Child[]>) =>
  el('fieldset', {}, el('legend', {}, title), ...children);

/** `key` finds the control again after a redraw, so tabbing is not lost. */
const input = (key: string, value: string | number | undefined, set: (v: string) => void, type = 'text') =>
  el('input', { type, value: value ?? '', 'data-key': key, onchange: (e: any) => set(e.target.value) });
const area = (key: string, value: string | undefined, set: (v: string) => void) =>
  el('textarea', { value: value ?? '', 'data-key': key, onchange: (e: any) => set(e.target.value) });

function select(
  key: string, value: string, options: Array<[string, string]>, set: (v: string) => void,
) {
  const all = options.some(o => o[0] === value) ? options : [...options, [value, `${value} (not found)`]];
  const node = el('select', { 'data-key': key, onchange: (e: any) => set(e.target.value) },
    all.map(([v, text]) => el('option', { value: v }, text)));
  node.value = value;
  return node;
}

/** A small piece of data written as JSON; a slip is refused, not saved. */
function json(key: string, value: unknown, set: (v: any) => void) {
  return el('textarea', {
    className: 'json', 'data-key': key, value: JSON.stringify(value),
    onchange: (e: any) => {
      try { set(JSON.parse(e.target.value)); } catch (error) { alert(`Not valid: ${(error as Error).message}`); }
    },
  });
}

// ─── State ───────────────────────────────────────────────────────────────────

function change(edit: () => void) {
  history.push(JSON.stringify(open!.pkg));
  if (history.length > 100) history.shift();
  edit();
  redraw();
}

/** Sets a field, dropping it when emptied so files carry no blank fields. */
function put(target: any, key: string, value: unknown) {
  change(() => {
    if (value === '' || value === undefined) delete target[key];
    else target[key] = value;
  });
}

const dirty = () => !!open && (open.base === undefined || formatPackage(open.pkg) !== open.saved);

/** Ids of the other packages in the game, as the tests would see them. */
const otherIds = () => events.filter(e => e.live && e.name !== open?.name).map(e => e.pkg.id);
const problems = () => (open ? checkPackage(open.pkg, otherIds(), images, open.publishedId) : []);
const personName = (id: string) => LEADERS.find(l => l.id === id)?.name ?? id;

async function reload() {
  const state = await (await fetch('/api/state')).json();
  events = state.events;
  images = state.images;
}

function show(event: EventFile) {
  if (event.error) return alert(`${event.name}.json cannot be read. Fix the file, then reload.\n\n${event.error}`);
  open = {
    name: event.name, pkg: structuredClone(event.pkg), base: event.version,
    saved: formatPackage(event.pkg), publishedId: event.publishedId,
  };
  forms.clear();
  cardId = event.pkg.start;
  history = [];
  redraw();
}

const mayLeave = () => !dirty() || confirm('This event has changes that are not saved. Leave them behind?');

function create() {
  if (!mayLeave()) return;
  const file = prompt('A short name for the file, such as lost-fleet')?.trim();
  if (!file) return;
  if (!NEW_FILE_NAME.test(file)) return alert('Use small letters, numbers and dashes.');
  if (events.some(e => e.name === file)) return alert('There is already an event with that name.');
  open = { name: file, pkg: newPackage(`pkg-${file}`, images[0]), saved: '' };
  cardId = 'start';
  history = [];
  tab = 'Card';
  redraw();
}

async function write(route: 'draft' | 'publish', force = false): Promise<void> {
  if (!open) return;
  const response = await fetch(`/api/${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: open.name, pkg: open.pkg, base: open.base, force }),
  });
  const result: WriteResult & { error?: string } = await response.json();
  if (result.error) return alert(`Not saved: ${result.error}`);
  if (result.ok) {
    open.base = result.version;
    open.saved = formatPackage(open.pkg);
    await reload();
    open.publishedId = events.find(e => e.name === open!.name)?.publishedId;
    return redraw();
  }
  if (result.reason === 'conflict') {
    return alert('This file changed on disk since you opened it. Nothing was written. Copy what you need, then reload the page.');
  }
  const list = result.problems.map(p => plainProblem(p, open!.pkg)).join('\n');
  if (route === 'draft') {
    if (confirm(`This would replace a working copy with a broken one:\n\n${list}\n\nSave it anyway?`)) await write('draft', true);
    return;
  }
  tab = 'Problems';
  redraw();
  alert(`Not published. Fix these first:\n\n${list}`);
}

function undo() {
  const last = history.pop();
  if (!last || !open) return;
  open.pkg = JSON.parse(last);
  redraw();
}

// ─── Flowchart ───────────────────────────────────────────────────────────────

const COL = 200;
const ROW = 130;
const EDGE_COLOURS = { next: COLORS.dust, success: COLORS.laurel, failure: COLORS.crimson, later: COLORS.goldDim };

function flowchart(pkg: EventPackage, list: string[]) {
  const { nodes, edges } = flowOf(pkg);
  const widest = Math.max(1, ...nodes.map(n => n.column + 1));
  const at = new Map(nodes.map(n => {
    const inRow = nodes.filter(other => other.row === n.row).length;
    return [n.id, { x: 20 + (n.column + (widest - inRow) / 2) * COL, y: 24 + n.row * ROW }];
  }));
  const width = 40 + widest * COL;
  const height = 40 + (Math.max(0, ...nodes.map(n => n.row)) + 1) * ROW;

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  for (const edge of edges) {
    const from = at.get(edge.from)!;
    const to = at.get(edge.to)!;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', `M${from.x + 85} ${from.y + 62} L${to.x + 85} ${to.y}`);
    path.setAttribute('stroke', EDGE_COLOURS[edge.kind]);
    path.setAttribute('stroke-width', '2');
    if (edge.kind === 'later') path.setAttribute('stroke-dasharray', '6 4');
    const title = document.createElementNS(ns, 'title');
    title.textContent = edge.label;
    path.append(title);
    svg.append(path);
  }

  return el('div', { id: 'flow' }, svg as unknown as Node, pkg.cards.map(card => {
    const { x, y } = at.get(card.id)!;
    const bad = list.some(p => cardOfProblem(p, pkg) === card.id);
    const later = edges.find(e => e.to === card.id && e.kind === 'later');
    const node = el('div', {
      className: `node${card.id === cardId ? ' on' : ''}${bad ? ' bad' : ''}`,
      onclick: () => { cardId = card.id; if (tab !== 'Preview') tab = 'Card'; redraw(); },
    },
      el('b', {}, card.title),
      el('small', {}, [
        card.id === pkg.start && 'start',
        `${card.choices.length} choice${card.choices.length === 1 ? '' : 's'}`,
        later?.label,
      ].filter(Boolean).join(' · ')));
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    return node;
  }));
}

// ─── Card editor ─────────────────────────────────────────────────────────────

/** Opens the file chooser, adds the picture to the game and puts it on the card. */
function addImageFor(card: PackageCard) {
  const picker = el('input', { type: 'file', accept: 'image/png,image/jpeg' });
  picker.onchange = () => {
    const file = picker.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const response = await fetch('/api/image', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: file.name, data: String(reader.result).split(',')[1] }),
      });
      const result: { key?: string; error?: string } = await response.json();
      if (!result.key) return alert(`Image not added: ${result.error}`);
      await reload();
      change(() => { card.image = result.key!; });
    };
    reader.readAsDataURL(file);
  };
  picker.click();
}

const cardOptions = (pkg: EventPackage, none: string): Array<[string, string]> =>
  [['', none], ...pkg.cards.map(c => [c.id, c.title || c.id] as [string, string])];

function personSelect(key: string, value: string, none: string, set: (v: string) => void) {
  const people = favourPeople(open!.pkg, LEADERS).map(p => [p.id, p.name] as [string, string]);
  return select(key, value, [['', none], ...people], set);
}

/** Forms that write favour effects, so the writer never types them. */
function favourForms(key: string, out: Outcome) {
  const id = `${cardId}.${key}`;
  const form = forms.get(id) ?? { winwho: '', windir: 'theyOwe', why: '', how: 'repay', settlewho: '' };
  forms.set(id, form);
  const keep = (part: string) => (value: string) => { form[part] = value; };
  return [
    el('div', { className: 'row' },
      select(`${key}.windir`, form.windir, [['theyOwe', 'They owe you'], ['youOwe', 'You owe them']], keep('windir')),
      personSelect(`${key}.winwho`, form.winwho, 'who?', keep('winwho'))),
    el('div', { className: 'row' },
      el('input', {
        placeholder: 'the reason, as the player reads it', value: form.why, 'data-key': `${key}.why`,
        oninput: (e: any) => { form.why = e.target.value; },
      }),
      button('Win favour', () => {
        if (!form.winwho || !form.why.trim()) return alert('A favour needs a person and a reason.');
        change(() => {
          addEffect(out, winFavour(form.winwho, form.windir as 'theyOwe' | 'youOwe', form.why));
          forms.delete(id);
        });
      }, { className: 'small' })),
    el('div', { className: 'row' },
      select(`${key}.how`, form.how, Object.entries(SETTLEMENTS).map(([k, s]) => [k, s.label]), keep('how')),
      personSelect(`${key}.settlewho`, form.settlewho, 'who?', keep('settlewho')),
      button('Settle', () => {
        if (!form.settlewho) return alert('Choose whose favour.');
        change(() => {
          addEffect(out, settleFavour(form.how as Settlement, form.settlewho));
          forms.delete(id);
        });
      }, { className: 'small' })),
  ];
}

function outcomeEditor(key: string, title: string, out: Outcome) {
  const pkg = open!.pkg;
  const later = out.followUp;
  let other = '';
  return group(title,
    el('div', { className: 'row' },
      field('Next card', select(`${key}.next`, out.next ?? '', cardOptions(pkg, 'the event ends'), v => put(out, 'next', v))),
      button('New card', () => change(() => { out.next = addCard(pkg, images[0]).id; }), { className: 'small' })),
    el('div', { className: 'row' },
      field('Later card', select(`${key}.later`, later?.card ?? '', cardOptions(pkg, 'none'),
        v => put(out, 'followUp', v ? { ...later, card: v, after: later?.after ?? 1 } : undefined))),
      later && field('Seasons later', input(`${key}.after`, later.after, v => put(later, 'after', Number(v) || 1), 'number')),
      later && field('If someone has gone', select(`${key}.fallback`, later.fallback ?? '', cardOptions(pkg, 'drop it'),
        v => put(later, 'fallback', v)))),
    splitEffect(out.effects ?? '').map((segment, i) => el('div', { className: 'row' },
      el('span', { title: segment }, describeEffect(segment, personName)),
      button('×', () => change(() => removeEffect(out, i)), { className: 'small', title: 'Remove' }))),
    favourForms(key, out),
    el('div', { className: 'row' },
      el('input', {
        placeholder: 'other effect, e.g. fides+3 or leaderRel:{creditor}:-2', 'data-key': `${key}.other`,
        oninput: (e: any) => { other = e.target.value; },
      }),
      button('Add', () => other.trim() && change(() => addEffect(out, other)), { className: 'small' })));
}

function choiceEditor(card: PackageCard, choice: PackageChoice, i: number) {
  const key = `c${i}`;
  const cost = choice.cost ?? {};
  const setCost = (part: 'denarii' | 'fides' | 'favour', value: unknown) => {
    const next: any = { ...cost, [part]: value };
    if (!value) delete next[part];
    put(choice, 'cost', Object.keys(next).length ? next : undefined);
  };
  const check = choice.check;
  return group(`Choice ${i + 1}`,
    field('Label', input(`${key}.label`, choice.label, v => change(() => { choice.label = v; }))),
    field('What the player is told it does', input(`${key}.detail`, choice.detail, v => put(choice, 'detail', v))),
    el('div', { className: 'row' },
      field('Costs denarii', input(`${key}.den`, cost.denarii, v => setCost('denarii', Number(v)), 'number')),
      field('Costs Fides', input(`${key}.fid`, cost.fides, v => setCost('fides', Number(v)), 'number')),
      field('Costs a favour from', personSelect(`${key}.fav`, cost.favour ?? '', 'nobody', v => setCost('favour', v)))),
    group('Locked unless',
      (choice.requires ?? []).map((r, j) => el('div', { className: 'row' },
        field('Condition', json(`${key}.req${j}`, r.condition, v => change(() => { r.condition = v; }))),
        field('Reason shown', input(`${key}.why${j}`, r.reason, v => change(() => { r.reason = v; }))),
        button('×', () => change(() => {
          choice.requires!.splice(j, 1);
          if (!choice.requires!.length) delete choice.requires;
        }), { className: 'small' }))),
      button('Add a requirement', () => change(() => {
        (choice.requires ??= []).push({ condition: { type: 'flag', key: 'someFlag', equals: true }, reason: 'Not yet.' });
      }), { className: 'small' })),
    el('label', { className: 'row' },
      el('input', {
        type: 'checkbox', checked: !!check,
        onchange: (e: any) => change(() => {
          if (e.target.checked) {
            choice.check = { base: 50, modifiers: [] };
            choice.failure ??= {};
          } else {
            delete choice.check;
            delete choice.failure;
          }
        }),
      }), 'Decided by a check'),
    check && group('Check',
      field('Base chance (%)', input(`${key}.base`, check.base, v => change(() => { check.base = Number(v); }), 'number')),
      check.modifiers.map((m, j) => el('div', { className: 'row' },
        m.type === 'skill'
          ? [
            field('Skill', select(`${key}.m${j}`, m.skill, [['rhetoric', 'Rhetoric'], ['martial', 'Martial'], ['intrigus', 'Intrigus']],
              v => change(() => { m.skill = v as typeof m.skill; }))),
            field('Per point', input(`${key}.mp${j}`, m.perPoint, v => change(() => { m.perPoint = Number(v); }), 'number')),
          ]
          : [
            field('If', json(`${key}.m${j}`, m.condition, v => change(() => { m.condition = v; }))),
            field('Label', input(`${key}.ml${j}`, m.label, v => change(() => { m.label = v; }))),
            field('Bonus', input(`${key}.mb${j}`, m.bonus, v => change(() => { m.bonus = Number(v); }), 'number')),
          ],
        button('×', () => change(() => { check.modifiers.splice(j, 1); }), { className: 'small' }))),
      el('div', { className: 'row' },
        button('Add skill', () => change(() => { check.modifiers.push({ type: 'skill', skill: 'rhetoric', perPoint: 5 }); }), { className: 'small' }),
        button('Add condition', () => change(() => {
          check.modifiers.push({ type: 'condition', condition: { type: 'campaigning' }, label: 'At war', bonus: 5 });
        }), { className: 'small' })),
      ),
    // Kept in view without a check, so a note is never hidden.
    (check || choice.checkNotes) && field('Check note: how it should feel',
      area(`${key}.note`, choice.checkNotes, v => put(choice, 'checkNotes', v))),
    outcomeEditor(`${key}.success`, check ? 'On success' : 'Result', choice.success),
    choice.failure && outcomeEditor(`${key}.failure`, 'On failure', choice.failure),
    field('Comment for Claude', area(`${key}.comments`, choice.comments, v => put(choice, 'comments', v))),
    field('Private notes', area(`${key}.private`, choice.privateNotes, v => put(choice, 'privateNotes', v))),
    button('Delete choice', () => change(() => { card.choices.splice(i, 1); }), { className: 'small' }));
}

function cardEditor(pkg: EventPackage, card: PackageCard) {
  return [
    field('Card name in the file', input('card.id', card.id, v => {
      const id = v.trim();
      if (id === card.id) return;
      if (!id || pkg.cards.some(c => c.id === id)) { alert('That name is empty or taken.'); return redraw(); }
      change(() => { renameCard(pkg, card.id, id); cardId = id; });
    })),
    field('Title', input('card.title', card.title, v => change(() => { card.title = v; }))),
    field('Text', area('card.body', card.body, v => change(() => { card.body = v; }))),
    field('Image', el('div', { className: 'images' }, images.map(key =>
      button('', () => change(() => { card.image = key; }), { className: card.image === key ? 'on' : '', title: key })))),
    button('Add image…', () => addImageFor(card), { className: 'small' }),
    field('Comment for Claude', area('card.comments', card.comments, v => put(card, 'comments', v))),
    field('Private notes', area('card.private', card.privateNotes, v => put(card, 'privateNotes', v))),
    ...card.choices.map((choice, i) => choiceEditor(card, choice, i)),
    button('Add choice', () => change(() => {
      card.choices.push({ id: freeId('choice', card.choices.map(c => c.id)), label: 'New choice', success: {} });
    })),
    card.id !== pkg.start && button('Delete card', () => {
      if (confirm(`Delete "${card.title}" and every link to it?`)) change(() => { deleteCard(pkg, card.id); cardId = pkg.start; });
    }),
  ];
}

// ─── Event editor ────────────────────────────────────────────────────────────

function eventEditor(pkg: EventPackage) {
  const offer = pkg.favour;
  const cast = pkg.cast ?? [];
  return [
    field(open!.publishedId ? 'Id (fixed: the event is in the game)' : 'Id', Object.assign(
      input('ev.id', pkg.id, v => change(() => { pkg.id = v.trim(); })),
      { disabled: !!open!.publishedId && pkg.id === open!.publishedId },
    )),
    field('How it arrives', select('ev.trigger', pkg.trigger, [
      ['season', 'Drawn at the end of a season'],
      ['queued', 'Only when another event calls it'],
      ['favour', 'Offered as a favour to ask at dinner'],
    ], v => change(() => {
      setDinnerFavour(pkg, v === 'favour');
      if (v !== 'favour') pkg.trigger = v as EventPackage['trigger'];
    }))),
    offer && group('Favour at dinner',
      field('Listed as (may use {guest})', input('fav.label', offer.label, v => change(() => { offer.label = v; }))),
      field('What you stand to get', input('fav.gains', offer.gains, v => change(() => { offer.gains = v; }))),
      field('Base chance (%), empty for the usual', input('fav.base', offer.base, v => put(offer, 'base', v === '' ? undefined : Number(v)), 'number'))),
    field('Weight', input('ev.weight', pkg.weight, v => change(() => { pkg.weight = Number(v); }), 'number')),
    group('Seasons (none ticked means any)', el('div', { className: 'row' }, SEASONS.map((season, i) =>
      el('label', { className: 'row' }, el('input', {
        type: 'checkbox', checked: pkg.seasons?.includes(i) ?? false,
        onchange: () => {
          const next = SEASONS.map((_, n) => n).filter(n => (n === i) !== (pkg.seasons?.includes(n) ?? false));
          put(pkg, 'seasons', next.length ? next : undefined);
        },
      }), season)))),
    field('Only if (all must hold)', json('ev.conditions', pkg.conditions, v => change(() => { pkg.conditions = v; }))),
    group('Cast: people the text can call {role}',
      cast.map((role, i) => {
        const { role: called, from, ...limits } = role;
        return el('div', { className: 'row' },
          field('Role', input(`cast${i}.role`, called, v => change(() => { role.role = v.trim(); }))),
          field('Filled by', select(`cast${i}.from`, from, [['family', 'Family'], ['client', 'A client'], ['leader', 'A clan leader']],
            v => change(() => { cast[i] = { role: called, from: v } as CastRole; }))),
          field('Limits', json(`cast${i}.limits`, limits, v => change(() => { cast[i] = { ...v, role: called, from } as CastRole; }))),
          button('×', () => change(() => {
            cast.splice(i, 1);
            if (!cast.length) delete pkg.cast;
          }), { className: 'small' }));
      }),
      button('Add a role', () => change(() => {
        (pkg.cast ??= []).push({ role: freeId('person', cast.map(r => r.role), ''), from: 'leader' });
      }), { className: 'small' })),
    field('First card', select('ev.start', pkg.start, pkg.cards.map(c => [c.id, c.title || c.id]), v => change(() => { pkg.start = v; }))),
    field('Comment for Claude', area('ev.comments', pkg.comments, v => put(pkg, 'comments', v))),
    field('Private notes', area('ev.private', pkg.privateNotes, v => put(pkg, 'privateNotes', v))),
  ];
}

// ─── Preview ─────────────────────────────────────────────────────────────────

function phone(pkg: EventPackage, card: PackageCard) {
  const cast = sampleCast(pkg);
  const view = viewCard(pkg, card.id, sampleState(preview), cast);
  if (!view) return [];
  const text = (s: string) => fillEventText(s, {
    clientName: 'Titus', clientType: 'client', gensName: 'Brutus', gensSurname: 'Brutus', gensPlural: 'Bruti',
  });
  const dayCondition = pkg.conditions.find(c => c.type === 'dayChoice');
  const block = card.id === pkg.start
    && DAY_BLOCKS.find(b => dayCondition?.type === 'dayChoice' && b.id === dayCondition.block);
  // Everyone whose favour a choice here spends, to try it locked and open.
  const payers = [...new Set(card.choices.map(c => c.cost?.favour).filter((f): f is string => !!f)
    .map(f => cast[f.replace(/[{}]/g, '')]?.id ?? f))];

  return [
    el('div', { className: 'row' },
      field('Denarii', input('pv.den', preview.denarii, v => { preview.denarii = Number(v); redraw(); }, 'number')),
      field('Fides', input('pv.fid', preview.fides, v => { preview.fides = Number(v); redraw(); }, 'number')),
      field('Season', select('pv.season', String(preview.season), SEASONS.map((s, i) => [String(i), s]),
        v => { preview.season = Number(v); redraw(); }))),
    ...payers.map(id => el('label', { className: 'row' }, el('input', {
      type: 'checkbox', checked: preview.owed.includes(id),
      onchange: () => {
        preview.owed = preview.owed.includes(id) ? preview.owed.filter(o => o !== id) : [...preview.owed, id];
        redraw();
      },
    }), `${personName(id)} owes this family a favour`)),
    el('div', { className: 'phone' }, el('div', { className: 'card' },
      block && el('div', { className: 'block' }, block.label),
      el('img', { src: `/image/${encodeURIComponent(view.card.image)}`, alt: view.card.image }),
      el('div', { className: 'title' }, text(view.card.title)),
      el('div', { className: 'body' }, text(view.card.body)),
      view.choices.map(choice => {
        const factors = choice.factors.map(f => `${f.label} (${f.bonus >= 0 ? '+' : '−'}${Math.abs(f.bonus)})`);
        const notes = [choice.costText, ...factors, choice.detail].filter(Boolean).join(' · ');
        return el('div', { className: `choice${choice.locked ? ' locked' : ''}` },
          el('div', { className: 'label' }, el('span', {}, choice.label),
            choice.odds !== undefined && el('span', {}, `${choice.odds}%`)),
          notes && el('div', { className: 'notes' }, notes),
          choice.locked && el('div', { className: 'why' }, choice.locked));
      }))),
  ];
}

// ─── Page ────────────────────────────────────────────────────────────────────

function panel(list: string[]): Array<Child> {
  const pkg = open!.pkg;
  const card = pkg.cards.find(c => c.id === cardId) ?? pkg.cards[0];
  if (tab === 'Event') return eventEditor(pkg);
  if (tab === 'Problems') {
    if (!list.length) return ['No problems. This can be published.'];
    return list.map(p => el('div', {
      className: 'problem', title: p,
      onclick: () => {
        const target = cardOfProblem(p, pkg);
        if (target) { cardId = target; tab = 'Card'; } else tab = 'Event';
        redraw();
      },
    }, plainProblem(p, pkg)));
  }
  if (!card) return ['This event has no cards.'];
  return tab === 'Card' ? cardEditor(pkg, card) : phone(pkg, card);
}

/** A hand-broken file must still open far enough to say what is wrong, so a
 *  part that cannot be drawn does not take the others with it. */
function guard(build: () => Child | Child[]): Child[] {
  try {
    return [build()].flat();
  } catch (error) {
    return [el('p', {}, `This cannot be shown: ${(error as Error).message}. See Problems.`)];
  }
}

function draw() {
  const focused = (document.activeElement as HTMLElement | null)?.getAttribute('data-key');
  const scrolled = [...document.querySelectorAll('.panel, #flow, nav')].map(n => [n.scrollLeft, n.scrollTop]);
  let list: string[] = [];
  let body: Child[] = [el('div', { id: 'flow' }, el('p', {}, 'Open an event, or start a new one.'))];
  if (open) {
    list = problems();
    const pkg = open.pkg;
    body = [
      ...guard(() => flowchart(pkg, list)),
      el('aside', {},
        el('div', { className: 'tabs' }, TABS.map(t =>
          button(t === 'Problems' ? `Problems (${list.length})` : t, () => { tab = t; redraw(); }, { className: t === tab ? 'on' : '' }))),
        el('div', { className: 'panel' }, guard(() => panel(list)))),
    ];
  }

  const current = events.find(e => e.name === open?.name);
  const status = !open ? '' : [
    open.pkg.id,
    current?.live ? (current.draft ? 'in the game, with unpublished changes' : 'in the game') : 'draft',
    dirty() && 'not saved',
  ].filter(Boolean).join(' · ');

  document.body.replaceChildren(
    el('header', {},
      el('h1', {}, 'EVENT TOOL', el('small', {}, status)),
      button('Undo', undo, { disabled: !history.length }),
      button('Save', () => write('draft'), { disabled: !open }),
      button(`Check (${list.length})`, () => { tab = 'Problems'; redraw(); }, { disabled: !open }),
      button('Publish to game', () => write('publish'), { disabled: !open || list.length > 0, className: 'primary' })),
    el('main', {},
      el('nav', {},
        el('div', { onclick: create }, '+ New event'),
        events.map(e => el('div', {
          className: e.name === open?.name ? 'on' : '',
          onclick: () => { if (e.name !== open?.name && mayLeave()) show(e); },
        }, e.pkg.cards?.[0]?.title ?? e.name,
          el('small', {}, `${e.name} · ${e.pkg.cards?.length ?? 0} cards · ${e.live ? (e.draft ? 'changed' : 'live') : 'draft'}`)))),
      ...body.filter((b): b is Node => b instanceof Node)));

  // The image buttons get their pictures here, after the buttons exist.
  document.querySelectorAll<HTMLButtonElement>('.images button').forEach(b => {
    b.append(el('img', { src: `/image/${encodeURIComponent(b.title)}`, alt: '' }), b.title);
  });
  document.querySelectorAll('.panel, #flow, nav').forEach((n, i) => {
    if (scrolled[i]) [n.scrollLeft, n.scrollTop] = scrolled[i];
  });
  if (focused) document.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus();
}

// A redraw waits for the mouse to come up: leaving a field by clicking would
// otherwise replace the button before the click landed on it.
let pending = false;
let pressed = false;
function schedule() {
  // A timeout, so focus and the click have already happened.
  setTimeout(() => {
    if (pressed || !pending) return;
    pending = false;
    draw();
  });
}
function redraw() {
  pending = true;
  schedule();
}
window.addEventListener('pointerdown', () => { pressed = true; }, true);
for (const type of ['pointerup', 'pointercancel', 'blur']) {
  window.addEventListener(type, () => { pressed = false; schedule(); }, type !== 'blur');
}

for (const [key, value] of Object.entries(COLORS)) document.documentElement.style.setProperty(`--${key}`, value);
window.addEventListener('beforeunload', e => { if (dirty()) e.preventDefault(); });
reload().then(redraw);

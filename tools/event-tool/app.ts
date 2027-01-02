// The page. It draws everything again after each change; edits go through
// `change`, which keeps the undo history.

import { LOYALTY_STAGE_NAMES } from '../../src/engine/loyaltyEngine';
import { STAFF_ROLES } from '../../src/data/staffRoles';
import type { HouseholdRoleId } from '../../src/models/staff';
import { COLORS } from '../../src/utils/theme';
import { STARTING_CLANS } from '../../src/data/startingClans';
import { OFFICES, TRIBUNE_OFFICE } from '../../src/data/offices';
import { ALL_ASSET_DEFINITIONS } from '../../src/data/cityAssets';
import { DAY_BLOCKS, DAY_OPTION_TITLES } from '../../src/data/dayBlocks';
import { HOUSE_FURNISHINGS } from '../../src/data/houseFurnishings';
import { runContext, viewCard } from '../../src/engine/cardRunner';
import { CODE_EVENTS } from '../../src/data/codeEvents';
import { ALL_CITIES } from '../../src/data/cityDefinitions';
import { isCityEvent } from '../../src/engine/cityEventTokens';
import type { CityLimits } from '../../src/models/eventPackage';
import type { CardView } from '../../src/engine/cardRunner';
import { fillCast } from '../../src/engine/castEngine';
import { TRAIT_DEFINITIONS } from '../../src/data/traits';
import { splitEffect } from '../../src/engine/effectTokens';
import { fillEventText } from '../../src/utils/eventText';
import type {
  CastRole, EventPackage, Outcome, PackageCard, PackageChoice, PackageCondition, StateVar,
} from '../../src/models/eventPackage';
import type { CaseState, CaseValue, EventCast, EventCondition } from '../../src/models/event';
import { caseStateOf, isStateCondition, modifiersOf, valuesOf } from '../../src/engine/caseState';
import type { GameState } from '../../src/state/gameStore';
import { checkPackage } from './check';
import {
  NEW_FILE_NAME, SETTLEMENTS, addCard, addEffect, cardOfProblem, deleteCard, describeEffect, favourPeople, flowOf, formatPackage, freeId,
  newPackage, plainProblem, removeEffect, CONDITION_TYPES, newCondition, renameCard, setDinnerFavour, settleFavour, winFavour,
  changeTraitEffect, changeStrainEffect, changeLoyaltyEffect, staffPeople, hireStaffEffect, dismissStaffEffect, revealTraitEffect, changeAmbitionEffect, loyaltyPeople, eventPeople, addStateVar, deleteStateVar, newStateChange, newStateCondition, previewCaseState, renameStateVar, retypeStateVar,
} from './model';
import type { Settlement } from './model';
import { publishEvent, saveDraft } from './files';
import type { EventFile, WriteResult } from './files';
import { addPicture, connect, imageUrl, loadState, withFolders } from './browser/disk';
import { CLIENT_TYPES, CRISIS_TRACKS, FAMILIES, familyOdds, sampleCast, sampleState } from './sample';
import type { FamilyId, FamilyOdds, SampleOptions } from './sample';
import { atFile, awaitFollowUp, awaitHearing, choose, startPlay } from './play';
import type { Play } from './play';

const LEADERS = STARTING_CLANS.flatMap(c => c.leaders.map(l => ({ id: l.id, name: l.name })));
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const TABS = ['Card', 'Preview', 'Play', 'Event', 'Problems'] as const;

let events: EventFile[] = [];
let images: string[] = [];
/** The event being edited; `base` is the version on disk it was opened from. */
let open: { name: string; pkg: EventPackage; base?: string; saved: string; publishedId?: string } | undefined;
/** Half-filled forms, kept across redraws. */
const forms = new Map<string, Record<string, string>>();
let cardId = '';
let tab: (typeof TABS)[number] = 'Card';
let history: string[] = [];
/** The starting state the preview and the play-through share. */
let setup: SampleOptions = { family: 'standard', season: 0 };
let seed = 1;
let play: Play | undefined;
let moreState = false;
/** Case state the writer has set for the preview. */
let previewState: CaseState = {};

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

// ─── Pickers ─────────────────────────────────────────────────────────────────

const SKILL_OPTIONS: Array<[string, string]> = [['rhetoric', 'Rhetoric'], ['martial', 'Martial'], ['intrigus', 'Intrigus']];
const OPERATORS: Array<[string, string]> = [
  ['gte', 'at least'], ['gt', 'more than'], ['lte', 'at most'], ['lt', 'less than'], ['eq', 'exactly'],
];
const CRISES: Array<[string, string]> = CRISIS_TRACKS.map(t => [t, t]);
const OFFICE_OPTIONS: Array<[string, string]> = [...OFFICES, TRIBUNE_OFFICE].map(o => [o.id, o.name]);
const ASSET_OPTIONS: Array<[string, string]> = ALL_ASSET_DEFINITIONS.map(a => [a.id, a.name]);
const FURNISHING_OPTIONS: Array<[string, string]> = HOUSE_FURNISHINGS.map(f => [f.id, f.name]);
const STAFF_ROLE_OPTIONS: Array<[string, string]> = STAFF_ROLES.map(r => [r.id, r.name]);
const CITY_OPTIONS: Array<[string, string]> = ALL_CITIES.map(c => [c.id, c.name]);
const BLOCK_OPTIONS: Array<[string, string]> = DAY_BLOCKS.map(b => [b.id, b.label]);
const DAY_OPTIONS: Array<[string, string]> = Object.entries(DAY_OPTION_TITLES)
  .map(([id, title]) => [id, title.replace('{son}', 'a son').replace(/\{guests\}/, 'guests')]);

const checkbox = (label: string, checked: boolean, set: (on: boolean) => void) =>
  el('label', { className: 'row' },
    el('input', { type: 'checkbox', checked, onchange: (e: any) => set(e.target.checked) }), label);

const STATE_OPERATORS: Array<[string, string]> = [['eq', 'is'], ['ne', 'is not']];
const varNamed = (name: string) => open!.pkg.state?.find(v => v.name === name);
const varOptions = (): Array<[string, string]> => (open!.pkg.state ?? []).map(v => [v.name, v.name]);

/** A value of a variable: a list for flags and choices, a box for numbers. */
function valueControl(key: string, v: StateVar | undefined, value: CaseValue, set: (value: CaseValue) => void) {
  const values = v && valuesOf(v);
  return values
    ? select(key, String(value), values.map(o => [String(o), String(o)]),
      text => set(values.find(o => String(o) === text) ?? text))
    : input(key, String(value), text => set(Number(text)), 'number');
}

/** A condition as choices and numbers. `set` takes the whole new condition. */
function cardConditionEditor(key: string, c: PackageCondition, set: (c: PackageCondition) => void): HTMLElement {
  const vars = open!.pkg.state ?? [];
  const types: Array<[string, string]> = [
    ...Object.entries(CONDITION_TYPES),
    ...(vars.length ? [['state', 'This event’s state'] as [string, string]] : []),
  ];
  const type = select(`${key}.type`, c.type, types, v => set(
    v === 'state' ? newStateCondition(vars[0]) : newCondition(v as EventCondition['type'])));
  if (!isStateCondition(c)) return conditionEditor(key, c, set, type);
  const v = varNamed(c.name);
  return el('div', { className: 'row condition' }, type,
    select(`${key}.name`, c.name, varOptions(), name => set(newStateCondition(varNamed(name)!))),
    select(`${key}.op`, c.op, v?.type === 'number' ? OPERATORS : STATE_OPERATORS,
      op => set({ ...c, op: op as typeof c.op })),
    valueControl(`${key}.value`, v, c.value, value => set({ ...c, value })));
}

/** Whom a trait or strain condition asks about. */
function whoSelect(
  key: string, c: Extract<EventCondition, { type: 'trait' | 'strain' }>, set: (c: EventCondition) => void,
): HTMLElement {
  const roles = (open!.pkg.cast ?? []).filter(r => r.from !== 'client').map(r => r.role);
  return select(`${key}.who`, c.who ?? '', [['', 'anyone in the house'], ['pater', 'the paterfamilias'],
    ...roles.map(r => [r, `{${r}}`] as [string, string]),
    ...STAFF_ROLE_OPTIONS.map(([id, name]) => [id, `the ${name.toLowerCase()}`] as [string, string])],
  who => {
    const { who: _was, ...rest } = c;
    set(who ? { ...rest, who } : rest);
  });
}

/** A condition on the game. `type` is the picker to head it with. */
function conditionEditor(
  key: string, c: EventCondition, set: (c: EventCondition) => void, type?: HTMLElement,
): HTMLElement {
  const pick = (part: string, options: Array<[string, string]>, numeric = false) => {
    const now = String((c as any)[part]);
    return select(`${key}.${part}`, now, options,
      v => set({ ...c, [part]: numeric ? Number(v) : v } as EventCondition));
  };
  const amount = () => input(`${key}.value`, (c as any).value,
    v => set({ ...c, value: Number(v) } as EventCondition), 'number');
  type ??= select(`${key}.type`, c.type, Object.entries(CONDITION_TYPES),
    v => set(newCondition(v as EventCondition['type'])));

  const parts = ((): Child[] => {
    switch (c.type) {
      case 'season': return [pick('index', SEASONS.map((s, i) => [String(i), s]), true)];
      case 'flag': return [
        input(`${key}.key`, c.key, v => set({ ...c, key: v.trim() })),
        select(`${key}.equals`, String(c.equals), [['true', 'is set'], ['false', 'is not set']],
          v => set({ ...c, equals: v === 'true' })),
      ];
      case 'resource': return [pick('key', [
        ['fides', 'Fides'], ['denarii', 'denarii'], ['lifetimeDignitas', 'lifetime Dignitas'], ['crisisLevel', 'crisis level'],
      ]), pick('op', OPERATORS), amount()];
      case 'rome': return [pick('key', [['stability', 'stability'], ['plebs', 'plebs'], ['treasury', 'treasury']]),
        pick('op', OPERATORS), amount()];
      case 'crisisTrack': return [pick('track', CRISES), pick('op', OPERATORS), amount()];
      case 'multiCrisis': {
        const list = c.conditions;
        const replace = (i: number, part: object) =>
          set({ ...c, conditions: list.map((item, n) => (n === i ? { ...item, ...part } : item)) });
        return [el('div', {},
          list.map((item, i) => el('div', { className: 'row' },
            select(`${key}.t${i}`, item.track, CRISES, v => replace(i, { track: v })),
            select(`${key}.o${i}`, item.op, OPERATORS, v => replace(i, { op: v })),
            input(`${key}.v${i}`, item.value, v => replace(i, { value: Number(v) }), 'number'),
            button('×', () => set({ ...c, conditions: list.filter((_, n) => n !== i) }), { className: 'small' }))),
          button('Add a crisis', () => set({ ...c, conditions: [...list, { track: 'unrest', op: 'gte', value: 30 }] }),
            { className: 'small' }))];
      }
      case 'hasClient': return [pick('clientType', CLIENT_TYPES)];
      case 'clientCount': return [pick('clientType', CLIENT_TYPES), pick('op', OPERATORS), amount()];
      case 'office': return [pick('held', OFFICE_OPTIONS)];
      case 'asset': return [pick('definitionId', ASSET_OPTIONS)];
      case 'furnishing': return [pick('id', FURNISHING_OPTIONS),
        select(`${key}.equals`, String(c.equals), [['true', 'is there'], ['false', 'is not there']],
          v => set({ ...c, equals: v === 'true' }))];
      case 'dayChoice': return [pick('block', BLOCK_OPTIONS), pick('option', DAY_OPTIONS)];
      case 'staff': return [
        pick('role', STAFF_ROLE_OPTIONS),
        select(`${key}.filled`, String(c.filled), [['true', 'is filled'], ['false', 'is empty']],
          v => set({ ...c, filled: v === 'true' })),
      ];
      case 'until': return [
        input(`${key}.yearBC`, c.yearBC, v => set({ ...c, yearBC: Number(v) }), 'number'),
        el('span', {}, 'BC'),
      ];
      case 'trait': return [
        whoSelect(key, c, set),
        select(`${key}.equals`, String(c.equals), [['true', 'has'], ['false', 'does not have']],
          v => set({ ...c, equals: v === 'true' })),
        pick('id', TRAIT_OPTIONS),
      ];
      case 'strain': return [whoSelect(key, c, set), pick('op', OPERATORS), amount()];
      case 'loyalty': return [
        select(`${key}.who`, c.who ?? '',
          [['', 'any relative'], ...loyaltyPeople(open!.pkg).map(p => [p.id.replace(/[{}]/g, ''), p.name] as [string, string])],
          who => {
            const { who: _was, ...rest } = c;
            set(who ? { ...rest, who } : rest);
          }),
        pick('stage', Object.entries(LOYALTY_STAGE_NAMES)),
        select(`${key}.orWorse`, String(!!c.orWorse), [['false', 'exactly'], ['true', 'or worse']],
          v => set({ ...c, orWorse: v === 'true' })),
      ];
      default: return [];
    }
  })();
  return el('div', { className: 'row condition' }, type, ...parts.filter((p): p is Node => p instanceof Node));
}

/** Who fits a leader or family role at the start of a game, for each family. */
function fits(role: CastRole): string {
  return (Object.keys(FAMILIES) as FamilyId[]).map(family => {
    const state = sampleState({ ...setup, family });
    const names: string[] = [];
    const taken = new Set<string>();
    // Draw until nobody new turns up.
    for (;;) {
      const without = {
        ...state,
        family: state.family.filter(c => !taken.has(c.id)),
        clients: state.clients.filter(c => !taken.has(c.id)),
        clans: state.clans.map(clan => ({ ...clan, leaders: clan.leaders.filter(l => !taken.has(l.id)) })),
        staff: state.staff.filter(s => !taken.has(s.id)),
      } as GameState;
      const member = fillCast([role], without, () => 0)?.[role.role];
      if (!member) break;
      taken.add(member.id);
      names.push(member.name);
    }
    return `${FAMILIES[family]}: ${names.join(', ') || 'no one'}`;
  }).join(' · ');
}

function castLimits(key: string, role: CastRole, set: (role: CastRole) => void): Child[] {
  const limit = (part: string, value: unknown) => {
    const next: any = { ...role, [part]: value };
    if (value === undefined) delete next[part];
    set(next);
  };
  const number = (part: string, label: string, value: number | undefined) =>
    field(label, input(`${key}.${part}`, value, v => limit(part, v === '' ? undefined : Number(v)), 'number'));
  if (role.from === 'client') {
    return [field('Of type', select(`${key}.type`, role.clientType ?? '', [['', 'any'], ...CLIENT_TYPES],
      v => limit('clientType', v || undefined)))];
  }
  const traits = (part: 'trait' | 'withoutTrait', label: string, value: string | undefined) =>
    field(label, select(`${key}.${part}`, value ?? '', [['', 'any'], ...TRAIT_OPTIONS], v => limit(part, v || undefined)));
  const byTrait = el('div', { className: 'row' },
    traits('trait', 'Who has the trait', role.trait),
    traits('withoutTrait', 'and does not have', role.withoutTrait));
  const loyalty = (value: string | undefined) =>
    field('Loyalty this bad or worse', select(`${key}.loyalty`, value ?? '',
      [['', 'any'], ...Object.entries(LOYALTY_STAGE_NAMES)], v => limit('loyalty', v || undefined)));
  if (role.from === 'staff') {
    return [el('div', { className: 'row' },
      field('Holding the role', select(`${key}.staffRole`, role.staffRole ?? '',
        [['', 'any'], ...STAFF_ROLE_OPTIONS], v => limit('staffRole', v || undefined))),
      loyalty(role.loyalty)), byTrait];
  }
  if (role.from === 'leader') {
    return [el('div', { className: 'row' },
      number('minRelationship', 'Regard for you at least (−100 to 100)', role.minRelationship),
      number('maxRelationship', 'and at most', role.maxRelationship)), byTrait];
  }
  const relations = ['spouse', 'son', 'daughter', 'brother', 'sister'] as const;
  return [
    el('div', { className: 'row' }, relations.map(r => checkbox(r, role.relation?.includes(r) ?? false, on => {
      const next = relations.filter(o => (o === r ? on : role.relation?.includes(o)));
      limit('relation', next.length ? next : undefined);
    }))),
    el('div', { className: 'row' },
      number('minAge', 'Age at least', role.minAge),
      number('maxAge', 'and at most', role.maxAge),
      loyalty(role.loyalty)),
    byTrait,
  ];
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
const TRAIT_OPTIONS: Array<[string, string]> = TRAIT_DEFINITIONS.map(t => [t.id, t.name]);

const personName = (id: string) => {
  const holder = STAFF_ROLES.find(r => r.id === id);
  if (holder) return `The ${holder.name.toLowerCase()}`;
  return id === 'pater' ? 'The paterfamilias' : LEADERS.find(l => l.id === id)?.name ?? id;
};

async function reload() {
  const state = await loadState();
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
  play = undefined;
  previewState = {};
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
  play = undefined;
  previewState = {};
  cardId = 'start';
  history = [];
  tab = 'Card';
  redraw();
}

async function write(route: 'draft' | 'publish', force = false): Promise<void> {
  if (!open) return;
  const { name, pkg, base } = open;
  let result: WriteResult;
  try {
    result = await withFolders(folders => (route === 'draft'
      ? saveDraft(folders, name, pkg, base, force)
      : publishEvent(folders, name, pkg, base)));
  } catch (error) {
    return alert(`Not saved: ${(error as Error).message}`);
  }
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
    // An edge that goes back, as to a hub, swings round the side.
    path.setAttribute('d', to.y > from.y
      ? `M${from.x + 85} ${from.y + 62} L${to.x + 85} ${to.y}`
      : `M${from.x + 170} ${from.y + 40} C${from.x + 215} ${from.y + 40} ${to.x + 215} ${to.y + 15} ${to.x + 170} ${to.y + 15}`);
    path.setAttribute('fill', 'none');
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
        card.hub && 'hub',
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
    file.arrayBuffer().then(async bytes => {
      const key = await addPicture(file.name, bytes);
      await reload();
      change(() => { card.image = key; });
    }).catch(error => alert(`Image not added: ${(error as Error).message}`));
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

/** Forms that write trait effects. */
function traitForm(key: string, out: Outcome) {
  const id = `${cardId}.${key}.trait`;
  const form = forms.get(id) ?? { who: '', trait: '' };
  forms.set(id, form);
  const add = (gain: boolean) => () => {
    if (!form.who || !form.trait) return alert('Choose a person and a trait.');
    change(() => {
      addEffect(out, changeTraitEffect(gain, form.who, form.trait));
      forms.delete(id);
    });
  };
  const people = eventPeople(open!.pkg, LEADERS).map(p => [p.id, p.name] as [string, string]);
  return el('div', { className: 'row' },
    select(`${key}.twho`, form.who, [['', 'who?'], ...people], v => { form.who = v; }),
    select(`${key}.ttrait`, form.trait, [['', 'which trait?'], ...TRAIT_OPTIONS], v => { form.trait = v; }),
    button('Give trait', add(true), { className: 'small' }),
    button('Take trait', add(false), { className: 'small' }));
}

/** Writes strain effects. */
function strainForm(key: string, out: Outcome) {
  const id = `${cardId}.${key}.strain`;
  const form = forms.get(id) ?? { who: '', amount: '10' };
  forms.set(id, form);
  const people = eventPeople(open!.pkg, LEADERS).map(p => [p.id, p.name] as [string, string]);
  return el('div', { className: 'row' },
    select(`${key}.swho`, form.who, [['', 'who?'], ...people], v => { form.who = v; }),
    el('input', {
      type: 'number', value: form.amount, 'data-key': `${key}.samount`,
      oninput: (e: any) => { form.amount = e.target.value; },
    }),
    button('Change strain', () => {
      const amount = Math.trunc(Number(form.amount));
      if (!form.who || !amount) return alert('Choose a person and how much; below zero eases it.');
      change(() => {
        addEffect(out, changeStrainEffect(form.who, amount));
        forms.delete(id);
      });
    }, { className: 'small' }));
}

/** Writes effects on the household staff. */
function staffForm(key: string, out: Outcome) {
  const id = `${cardId}.${key}.staff`;
  const form = forms.get(id) ?? { role: '', name: '', who: '' };
  forms.set(id, form);
  const add = (effect: string) => change(() => {
    addEffect(out, effect);
    forms.delete(id);
  });
  const act = (label: string, effect: (who: string) => string) => button(label, () => {
    if (!form.who) return alert('Choose whom.');
    add(effect(form.who));
  }, { className: 'small' });
  const people = staffPeople(open!.pkg).map(p => [p.id, p.name] as [string, string]);
  return [
    el('div', { className: 'row' },
      select(`${key}.hrole`, form.role, [['', 'which role?'], ...STAFF_ROLE_OPTIONS], v => { form.role = v; }),
      el('input', {
        placeholder: 'name of the newcomer', value: form.name, 'data-key': `${key}.hname`,
        oninput: (e: any) => { form.name = e.target.value; },
      }),
      button('Hire', () => {
        if (!form.role || !form.name.trim()) return alert('Choose a role and give a name.');
        add(hireStaffEffect(form.role, form.name));
      }, { className: 'small' })),
    el('div', { className: 'row' },
      select(`${key}.dwho`, form.who, [['', 'who of the household?'], ...people], v => { form.who = v; }),
      act('Dismiss', dismissStaffEffect),
      act('Bring out a hidden trait', revealTraitEffect)),
  ];
}

/** Writes loyalty effects, for the event's relatives and the staff. */
function loyaltyForm(key: string, out: Outcome) {
  const roles = loyaltyPeople(open!.pkg);
  const id = `${cardId}.${key}.loyalty`;
  const form = forms.get(id) ?? { who: '', amount: '-10' };
  forms.set(id, form);
  return el('div', { className: 'row' },
    select(`${key}.lwho`, form.who, [['', 'who?'], ...roles.map(p => [p.id, p.name] as [string, string])], v => { form.who = v; }),
    el('input', {
      type: 'number', value: form.amount, 'data-key': `${key}.lamount`,
      oninput: (e: any) => { form.amount = e.target.value; },
    }),
    button('Change loyalty', () => {
      const amount = Math.trunc(Number(form.amount));
      if (!form.who || !amount) return alert('Choose a relative and how much; below zero lowers it.');
      change(() => {
        addEffect(out, changeLoyaltyEffect(form.who, amount));
        forms.delete(id);
      });
    }, { className: 'small' }));
}

/** Writes effects on what is known of someone's ambition. */
function ambitionForm(key: string, out: Outcome) {
  const id = `${cardId}.${key}.ambition`;
  const form = forms.get(id) ?? { who: '', steps: '1' };
  forms.set(id, form);
  // The pater has no hidden ambition.
  const people = eventPeople(open!.pkg, LEADERS).filter(p => p.id !== 'pater').map(p => [p.id, p.name] as [string, string]);
  return el('div', { className: 'row' },
    select(`${key}.awho`, form.who, [['', 'who?'], ...people], v => { form.who = v; }),
    select(`${key}.asteps`, form.steps, [['1', 'one step more'], ['2', 'two steps more'], ['-1', 'one step less']], v => { form.steps = v; }),
    button('Change what is known of their ambition', () => {
      if (!form.who) return alert('Choose a person.');
      change(() => {
        addEffect(out, changeAmbitionEffect(form.who, Number(form.steps)));
        forms.delete(id);
      });
    }, { className: 'small' }));
}

function stateChanges(key: string, out: Outcome): Child[] {
  const vars = open!.pkg.state ?? [];
  if (!vars.length) return [];
  const drop = (i: number) => change(() => {
    out.changes!.splice(i, 1);
    if (!out.changes!.length) delete out.changes;
  });
  return [
    ...(out.changes ?? []).map((c, i) => el('div', { className: 'row' },
      select(`${key}.s${i}`, c.name, varOptions(), name => change(() => { out.changes![i] = newStateChange(varNamed(name)!); })),
      el('span', {}, 'add' in c ? 'goes up by' : 'becomes'),
      'add' in c
        ? input(`${key}.sv${i}`, c.add, v => change(() => { c.add = Math.trunc(Number(v)); }), 'number')
        : valueControl(`${key}.sv${i}`, varNamed(c.name), c.to, to => change(() => { c.to = to; })),
      button('×', () => drop(i), { className: 'small' }))),
    button('Change state', () => change(() => { (out.changes ??= []).push(newStateChange(vars[0])); }), { className: 'small' }),
  ];
}

function outcomeEditor(key: string, title: string, out: Outcome) {
  const pkg = open!.pkg;
  if (isCityEvent(pkg)) {
    return group(title,
      field('What the player reads afterwards', area(`${key}.text`, out.text, v => put(out, 'text', v))),
      field('Effects, e.g. rel:+8,corruption:-5 (rel, localSupport, infra, corruption, gold, fides, imperium, lifetimeDignitas)',
        input(`${key}.city`, out.effects, v => put(out, 'effects', v))));
  }
  const later = out.followUp;
  let other = '';
  return group(title,
    field('What the player reads afterwards', area(`${key}.text`, out.text, v => put(out, 'text', v))),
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
    traitForm(key, out),
    strainForm(key, out),
    loyaltyForm(key, out),
    staffForm(key, out),
    ambitionForm(key, out),
    stateChanges(key, out),
    el('div', { className: 'row' },
      el('input', {
        placeholder: 'other effect, e.g. fides+3 or leaderRel:{creditor}:-2', 'data-key': `${key}.other`,
        oninput: (e: any) => { other = e.target.value; },
      }),
      button('Add', () => other.trim() && change(() => addEffect(out, other)), { className: 'small' })));
}

function oddsLine(choice: PackageChoice, odds: Partial<Record<FamilyId, FamilyOdds>>) {
  const parts = (Object.keys(FAMILIES) as FamilyId[]).map(family => {
    const found = odds[family]?.choices[choice.id];
    if (!found || (found.odds === undefined && !found.locked)) return '';
    const chance = found.odds === undefined ? '' : `${found.odds}%`;
    return `${FAMILIES[family]} ${[chance, found.locked && `locked (${found.locked})`].filter(Boolean).join(', ')}`;
  }).filter(Boolean);
  return parts.length > 0 && el('div', { className: 'odds' }, `Odds for a new ${parts.join(' · ')}`);
}

function choiceEditor(
  card: PackageCard, choice: PackageChoice, i: number, odds: Partial<Record<FamilyId, FamilyOdds>>,
) {
  const key = `c${i}`;
  const cost = choice.cost ?? {};
  const setCost = (part: 'denarii' | 'fides' | 'imperium' | 'favour', value: unknown) => {
    const next: any = { ...cost, [part]: value };
    if (!value) delete next[part];
    put(choice, 'cost', Object.keys(next).length ? next : undefined);
  };
  const check = choice.check;
  return group(`Choice ${i + 1}`,
    oddsLine(choice, odds),
    field('Label', input(`${key}.label`, choice.label, v => change(() => { choice.label = v; }))),
    field('What the player is told it does', input(`${key}.detail`, choice.detail, v => put(choice, 'detail', v))),
    el('div', { className: 'row' },
      field('Costs denarii', input(`${key}.den`, cost.denarii, v => setCost('denarii', Number(v)), 'number')),
      field('Costs Fides', input(`${key}.fid`, cost.fides, v => setCost('fides', Number(v)), 'number')),
      field('Costs Imperium', input(`${key}.imp`, cost.imperium, v => setCost('imperium', Number(v)), 'number')),
      field('Costs a favour from', personSelect(`${key}.fav`, cost.favour ?? '', 'nobody', v => setCost('favour', v)))),
    group('Left off the card unless',
      (choice.shownIf ?? []).map((condition, j) => el('div', { className: 'row' },
        cardConditionEditor(`${key}.shown${j}`, condition, v => change(() => { choice.shownIf![j] = v; })),
        button('×', () => change(() => {
          choice.shownIf!.splice(j, 1);
          if (!choice.shownIf!.length) delete choice.shownIf;
        }), { className: 'small' }))),
      button('Add a condition', () => change(() => {
        const vars = open!.pkg.state;
        (choice.shownIf ??= []).push(vars?.length ? newStateCondition(vars[0]) : newCondition('season'));
      }), { className: 'small' })),
    group('Locked unless',
      (choice.requires ?? []).map((r, j) => el('div', { className: 'block-edit' },
        cardConditionEditor(`${key}.req${j}`, r.condition, v => change(() => { r.condition = v; })),
        el('div', { className: 'row' },
          field('Reason shown', input(`${key}.why${j}`, r.reason, v => change(() => { r.reason = v; }))),
          button('×', () => change(() => {
            choice.requires!.splice(j, 1);
            if (!choice.requires!.length) delete choice.requires;
          }), { className: 'small' })))),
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
    check && field('Kind of check', select(`${key}.kind`, 'atLeast' in check ? 'fixed' : 'chance',
      [['chance', 'A percentage chance'], ['fixed', 'Succeeds if a skill meets a number']],
      kind => change(() => {
        choice.check = kind === 'fixed' ? { skill: 'rhetoric', atLeast: 5 } : { base: 50, modifiers: [] };
      }))),
    check && 'atLeast' in check && group('Check',
      field('Skill', select(`${key}.skill`, check.skill, SKILL_OPTIONS,
        v => change(() => { check.skill = v as typeof check.skill; }))),
      field('Must be at least', input(`${key}.atLeast`, check.atLeast,
        v => change(() => { check.atLeast = Math.trunc(Number(v)); }), 'number'))),
    check && 'modifiers' in check && group('Check',
      field('Base chance (%)', input(`${key}.base`, check.base, v => change(() => { check.base = Number(v); }), 'number')),
      check.modifiers.map((m, j) => el('div', { className: 'row wrap' },
        m.type === 'skill'
          ? [
            field('Skill', select(`${key}.m${j}`, m.skill, SKILL_OPTIONS,
              v => change(() => { m.skill = v as typeof m.skill; }))),
            field('Per point', input(`${key}.mp${j}`, m.perPoint, v => change(() => { m.perPoint = Number(v); }), 'number')),
          ]
          : [
            el('div', { className: 'wide' },
              cardConditionEditor(`${key}.m${j}`, m.condition, v => change(() => { m.condition = v; }))),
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

/** Other texts for other case states: the first whose conditions all hold shows. */
function variantsEditor(card: PackageCard): Child {
  const vars = open!.pkg.state ?? [];
  if (!vars.length) return false;
  return group('Other text, shown instead when',
    (card.variants ?? []).map((variant, i) => el('div', { className: 'block-edit' },
      variant.when.map((c, j) => el('div', { className: 'row condition' },
        select(`v${i}.w${j}.name`, c.name, varOptions(),
          name => change(() => { variant.when[j] = newStateCondition(varNamed(name)!); })),
        select(`v${i}.w${j}.op`, c.op, varNamed(c.name)?.type === 'number' ? OPERATORS : STATE_OPERATORS,
          op => change(() => { c.op = op as typeof c.op; })),
        valueControl(`v${i}.w${j}.value`, varNamed(c.name), c.value, value => change(() => { c.value = value; })))),
      field('Text', area(`v${i}.body`, variant.body, v => change(() => { variant.body = v; }))),
      button('Remove this text', () => change(() => {
        card.variants!.splice(i, 1);
        if (!card.variants!.length) delete card.variants;
      }), { className: 'small' }))),
    button('Add a text', () => change(() => {
      (card.variants ??= []).push({ when: [newStateCondition(vars[0])], body: card.body });
    }), { className: 'small' }));
}

/** Both families' odds; a package too broken to run shows none. */
function bothOdds(pkg: EventPackage, id: string): Partial<Record<FamilyId, FamilyOdds>> {
  try {
    return { standard: familyOdds(pkg, id, 'standard'), sergii: familyOdds(pkg, id, 'sergii') };
  } catch {
    return {};
  }
}

/** Says what of this card the game's code decides or fills. */
function codeNote(pkg: EventPackage, card: PackageCard) {
  const code = CODE_EVENTS[pkg.id];
  if (!code) return false;
  const choices = card.id === pkg.start ? code.choices : code.later?.[card.id];
  const fills = card.id === pkg.start ? Object.keys(code.fills).map(k => `{${k}}`) : [];
  const text = [
    choices && `What the choices "${choices.join('", "')}" do is decided by the game's code, `
      + 'so they cannot be removed or added to. The text is yours to change.',
    fills.length && `The game fills ${fills.join(', ')}.`,
    card.id === pkg.start && code.writesText
      && "The game writes this card's text itself (and often its title), so changes to them here do not show in play.",
  ].filter(Boolean).join(' ');
  return !!text && el('p', { className: 'odds' }, text);
}

function cardEditor(pkg: EventPackage, card: PackageCard) {
  const odds = bothOdds(pkg, card.id);
  return [
    field('Card name in the file', input('card.id', card.id, v => {
      const id = v.trim();
      if (id === card.id) return;
      if (!id || pkg.cards.some(c => c.id === id)) { alert('That name is empty or taken.'); return redraw(); }
      change(() => { renameCard(pkg, card.id, id); cardId = id; });
    })),
    field('Title', input('card.title', card.title, v => change(() => { card.title = v; }))),
    field('Text', area('card.body', card.body, v => change(() => { card.body = v; }))),
    variantsEditor(card),
    codeNote(pkg, card),
    checkbox('A hub: the player comes back to this card', !!card.hub, on => put(card, 'hub', on || undefined)),
    field('Image', el('div', { className: 'images' }, images.map(key =>
      button('', () => change(() => { card.image = key; }), { className: card.image === key ? 'on' : '', title: key })))),
    button('Add image…', () => addImageFor(card), { className: 'small' }),
    field('Comment for Claude', area('card.comments', card.comments, v => put(card, 'comments', v))),
    field('Private notes', area('card.private', card.privateNotes, v => put(card, 'privateNotes', v))),
    ...card.choices.map((choice, i) => choiceEditor(card, choice, i, odds)),
    button('Add choice', () => change(() => {
      card.choices.push({ id: freeId('choice', card.choices.map(c => c.id)), label: 'New choice', success: {} });
    })),
    card.id !== pkg.start && button('Delete card', () => {
      if (confirm(`Delete "${card.title}" and every link to it?`)) change(() => { deleteCard(pkg, card.id); cardId = pkg.start; });
    }),
  ];
}

// ─── State editor ────────────────────────────────────────────────────────────

const ROLLED = '';

function stateVarEditor(pkg: EventPackage, v: StateVar, i: number) {
  const key = `var${i}`;
  const starts = () => {
    const values = valuesOf(v)!.map(o => [String(o), String(o)] as [string, string]);
    const start = (v as { start?: CaseValue }).start;
    return field('Starts as', select(`${key}.start`, start === undefined ? ROLLED : String(start),
      [[ROLLED, 'rolled each time: the truth of this run'], ...values],
      text => put(v, 'start', text === ROLLED ? undefined : v.type === 'flag' ? text === 'true' : text)));
  };
  return el('div', { className: 'block-edit' },
    el('div', { className: 'row' },
      field('Name', input(`${key}.name`, v.name, text => {
        const name = text.trim();
        if (name === v.name) return;
        if (!/^\w+$/.test(name) || pkg.state!.some(o => o.name === name)) {
          alert('Use letters, numbers and underscores, and a name not already taken.');
          return redraw();
        }
        change(() => { renameStateVar(pkg, v.name, name); });
      })),
      field('Holds', select(`${key}.type`, v.type,
        [['flag', 'True or false'], ['number', 'A number'], ['choice', 'One of a list']],
        type => {
          if (!confirm(`Change what "${v.name}" holds? Everything that reads or changes it is removed.`)) return redraw();
          change(() => retypeStateVar(pkg, v.name, type as StateVar['type']));
        })),
      button('×', () => {
        if (confirm(`Delete "${v.name}" and everything that reads or changes it?`)) change(() => deleteStateVar(pkg, v.name));
      }, { className: 'small' })),
    v.type === 'choice' && field('Options, separated by commas', input(`${key}.options`, v.options.join(', '), text => change(() => {
      v.options = listOf(text);
      if (v.start !== undefined && !v.options.includes(v.start)) delete v.start;
    }))),
    v.type === 'number'
      ? el('div', { className: 'row' }, (['start', 'min', 'max'] as const).map(part =>
        field({ start: 'Starts at', min: 'Lowest (0)', max: 'Highest' }[part], input(`${key}.${part}`, v[part],
          text => put(v, part, text === '' && part === 'min' ? undefined : Math.trunc(Number(text))), 'number'))))
      : starts());
}

// ─── Event editor ────────────────────────────────────────────────────────────

function cityLimits(pkg: EventPackage) {
  const limits = pkg.city ?? {};
  const limit = (part: keyof CityLimits, value: unknown) => {
    const next: any = { ...limits, [part]: value };
    if (value === undefined || value === '') delete next[part];
    put(pkg, 'city', Object.keys(next).length ? next : undefined);
  };
  const atLeast = (label: string, part: 'minRelationship' | 'minLocalSupport') =>
    field(label, input(`city.${part}`, limits[part], v => limit(part, v === '' ? undefined : Number(v)), 'number'));
  return group('Which cities (empty means any)',
    field('Only this city', select('city.region', limits.region ?? '', [['', 'any'], ...CITY_OPTIONS],
      v => limit('region', v))),
    el('div', { className: 'row' },
      atLeast('Relationship at least', 'minRelationship'), atLeast('Local support at least', 'minLocalSupport')));
}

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
      ['governor', 'Arises in a city you govern'],
      ['ambassador', 'Arises in a city you are ambassador to'],
    ], v => change(() => {
      setDinnerFavour(pkg, v === 'favour');
      if (v !== 'favour') pkg.trigger = v as EventPackage['trigger'];
      if (!isCityEvent(pkg)) delete pkg.city;
      else delete pkg.attackOn;
    }))),
    isCityEvent(pkg) && cityLimits(pkg),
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
    !isCityEvent(pkg) && field('An attack on (a bodyguard raises every check)', select('ev.attackOn', pkg.attackOn ?? '', [
      ['', 'Nobody: not an attack'],
      ['pater', 'The paterfamilias'],
      ...cast.filter(r => r.from === 'family').map(r => [r.role, `{${r.role}}`] as [string, string]),
    ], v => put(pkg, 'attackOn', v))),
    group('Only if (all must hold)',
      pkg.conditions.map((condition, i) => el('div', { className: 'row' },
        conditionEditor(`ev.cond${i}`, condition, v => change(() => { pkg.conditions[i] = v; })),
        button('×', () => change(() => { pkg.conditions.splice(i, 1); }), { className: 'small' }))),
      button('Add a condition', () => change(() => { pkg.conditions.push(newCondition('season')); }), { className: 'small' })),
    ...Object.entries(isCityEvent(pkg) ? {} : bothOdds(pkg, pkg.start)).map(([family, odds]) => el('div', { className: 'odds' },
      odds.barred.length
        ? `A new ${FAMILIES[family as FamilyId]} family would not see this: ${odds.barred.join('; ')}.`
        : `A new ${FAMILIES[family as FamilyId]} family can see this.`)),
    group('State: what the event remembers',
      (pkg.state ?? []).map((v, i) => stateVarEditor(pkg, v, i)),
      button('Add a variable', () => change(() => { addStateVar(pkg); }), { className: 'small' })),
    group('Cast: people the text can call {role}',
      cast.map((role, i) => el('div', { className: 'block-edit' },
        el('div', { className: 'row' },
          field('Role', input(`cast${i}.role`, role.role, v => change(() => { role.role = v.trim(); }))),
          field('Filled by', select(`cast${i}.from`, role.from,
            [['family', 'Family'], ['client', 'A client'], ['leader', 'A clan leader'], ['staff', 'Household staff']],
            v => change(() => { cast[i] = { role: role.role, from: v } as CastRole; }))),
          button('×', () => change(() => {
            cast.splice(i, 1);
            if (!cast.length) delete pkg.cast;
          }), { className: 'small' })),
        castLimits(`cast${i}`, role, next => change(() => { cast[i] = next; })),
        el('small', {}, `Fits now. ${fits(role)}`))),
      button('Add a role', () => change(() => {
        (pkg.cast ??= []).push({ role: freeId('person', cast.map(r => r.role), ''), from: 'leader' });
      }), { className: 'small' })),
    field('First card', select('ev.start', pkg.start, pkg.cards.map(c => [c.id, c.title || c.id]), v => change(() => { pkg.start = v; }))),
    field('Comment for Claude', area('ev.comments', pkg.comments, v => put(pkg, 'comments', v))),
    field('Private notes', area('ev.private', pkg.privateNotes, v => put(pkg, 'privateNotes', v))),
  ];
}

// ─── Preview and play ────────────────────────────────────────────────────────

/** The card as the phone shows it; `take` makes the choices pressable. */
function phone(pkg: EventPackage, view: CardView, state: GameState, take?: (choiceId: string) => void) {
  const text = (s: string) => fillEventText(s, {
    gensName: state.gensName, gensSurname: state.gensSurname, gensPlural: state.gensPlural,
  });
  const dayCondition = pkg.conditions.find(c => c.type === 'dayChoice');
  const block = view.card.id === pkg.start
    && DAY_BLOCKS.find(b => dayCondition?.type === 'dayChoice' && b.id === dayCondition.block);
  return el('div', { className: 'phone' }, el('div', { className: 'card' },
    block && el('div', { className: 'block' }, block.label),
    // As on the phone, a card whose picture does not exist yet shows none.
    imageUrl(view.card.image) && el('img', { src: imageUrl(view.card.image), alt: view.card.image }),
    el('div', { className: 'title' }, text(view.card.title)),
    el('div', { className: 'body' }, text(view.card.body)),
    view.choices.map(choice => {
      const factors = choice.factors.map(f => `${f.label} (${f.bonus >= 0 ? '+' : '−'}${Math.abs(f.bonus)})`);
      const why = choice.threshold ? [choice.threshold]
        : choice.base === undefined ? [] : [`Base ${choice.base}`, ...factors];
      const notes = [choice.costText, ...why, choice.detail].filter(Boolean).join(' · ');
      const effects = (heading: string, lines: typeof choice.success) => lines.length > 0 && el('div', { className: 'effects' },
        el('b', {}, heading), ...lines.map(l => el('span', { className: l.tone }, l.text)));
      const chance = choice.threshold ? (choice.odds ? 'Will succeed' : 'Will fail') : `${choice.odds}%`;
      const open = take && !choice.locked;
      return el('div', {
        className: `choice${choice.locked ? ' locked' : ''}${open ? ' open' : ''}`,
        onclick: open ? () => take(choice.id) : null,
      },
        el('div', { className: 'label' }, el('span', {}, choice.label),
          choice.odds !== undefined && el('span', {}, chance)),
        notes && el('div', { className: 'notes' }, notes),
        choice.locked && el('div', { className: 'why' }, choice.locked),
        effects(choice.failure ? 'Success' : 'Effect', choice.success),
        choice.failure && effects('Failure', choice.failure));
    })));
}

function set(part: Partial<SampleOptions>) {
  setup = { ...setup, ...part };
  redraw();
}

/** A number that, left empty, keeps the family's own. */
function startNumber(label: string, key: string, value: number | undefined, own: number, put: (v?: number) => void) {
  const box = input(key, value, v => put(v === '' ? undefined : Number(v)), 'number');
  box.placeholder = String(own);
  return field(label, box);
}

/** The parts of the starting state every preview needs. */
function basics() {
  const own = sampleState({ family: setup.family });
  return [
    el('div', { className: 'row' },
      field('Family', select('st.family', setup.family!, Object.entries(FAMILIES), v => set({ family: v as FamilyId }))),
      field('Season', select('st.season', String(setup.season), SEASONS.map((s, i) => [String(i), s]),
        v => set({ season: Number(v) })))),
    el('div', { className: 'row' },
      startNumber('Denarii', 'st.den', setup.denarii, own.denarii, denarii => set({ denarii })),
      startNumber('Fides', 'st.fid', setup.fides, own.fides, fides => set({ fides })),
      startNumber('Imperium', 'st.imp', setup.imperium, own.imperium, imperium => set({ imperium }))),
  ];
}

function setFavour(list: 'owed' | 'owing', id: string, on: boolean) {
  const others = (setup[list] ?? []).filter(o => o !== id);
  set({ [list]: on ? [...others, id] : others });
}

/** Ticks for who owes a favour, for everyone a choice on the card asks. */
function favoursOwed(card: PackageCard, cast: EventCast) {
  const payers = [...new Set(card.choices.map(c => c.cost?.favour).filter((f): f is string => !!f)
    .map(f => cast[f.replace(/[{}]/g, '')]?.id ?? f))];
  return payers.map(id => checkbox(`${personName(id)} owes this family a favour`, setup.owed?.includes(id) ?? false,
    on => setFavour('owed', id, on)));
}

function previewTab(pkg: EventPackage, card: PackageCard) {
  const cast = sampleCast(pkg, setup);
  const state = sampleState(setup);
  const caseState = previewCaseState(pkg, previewState);
  const view = viewCard(pkg, card.id, state, cast, caseState);
  const found = (pkg.state ?? []).map(v => field(v.name, valueControl(`pv.${v.name}`, v, caseState[v.name], value => {
    previewState = { ...previewState, [v.name]: value };
    redraw();
  })));
  return view
    ? [...basics(), ...favoursOwed(card, cast), found.length > 0 && group('Case state', found), phone(pkg, view, state)]
    : [];
}

const listOf = (text: string) => text.split(',').map(t => t.trim()).filter(Boolean);

/** Everything else a condition or a cast can read. */
function wholeState(pkg: EventPackage) {
  const own = sampleState({ family: setup.family });
  const ofType = (type: string) => own.clients.filter(c => c.type === type).length;
  const flags = [...new Set([...pkg.conditions, ...pkg.cards.flatMap(c => c.choices.flatMap(ch => [
    ...(ch.shownIf ?? []),
    ...(ch.requires ?? []).map(r => r.condition),
    ...modifiersOf(ch.check).flatMap(m => (m.type === 'condition' ? [m.condition] : [])),
  ]))].flatMap(c => (c.type === 'flag' ? [c.key] : [])))];

  return el('details', { open: moreState, ontoggle: (e: any) => { moreState = e.target.open; } },
    el('summary', {}, 'More of the starting state'),
    el('div', { className: 'row' },
      startNumber('Lifetime Dignitas', 'st.dig', setup.lifetimeDignitas, own.lifetimeDignitas,
        lifetimeDignitas => set({ lifetimeDignitas })),
      startNumber('Crisis level', 'st.crisisLevel', setup.crisisLevel, own.crisisLevel, crisisLevel => set({ crisisLevel }))),
    el('div', { className: 'row' }, (['stability', 'plebs', 'treasury'] as const).map(k =>
      startNumber(`Rome ${k}`, `st.${k}`, setup.rome?.[k], own.rome[k], v => set({ rome: { ...setup.rome, [k]: v } })))),
    el('div', { className: 'row' }, CRISIS_TRACKS.map(k =>
      startNumber(`${k} crisis`, `st.c.${k}`, setup.crisis?.[k], own.crisis[k].level,
        v => set({ crisis: { ...setup.crisis, [k]: v } })))),
    el('div', { className: 'row' }, CLIENT_TYPES.map(([type, label]) =>
      startNumber(`${label} clients`, `st.n.${type}`, setup.clients?.[type], ofType(type),
        v => set({ clients: { ...setup.clients, [type]: v } })))),
    el('div', { className: 'row' },
      startNumber('Pater’s strain', 'st.strain', setup.strain, 0, strain => set({ strain })),
      startNumber('Everyone else’s strain', 'st.others', setup.otherStrain, 0, otherStrain => set({ otherStrain })),
      startNumber('Relatives’ and staff loyalty', 'st.loyalty', setup.loyalty, 100, loyalty => set({ loyalty })),
      startNumber('Seasons ill', 'st.ill', setup.illSeasons, 0, illSeasons => set({ illSeasons }))),
    field('Office held', select('st.office', setup.office ?? '', [['', 'none'], ...OFFICE_OPTIONS],
      v => set({ office: v || undefined }))),
    el('div', { className: 'row' },
      checkbox('Standing for office', !!setup.campaigning, campaigning => set({ campaigning })),
      checkbox('Governing a city', !!setup.governing, governing => set({ governing }))),
    el('div', { className: 'row' }, DAY_BLOCKS.map(b =>
      field(b.label, select(`st.day.${b.id}`, setup.day?.[b.id] ?? '', [['', '—'], ...DAY_OPTIONS],
        v => set({ day: { ...setup.day, [b.id]: v || undefined } }))))),
    field(`Flags set, separated by commas${flags.length ? ` (this event reads: ${flags.join(', ')})` : ''}`,
      input('st.flags', setup.flags?.join(', '), v => set({ flags: listOf(v) }))),
    el('div', { className: 'row' }, el('span', {}, 'Household staff: '), STAFF_ROLE_OPTIONS.map(([id, label]) =>
      checkbox(label, setup.staff?.includes(id as HouseholdRoleId) ?? false, on => {
        const others = (setup.staff ?? []).filter(r => r !== id);
        set({ staff: on ? [...others, id as HouseholdRoleId] : others });
      }))),
    field('Trait every member of staff has', select('st.staffTrait', setup.staffTrait ?? '',
      [['', 'none'], ...TRAIT_OPTIONS], v => set({ staffTrait: v || undefined }))),
    group('Assets owned',
      (setup.assets ?? []).map(id => el('div', { className: 'row' },
        el('span', {}, ASSET_OPTIONS.find(a => a[0] === id)?.[1] ?? id),
        button('×', () => set({ assets: setup.assets!.filter(a => a !== id) }), { className: 'small' }))),
      select('st.asset', '', [['', 'add one…'], ...ASSET_OPTIONS], v => v && set({ assets: [...(setup.assets ?? []), v] }))),
    group('Clan leaders',
      LEADERS.map(({ id, name }) => el('div', { className: 'row' },
        el('span', {}, name),
        startNumber('Regard', `st.r.${id}`, setup.regard?.[id],
          own.clans.flatMap(c => c.leaders).find(l => l.id === id)!.relationship,
          v => {
            const regard = { ...setup.regard };
            if (v === undefined) delete regard[id];
            else regard[id] = v;
            set({ regard });
          }),
        checkbox('owes you', setup.owed?.includes(id) ?? false, on => setFavour('owed', id, on)),
        checkbox('you owe', setup.owing?.includes(id) ?? false, on => setFavour('owing', id, on))))));
}

function playTab(pkg: EventPackage) {
  const start = () => {
    const made = startPlay(pkg, setup, seed);
    if (typeof made === 'string') return alert(made);
    play = made;
    redraw();
  };
  const move = (next: Play) => {
    play = next;
    cardId = next.instance?.cardId ?? cardId;
    redraw();
  };
  const now = play;
  const view = now?.instance && viewCard(pkg, now.instance.cardId, now.state, now.instance.cast,
    caseStateOf(pkg, now.instance, now.state.rngSeed), runContext(pkg, now.instance, now.state.family));
  return [
    ...basics(),
    wholeState(pkg),
    el('div', { className: 'row' },
      field('Seed', input('st.seed', seed, v => { seed = Math.trunc(Number(v)) || 0; redraw(); }, 'number')),
      button(now ? 'Start again' : 'Start', start)),
    now && el('div', { className: 'odds' },
      [
        `Now: ${now.state.denarii} denarii · ${now.state.fides} Fides · ${SEASONS[now.state.seasonIndex]}`,
        ...Object.entries(now.instance?.caseState ?? {}).map(([k, v]) => `${k}: ${v}`),
      ].join(' · ')),
    now && view && phone(pkg, view, now.state, id => move(choose(pkg, now, id))),
    now && !now.instance && now.state.scheduledFollowUps.length > 0
      && button('Wait for the follow-up', () => move(awaitFollowUp(now))),
    now && atFile(pkg, now) && button('Wait for the hearing', () => move(awaitHearing(pkg, now))),
    now && el('ol', {}, now.log.map(line => el('li', {}, line))),
  ];
}

// ─── Page ────────────────────────────────────────────────────────────────────

function panel(list: string[]): Array<Child> {
  const pkg = open!.pkg;
  const card = pkg.cards.find(c => c.id === cardId) ?? pkg.cards[0];
  if (tab === 'Event') return eventEditor(pkg);
  if (tab === 'Play') return playTab(pkg);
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
  return tab === 'Card' ? cardEditor(pkg, card) : previewTab(pkg, card);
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
    const url = imageUrl(b.title);
    b.append(...(url ? [el('img', { src: url, alt: '' })] : []), b.title);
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
connect().then(reload).then(redraw)
  .catch(error => alert(`The project could not be read: ${(error as Error).message}`));

// The event tool's editing rules: pure, so they can be tested without a browser
// or a disk. The checks themselves are engine/packageLint.ts.

import type {
  CastRole, EventPackage, Outcome, PackageCard, PackageCondition, StateChange, StateCondition, StateVar,
} from '../../src/models/eventPackage';
import { applyChanges, isStateCondition, modifiersOf, startState, valuesOf } from '../../src/engine/caseState';
import type { CaseState } from '../../src/models/event';
import type { ObligationDirection } from '../../src/models/relationship';
import { splitEffect, tokenizeSegment } from '../../src/engine/effectTokens';
import { EventPackageSchema } from '../../src/engine/packageLint';
import { OFFICES } from '../../src/data/offices';
import { ALL_ASSET_DEFINITIONS } from '../../src/data/cityAssets';
import { HOUSE_FURNISHINGS } from '../../src/data/houseFurnishings';
import type { EventCondition } from '../../src/models/event';
import { TRAIT_DEFINITIONS } from '../../src/data/traits';
import { getTrait } from '../../src/engine/traitEngine';
import { BALANCE } from '../../src/data/balance';
import { STAFF_ROLES } from '../../src/data/staffRoles';
import { roleNoun } from '../../src/engine/staffRoleLookup';
import type { HouseholdRoleId } from '../../src/models/staff';

/** A name for a new event's file. */
export const NEW_FILE_NAME = /^[a-z0-9][a-z0-9-]*$/;

// ─── Writing files ───────────────────────────────────────────────────────────

const WIDTH = 100;

function inline(value: unknown): string {
  if (Array.isArray(value)) return value.length ? `[${value.map(inline).join(', ')}]` : '[]';
  if (value && typeof value === 'object') {
    const fields = Object.entries(value).filter(([, v]) => v !== undefined);
    return fields.length ? `{ ${fields.map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`).join(', ')} }` : '{}';
  }
  return JSON.stringify(value);
}

function block(value: unknown, indent: string, lead: number): string {
  const short = inline(value);
  const isObject = !!value && typeof value === 'object';
  // The package and its cards are always laid out a field to a line.
  if (!isObject || (indent.length > 0 && indent.length + lead + short.length <= WIDTH)) return short;
  const inner = `${indent}  `;
  const lines = Array.isArray(value)
    ? value.map(v => block(v, inner, 0))
    : Object.entries(value as object)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${JSON.stringify(k)}: ${block(v, inner, k.length + 4)}`);
  const [open, close] = Array.isArray(value) ? ['[', ']'] : ['{', '}'];
  return `${open}\n${lines.map(l => inner + l).join(',\n')}\n${indent}${close}`;
}

/** The package as the file holds it: every field kept, short ones on one line. */
export const formatPackage = (pkg: unknown): string => `${block(pkg, '', 0)}\n`;

// ─── Cards ───────────────────────────────────────────────────────────────────

/** `base`, or `base-2`, `base-3`… whichever is free. */
export function freeId(base: string, taken: string[], separator = '-'): string {
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}${separator}${n}`;
  return id;
}

const blankCard = (id: string, image: string): PackageCard =>
  ({ id, title: 'New card', body: '', image, choices: [{ id: 'go', label: 'Continue', success: {} }] });

export const newPackage = (id: string, image: string): EventPackage =>
  ({ id, trigger: 'season', conditions: [], weight: 1, start: 'start', cards: [blankCard('start', image)] });

export function addCard(pkg: EventPackage, image: string): PackageCard {
  const card = blankCard(freeId('card', pkg.cards.map(c => c.id)), image);
  pkg.cards.push(card);
  return card;
}

const outcomes = (pkg: EventPackage): Outcome[] =>
  pkg.cards.flatMap(c => c.choices.flatMap(ch => [ch.success, ch.failure])).filter((o): o is Outcome => !!o);

/** Renames a card and every link to it. False when the name is taken. */
export function renameCard(pkg: EventPackage, from: string, to: string): boolean {
  const card = pkg.cards.find(c => c.id === from);
  if (!card || !to || pkg.cards.some(c => c.id === to)) return false;
  card.id = to;
  if (pkg.start === from) pkg.start = to;
  for (const out of outcomes(pkg)) {
    if (out.next === from) out.next = to;
    if (out.followUp?.card === from) out.followUp.card = to;
    if (out.followUp?.fallback === from) out.followUp.fallback = to;
  }
  return true;
}

/** Removes a card and every link to it. The start card stays. */
export function deleteCard(pkg: EventPackage, id: string): boolean {
  if (id === pkg.start) return false;
  pkg.cards = pkg.cards.filter(c => c.id !== id);
  for (const out of outcomes(pkg)) {
    if (out.next === id) delete out.next;
    if (out.followUp?.fallback === id) delete out.followUp.fallback;
    if (out.followUp?.card === id) delete out.followUp;
  }
  return true;
}

// ─── Flowchart ───────────────────────────────────────────────────────────────

export interface FlowEdge {
  from: string;
  to: string;
  kind: 'next' | 'success' | 'failure' | 'later';
  label: string;
}

export interface Flow {
  nodes: Array<{ id: string; column: number; row: number }>;
  edges: FlowEdge[];
}

/** Each card one row below the deepest card that leads to it; cards nothing
 *  reaches go along the bottom. */
export function flowOf(pkg: EventPackage): Flow {
  const ids = new Set(pkg.cards.map(c => c.id));
  const edges: FlowEdge[] = [];
  for (const card of pkg.cards) {
    for (const choice of card.choices) {
      for (const [out, kind] of [
        [choice.success, choice.check ? 'success' : 'next'], [choice.failure, 'failure'],
      ] as const) {
        const add = (to: string, edgeKind: FlowEdge['kind'], label: string) => {
          if (ids.has(to)) edges.push({ from: card.id, to, kind: edgeKind, label });
        };
        if (out?.next) add(out.next, kind, choice.label);
        const later = out?.followUp;
        if (later) {
          add(later.card, 'later', `${later.after} seasons later`);
          if (later.fallback) add(later.fallback, 'later', 'if someone has gone');
        }
      }
    }
  }

  const depth = new Map<string, number>();
  const visit = (id: string, at: number, path: Set<string>) => {
    if (path.has(id) || (depth.get(id) ?? -1) >= at) return;
    depth.set(id, at);
    path.add(id);
    edges.filter(e => e.from === id).forEach(e => visit(e.to, at + 1, path));
    path.delete(id);
  };
  if (ids.has(pkg.start)) visit(pkg.start, 0, new Set());

  const bottom = Math.max(-1, ...depth.values()) + 1;
  const filled: number[] = [];
  const nodes = pkg.cards.map(c => {
    const row = depth.get(c.id) ?? bottom;
    const column = filled[row] ?? 0;
    filled[row] = column + 1;
    return { id: c.id, column, row };
  });
  return { nodes, edges };
}

// ─── Case state ──────────────────────────────────────────────────────────────

export function addStateVar(pkg: EventPackage): StateVar {
  const name = freeId('found', (pkg.state ?? []).map(v => v.name), '');
  const made: StateVar = { name, type: 'flag', start: false };
  (pkg.state ??= []).push(made);
  return made;
}

/** A variable of another type, keeping its name. */
export function blankStateVar(name: string, type: StateVar['type']): StateVar {
  if (type === 'flag') return { name, type, start: false };
  if (type === 'number') return { name, type, start: 0, max: 3 };
  return { name, type, options: ['one', 'two'] };
}

const choicesOf = (pkg: EventPackage) => pkg.cards.flatMap(c => c.choices);

/** Changes a variable's type. What read or changed it no longer fits, so goes. */
export function retypeStateVar(pkg: EventPackage, name: string, type: StateVar['type']): void {
  const state = [...(pkg.state ?? [])];
  const at = state.findIndex(v => v.name === name);
  if (at < 0) return;
  deleteStateVar(pkg, name);
  state[at] = blankStateVar(name, type);
  pkg.state = state;
}

/** The starting state with the writer's picks, leaving out any that no longer
 *  fit, numbers held to their range. */
export function previewCaseState(pkg: EventPackage, picks: CaseState): CaseState {
  const fitting = (pkg.state ?? []).flatMap(v => {
    const to = picks[v.name];
    const ok = valuesOf(v)?.includes(to) ?? typeof to === 'number';
    return ok ? [{ name: v.name, to }] : [];
  });
  return applyChanges(pkg, startState(pkg), fitting);
}

/** Every condition a choice asks, wherever it sits. */
const conditionsIn = (pkg: EventPackage): PackageCondition[] => [
  ...pkg.cards.flatMap(card => (card.variants ?? []).flatMap(v => v.when)),
  ...choicesOf(pkg).flatMap(c => [
    ...(c.shownIf ?? []),
    ...(c.requires ?? []).map(r => r.condition),
    ...modifiersOf(c.check).flatMap(m => (m.type === 'condition' ? [m.condition] : [])),
  ]),
];

/** Renames a variable everywhere. False when the name is taken or unusable. */
export function renameStateVar(pkg: EventPackage, from: string, to: string): boolean {
  const found = pkg.state?.find(v => v.name === from);
  if (!found || !/^\w+$/.test(to) || pkg.state!.some(v => v.name === to)) return false;
  found.name = to;
  for (const card of pkg.cards) if (card.meter?.state === from) card.meter.state = to;
  for (const c of conditionsIn(pkg)) if (isStateCondition(c) && c.name === from) c.name = to;
  for (const change of outcomes(pkg).flatMap(o => o.changes ?? [])) if (change.name === from) change.name = to;
  return true;
}

/** Removes a variable and everything that reads or changes it. */
export function deleteStateVar(pkg: EventPackage, name: string): void {
  pkg.state = pkg.state?.filter(v => v.name !== name);
  if (!pkg.state?.length) delete pkg.state;
  const reads = (c: PackageCondition) => isStateCondition(c) && c.name === name;
  for (const card of pkg.cards) {
    // A variant that asked about it can no longer be chosen.
    card.variants = card.variants?.filter(v => !v.when.some(reads));
    if (!card.variants?.length) delete card.variants;
    if (card.meter?.state === name) delete card.meter;
  }
  for (const c of choicesOf(pkg)) {
    c.shownIf = c.shownIf?.filter(cond => !reads(cond));
    if (!c.shownIf?.length) delete c.shownIf;
    c.requires = c.requires?.filter(r => !reads(r.condition));
    if (!c.requires?.length) delete c.requires;
    if (c.check && 'modifiers' in c.check) {
      c.check.modifiers = c.check.modifiers.filter(m => m.type !== 'condition' || !reads(m.condition));
    }
  }
  for (const out of outcomes(pkg)) {
    out.changes = out.changes?.filter(change => change.name !== name);
    if (!out.changes?.length) delete out.changes;
  }
}

const firstValue = (v: StateVar) => (v.type === 'number' ? 1 : v.type === 'flag' ? true : v.options[0]);

export const newStateCondition = (v: StateVar): StateCondition =>
  ({ type: 'state', name: v.name, op: v.type === 'number' ? 'gte' : 'eq', value: firstValue(v) });

export const newStateChange = (v: StateVar): StateChange =>
  (v.type === 'number' ? { name: v.name, add: 1 } : { name: v.name, to: firstValue(v) });

// ─── Effects and favours ─────────────────────────────────────────────────────

export function addEffect(out: Outcome, effect: string): void {
  out.effects = [...splitEffect(out.effects ?? ''), ...splitEffect(effect)].join('|');
  if (!out.effects) delete out.effects;
}

export function removeEffect(out: Outcome, index: number): void {
  const left = splitEffect(out.effects ?? '').filter((_, i) => i !== index);
  if (left.length) out.effects = left.join('|');
  else delete out.effects;
}

/** A reason is shown as written, so it cannot hold the separators. */
export const cleanReason = (reason: string) => reason.replace(/[:|]/g, ',').trim();

export const winFavour = (person: string, direction: ObligationDirection, reason: string) =>
  `createObligation:${person}:${direction}:${cleanReason(reason)}`;

export const SETTLEMENTS = {
  repay: { label: 'You repay a favour you owe', token: 'spendObligation', direction: 'youOwe' },
  callIn: { label: 'You call in a favour owed to you', token: 'spendObligation', direction: 'theyOwe' },
  forgetTheirs: { label: 'Set aside a favour they owe you', token: 'cancelObligation', direction: 'theyOwe' },
  forgetMine: { label: 'Set aside a favour you owe them', token: 'cancelObligation', direction: 'youOwe' },
} as const;

export type Settlement = keyof typeof SETTLEMENTS;

export const settleFavour = (kind: Settlement, person: string) =>
  `${SETTLEMENTS[kind].token}:${person}:${SETTLEMENTS[kind].direction}`;

/** An effect in plain words; `name` turns an id or {role} into a person. */
export function describeEffect(segment: string, name: (id: string) => string): string {
  const { form, name: token, args } = tokenizeSegment(segment);
  if (form === 'delta') return `${token} ${args[0]}`;
  const [who, second, third] = args;
  if (token === 'createObligation') {
    return `${second === 'youOwe' ? `You owe ${name(who)} a favour` : `${name(who)} owes you a favour`}: ${third ?? ''}`;
  }
  const settlement = Object.values(SETTLEMENTS).find(s => s.token === token && s.direction === second);
  if (settlement) return `${settlement.label} (${name(who)})`;
  if (token === 'addTrait' || token === 'removeTrait') {
    const trait = getTrait(second)?.name ?? second;
    return `${name(who)} ${token === 'addTrait' ? 'gains' : 'loses'} ${trait}`;
  }
  if (token === 'leaderRel') return `${name(who)} regard ${second}`;
  if (token === 'strain') return `${name(who)} strain ${second}`;
  if (token === 'loyalty') return `${name(who)} loyalty ${second}`;
  if (token === 'ambition') return `${name(who)} ambition knowledge ${second}`;
  if (token === 'hireStaff') return `Hire ${second} as ${roleNoun(who as HouseholdRoleId)}`;
  if (token === 'dismissStaff') return `${name(who)} is dismissed`;
  if (token === 'revealTrait') return `${name(who)}: what was not clear comes out`;
  if (token === 'leaveHouse') return `${name(who)} leaves the house`;
  if (token === 'loseClient') return `${name(who)} stops being your client`;
  return segment;
}

export const changeTraitEffect = (gain: boolean, who: string, traitId: string) =>
  `${gain ? 'addTrait' : 'removeTrait'}:${who}:${traitId}`;

export const changeStrainEffect = (who: string, amount: number) => `strain:${who}:${amount}`;

export const changeLoyaltyEffect = (who: string, amount: number) => `loyalty:${who}:${amount}`;

export const changeAmbitionEffect = (who: string, steps: number) => `ambition:${who}:${steps}`;

/** Whoever holds a household role, as a person an effect can name. */
const HOLDERS = STAFF_ROLES.map(r => ({ id: r.id as string, name: `The ${roleNoun(r.id)}` }));

/** The relative and staff roles of this event, and the household roles: who has
 *  loyalty. */
export const loyaltyPeople = (pkg: EventPackage): Array<{ id: string; name: string }> => [
  ...(pkg.cast ?? []).filter(r => r.from === 'family' || r.from === 'staff')
    .map(r => ({ id: `{${r.role}}`, name: `{${r.role}} (cast)` })),
  ...HOLDERS,
];

/** Whom of the household an effect can dismiss or reveal. */
export const staffPeople = (pkg: EventPackage): Array<{ id: string; name: string }> => [
  ...(pkg.cast ?? []).filter(r => r.from === 'staff').map(r => ({ id: `{${r.role}}`, name: `{${r.role}} (cast)` })),
  ...HOLDERS,
];

export const hireStaffEffect = (role: string, name: string) => `hireStaff:${role}:${cleanReason(name)}`;
export const dismissStaffEffect = (who: string) => `dismissStaff:${who}`;
export const revealTraitEffect = (who: string) => `revealTrait:${who}`;

/** Whose traits and strain this event can change or ask about: the paterfamilias, its
 *  relative, leader and staff roles, the household roles and any clan leader. */
export function eventPeople(
  pkg: EventPackage, leaders: Array<{ id: string; name: string }>,
): Array<{ id: string; name: string }> {
  const roles = (pkg.cast ?? []).filter(r => r.from !== 'client')
    .map(r => ({ id: `{${r.role}}`, name: `{${r.role}} (cast)` }));
  return [{ id: 'pater', name: 'The paterfamilias' }, ...roles, ...HOLDERS, ...leaders];
}

/** Who a favour can be with: any clan leader, or a leader role of this event. */
export function favourPeople(
  pkg: EventPackage, leaders: Array<{ id: string; name: string }>,
): Array<{ id: string; name: string }> {
  const roles = (pkg.cast ?? []).filter(r => r.from === 'leader').map(r => ({ id: `{${r.role}}`, name: `{${r.role}} (cast)` }));
  return [...roles, ...leaders];
}

/** Lists the event as a favour to ask a dinner guest, or stops listing it. */
export function setDinnerFavour(pkg: EventPackage, on: boolean): void {
  if (!on) {
    delete pkg.favour;
    if (pkg.trigger === 'favour') pkg.trigger = 'season';
    return;
  }
  pkg.trigger = 'favour';
  pkg.favour ??= { label: 'Ask {guest} for help', gains: 'His help' };
  const cast: CastRole[] = pkg.cast ?? [];
  if (!cast.some(r => r.role === 'guest')) pkg.cast = [{ role: 'guest', from: 'leader' }, ...cast];
}

// ─── Problems in plain words ─────────────────────────────────────────────────

const PLAIN: Array<[RegExp, string]> = [
  [/String must contain at least 1 character\(s\)/, 'is empty'],
  [/Array must contain at least 1 element\(s\)/, 'needs at least one'],
  [/Number must be greater than 0/, 'must be more than 0'],
  [/Number must be greater than or equal to (\S+)/, 'must be $1 or more'],
  [/Expected (\w+), received (\w+)/, 'should be a $1, not a $2'],
  [/^Required$/, 'is missing'],
  [/Unrecognized key\(s\) in object: (.*)/, 'has a field the game does not know: $1'],
];

/** A package of the wrong shape is reported by field path, not by card id. */
const pathProblem = (problem: string, pkg: EventPackage) =>
  EventPackageSchema.safeParse(pkg).success ? null : problem.match(/^[^›]+› ([\w.]+): (.*)$/);

/** The id of the card a lint line is about, if it is about one. */
export function cardOfProblem(problem: string, pkg: EventPackage): string | undefined {
  const path = pathProblem(problem, pkg);
  const id = path
    ? pkg.cards?.[Number(path[1].match(/^cards\.(\d+)/)?.[1] ?? NaN)]?.id
    : problem.split(':')[0].split(' › ')[1];
  return pkg.cards?.some(c => c.id === id) ? id : undefined;
}

/** A lint line with card and choice ids swapped for what the writer sees. */
export function plainProblem(problem: string, pkg: EventPackage): string {
  const path = pathProblem(problem, pkg);
  if (path) {
    const [, where, message] = path;
    const [, card, choice] = where.match(/^cards\.(\d+)(?:\.choices\.(\d+))?/) ?? [];
    const c = card === undefined ? undefined : pkg.cards[Number(card)];
    const ch = choice === undefined ? undefined : c?.choices[Number(choice)];
    const field = where.replace(/^cards\.\d+\.?(choices\.\d+\.?)?/, '') || (ch ? 'choice' : 'list');
    const at = [c && `Card "${c.title || c.id}"`, ch && `choice "${ch.label || ch.id}"`].filter(Boolean).join(', ');
    const said = PLAIN.reduce((text, [from, to]) => text.replace(from, to), message);
    return `${at || 'This event'}: ${field} ${said}`;
  }

  const [head, ...rest] = problem.split(': ');
  const [, cardId, choiceKey] = head.split(' › ');
  const card = pkg.cards.find(c => c.id === cardId);
  const [choiceId, side] = (choiceKey ?? '').split('.');
  const choice = card?.choices.find(c => c.id === choiceId);
  const at = [
    card && `Card "${card.title || card.id}"`,
    choice && `choice "${choice.label || choice.id}"`,
    side && (side === 'cost' ? 'price' : `on ${side}`),
  ].filter(Boolean).join(', ');
  return `${at || 'This event'}: ${rest.join(': ')}`;
}

// ─── Conditions ──────────────────────────────────────────────────────────────

/** Every kind of condition, with the words the picker offers it under. */
export const CONDITION_TYPES: Record<EventCondition['type'], string> = {
  season: 'It is the season',
  flag: 'A flag is set or not',
  resource: 'The house has',
  rome: 'Rome stands at',
  crisisTrack: 'A crisis is at',
  multiCrisis: 'Several crises are at',
  hasClient: 'Has a client of type',
  clientCount: 'Number of clients',
  office: 'Holds the office',
  asset: 'Owns',
  furnishing: 'The house is fitted with',
  campaigning: 'Is standing for office',
  governing: 'Is governing a city',
  dayChoice: 'The pater spent the day',
  trait: 'Someone has a trait',
  strain: 'Someone’s strain',
  loyalty: 'A relative’s or staff member’s loyalty',
  staff: 'A household role',
  until: 'The year is no later than',
};

/** A filled-in condition of a kind, for the writer to change. */
export function newCondition(type: EventCondition['type']): EventCondition {
  const all: { [T in EventCondition['type']]: Extract<EventCondition, { type: T }> } = {
    season: { type: 'season', index: 0 },
    flag: { type: 'flag', key: 'someFlag', equals: true },
    resource: { type: 'resource', key: 'fides', op: 'gte', value: 20 },
    rome: { type: 'rome', key: 'stability', op: 'gte', value: 50 },
    crisisTrack: { type: 'crisisTrack', track: 'war', op: 'gte', value: 30 },
    multiCrisis: { type: 'multiCrisis', conditions: [{ track: 'war', op: 'gte', value: 30 }] },
    hasClient: { type: 'hasClient', clientType: 'publicSupport' },
    clientCount: { type: 'clientCount', clientType: 'publicSupport', op: 'gte', value: 2 },
    office: { type: 'office', held: OFFICES[0].id },
    asset: { type: 'asset', definitionId: ALL_ASSET_DEFINITIONS[0].id },
    furnishing: { type: 'furnishing', id: HOUSE_FURNISHINGS[0].id, equals: true },
    campaigning: { type: 'campaigning' },
    governing: { type: 'governing' },
    dayChoice: { type: 'dayChoice', block: 'morning', option: 'receive-clients' },
    trait: { type: 'trait', id: TRAIT_DEFINITIONS[0].id, equals: true },
    strain: { type: 'strain', op: 'gte', value: BALANCE.strain.warnAt },
    loyalty: { type: 'loyalty', stage: 'wavering', orWorse: true },
    staff: { type: 'staff', role: 'steward', filled: true },
    until: { type: 'until', yearBC: 255 },
  };
  return all[type];
}

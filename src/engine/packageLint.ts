// ─── Content lint for event packages ─────────────────────────────────────────
// Pure, so the tests and the event tool run the same checks. The
// schema here is the runtime half of models/eventPackage.ts.

import type { LoyaltyStage } from '../models/character';
import { LOYALTY_STAGES } from './loyaltyEngine';
import { z } from 'zod';
import { parseSegment } from './effectRegistry';
import type { EffectRef } from './effectRegistry';
import { splitEffect } from './effectTokens';
import { TEXT_PLACEHOLDERS } from '../utils/eventText';
import type {
  CastRole, EventPackage, Outcome, PackageCard, PackageChoice, PackageCondition,
} from '../models/eventPackage';
import { getTrait } from './traitEngine';
import { lintReachableStates, lintStateRefs } from './packageStateLint';
import { modifiersOf } from './caseState';
import { CITY_EVENT_TOKEN, isCityEvent, splitCityEffect } from './cityEventTokens';
import { CODE_EVENTS } from '../data/codeEvents';
import type { CodeEvent } from '../data/codeEvents';
import { DAY_OPTION_IDS } from '../data/dayBlocks';
import { STAFF_ROLES } from '../data/staffRoles';
import type { HouseholdRoleId } from '../models/staff';

export interface LintRefs {
  /** What each kind of effect argument may name. */
  effects: Record<EffectRef, Set<string>>;
  /** Image keys the game can show. */
  images: Set<string>;
}

const PLACEHOLDER = /\{(\w+)\}/g;
/** Which kind of effect argument each kind of cast member can stand in for. */
const ROLE_REFS: Record<CastRole['from'], EffectRef[]> = {
  family: ['character', 'person', 'loyal'], client: ['client'], leader: ['leader', 'person'],
  staff: ['staff', 'person', 'loyal'],
};
const REF_NOUNS: Partial<Record<EffectRef, string>> = { loyal: 'character', staff: 'member of staff' };

/** Unknown tokens, bad arguments and references to things that don't exist.
 *  `roles` are the cast a package may name as {role}. */
export function lintEffectString(
  effect: string, refs: LintRefs['effects'], where: string, roles: CastRole[] = [],
): string[] {
  const problems: string[] = [];
  for (const segment of splitEffect(effect)) {
    const parsed = parseSegment(segment);
    if (!parsed.ok) {
      problems.push(`${where}: ${parsed.reason}`);
      continue;
    }
    parsed.spec.params.forEach((param, i) => {
      const value = parsed.token.args[i];
      if (!param.ref || value === undefined) return;
      const role = value.match(/^\{(\w+)\}$/)?.[1];
      if (role === undefined) {
        if (!refs[param.ref].has(value)) {
          problems.push(`${where}: '${segment}': no such ${REF_NOUNS[param.ref] ?? param.ref} '${value}'`);
        }
        return;
      }
      // An undeclared role is reported with the other unfilled roles.
      const from = roles.find(r => r.role === role)?.from;
      if (from && !ROLE_REFS[from].includes(param.ref)) {
        problems.push(`${where}: '${segment}': '${role}' is a ${from} role, not a ${REF_NOUNS[param.ref] ?? param.ref}`);
      }
    });
  }
  return problems;
}

// ─── Shape ───────────────────────────────────────────────────────────────────
// Strict objects, so a misspelt field name fails instead of being ignored.

const op = z.enum(['gt', 'lt', 'gte', 'lte', 'eq']);
const clientType = z.enum(['muscle', 'publicSupport', 'votingSway']);
const track = z.enum(['war', 'unrest', 'constitution', 'economy']);
const obj = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();
const loyaltyStageName = z.enum(LOYALTY_STAGES as [LoyaltyStage, ...LoyaltyStage[]]);
const staffRoleId = z.enum(STAFF_ROLES.map(r => r.id) as [HouseholdRoleId, ...HouseholdRoleId[]]);
const traitId = z.string().refine(id => !!getTrait(id), id => ({ message: `no such trait '${id}'` }));

const condition = z.discriminatedUnion('type', [
  obj({ type: z.literal('clientCount'), clientType, op, value: z.number() }),
  obj({ type: z.literal('hasClient'), clientType }),
  obj({ type: z.literal('resource'), key: z.enum(['fides', 'lifetimeDignitas', 'denarii', 'crisisLevel']), op, value: z.number() }),
  obj({ type: z.literal('rome'), key: z.enum(['stability', 'plebs', 'treasury']), op, value: z.number() }),
  obj({ type: z.literal('season'), index: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]) }),
  obj({ type: z.literal('office'), held: z.string() }),
  obj({ type: z.literal('crisisTrack'), track, op, value: z.number() }),
  obj({ type: z.literal('multiCrisis'), conditions: z.array(obj({ track, op, value: z.number() })) }),
  obj({ type: z.literal('flag'), key: z.string(), equals: z.boolean() }),
  obj({ type: z.literal('asset'), definitionId: z.string() }),
  obj({ type: z.literal('furnishing'), id: z.string(), equals: z.boolean() }),
  obj({ type: z.literal('campaigning') }),
  obj({ type: z.literal('governing') }),
  obj({
    type: z.literal('dayChoice'),
    block: z.enum(['morning', 'midday', 'afternoon', 'evening']),
    option: z.enum(DAY_OPTION_IDS),
  }),
  obj({ type: z.literal('trait'), id: traitId, equals: z.boolean(), who: z.string().min(1).optional() }),
  obj({ type: z.literal('strain'), op, value: z.number(), who: z.string().min(1).optional() }),
  obj({
    type: z.literal('loyalty'), stage: loyaltyStageName,
    orWorse: z.boolean().optional(), who: z.string().min(1).optional(),
  }),
  obj({ type: z.literal('staff'), role: staffRoleId, filled: z.boolean() }),
  obj({ type: z.literal('until'), yearBC: z.number().int().positive() }),
]);

const caseValue = z.union([z.boolean(), z.number(), z.string()]);
const stateCondition = obj({
  type: z.literal('state'), name: z.string().min(1), op: z.enum(['gt', 'lt', 'gte', 'lte', 'eq', 'ne']), value: caseValue,
});
// Checked one after the other rather than as a union, so a mistake is reported
// by the field it is in.
const packageCondition = z.custom<unknown>().superRefine((value, ctx) => {
  const isState = (value as { type?: unknown } | null)?.type === 'state';
  const parsed = (isState ? stateCondition : condition).safeParse(value);
  if (!parsed.success) parsed.error.issues.forEach(issue => ctx.addIssue(issue));
});

const change = z.union([
  obj({ name: z.string().min(1), to: caseValue }),
  obj({ name: z.string().min(1), add: z.number().int() }),
]);

const stateName = z.string().regex(/^\w+$/);
const stateVar = z.discriminatedUnion('type', [
  obj({ name: stateName, type: z.literal('flag'), start: z.boolean().optional() }),
  obj({ name: stateName, type: z.literal('number'), start: z.number().int(), min: z.number().int().optional(), max: z.number().int() }),
  obj({ name: stateName, type: z.literal('choice'), options: z.array(z.string().min(1)).min(1), start: z.string().optional() }),
]);

const skill = z.enum(['rhetoric', 'martial', 'intrigus']);
const modifier = z.discriminatedUnion('type', [
  obj({ type: z.literal('skill'), skill, perPoint: z.number() }),
  obj({ type: z.literal('condition'), condition: packageCondition, label: z.string().min(1), bonus: z.number() }),
]);

// As with conditions, one shape or the other, so a mistake names its field.
const chanceCheck = obj({ base: z.number(), modifiers: z.array(modifier) });
const thresholdCheck = obj({ skill, atLeast: z.number().int() });
const check = z.custom<unknown>().superRefine((value, ctx) => {
  const fixed = typeof value === 'object' && value !== null && 'atLeast' in value;
  const parsed = (fixed ? thresholdCheck : chanceCheck).safeParse(value);
  if (!parsed.success) parsed.error.issues.forEach(issue => ctx.addIssue(issue));
});

const outcome = obj({
  text: z.string().min(1).optional(),
  effects: z.string().optional(),
  changes: z.array(change).optional(),
  next: z.string().optional(),
  followUp: obj({ card: z.string(), after: z.number().int().min(1), fallback: z.string().optional() }).optional(),
});

const role = z.string().regex(/^\w+$/);
const castRole = z.discriminatedUnion('from', [
  obj({
    role, from: z.literal('family'),
    relation: z.array(z.enum(['paterfamilias', 'spouse', 'son', 'daughter', 'brother', 'sister', 'wife'])).optional(),
    minAge: z.number().optional(), maxAge: z.number().optional(),
    loyalty: loyaltyStageName.optional(),
    trait: traitId.optional(), withoutTrait: traitId.optional(),
  }),
  obj({ role, from: z.literal('client'), clientType: clientType.optional() }),
  obj({
    role, from: z.literal('leader'), minRelationship: z.number().optional(), maxRelationship: z.number().optional(),
    trait: traitId.optional(), withoutTrait: traitId.optional(),
  }),
  obj({
    role, from: z.literal('staff'), staffRole: staffRoleId.optional(), loyalty: loyaltyStageName.optional(),
    trait: traitId.optional(), withoutTrait: traitId.optional(),
  }),
]);

const choice = obj({
  id: z.string().min(1),
  label: z.string().min(1),
  detail: z.string().optional(),
  cost: obj({ denarii: z.number().int().positive().optional(), fides: z.number().int().positive().optional(), imperium: z.number().int().positive().optional(), favour: z.string().min(1).optional() }).optional(),
  shownIf: z.array(packageCondition).optional(),
  requires: z.array(obj({ condition: packageCondition, reason: z.string().min(1) })).optional(),
  check: check.optional(),
  success: outcome,
  failure: outcome.optional(),
  lead: z.boolean().optional(),
  checkNotes: z.string().optional(),
  comments: z.string().optional(),
  privateNotes: z.string().optional(),
});

export const EventPackageSchema = obj({
  id: z.string().min(1),
  trigger: z.enum(['season', 'queued', 'favour', 'governor', 'ambassador']),
  city: obj({
    region: z.string().min(1).optional(),
    minRelationship: z.number().optional(),
    minLocalSupport: z.number().optional(),
  }).optional(),
  favour: obj({ label: z.string().min(1), gains: z.string().min(1), base: z.number().optional() }).optional(),
  attackOn: z.string().min(1).optional(),
  conditions: z.array(condition),
  weight: z.number().min(0),
  seasons: z.array(z.number().int().min(0).max(3)).optional(),
  cast: z.array(castRole).optional(),
  state: z.array(stateVar).optional(),
  caseFile: obj({
    card: z.string().min(1),
    hearing: z.string().min(1),
    seasons: z.number().int().positive(),
    blocks: z.array(z.enum(['morning', 'midday', 'afternoon', 'evening'])).min(1),
    adjournment: z.number().int().positive().optional(),
    client: obj({ name: z.string().min(1), type: clientType }).optional(),
  }).optional(),
  start: z.string().min(1),
  cards: z.array(obj({
    id: z.string().min(1),
    title: z.string().min(1),
    body: z.string().min(1),
    variants: z.array(obj({ when: z.array(stateCondition).min(1), body: z.string().min(1) })).optional(),
    // Not required here: an absent image is reported as a missing image below.
    image: z.string().default(''),
    choices: z.array(choice).min(1),
    hub: z.boolean().optional(),
    meter: obj({
      state: stateName,
      label: z.string().min(1),
      bands: z.array(obj({ from: z.number().int(), label: z.string().min(1) })).min(1),
      term: z.string().min(1).optional(),
    }).optional(),
    term: z.string().min(1).optional(),
    comments: z.string().optional(),
    privateNotes: z.string().optional(),
  })).min(1),
  comments: z.string().optional(),
  privateNotes: z.string().optional(),
});

// ─── Content ─────────────────────────────────────────────────────────────────

const duplicates = (ids: string[]) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

const followUpCards = (out: Outcome | undefined) =>
  [out?.followUp?.card, out?.followUp?.fallback].filter((id): id is string => id !== undefined);

function links(card: PackageCard): string[] {
  return card.choices
    .flatMap(c => [c.success, c.failure])
    .flatMap(o => [o?.next, ...followUpCards(o)])
    .filter((next): next is string => next !== undefined);
}

/** Cards reachable from the start, and any card that can lead back to itself
 *  without passing through a hub. */
function walk(pkg: EventPackage): { reached: Set<string>; looping: Set<string> } {
  const cards = new Map(pkg.cards.map(c => [c.id, c]));
  const reached = new Set<string>();
  const looping = new Set<string>();

  function reach(id: string) {
    const card = cards.get(id);
    if (!card || reached.has(id)) return;
    reached.add(id);
    links(card).forEach(reach);
    if (id === pkg.caseFile?.card) reach(pkg.caseFile.hearing);
  }

  // With the hubs taken out, any loop left is one that avoids them.
  const path = new Set<string>();
  const done = new Set<string>();
  function visit(id: string) {
    const card = cards.get(id);
    if (!card || card.hub || done.has(id)) return;
    if (path.has(id)) { looping.add(id); return; }
    path.add(id);
    links(card).forEach(visit);
    path.delete(id);
    done.add(id);
  }

  reach(pkg.start);
  // Loops among unreachable cards are reported as unreachable first.
  reached.forEach(visit);
  return { reached, looping };
}

function lintCaseFile(pkg: EventPackage): string[] {
  const problems: string[] = [];
  const cards = new Map(pkg.cards.map(c => [c.id, c]));
  const file = pkg.caseFile;
  if (file) {
    for (const id of [file.card, file.hearing]) {
      if (!cards.has(id)) problems.push(`${pkg.id} › caseFile: broken link: no card '${id}'`);
    }
    if (cards.has(file.card) && !cards.get(file.card)!.hub) {
      problems.push(`${pkg.id} › caseFile: card '${file.card}' must be a hub`);
    }
  }
  for (const card of pkg.cards) {
    for (const c of card.choices.filter(ch => ch.lead)) {
      const where = `${pkg.id} › ${card.id} › ${c.id}`;
      if (card.id !== file?.card) problems.push(`${where}: a lead belongs on the case file card`);
      for (const out of [c.success, c.failure]) {
        if (!out) continue;
        const report = out.next === undefined ? undefined : cards.get(out.next);
        // Anything a report changed would not reach the case file.
        const reportActs = report?.choices.some(r =>
          [r.success, r.failure].some(o => o?.changes?.length));
        if (out.next === undefined || (report && links(report).length) || reportActs) {
          problems.push(`${where}: a lead needs a report card that ends the event and changes nothing`);
        }
      }
    }
  }
  return problems;
}

/** Code answers these choices by id and decides what they do, so each must stay,
 *  none can be added beside them, and only their wording can change. */
function lintCodeEvent(pkg: EventPackage, code: CodeEvent): string[] {
  const answered = Object.entries({ ...(code.choices ? { [pkg.start]: code.choices } : {}), ...code.later });
  // Anything that could hide, lock, price or add to what the code does.
  const changes = (c: PackageChoice) => !!(c.shownIf?.length || c.requires?.length || c.cost || c.check || c.lead
    || c.success.next !== code.links?.[c.id]
    || Object.keys(c.success).some(key => key !== 'text' && key !== 'next'));
  return [
    ...answered.flatMap(([cardId, choices]) => {
      const card = pkg.cards.find(c => c.id === cardId);
      if (!card) return [`${pkg.id}: the game's code answers the card '${cardId}', so it must stay`];
      const where = `${pkg.id} › ${card.id}`;
      const found = card.choices.map(c => c.id);
      return [
        ...choices.filter(id => !found.includes(id))
          .map(id => `${where}: the game's code answers the choice '${id}', so it must stay`),
        ...found.filter(id => !choices.includes(id))
          .map(id => `${where}: the game's code does not know the choice '${id}'`),
        ...card.choices.filter(c => choices.includes(c.id) && changes(c))
          .map(c => `${where} › ${c.id}: the game's code decides what this does, so only its wording can change`),
      ];
    }),
    ...Object.entries(code.state ?? {}).filter(([name, options]) => {
      const variable = pkg.state?.find(v => v.name === name);
      return variable?.type !== 'choice' || options.some(o => !variable.options.includes(o));
    }).map(([name, options]) => `${pkg.id}: the game's code sets '${name}' to one of: ${options.join(', ')}`),
  ];
}

/** A city event is answered on one card, for one city, and nothing of it is
 *  kept afterwards. */
function lintCityEvent(pkg: EventPackage, cities: Set<string>): string[] {
  if (!isCityEvent(pkg)) return pkg.city ? [`${pkg.id}: city limits need a governor or ambassador trigger`] : [];
  const problems: string[] = [];
  const unused = (['seasons', 'cast', 'state', 'caseFile', 'attackOn'] as const).filter(field => pkg[field] !== undefined);
  for (const field of unused) problems.push(`${pkg.id}: a city event cannot have '${field}'`);
  if (pkg.conditions.length) problems.push(`${pkg.id}: a city event is limited by city, not by conditions`);
  const region = pkg.city?.region;
  if (region !== undefined && !cities.has(region)) problems.push(`${pkg.id}: no such city '${region}'`);
  if (pkg.cards.length > 1) problems.push(`${pkg.id}: a city event is a single card`);

  for (const card of pkg.cards) {
    for (const c of card.choices) {
      const where = `${pkg.id} › ${card.id} › ${c.id}`;
      if (c.cost?.favour) problems.push(`${where}: a city event cannot cost a favour`);
      if (c.lead) problems.push(`${where}: a city event has no leads`);
      // A percentage chance reads the paterfamilias, not the man at the post.
      if (c.check && !('atLeast' in c.check)) {
        problems.push(`${where}: a city event's check must be a skill meeting a number`);
      }
      for (const key of ['success', 'failure'] as const) {
        const out = c[key];
        if (out?.next !== undefined || out?.followUp || out?.changes) {
          problems.push(`${where}.${key}: a city event ends on its first card`);
        }
        for (const segment of splitCityEffect(out?.effects ?? '')) {
          if (!CITY_EVENT_TOKEN.test(segment)) problems.push(`${where}.${key}: unknown city effect '${segment}'`);
        }
      }
    }
  }
  return problems;
}

/** The cast staff an outcome sends away: dismissed by name or by role, or
 *  replaced by a newcomer. */
function sentAway(effects: string, cast: CastRole[]): string[] {
  const staff = cast.flatMap(r => (r.from === 'staff' ? [r] : []));
  return splitEffect(effects).flatMap(segment => {
    const [name, who] = segment.split(':');
    if (name !== 'dismissStaff' && name !== 'hireStaff') return [];
    return staff.filter(r => who === `{${r.role}}` || who === r.staffRole).map(r => r.role);
  });
}

/** No later card may go on with someone the choice has sent away; their parting
 *  belongs in the outcome's text. */
function lintDepartures(pkg: EventPackage): string[] {
  const cards = new Map(pkg.cards.map(c => [c.id, c]));
  return pkg.cards.flatMap(card => card.choices.flatMap(c => [c.success, c.failure].flatMap(out => {
    const gone = sentAway(out?.effects ?? '', pkg.cast ?? []);
    if (!gone.length || out?.next === undefined) return [];
    const later = new Set([out.next]);
    for (const id of later) {
      const next = cards.get(id);
      if (next) links(next).forEach(link => later.add(link));
    }
    const text = JSON.stringify([...later].map(id => cards.get(id)));
    return gone.filter(role => text.includes(`{${role}}`))
      .map(role => `${pkg.id} › ${card.id} › ${c.id}: a later card goes on with '${role}', who has been sent away`);
  })));
}

/** An attack falls on the pater or a cast relative, who may have a bodyguard. A
 *  fixed check would take no account of one. */
function lintAttack(pkg: EventPackage): string[] {
  const who = pkg.attackOn;
  if (who === undefined) return [];
  const known = who === 'pater' || (pkg.cast ?? []).some(r => r.role === who && r.from === 'family');
  return [
    ...(known ? [] : [`${pkg.id}: an attack cannot fall on '${who}'`]),
    ...pkg.cards.flatMap(card => card.choices
      .filter(c => c.check && 'atLeast' in c.check)
      .map(c => `${pkg.id} › ${card.id} › ${c.id}: an attack's check must be a chance, so that a bodyguard counts`)),
  ];
}

/** A trait or strain condition may only ask about 'pater', a household role or,
 *  on a card, a cast relative, leader or member of staff; a loyalty condition not
 *  about the pater or a leader. The event's own conditions are read before anyone
 *  is cast. */
function lintWho(pkg: EventPackage): string[] {
  const roles = (pkg.cast ?? []).filter(r => r.from !== 'client').map(r => r.role);
  const loyal = (pkg.cast ?? []).filter(r => r.from === 'family' || r.from === 'staff').map(r => r.role);
  const household: string[] = STAFF_ROLES.map(r => r.id);
  const check = (where: string, condition: PackageCondition, onCard: boolean) => {
    if (condition.type !== 'trait' && condition.type !== 'strain' && condition.type !== 'loyalty') return [];
    const cast = !onCard ? [] : condition.type === 'loyalty' ? loyal : roles;
    const allowed = [...(condition.type === 'loyalty' ? [] : ['pater']), ...household, ...cast];
    return condition.who !== undefined && !allowed.includes(condition.who)
      ? [`${where}: a ${condition.type} condition cannot ask about '${condition.who}'`] : [];
  };
  return [
    ...pkg.conditions.flatMap(c => check(pkg.id, c, false)),
    ...pkg.cards.flatMap(card => card.choices.flatMap(choice => [
      ...(choice.shownIf ?? []),
      ...(choice.requires ?? []).map(r => r.condition),
      ...modifiersOf(choice.check).flatMap(m => (m.type === 'condition' ? [m.condition] : [])),
    ].flatMap(c => check(`${pkg.id} › ${card.id} › ${choice.id}`, c, true)))),
  ];
}

/** Every problem in one package, each naming the package and where it is. */
export function lintPackage(raw: unknown, refs: LintRefs): string[] {
  const name = (raw as { id?: string } | null)?.id ?? '(no id)';
  const parsed = EventPackageSchema.safeParse(raw);
  if (!parsed.success) {
    return parsed.error.issues.map(i => `${name} › ${i.path.join('.')}: ${i.message}`);
  }

  const pkg = parsed.data as EventPackage;
  const problems: string[] = [];
  const cardIds = new Set(pkg.cards.map(c => c.id));
  for (const id of duplicates(pkg.cards.map(c => c.id))) problems.push(`${name}: two cards called '${id}'`);
  if (!cardIds.has(pkg.start)) problems.push(`${name}: broken link: start card '${pkg.start}' does not exist`);

  const roles = pkg.cast ?? [];
  const declared = new Set(roles.map(r => r.role));
  const code = CODE_EVENTS[pkg.id];
  const codeFills = Object.keys(code?.fills ?? {});
  for (const id of codeFills) {
    if (declared.has(id)) problems.push(`${name}: role '${id}' is filled by the game's code`);
  }
  if (code) problems.push(...lintCodeEvent(pkg, code));
  for (const id of duplicates(roles.map(r => r.role))) problems.push(`${name}: two roles called '${id}'`);
  for (const id of declared) {
    if (TEXT_PLACEHOLDERS.includes(id)) problems.push(`${name}: role '${id}' is a reserved placeholder`);
  }
  // `alsoFilled`: text placeholders are filled on screen, never in effects.
  const inText = [...TEXT_PLACEHOLDERS, ...codeFills];
  const unfilled = (where: string, texts: Array<string | undefined>, alsoFilled = inText) => {
    for (const [, id] of texts.join(' ').matchAll(PLACEHOLDER)) {
      if (!declared.has(id) && !alsoFilled.includes(id)) problems.push(`${where}: unfilled role '${id}'`);
    }
  };

  if ((pkg.trigger === 'favour') !== !!pkg.favour) {
    problems.push(`${name}: a 'favour' trigger and a favour listing go together`);
  }
  if (pkg.favour) {
    if (!roles.some(r => r.role === 'guest' && r.from === 'leader')) {
      problems.push(`${name}: a favour needs a leader role called 'guest'`);
    }
    unfilled(`${name} › favour`, [pkg.favour.label, pkg.favour.gains]);
  }

  problems.push(...lintWho(pkg));
  problems.push(...lintAttack(pkg));
  problems.push(...lintDepartures(pkg));
  problems.push(...lintCaseFile(pkg));
  problems.push(...lintCityEvent(pkg, refs.effects.city));

  for (const card of pkg.cards) {
    const at = `${name} › ${card.id}`;
    unfilled(at, [card.title, card.body, ...(card.variants ?? []).map(v => v.body)]);
    if (!refs.images.has(card.image)) problems.push(`${at}: missing image '${card.image}'`);
    for (const id of duplicates(card.choices.map(c => c.id))) problems.push(`${at}: two choices called '${id}'`);

    for (const c of card.choices) {
      const where = `${at} › ${c.id}`;
      unfilled(where, [
        c.label, c.detail, c.success.text, c.failure?.text, ...(c.requires ?? []).map(r => r.reason),
        ...modifiersOf(c.check).map(m => (m.type === 'condition' ? m.label : undefined)),
      ]);
      unfilled(where, [c.success.effects, c.failure?.effects, c.cost?.favour], []);
      if (c.cost?.favour) {
        // The effect the cost turns into, so it is checked like any other.
        problems.push(...lintEffectString(`spendObligation:${c.cost.favour}:theyOwe`, refs.effects, `${where}.cost`, roles));
      }
      if (c.check && !c.failure) problems.push(`${where}: a check needs a failure outcome`);
      if (!c.check && c.failure) problems.push(`${where}: a failure outcome needs a check`);
      for (const key of ['success', 'failure'] as const) {
        const out = c[key];
        if (out?.next !== undefined && !cardIds.has(out.next)) {
          problems.push(`${where}.${key}: broken link: no card '${out.next}'`);
        }
        for (const id of followUpCards(out)) {
          if (!cardIds.has(id)) {
            problems.push(`${where}.${key}: broken link: no card '${id}'`);
          }
        }
        if (out?.effects && !isCityEvent(pkg)) {
          problems.push(...lintEffectString(out.effects, refs.effects, `${where}.${key}`, roles));
          if (splitEffect(out.effects).includes(`nextEvent:${pkg.id}`)) {
            problems.push(`${where}.${key}: loop: the event queues itself`);
          }
        }
      }
    }
  }

  const { reached, looping } = walk(pkg);
  if (cardIds.has(pkg.start)) {
    for (const id of cardIds) if (!reached.has(id)) problems.push(`${name} › ${id}: unreachable card`);
  }
  for (const id of looping) problems.push(`${name} › ${id}: loop back to this card`);

  const stateProblems = lintStateRefs(pkg);
  problems.push(...stateProblems);
  // Every state can only be played through once the names and links are sound.
  const sound = !stateProblems.length && !looping.size && cardIds.has(pkg.start)
    && pkg.cards.every(c => links(c).every(id => cardIds.has(id)));
  if (sound) problems.push(...lintReachableStates(pkg));

  return problems;
}

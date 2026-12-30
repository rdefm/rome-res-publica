// ─── Content lint for event packages ─────────────────────────────────────────
// Pure, so the tests and the event tool run the same checks. The
// schema here is the runtime half of models/eventPackage.ts.

import { z } from 'zod';
import { parseSegment } from './effectRegistry';
import type { EffectRef } from './effectRegistry';
import { splitEffect } from './effectTokens';
import { TEXT_PLACEHOLDERS } from '../utils/eventText';
import type { CastRole, EventPackage, Outcome, PackageCard } from '../models/eventPackage';

export interface LintRefs {
  /** What each kind of effect argument may name. */
  effects: Record<EffectRef, Set<string>>;
  /** Image keys the game can show. */
  images: Set<string>;
}

const PLACEHOLDER = /\{(\w+)\}/g;
/** Which kind of effect argument each kind of cast member can stand in for. */
const ROLE_REF: Record<CastRole['from'], EffectRef> = { family: 'character', client: 'client', leader: 'leader' };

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
        if (!refs[param.ref].has(value)) problems.push(`${where}: '${segment}': no such ${param.ref} '${value}'`);
        return;
      }
      // An undeclared role is reported with the other unfilled roles.
      const from = roles.find(r => r.role === role)?.from;
      if (from && ROLE_REF[from] !== param.ref) {
        problems.push(`${where}: '${segment}': '${role}' is a ${from} role, not a ${param.ref}`);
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
  obj({ type: z.literal('campaigning') }),
  obj({ type: z.literal('governing') }),
  obj({
    type: z.literal('dayChoice'),
    block: z.enum(['morning', 'midday', 'afternoon', 'evening']),
    option: z.enum(['receive-clients', 'accounts', 'teach-son', 'rest', 'dinner-tie', 'dinner-favour']),
  }),
]);

const skill = z.enum(['rhetoric', 'martial', 'intrigus']);
const modifier = z.discriminatedUnion('type', [
  obj({ type: z.literal('skill'), skill, perPoint: z.number() }),
  obj({ type: z.literal('condition'), condition, label: z.string().min(1), bonus: z.number() }),
]);

const outcome = obj({
  effects: z.string().optional(),
  next: z.string().optional(),
  followUp: obj({ card: z.string(), after: z.number().int().min(1), fallback: z.string().optional() }).optional(),
});

const role = z.string().regex(/^\w+$/);
const castRole = z.discriminatedUnion('from', [
  obj({
    role, from: z.literal('family'),
    relation: z.array(z.enum(['paterfamilias', 'spouse', 'son', 'daughter', 'brother', 'sister'])).optional(),
    minAge: z.number().optional(), maxAge: z.number().optional(),
  }),
  obj({ role, from: z.literal('client'), clientType: clientType.optional() }),
  obj({ role, from: z.literal('leader'), minRelationship: z.number().optional(), maxRelationship: z.number().optional() }),
]);

const choice = obj({
  id: z.string().min(1),
  label: z.string().min(1),
  detail: z.string().optional(),
  cost: obj({ denarii: z.number().int().positive().optional(), fides: z.number().int().positive().optional(), favour: z.string().min(1).optional() }).optional(),
  requires: z.array(obj({ condition, reason: z.string().min(1) })).optional(),
  check: obj({ base: z.number(), modifiers: z.array(modifier) }).optional(),
  success: outcome,
  failure: outcome.optional(),
  checkNotes: z.string().optional(),
  comments: z.string().optional(),
  privateNotes: z.string().optional(),
});

export const EventPackageSchema = obj({
  id: z.string().min(1),
  trigger: z.enum(['season', 'queued', 'favour']),
  favour: obj({ label: z.string().min(1), gains: z.string().min(1), base: z.number().optional() }).optional(),
  conditions: z.array(condition),
  weight: z.number().min(0),
  seasons: z.array(z.number().int().min(0).max(3)).optional(),
  cast: z.array(castRole).optional(),
  start: z.string().min(1),
  cards: z.array(obj({
    id: z.string().min(1),
    title: z.string().min(1),
    body: z.string().min(1),
    // Not required here: an absent image is reported as a missing image below.
    image: z.string().default(''),
    choices: z.array(choice).min(1),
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

/** Cards reachable from the start, and any card that can lead back to itself. */
function walk(pkg: EventPackage): { reached: Set<string>; looping: Set<string> } {
  const cards = new Map(pkg.cards.map(c => [c.id, c]));
  const reached = new Set<string>();
  const looping = new Set<string>();
  const path = new Set<string>();

  function visit(id: string) {
    if (path.has(id)) { looping.add(id); return; }
    const card = cards.get(id);
    if (!card || reached.has(id)) return;
    reached.add(id);
    path.add(id);
    links(card).forEach(visit);
    path.delete(id);
  }

  visit(pkg.start);
  // Loops among unreachable cards are reported as unreachable first.
  return { reached, looping };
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
  for (const id of duplicates(roles.map(r => r.role))) problems.push(`${name}: two roles called '${id}'`);
  for (const id of declared) {
    if (TEXT_PLACEHOLDERS.includes(id)) problems.push(`${name}: role '${id}' is a reserved placeholder`);
  }
  // `alsoFilled`: text placeholders are filled on screen, never in effects.
  const unfilled = (where: string, texts: Array<string | undefined>, alsoFilled = TEXT_PLACEHOLDERS) => {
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

  for (const card of pkg.cards) {
    const at = `${name} › ${card.id}`;
    unfilled(at, [card.title, card.body]);
    if (!refs.images.has(card.image)) problems.push(`${at}: missing image '${card.image}'`);
    for (const id of duplicates(card.choices.map(c => c.id))) problems.push(`${at}: two choices called '${id}'`);

    for (const c of card.choices) {
      const where = `${at} › ${c.id}`;
      unfilled(where, [
        c.label, c.detail, ...(c.requires ?? []).map(r => r.reason),
        ...(c.check?.modifiers ?? []).map(m => (m.type === 'condition' ? m.label : undefined)),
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
        if (out?.effects) {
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
  // Loops are only allowed through hubs, which arrive with ticket 21.
  for (const id of looping) problems.push(`${name} › ${id}: loop back to this card`);

  return problems;
}

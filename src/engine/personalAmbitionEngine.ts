// ─── Personal ambitions (characters ticket 10) ───────────────────────────────
// Each adult relative but the pater, and each clan leader, wants one thing of
// their own. The player learns it in steps: unknown, hinted, known. At each
// season's end every unlearned one has a chance to move a step, from closeness
// (a relative's loyalty, a leader's regard) and the pater's Intrigus. Falling
// to Defiant takes a relative's back one step (engine/loyaltyEngine). Pure.
//
// Screens show an ambition only through `ambitionShown`.

import type { AmbitionKnowledge, PersonalAmbition, PersonalAmbitionDefinition } from '../models/ambition';
import type { Character } from '../models/character';
import type { Clan, ClanLeader } from '../models/clan';
import { deriveRng, type RngFn } from '../utils/seededRng';
import { BALANCE } from '../data/balance';
import { LEADER_AMBITION_BY_BIAS, PERSONAL_AMBITIONS } from '../data/personalAmbitions';
import { effectiveSkill } from './skillEngine';
import { isGrowingUp } from './inheritanceEngine';

export const KNOWLEDGE_NAMES: Record<AmbitionKnowledge, string> = {
  unknown: 'Unknown',
  hinted: 'Hinted',
  known: 'Known',
};

export const getPersonalAmbition = (id: string): PersonalAmbitionDefinition | undefined =>
  PERSONAL_AMBITIONS.find(a => a.id === id);

export const unlearned = (id: string): PersonalAmbition => ({ id, knowledge: 'unknown' });

/** What may be shown of a person's ambition: nothing of what is not yet learned. */
export function ambitionShown(person: { personalAmbition?: PersonalAmbition | null }):
{ knowledge: AmbitionKnowledge; text: string | null } {
  const held = person.personalAmbition;
  const def = held && getPersonalAmbition(held.id);
  if (!held || !def || held.knowledge === 'unknown') return { knowledge: 'unknown', text: null };
  return { knowledge: held.knowledge, text: held.knowledge === 'known' ? `Wants ${def.want}.` : def.hint };
}

type Closeness = { of: 'relative'; value: number } | { of: 'leader'; value: number };

function chanceBy(
  rule: { closenessFrom: number; perCloseness: number; perIntrigus: number },
  closeness: number, paterIntrigus: number,
): number {
  return Math.max(0, closeness - rule.closenessFrom) * rule.perCloseness + paterIntrigus * rule.perIntrigus;
}

/** The season's chance, 0–1, of learning one step more. */
export function revealChance(closeness: Closeness, paterIntrigus: number): number {
  return Math.min(BALANCE.ambitions.maxChance,
    chanceBy(BALANCE.ambitions[closeness.of], closeness.value, paterIntrigus));
}

/** The chance, 0–1, that a block spent finding out learns one step more. */
export function studyChance(closeness: Closeness, paterIntrigus: number): number {
  const rule = BALANCE.ambitions.study[closeness.of];
  return Math.min(BALANCE.ambitions.study.maxChance,
    rule.base + chanceBy(rule, closeness.value, paterIntrigus));
}

const STEPS: AmbitionKnowledge[] = ['unknown', 'hinted', 'known'];

/** What the player knows of it moved on (or back) by `steps`, and what to tell
 *  the player; the notice is null when nothing moved. */
export function moveKnowledge<T extends { name: string; personalAmbition?: PersonalAmbition | null }>(
  person: T, steps: number,
): { person: T; notice: string | null } {
  const held = person.personalAmbition;
  const def = held && getPersonalAmbition(held.id);
  const unmoved = { person, notice: null };
  if (!held || !def) return unmoved;
  const from = STEPS.indexOf(held.knowledge);
  const to = Math.min(STEPS.length - 1, Math.max(0, from + steps));
  if (to === from) return unmoved;
  const knowledge = STEPS[to];
  const notice = to < from ? `You can no longer read ${person.name} as well as you did.`
    : knowledge === 'hinted' ? `You begin to read ${person.name}. ${def.hint}`
    : `You have learned that ${person.name} wants ${def.want}.`;
  return { person: { ...person, personalAmbition: { ...held, knowledge } }, notice };
}

/** What the view says would reveal more. `canStudy` is false for someone a
 *  block cannot be spent on: a relative away from Rome, a proscribed leader. */
export function revealAdvice(closeness: Closeness, canStudy = true): string {
  const near = closeness.value > BALANCE.ambitions[closeness.of].closenessFrom;
  const how = closeness.of === 'relative'
    ? (near ? 'The closer they are to you (loyalty), and the higher your Intrigus, the likelier.'
      : 'Their loyalty is too low for closeness to tell you anything. Only your Intrigus can.')
    : (near ? 'The higher his regard for you, and your Intrigus, the likelier.'
      : 'His regard is too low for closeness to tell you anything. Only your Intrigus can.');
  const study = canStudy ? ' You can also spend a block of your day in Rome finding out.' : '';
  return `Each season may show you more. ${how}${study}`;
}

/** Old enough to want something of their own. A child born in play is growing
 *  up until eighteen; the starting families' grown sons have no childhood. */
export const hasComeOfAge = (person: Character): boolean =>
  !isGrowingUp(person) && person.age >= BALANCE.behaviour.adultAge;
const WOMEN: ReadonlyArray<Character['role']> = ['spouse', 'daughter', 'sister'];

/** Gives one to every adult relative and leader without, and none to the pater.
 *  The pick hangs on the run and the person alone, so it comes out the same
 *  whether made at a season's end or when a save is loaded. */
export function assignAmbitions(
  family: Character[], clans: Clan[], seed: number,
): { family: Character[]; clans: Clan[] } {
  const relative = (person: Character): Character => {
    if (person.isPlayer) return person.personalAmbition ? { ...person, personalAmbition: null } : person;
    if (person.personalAmbition || !hasComeOfAge(person)) return person;
    const pool = PERSONAL_AMBITIONS.filter(a =>
      a.holder === 'relative' || (a.holder === 'man' && !WOMEN.includes(person.role)));
    const rng = deriveRng(seed, 0, `action:ambition:${person.id}`);
    return { ...person, personalAmbition: unlearned(pool[Math.floor(rng() * pool.length)].id) };
  };
  const leader = (person: ClanLeader): ClanLeader =>
    person.personalAmbition ? person
      : { ...person, personalAmbition: unlearned(LEADER_AMBITION_BY_BIAS[person.bias]) };
  return {
    family: family.map(relative),
    clans: clans.map(clan => ({ ...clan, leaders: clan.leaders.map(leader) })),
  };
}

/** The season's end: what is learned, then an ambition for anyone new. */
export function passAmbitions(
  family: Character[], clans: Clan[], rng: RngFn, seed: number,
): { family: Character[]; clans: Clan[]; notices: string[] } {
  const notices: string[] = [];
  const pater = family.find(c => c.isPlayer);
  const intrigus = pater ? effectiveSkill(pater, 'intrigus') : 0;

  const learn = <T extends { name: string; personalAmbition?: PersonalAmbition | null }>(
    person: T, closeness: Closeness,
  ): T => {
    const held = person.personalAmbition;
    if (!held || !getPersonalAmbition(held.id) || held.knowledge === 'known') return person;
    if (rng() >= revealChance(closeness, intrigus)) return person;
    const moved = moveKnowledge(person, 1);
    notices.push(moved.notice!);
    return moved.person;
  };

  const learned = {
    family: family.map(c => (c.isPlayer ? c : learn(c, { of: 'relative', value: c.loyalty }))),
    clans: clans.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => (l.proscribed ? l : learn(l, { of: 'leader', value: l.relationship }))),
    })),
  };
  return { ...assignAmbitions(learned.family, learned.clans, seed), notices };
}

const OLD_TYPES: Record<string, string> = {
  gain_dignitas: 'honour',
  protect_family: 'safe-house',
  personal_power: 'own-power',
};

/** A save from before personal ambitions: a relative's old type and a leader's
 *  written want become his ambition, unknown; the old fields are dropped. */
export function convertAmbitions(family: Character[], clans: Clan[]): { family: Character[]; clans: Clan[] } {
  return {
    family: family.map(c => {
      const { ambition, ambitionIds, ...rest } = c as Character & {
        ambition?: { type: string } | null; ambitionIds?: string[];
      };
      const old = ambition && OLD_TYPES[ambition.type];
      return old && !rest.personalAmbition && !rest.isPlayer && hasComeOfAge(rest)
        ? { ...rest, personalAmbition: unlearned(old) }
        : rest;
    }),
    clans: clans.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => {
        const { want, ...rest } = l as ClanLeader & { want?: string };
        const written = want && PERSONAL_AMBITIONS.find(a => a.want === want);
        return written && !rest.personalAmbition
          ? { ...rest, personalAmbition: unlearned(written.id) }
          : rest;
      }),
    })),
  };
}

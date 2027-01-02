/**
 * behaviourEngine.ts — traits that grow from how a person lives. Pure. Each
 * rule keeps a counter on the person. The player is warned at `warnAt`; at
 * `gainAt` the trait is theirs. A seasonal rule's counter rises each season the
 * behaviour holds and falls each season it does not. The omen counters never
 * fade: only the opposite answer takes one off (countOmenAnswer).
 */

import type { BehaviourCounts, BehaviourId, Character, HeldTrait } from '../models/character';
import type { Clan } from '../models/clan';
import type { OmenAnswer } from '../models/omen';
import { BALANCE } from '../data/balance';
import { changeTrait, describeTraitChange, getTrait, traitIds } from './traitEngine';

export interface BehaviourBearer {
  age?: number;
  strain?: number;
  traits?: HeldTrait[];
  behaviour?: BehaviourCounts;
}

interface BehaviourRule {
  traitId: string;
  /** Given as the reason when the trait is gained. */
  cause: string;
  /** Whether this season counted towards it. Absent: counted as it happens,
   *  not at the season's end. */
  holds?: (person: BehaviourBearer) => boolean;
  /** The report's warning. */
  notice: (name: string, trait: string) => string;
  /** The character view's warning, shown while the counter is at `warnAt`. */
  warning: (trait: string) => string;
}

const RULES: Record<BehaviourId, BehaviourRule> = {
  drink: {
    traitId: 'heavy_drinker',
    cause: 'long heavy strain',
    holds: person => (person.strain ?? 0) >= BALANCE.strain.dangerAt,
    notice: (name, trait) => `${name} is drinking to bear long heavy strain, and may become a ${trait}.`,
    warning: trait => `Drinking to bear the strain. A ${trait} in the making unless strain stays below ${BALANCE.strain.dangerAt}.`,
  },
  piety: {
    traitId: 'pious',
    cause: 'heeding omen after omen',
    notice: (name, trait) => `${name} heeds omen after omen, and may become ${trait}.`,
    warning: trait => `Heeding omen after omen. May become ${trait} unless an ill omen is ignored.`,
  },
  impiety: {
    traitId: 'impious',
    cause: 'ignoring ill omens',
    notice: (name, trait) => `${name} has gone against ill omens more than once, and may become ${trait}.`,
    warning: trait => `Going against ill omens. May become ${trait} unless an ill omen is heeded.`,
  },
};

const ids = Object.keys(RULES) as BehaviourId[];
const traitName = (id: BehaviourId) => getTrait(RULES[id].traitId)?.name ?? RULES[id].traitId;

/** What the character view warns of. */
export function behaviourWarnings(person: Pick<BehaviourBearer, 'behaviour' | 'traits'>): string[] {
  return ids
    // The trait can arrive from an event before the count is next cleared.
    .filter(id => !traitIds(person).includes(RULES[id].traitId)
      && (person.behaviour?.[id] ?? 0) >= BALANCE.behaviour[id].warnAt)
    .map(id => RULES[id].warning(traitName(id)));
}

const isAdult = (person: BehaviourBearer) => (person.age ?? 0) >= BALANCE.behaviour.adultAge;

/** Sets one counter, warning or giving the trait as it crosses a mark. */
function setCount<T extends BehaviourBearer & { name: string }>(
  person: T, id: BehaviourId, count: number, lines: string[],
): T {
  const rule = RULES[id];
  const { warnAt, gainAt } = BALANCE.behaviour[id];
  const before = person.behaviour?.[id] ?? 0;
  let next = person;
  let after = count;
  if (after >= gainAt) {
    const gained = changeTrait(next, { gain: rule.traitId, source: 'behaviour', from: rule.cause });
    next = gained.person;
    lines.push(...gained.changes.map(c => describeTraitChange(next.name, c, rule.cause)));
    after = 0;
  } else if (before < warnAt && after >= warnAt) {
    lines.push(rule.notice(next.name, traitName(id)));
  }
  return after === before ? next : { ...next, behaviour: { ...next.behaviour, [id]: after } };
}

/** One heeded or ignored omen: it counts towards Pious or Impious and takes one
 *  off the other. */
export function countOmenAnswer<T extends BehaviourBearer & { name: string }>(
  person: T, answer: Exclude<OmenAnswer, 'accept'>,
): { person: T; reports: string[] } {
  const reports: string[] = [];
  if (!isAdult(person)) return { person, reports };
  const [toward, against]: BehaviourId[] = answer === 'heed' ? ['piety', 'impiety'] : ['impiety', 'piety'];
  let next = person;
  const other = next.behaviour?.[against] ?? 0;
  if (other) next = setCount(next, against, other - 1, reports);
  // One who already has the trait has nothing left to count towards.
  if (!traitIds(next).includes(RULES[toward].traitId)) {
    next = setCount(next, toward, (next.behaviour?.[toward] ?? 0) + 1, reports);
  }
  return { person: next, reports };
}

/** One season's count for one person, with the lines that report it. */
function passPerson<T extends BehaviourBearer & { name: string }>(person: T, lines: string[]): T {
  if (!isAdult(person)) return person;
  let next = person;
  for (const id of ids) {
    const { holds, traitId } = RULES[id];
    if (!holds) continue;
    const before = next.behaviour?.[id] ?? 0;
    // One who already has the trait has nothing left to count towards.
    let after = 0;
    if (!traitIds(next).includes(traitId)) {
      after = holds(next) ? before + 1 : Math.max(0, before - 1);
    }
    next = setCount(next, id, after, lines);
  }
  return next;
}

/** One season's count for each of a list of people, such as the staff. */
export function passBehaviourOf<T extends BehaviourBearer & { name: string }>(
  people: T[],
): { people: T[]; reports: string[] } {
  const reports: string[] = [];
  return { people: people.map(p => passPerson(p, reports)), reports };
}

/** The season's end for the pater, every relative and every clan leader. Read
 *  after the season's strain has settled. */
export function passBehaviour(
  family: Character[], clans: Clan[],
): { family: Character[]; clans: Clan[]; reports: string[] } {
  const reports: string[] = [];
  const pass = <T extends BehaviourBearer & { name: string }>(person: T) => passPerson(person, reports);
  return {
    family: family.map(pass),
    clans: clans.map(clan => ({ ...clan, leaders: clan.leaders.map(pass) })),
    reports,
  };
}

/**
 * behaviourEngine.ts — traits that grow from how a person lives. Pure. Each
 * rule keeps a counter on the person: it rises each season the behaviour holds
 * and falls each season it does not. The player is warned at `warnAt`; at
 * `gainAt` the trait is theirs.
 */

import type { BehaviourCounts, BehaviourId, Character, HeldTrait } from '../models/character';
import type { Clan } from '../models/clan';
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
  /** Whether this season counted towards it. */
  holds: (person: BehaviourBearer) => boolean;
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

/** One season's count for one person, with the lines that report it. */
function passPerson<T extends BehaviourBearer & { name: string }>(person: T, lines: string[]): T {
  if ((person.age ?? 0) < BALANCE.behaviour.adultAge) return person;
  let next = person;
  for (const id of ids) {
    const rule = RULES[id];
    const { warnAt, gainAt } = BALANCE.behaviour[id];
    const before = next.behaviour?.[id] ?? 0;
    // One who already has the trait has nothing left to count towards.
    let after = 0;
    if (!traitIds(next).includes(rule.traitId)) {
      after = rule.holds(next) ? before + 1 : Math.max(0, before - 1);
    }
    if (after >= gainAt) {
      const gained = changeTrait(next, { gain: rule.traitId, source: 'behaviour', from: rule.cause });
      next = gained.person;
      lines.push(...gained.changes.map(c => describeTraitChange(next.name, c, rule.cause)));
      after = 0;
    } else if (before < warnAt && after >= warnAt) {
      lines.push(rule.notice(next.name, traitName(id)));
    }
    if (after !== before) next = { ...next, behaviour: { ...next.behaviour, [id]: after } };
  }
  return next;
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

// ─── Loyalty ─────────────────────────────────────────────────────────────────
// Each member of the house but the pater has loyalty to him, 0–100, in four
// stages. Clan leaders keep regard (`relationship`) instead. Both are changed
// here so that what moved them is noted for the character view. Pure.

import type { Character, LoyaltyStage, StandingCause } from '../models/character';
import type { ClanLeader } from '../models/clan';
import { BALANCE } from '../data/balance';

export const LOYALTY_STAGE_NAMES: Record<LoyaltyStage, string> = {
  loyal: 'Loyal',
  wavering: 'Wavering',
  defiant: 'Defiant',
  estranged: 'Estranged',
};

/** Best first: a later stage is a worse one. */
export const LOYALTY_STAGES: readonly LoyaltyStage[] = ['loyal', 'wavering', 'defiant', 'estranged'];

export function loyaltyStage(loyalty: number): LoyaltyStage {
  const { loyalAt, waveringAt, defiantAt } = BALANCE.loyalty;
  if (loyalty >= loyalAt) return 'loyal';
  if (loyalty >= waveringAt) return 'wavering';
  return loyalty >= defiantAt ? 'defiant' : 'estranged';
}

/** What is taken from every skill at this loyalty. */
export const loyaltyPenalty = (loyalty: number): number => BALANCE.loyalty.skillPenalty[loyaltyStage(loyalty)];

/** Adds a change to the causes, newest first. */
function noted(causes: StandingCause[] | undefined, text: string, amount: number, turn: number): StandingCause[] {
  const same = (c: StandingCause) => c.turn === turn && c.text === text;
  const sum = amount + (causes?.find(same)?.amount ?? 0);
  return [{ text, amount: sum, turn }, ...(causes ?? []).filter(c => !same(c))]
    .slice(0, BALANCE.loyalty.causesKept);
}

/** Who has loyalty: a relative or a member of the household staff. */
export type LoyaltyHolder = Pick<Character, 'loyalty' | 'loyaltyCauses'>
  & Partial<Pick<Character, 'isPlayer' | 'personalAmbition'>>;

/** Moves the loyalty of a relative or of one of the staff. The pater has none,
 *  so nothing moves him. */
export function changeLoyalty<T extends LoyaltyHolder>(person: T, delta: number, text: string, turn: number): T {
  if (person.isPlayer) return person;
  const after = Math.max(0, Math.min(100, person.loyalty + delta));
  const before = person.loyalty;
  if (after === before) return person;
  // One who falls to Defiant closes up: a step of what was learned is lost.
  const defiant = LOYALTY_STAGES.indexOf('defiant');
  const closedUp = LOYALTY_STAGES.indexOf(loyaltyStage(person.loyalty)) < defiant
    && LOYALTY_STAGES.indexOf(loyaltyStage(after)) >= defiant;
  const held = person.personalAmbition;
  if (closedUp && held) {
    person = { ...person, personalAmbition: { ...held, knowledge: held.knowledge === 'known' ? 'hinted' : 'unknown' } };
  }
  return { ...person, loyalty: after, loyaltyCauses: noted(person.loyaltyCauses, text, after - before, turn) };
}

/** `changeLoyalty` for one relative of a family, by id. */
export const changeLoyaltyOf = (
  family: Character[], id: string | null | undefined, delta: number, text: string, turn: number,
): Character[] => family.map(c => (c.id === id ? changeLoyalty(c, delta, text, turn) : c));

/** Moves a clan leader's regard for the house. */
export function changeRegard(leader: ClanLeader, delta: number, text: string, turn: number): ClanLeader {
  const after = Math.max(-100, Math.min(100, leader.relationship + delta));
  if (after === leader.relationship) return leader;
  return { ...leader, relationship: after, regardCauses: noted(leader.regardCauses, text, after - leader.relationship, turn) };
}

/** A save from before loyalty: family trust becomes loyalty, and the unused
 *  relationship score is dropped. */
export function convertFamilyLoyalty(family: Character[]): Character[] {
  return family.map(c => {
    const { familyTrust, relationship, ...rest } = c as Character & { familyTrust?: number; relationship?: number };
    return { ...rest, loyalty: rest.loyalty ?? familyTrust ?? 100 };
  });
}

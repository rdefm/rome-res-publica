/**
 * The effective skill of a relative or leader. Every rule and screen that reads
 * a skill goes through here, except training cost and caps, child growth and
 * inheritance, which keep reading the base skill (`person.skills`).
 *
 * The result is the base skill plus the change from each trait held, kept
 * less the loyalty penalty of a relative, kept between 0 and 10. Household
 * staff are to join as a further part of the breakdown.
 */
import type { CharacterSkills, HeldTrait } from '../models/character';
import type { SkillName } from '../models/event';
import { getTrait } from './traitEngine';
import { LOYALTY_STAGE_NAMES, loyaltyPenalty, loyaltyStage } from './loyaltyEngine';

export type { SkillName };

/** What a skill is worked out from. Family members and clan leaders both fit. */
export interface SkillHolder {
  skills: CharacterSkills;
  traits?: HeldTrait[];
  /** A relative's; a clan leader has none. */
  loyalty?: number;
  /** The pater pays no loyalty penalty. */
  isPlayer?: boolean;
}

export interface SkillPart {
  source: 'base' | 'trait' | 'loyalty';
  label: string;
  value: number;
}

export interface SkillBreakdown {
  /** The parts added up, then kept between 0 and 10. */
  total: number;
  parts: SkillPart[];
}

const MIN_SKILL = 0;
const MAX_SKILL = 10;

/** No one (an empty post, a commander not found) has a total of 0. */
export function skillBreakdown(person: SkillHolder | null | undefined, skill: SkillName): SkillBreakdown {
  const parts: SkillPart[] = person ? [{ source: 'base', label: 'Base', value: person.skills[skill] ?? 0 }] : [];
  for (const held of person?.traits ?? []) {
    const trait = getTrait(held.id);
    const value = trait?.skillModifiers[skill];
    if (trait && value) parts.push({ source: 'trait', label: trait.name, value });
  }
  if (person && person.loyalty !== undefined && !person.isPlayer) {
    const penalty = loyaltyPenalty(person.loyalty);
    const label = `Loyalty: ${LOYALTY_STAGE_NAMES[loyaltyStage(person.loyalty)]}`;
    if (penalty) parts.push({ source: 'loyalty', label, value: -penalty });
  }
  const sum = parts.reduce((total, part) => total + part.value, 0);
  return { total: Math.max(MIN_SKILL, Math.min(MAX_SKILL, sum)), parts };
}

export function effectiveSkill(person: SkillHolder | null | undefined, skill: SkillName): number {
  return skillBreakdown(person, skill).total;
}

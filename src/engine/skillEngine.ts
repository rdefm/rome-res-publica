/**
 * The effective skill of a relative or leader. Every rule and screen that reads
 * a skill goes through here, except training cost and caps, child growth and
 * inheritance, which keep reading the base skill (`person.skills`).
 *
 * Today the result is the base skill kept between 0 and 10. Traits, the loyalty
 * penalty and household staff are to join as further parts of the breakdown.
 */
import type { CharacterSkills } from '../models/character';
import type { SkillName } from '../models/event';

export type { SkillName };

/** What a skill is worked out from. Family members and clan leaders both fit. */
export interface SkillHolder {
  skills: CharacterSkills;
}

export interface SkillPart {
  source: 'base';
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
  const sum = parts.reduce((total, part) => total + part.value, 0);
  return { total: Math.max(MIN_SKILL, Math.min(MAX_SKILL, sum)), parts };
}

export function effectiveSkill(person: SkillHolder | null | undefined, skill: SkillName): number {
  return skillBreakdown(person, skill).total;
}

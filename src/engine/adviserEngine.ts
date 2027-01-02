// What the household adviser brings to the one they advise, beyond the Rhetoric
// already in that person's skill (skillEngine): better political odds, and for
// the pater a better chance of learning what others want. Pure.

import { BALANCE } from '../data/balance';
import { staffSkillBonus, type SkillHolder } from './skillEngine';

function adviser(person: SkillHolder | null | undefined) {
  const member = person?.attendants?.find(s => s.role === 'adviser');
  const rhetoric = member ? staffSkillBonus(member, 'rhetoric') : 0;
  return member && rhetoric ? { label: `${member.name}, adviser`, rhetoric } : null;
}

/** The direct help with a speech, favour or petition this one makes, in points
 *  of percent; empty with none. */
export function adviserOdds(person: SkillHolder | null | undefined): { label: string; bonus: number }[] {
  const help = adviser(person);
  return help ? [{ label: help.label, bonus: help.rhetoric * BALANCE.staff.adviserOddsPerRhetoric }] : [];
}

/** The extra sway when this one canvasses. */
export function adviserSway(person: SkillHolder | null | undefined): { label: string; bonus: number }[] {
  const help = adviser(person);
  return help ? [{ label: help.label, bonus: help.rhetoric * BALANCE.staff.adviserSwayPerRhetoric }] : [];
}

/** What the pater's adviser adds to a chance, 0–1, of learning an ambition.
 *  Relatives learn nothing themselves, so only the pater's counts. */
export function adviserLearning(pater: SkillHolder | null | undefined): { label: string; chance: number } | null {
  const help = adviser(pater);
  return help && { label: help.label, chance: help.rhetoric * BALANCE.staff.adviserLearnPerRhetoric };
}

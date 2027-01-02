// What the household spymaster brings beyond the pater's Intrigus (skillEngine):
// the house's gathering and its defence, learning what others want, and seeing
// through what other staff hide. Every part grows with the Intrigus he adds to
// the pater. The same shape as adviserEngine. Pure.

import type { Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import { staffSkillBonus, type SkillHolder } from './skillEngine';
import { adviserLearning } from './adviserEngine';

/** The house's spymaster and the Intrigus he adds, or null with none who does. */
export function houseSpymaster(staff: Staff[] | undefined) {
  const member = staff?.find(s => s.role === 'spymaster');
  const intrigus = member ? staffSkillBonus(member, 'intrigus') : 0;
  return member && intrigus ? { label: `${member.name}, spymaster`, intrigus } : null;
}

/** What the spymaster adds to a chance, 0–1, of the pater learning an ambition. */
export function spymasterLearning(pater: SkillHolder | null | undefined): { label: string; chance: number } | null {
  const help = houseSpymaster(pater?.attendants);
  return help && { label: help.label, chance: help.intrigus * BALANCE.staff.spymasterLearnPerIntrigus };
}

/** Everyone in the house who helps the pater learn what others want. */
export const learningHelps = (pater: SkillHolder | null | undefined) =>
  [adviserLearning(pater), spymasterLearning(pater)].filter((h): h is { label: string; chance: number } => h !== null);

export const learningHelp = (pater: SkillHolder | null | undefined) =>
  learningHelps(pater).reduce((sum, h) => sum + h.chance, 0);

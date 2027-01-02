// The staff who serve one relative (tutor, bodyguard, adviser): whom they can be
// given to, what a tutor adds, and letting go of one who is grown or gone. Also
// which staff go with each relative, and what comes out about them. Also the
// yearly ageing of all staff, with death and retirement. Kept
// apart from staffEngine so that the day and growth rules can read it. Pure.

import type { Character } from '../models/character';
import type { HouseholdRoleId, Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import { effectiveSkill } from './skillEngine';
import { getTrait, hasHiddenTrait } from './traitEngine';
import type { RngFn } from '../utils/seededRng';
import { houseSpymaster } from './spymasterEngine';
import { isAbsent, isIdle, roleNoun, staffRole } from './staffRoleLookup';
import { chanceAtAge, isYoung, rollsDead } from './inheritanceEngine';

/** Each relative with the staff who serve them (the spymaster, who serves the
 *  house, going with the pater), which is how a skill bonus
 *  reaches every rule (skillEngine). Worked out afresh from the assignments and
 *  never trusted from before; the same array when nothing has changed. */
export function attendFamily(family: Character[], staff: Staff[]): Character[] {
  let changed = false;
  const next = family.map(c => {
    const serving = staff.filter(s => s.assignedTo === c.id || (s.role === 'spymaster' && c.isPlayer));
    const held = c.attendants ?? [];
    if (held.length === serving.length && serving.every((s, i) => held[i] === s)) return c;
    changed = true;
    const { attendants: _, ...alone } = c;
    return serving.length ? { ...alone, attendants: serving } : alone;
  });
  return changed ? next : family;
}

/** Why this relative cannot be given to one in this role, or null. */
export function assignBarrier(role: HouseholdRoleId, person: Character): string | null {
  if (person.captivity) return 'Captive';
  return role === 'tutor' && !isYoung(person) ? 'Too old for a tutor' : null;
}

export const tutorOf = (staff: Staff[], pupilId: string) =>
  staff.find(s => s.role === 'tutor' && s.assignedTo === pupilId);

// By Rhetoric, so that traits and loyalty tell.
export const tutorLessonBonus = (tutor: Staff) =>
  (isIdle(tutor) ? 0 : effectiveSkill(tutor, 'rhetoric') * BALANCE.staff.tutorLessonPerRhetoric);

/** The tutor's pupil and the chance they add to the pupil's yearly growth. */
export function tutorHelp(staff: Staff[]): { pupilId: string; chance: number } | undefined {
  const tutor = staff.find(s => s.role === 'tutor' && s.assignedTo && !isIdle(s));
  return tutor && {
    pupilId: tutor.assignedTo!,
    chance: effectiveSkill(tutor, 'rhetoric') * BALANCE.staff.tutorGrowthPerRhetoric,
  };
}

/** The yearly rollover. Each grows a year older, and may die, as a relative
 *  may, or retire. One who goes takes their bonus and wage with them. */
export function ageStaff(staff: Staff[], rng: RngFn): { staff: Staff[]; notices: string[] } {
  const notices: string[] = [];
  const kept = staff.flatMap((person): Staff[] => {
    const older = { ...person, age: person.age + 1 };
    const how = rollsDead(older, rng) ? 'died'
      : !isAbsent(older) && rng() < chanceAtAge(BALANCE.staff.retirementByAge, older.age) ? 'retired' : null;
    if (!how) return [older];
    notices.push(`${person.name}, your ${roleNoun(person.role)}, has ${how}, aged ${older.age}.${staffRole(person.role)!.many ? '' : ' The place is free.'}`);
    return [];
  });
  return { staff: kept, notices };
}

/** Season's end. Whoever served one who has died or left the house, or taught
 *  one who is now grown, is left with nobody, and the player is told. `before`
 *  is the family as the season began, for the name of one who is gone. */
export function releaseAssignments(
  staff: Staff[], family: Character[], before: Character[],
): { staff: Staff[]; notices: string[] } {
  const notices: string[] = [];
  const kept = staff.map((person): Staff => {
    if (!person.assignedTo) return person;
    const served = family.find(c => c.id === person.assignedTo);
    const grown = served && person.role === 'tutor' && !isYoung(served);
    if (served && !grown) return person;
    const name = served?.name ?? before.find(c => c.id === person.assignedTo)?.name;
    const why = grown ? `${name} is grown.` : name ? `${name} is gone.` : 'Their charge is gone.';
    notices.push(`${why} ${person.name} has nobody to ${staffRole(person.role)!.one!.infinitive}.`);
    const { assignedTo: _, ...free } = person;
    return free;
  });
  return { staff: notices.length ? kept : staff, notices };
}

/** Brings out what could not be seen of one of the staff, with the lines that
 *  tell it; none when nothing was hidden. */
export function revealHidden(person: Staff): { person: Staff; notices: string[] } {
  const notices: string[] = [];
  const traits = person.traits.map(t => {
    if (!t.hidden) return t;
    notices.push(`Something about ${person.name} has come clear: they have the trait ${getTrait(t.id)?.name}.`);
    const { hidden: _, ...known } = t;
    return known;
  });
  return notices.length ? { person: { ...person, traits }, notices } : { person, notices };
}

/** Season's end. A trait that could not be seen may come out, and the player
 *  is told. */
export function revealTraits(staff: Staff[], rng: RngFn): { staff: Staff[]; notices: string[] } {
  const notices: string[] = [];
  const spymaster = staff.find(s => s.role === 'spymaster');
  // He helps to see through the others, not himself.
  const help = (houseSpymaster(staff)?.intrigus ?? 0) * BALANCE.staff.spymasterRevealPerIntrigus;
  const next = staff.map((person): Staff => {
    const chance = BALANCE.staff.hiddenRevealChance + (person === spymaster ? 0 : help);
    if (!hasHiddenTrait(person) || rng() >= chance) return person;
    const revealed = revealHidden(person);
    notices.push(...revealed.notices);
    return revealed.person;
  });
  return { staff: notices.length ? next : staff, notices };
}

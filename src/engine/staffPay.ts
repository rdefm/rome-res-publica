// What household staff bring in and what they are owed each season. Kept apart
// from staffEngine so that the income rules can read it. Pure.

import type { Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import { effectiveSkill } from './skillEngine';

export const wagesDue = (staff: Staff[]) => staff.reduce((sum, s) => sum + s.wage, 0);

/** The Asses a season this one adds to the house's income as its steward: by
 *  Intrigus, so traits and loyalty tell. Nothing in any other role. */
export const stewardGain = (person: Staff) => (person.role === 'steward'
  ? effectiveSkill(person, 'intrigus') * BALANCE.staff.stewardGainPerIntrigus
  : 0);

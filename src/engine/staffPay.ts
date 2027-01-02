// What household staff bring in and what they are owed each season. Kept apart
// from staffEngine so that the income rules can read it. Pure.

import type { Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import { effectiveSkill } from './skillEngine';
import { changeLoyalty, loyaltyStage } from './loyaltyEngine';
import { feelsAbout } from './ambitionActEngine';
import { isIdle } from './staffRoleLookup';

export const wagesDue = (staff: Staff[]) => staff.reduce((sum, s) => sum + s.wage, 0);

/** Who the purse reaches. Wages are paid longest in service first (the order
 *  of the list), stopping at the first that cannot be paid. */
export function paySplit(staff: Staff[], purse: number): { paid: Staff[]; unpaid: Staff[] } {
  let left = purse;
  let count = 0;
  while (count < staff.length && staff[count].wage <= left) left -= staff[count++].wage;
  return { paid: staff.slice(0, count), unpaid: staff.slice(count) };
}

/** "A", "A and B", "A, B and C". */
export const listNames = (people: Staff[]) => {
  const names = people.map(p => p.name);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

/** What the season report says of wages not paid. */
export function wageNotices(gone: Staff[], stayed: Staff[]): string[] {
  const notices = gone.map(p => `${p.name} has gone. They said they would unless paid, and were not.`);
  if (stayed.length) {
    notices.push(`${listNames(stayed)} went unpaid. Their loyalty falls.`);
  }
  for (const p of stayed.filter(x => x.wageState === 'leaving')) {
    notices.push(`${p.name} says they will go unless paid next season.`);
  }
  return notices;
}

/** Season's end. Those paid win a little loyalty; those not lose it, and at the
 *  lowest stage say they will go. One who has said so and is not paid goes.
 *  Missed wages are not owed later. */
export function settleWages(
  staff: Staff[], purse: number, turn: number,
): { staff: Staff[]; wagesPaid: number; gone: Staff[]; stayed: Staff[]; notices: string[] } {
  const { paid, unpaid } = paySplit(staff, purse);
  const gone = unpaid.filter(p => p.wageState === 'leaving');
  const stayed = unpaid.filter(p => p.wageState !== 'leaving').map((p): Staff => {
    const after = feelsAbout(
      changeLoyalty({ ...p, paidRun: 0 }, -BALANCE.staff.unpaidLoyalty, 'Wages unpaid', turn), 'unpaid', turn,
    );
    return { ...after, wageState: loyaltyStage(after.loyalty) === 'estranged' ? 'leaving' : 'unpaid' };
  });
  return {
    // Those paid come first in the list already, so the order is kept.
    staff: [
      ...paid.map(({ wageState: _, ...p }) => changeLoyalty(
        { ...p, paidRun: (p.paidRun ?? 0) + 1 }, BALANCE.staff.paidLoyalty, 'Wages paid', turn,
      )),
      ...stayed,
    ],
    wagesPaid: wagesDue(paid),
    gone,
    stayed,
    notices: wageNotices(gone, stayed),
  };
}

/** The Asses a season this one adds to the house's income as its steward: by
 *  Intrigus, so traits and loyalty tell. Nothing in any other role. */
export const stewardGain = (person: Staff) => (person.role === 'steward' && !isIdle(person)
  ? effectiveSkill(person, 'intrigus') * BALANCE.staff.stewardGainPerIntrigus
  : 0);

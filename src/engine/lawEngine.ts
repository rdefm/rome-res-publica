// ─── Laws ────────────────────────────────────────────────────────────────────
// A bill in the queue carries a generated id; the law it becomes is filed under
// its template's id, which is what the standing-law effects, renewal and repeal
// all look up. A bill's name is the one thing that survives the re-issue.

import { ALL_TEMPLATES, buildRepealBill } from '../data/billTemplates';
import type { ActiveLaw, Bill } from '../models/bill';

export const templateOf = (name: string) => ALL_TEMPLATES.find(t => t.name === name);

/** The id a law is filed under. One-off bills keep their own. */
export const lawIdOf = (bill: Pick<Bill, 'id' | 'name'>): string => templateOf(bill.name)?.id ?? bill.id;

/** The laws in force once this season's passed bills are enacted: repeals
 *  strike theirs out, and passing a law already in force starts it afresh. */
export function enactLaws(activeLaws: ActiveLaw[], passed: Bill[], turnNumber: number): ActiveLaw[] {
  const enacted = passed
    .filter(b => b.type !== 'repeal')
    .map(b => ({
      billId: lawIdOf(b),
      name: b.name,
      passedOnTurn: turnNumber,
      expiresOnTurn: b.duration !== undefined ? turnNumber + b.duration : undefined,
      ongoingEffect: b.ongoingEffect,
      repealable: b.repealable ?? false,
      renewable: b.renewable ?? false,
      renewalFlavour: b.renewalFlavour,
    }));
  const gone = new Set([
    ...passed.filter(b => b.type === 'repeal' && b.repeals).map(b => b.repeals!),
    ...enacted.map(l => l.billId),
  ]);
  return [...activeLaws.filter(l => !gone.has(l.billId)), ...enacted];
}

/** Repairs a save written while laws were filed under the bill's generated id. */
export function migrateLawIds(activeLaws: ActiveLaw[], bills: Bill[]): { activeLaws: ActiveLaw[]; bills: Bill[] } {
  const renamed = new Map<string, ActiveLaw>();
  const byId = new Map<string, ActiveLaw>();
  for (const law of activeLaws) {
    // A passed repeal was once filed as a law of its own.
    if (law.name.startsWith('Abrogatio: ')) continue;
    const moved = { ...law, billId: templateOf(law.name)?.id ?? law.billId };
    if (moved.billId !== law.billId) renamed.set(law.billId, moved);
    byId.set(moved.billId, moved);
  }
  return {
    activeLaws: [...byId.values()],
    bills: bills.map(bill => {
      const law = bill.repeals ? renamed.get(bill.repeals) : undefined;
      return law ? { ...bill, repeals: law.billId, passEffect: buildRepealBill(law).passEffect } : bill;
    }),
  };
}

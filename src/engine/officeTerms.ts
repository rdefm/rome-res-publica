// ─── Office Terms ────────────────────────────────────────────────────────────
// Each man of the house holds his own office, on his own record
// (Character.officeId / officeSeasons). The Tribunate's term is counted apart,
// by tribuneSeasonsServed, so it carries no officeSeasons.

import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { BALANCE } from '../data/balance';
import { changeLoyalty } from './loyaltyEngine';
import { feelsAbout } from './ambitionActEngine';
import type { Character } from '../models/character';
import type { OfficeId } from '../models/office';
import type { TrialState } from '../models/trial';

/** Puts a man in office, adds it to the offices he has held and raises his
 *  loyalty. */
export function grantOffice(
  family: Character[], manId: string | null, officeId: OfficeId, seasons: number, turn: number,
): Character[] {
  return family.map(c => {
    if (c.id !== manId) return c;
    const held = c.heldOffices ?? [];
    return raisedByOffice({
      ...c,
      officeId,
      officeSeasons: seasons,
      termActionsUsed: [],
      heldOffices: held.includes(officeId) ? held : [...held, officeId],
    }, officeId, turn);
  });
}

/** The loyalty an office brings whoever is given it, and what they make of it. */
export function raisedByOffice(man: Character, officeId: OfficeId, turn: number): Character {
  const name = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === officeId)?.name ?? officeId;
  return feelsAbout(changeLoyalty(man, BALANCE.loyalty.office, `Became ${name}`, turn), 'office', turn);
}

/** Whether any man of the house holds `officeId`, or any office at all if none
 *  is named. The house has the use of an office whichever man holds it. */
export const familyHolds = (family: Character[], officeId?: string): boolean =>
  family.some(c => (officeId ? c.officeId === officeId : !!c.officeId));

type PowerState = {
  family: Character[];
  flags: Record<string, boolean | number>;
  dictatorOverstayerId?: string | null;
};

/** The man of the house who has the Dictator's power: its holder, or one who
 *  refused to give it up and is still alive. */
export function dictatorInPower({ family, flags, dictatorOverstayerId }: PowerState): Character | null {
  const sitting = family.find(c => c.officeId === 'dictator');
  if (sitting) return sitting;
  if (!flags['dictator-overstaying']) return null;
  // A save from before the overstayer was recorded: take him to be the pater.
  return family.find(c => (dictatorOverstayerId ? c.id === dictatorOverstayerId : c.isPlayer)) ?? null;
}

/** "Suspend All Trials" holds only as long as the man who has that power. */
export const trialsSuspended = (state: PowerState): boolean =>
  !!state.flags['dictatorTrialSuspension'] && !!dictatorInPower(state);

/** A trial against the house stands still while trials are suspended. */
export const isTrialFrozen = (state: PowerState, trial: TrialState): boolean =>
  trial.defendant.kind === 'family' && trialsSuspended(state);

/** Seasons a man in office has left. */
export const seasonsLeft = (man: Character, tribuneSeasonsServed: number): number =>
  man.officeId === 'tribune'
    ? Math.max(0, TRIBUNE_OFFICE.termSeasons - tribuneSeasonsServed)
    : man.officeSeasons ?? 0;

/** A season off every running term. `ended` lists the men whose term ran out,
 *  as they stood while still in office. */
export function tickOfficeTerms(family: Character[]): { family: Character[]; ended: Character[] } {
  const ended: Character[] = [];
  const next = family.map(c => {
    if (!c.officeId || !c.officeSeasons) return c;
    const officeSeasons = c.officeSeasons - 1;
    if (officeSeasons > 0) return { ...c, officeSeasons };
    ended.push(c);
    return { ...c, officeId: null, officeSeasons: 0 };
  });
  return { family: next, ended };
}

// ─── Office Terms ────────────────────────────────────────────────────────────
// Each man of the house holds his own office, on his own record
// (Character.officeId / officeSeasons). The Tribunate's term is counted apart,
// by tribuneSeasonsServed, so it carries no officeSeasons.
//
// The household slot (currentOffice / officeHolderId / officeSeasons on
// GameState) still mirrors the office last won, for code not yet moved off it.

import { TRIBUNE_OFFICE } from '../data/offices';
import type { Character } from '../models/character';
import type { OfficeId } from '../models/office';
import type { GameState } from '../state/gameStore';

/** Puts a man in office and adds it to the offices he has held. */
export function grantOffice(family: Character[], manId: string | null, officeId: OfficeId, seasons: number): Character[] {
  return family.map(c => {
    if (c.id !== manId) return c;
    const held = c.heldOffices ?? [];
    return {
      ...c,
      officeId,
      officeSeasons: seasons,
      heldOffices: held.includes(officeId) ? held : [...held, officeId],
    };
  });
}

/** Whether any man of the house holds `officeId`, or any office at all if none
 *  is named. The house has the use of an office whichever man holds it. */
export const familyHolds = (family: Character[], officeId?: string): boolean =>
  family.some(c => (officeId ? c.officeId === officeId : !!c.officeId));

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

/** A dead man's office dies with him, so the slot it mirrors is emptied.
 *  Returns `state` itself if nothing changes. */
export function vacateDeadMansOffice(state: GameState): GameState {
  if (!state.currentOffice || state.family.some(c => c.id === state.officeHolderId)) return state;
  return { ...state, currentOffice: null, officeSeasons: 0, officeHolderId: null };
}

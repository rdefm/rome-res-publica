/**
 * strainEngine.ts — what strain on the pater leads to. Pure. The change in
 * strain itself follows the day's blocks (dayEngine.strainForecast).
 */

import type { Character } from '../models/character';
import type { RngFn } from '../utils/seededRng';
import type { StrainChange } from '../models/day';
import { BALANCE } from '../data/balance';

/** Odds points lost to strain and illness, each named for the check card. */
export function judgementPenalties(pater: Character | undefined): { label: string; bonus: number }[] {
  const r = BALANCE.strain;
  const penalties = [];
  if ((pater?.strain ?? 0) >= r.dangerAt) penalties.push({ label: 'Strain', bonus: -r.strainPenalty });
  if (pater?.illSeasons) penalties.push({ label: 'Illness', bonus: -r.illnessPenalty });
  return penalties;
}

/** Whether this season's end can harm him: only if he ends it in danger, and
 *  the player had already been warned when planning it. */
export function harmPossible({ before, after }: StrainChange): boolean {
  return before >= BALANCE.strain.warnAt && after >= BALANCE.strain.dangerAt;
}

/** What to warn of while the season is planned: 'harm' if its end can bring
 *  illness or death, 'weary' if strain is high enough to watch. */
export function strainWarning(change: StrainChange): 'harm' | 'weary' | null {
  if (harmPossible(change)) return 'harm';
  return Math.max(change.before, change.after) >= BALANCE.strain.warnAt ? 'weary' : null;
}

/** What danger brings, as the player is told it. */
export function dangerText(): string {
  return `From ${BALANCE.strain.dangerAt}: poorer judgement, then illness or death.`;
}

/** One season's end for the living pater: whether it kills him, and the
 *  seasons of illness left to him. illnessReduction: the share (0–1) the
 *  house takes off the chance of illness. */
export function rollStrain(
  pater: Character, change: StrainChange | null, rng: RngFn, illnessReduction = 0,
): { dies: boolean; fellIll: boolean; illSeasons: number } {
  const r = BALANCE.strain;
  const illSeasons = Math.max(0, (pater.illSeasons ?? 0) - 1);
  if (!change || !harmPossible(change)) return { dies: false, fellIll: false, illSeasons };
  if (rng() < r.deathChance) return { dies: true, fellIll: false, illSeasons };
  const fallsIll = !illSeasons && rng() < r.illnessChance * (1 - illnessReduction);
  return { dies: false, fellIll: fallsIll, illSeasons: fallsIll ? r.illnessSeasons : illSeasons };
}

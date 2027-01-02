// ─── Who a battle may hurt, and how badly ────────────────────────────────────
// Everyone of the house in a battle rolls for wounds or death, win or lose:
// the commander, his wing captains and the officers posted under him. Only the
// beaten can be captured. Clan leaders and their kinsmen are not rolled. Pure.

import type { Command } from '../../models/command';
import { BALANCE } from '../../data/balance';
import type { RngFn } from '../../utils/seededRng';

export type BattleFate = 'unharmed' | 'wounded' | 'captured' | 'killed';
export type FateWeights = Record<BattleFate, number>;

/** `routed`: a broken wing, or a crushing defeat. A field left in good order
 *  counts as not lost. */
export function fateWeights(lost: boolean, routed: boolean): FateWeights {
  const risk = BALANCE.battle.risk;
  if (routed) return risk.wingRouted;
  return lost ? risk.battleLostNoRout : risk.notBeaten;
}

export function rollFate(weights: FateWeights, rng: RngFn): BattleFate {
  const total = weights.killed + weights.captured + weights.wounded + weights.unharmed;
  if (total <= 0) return 'unharmed';
  const roll = rng() * total;
  let acc = 0;
  for (const key of ['killed', 'captured', 'wounded', 'unharmed'] as const) {
    acc += weights[key];
    if (roll < acc) return key;
  }
  return 'unharmed';
}

/** The house's men and staff posted under this commander. */
export function houseOfficers(commands: Command[] | undefined, commanderId: string | null): string[] {
  return (commands ?? []).filter(c => c.holderId === commanderId)
    .flatMap(c => c.posts).filter(p => p.side !== 'leader').map(p => p.personId);
}

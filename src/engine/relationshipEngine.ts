// ─── Relationship engine (v2 ticket 14) ──────────────────────────────────────
// Wants, regard and favours owed. Pure.

import type { ClanLeader } from '../models/clan';
import type { GameState } from '../state/gameStore';
import type { Obligation, ObligationDirection } from '../models/relationship';
import { LEADER_WANTS_BY_BIAS } from '../data/leaderWants';
import { BALANCE } from '../data/balance';

export function wantOf(leader: ClanLeader): string {
  return leader.want ?? LEADER_WANTS_BY_BIAS[leader.bias];
}

/** The score in words. */
export function regardFor(score: number): string {
  if (score >= 40) return 'Courting you';
  if (score >= 15) return 'Well disposed';
  if (score > -15) return 'Watchful';
  if (score > -40) return 'Cool';
  return 'Hostile';
}

export function isFading(obligation: Obligation, turnNumber: number): boolean {
  return !!obligation.inherited || turnNumber - obligation.madeTurn >= BALANCE.favours.fadeAfterSeasons;
}

/** The oldest open favour with this person in this direction. A faded one
 *  still counts. */
export function openObligation(
  obligations: Obligation[], personId: string, direction: ObligationDirection,
): Obligation | undefined {
  return obligations.find(o => !o.settled && o.personId === personId && o.direction === direction);
}

/** `list` with a new open favour; unchanged when there is no such leader. */
export function addObligation(
  list: Obligation[],
  state: Pick<GameState, 'clans' | 'turnNumber' | 'year' | 'seasonIndex'>,
  leaderId: string,
  direction: ObligationDirection,
  reason: string,
): Obligation[] {
  const clan = state.clans.find(c => c.leaders.some(l => l.id === leaderId));
  const leader = clan?.leaders.find(l => l.id === leaderId);
  if (!clan || !leader) return list;
  return [...list, {
    id: `obl-${state.turnNumber}-${list.length}`,
    personId: leader.id,
    personName: leader.name,
    clanId: clan.id,
    direction,
    reason,
    madeTurn: state.turnNumber,
    madeYear: state.year,
    madeSeasonIndex: state.seasonIndex,
  }];
}

/** Spends or cancels the oldest open favour; unchanged when there is none. */
export function settleObligation(
  obligations: Obligation[],
  personId: string,
  direction: ObligationDirection,
  how: NonNullable<Obligation['settled']>['how'],
  turn: number,
): Obligation[] {
  const target = openObligation(obligations, personId, direction);
  if (!target) return obligations;
  return obligations.map(o => (o === target ? { ...o, settled: { how, turn } } : o));
}

/** What is remembered between the house and a person, newest first, followed by
 *  what was remembered with earlier heads of their clan who are now gone. */
export function memoryWith(
  obligations: Obligation[], personId: string, clanId: string, livingIds: Set<string>,
): Obligation[] {
  const newest = [...obligations].reverse();
  return [
    ...newest.filter(o => o.personId === personId),
    ...newest.filter(o => o.personId !== personId && o.clanId === clanId && !livingIds.has(o.personId)),
  ];
}

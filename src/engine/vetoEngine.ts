/**
 * vetoEngine.ts — who is for and against a measure, what a player's veto costs
 * in friends, and which enemy has a Tribune veto what the house backs. Pure.
 */

import type { GameState } from '../state/gameStore';
import type { Bill } from '../models/bill';
import type { ClanLeader } from '../models/clan';
import { BALANCE } from '../data/balance';
import { BIAS_STANCES, PEACE_MOTION_PREFIXES, type Stance } from '../data/leaderStances';
import { MAMERTINE_DEBATE, MAMERTINE_QUESTION_ID } from '../data/senateDebate';
import { sideOf } from './assemblyEngine';

const leadersOf = (state: Pick<GameState, 'clans'>): ClanLeader[] =>
  state.clans.flatMap(c => c.leaders).filter(l => !l.proscribed);

/** Whether a leader is for or against a measure; null when he has no view. A
 *  side taken in debate counts before his bias. */
export function stanceOf(leader: ClanLeader, bill: Pick<Bill, 'id' | 'type'>): Stance | null {
  if (bill.id.startsWith(MAMERTINE_QUESTION_ID)) {
    const spoke = MAMERTINE_DEBATE.speakers.find(s => s.leaderId === leader.id);
    if (spoke) return spoke.side;
  }
  const stance = (bill.type && BIAS_STANCES[leader.bias][bill.type]) ?? null;
  if (stance && PEACE_MOTION_PREFIXES.some(p => bill.id.startsWith(p))) {
    return stance === 'for' ? 'against' : 'for';
  }
  return stance;
}

/** Who a veto of this bill would anger (its supporters) and please. */
export function vetoReaction(
  state: Pick<GameState, 'clans'>, bill: Bill,
): { angered: ClanLeader[]; pleased: ClanLeader[] } {
  const leaders = leadersOf(state);
  return {
    angered: leaders.filter(l => stanceOf(l, bill) === 'for'),
    pleased: leaders.filter(l => stanceOf(l, bill) === 'against'),
  };
}

/** The player's veto moves every leader with a view. */
export function applyVetoRegard(state: GameState, bill: Bill): GameState {
  const { supporterRegard, opponentRegard } = BALANCE.assembly.veto;
  return {
    ...state,
    clans: state.clans.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => {
        const stance = l.proscribed ? null : stanceOf(l, bill);
        if (!stance) return l;
        const change = stance === 'for' ? supporterRegard : opponentRegard;
        return { ...l, relationship: Math.max(-100, Math.min(100, l.relationship + change)) };
      }),
    })),
  };
}

export interface NpcVeto {
  leader: ClanLeader;
  bill: Bill;
}

/**
 * The veto an enemy has a Tribune use against the house this season, if any:
 * a leader with the votes and the hatred, on a measure the house backs and he
 * does not. One a year in all, and no one two years running. Not left to chance.
 */
export function npcVeto(
  state: Pick<GameState, 'clans' | 'npcTribuneActive' | 'lastNpcVeto'>, bills: Bill[], year: number,
): NpcVeto | null {
  const last = state.lastNpcVeto;
  if (!state.npcTribuneActive || last?.year === year) return null;
  const { enemyVotes, enemyRegard } = BALANCE.assembly.veto;
  const enemies = leadersOf(state)
    .filter(l => l.votes >= enemyVotes && l.relationship <= enemyRegard
      && !(last?.year === year - 1 && last.leaderId === l.id))
    .sort((a, b) => b.votes - a.votes || a.relationship - b.relationship);

  for (const leader of enemies) {
    const backed = bills.filter(b => sideOf(b) === 'yes' && stanceOf(leader, b) !== 'for');
    // What he is against comes first.
    const bill = backed.find(b => stanceOf(leader, b) === 'against') ?? backed[0];
    if (bill) return { leader, bill };
  }
  return null;
}

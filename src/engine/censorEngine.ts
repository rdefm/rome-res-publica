// ─── The censors' review ──────────────────────────────────────────────────────
//
// Run every season. Warns the paterfamilias when a scandal puts his seat at
// risk, and at each review moves him up the speaking order or strikes him off.
// The interval and every condition are placeholders (BALANCE.censors).
// Enrolling a house that was never in the Senate is not done here (ticket 37).

import { BALANCE } from '../data/balance';
import type { SenateRank, SenateSeat } from '../models/senate';
import type { GameState } from '../state/gameStore';

const RANKS: SenateRank[] = ['junior', 'quaestorian', 'aedilician', 'praetorian', 'consular', 'censorian'];

const RANK_OF_OFFICE: Record<string, SenateRank> = {
  quaestor: 'quaestorian',
  aedile: 'aedilician',
  praetor: 'praetorian',
  consul: 'consular',
  dictator: 'consular',
  censor: 'censorian',
};

/** His number in the speaking order; null if he does not sit. */
export function speakingPlace(seat: SenateSeat | undefined): number | null {
  return seat?.status === 'member' ? BALANCE.censors.places[seat.rank] : null;
}

/** The family's seat as an heir takes it: at the junior end, answering for none
 *  of the old man's disgraces. A struck house stays struck until a review. */
export function heirSeat(seat: SenateSeat): SenateSeat {
  return { ...seat, holderId: null, rank: 'junior', scandal: null, warning: null };
}

/** The seat of a house that has none. A function, because this module is
 *  loaded before BALANCE exists. */
export function outsideSeat(): SenateSeat {
  return {
    status: 'outside', rank: 'junior', holderId: null,
    nextReviewTurn: BALANCE.censors.firstReviewTurn, scandal: null, warning: null,
  };
}

/** The seat in `paterId`'s hands: an heir who has not yet taken it does so. */
function heldBy(seat: SenateSeat, paterId: string): SenateSeat {
  if (seat.holderId === paterId) return seat;
  return { ...(seat.holderId === null ? seat : heirSeat(seat)), holderId: paterId };
}

/** Record a disgrace of the paterfamilias; anyone else's is not the censors'
 *  concern here. */
export function noteScandal(state: GameState, characterId: string, scandal: string): GameState {
  const pater = state.family.find(c => c.isPlayer);
  if (pater?.id !== characterId || state.senate?.status !== 'member') return state;
  return { ...state, senate: { ...heldBy(state.senate, characterId), scandal } };
}

export function tickCensors(state: GameState): { state: GameState; reports: string[] } {
  const R = BALANCE.censors;
  const pater = state.family.find(c => c.isPlayer);
  let seat = state.senate;
  const reports: string[] = [];
  if (!seat) return { state, reports };

  if (pater) seat = heldBy(seat, pater.id);

  if (pater && state.turnNumber >= seat.nextReviewTurn) {
    const warned = seat.warning && state.turnNumber - seat.warning.turn >= R.noticeSeasons;
    const recovered = seat.warning
      && state.lifetimeDignitas - seat.warning.dignitas >= R.recoveryDignitas;

    if (seat.status === 'struck') {
      seat = { ...seat, status: 'member', rank: 'junior' };
      reports.push(`The censors enrol you in the Senate again, at the junior end: place ${R.places.junior}.`);
    } else if (seat.status === 'member' && warned && !recovered) {
      reports.push(`The censors strike you from the Senate roll for ${seat.scandal}.`);
      seat = { ...seat, status: 'struck', rank: 'junior', scandal: null, warning: null };
    } else if (seat.status === 'member') {
      const earned = (pater.heldOffices ?? []).reduce<SenateRank>((best, office) => {
        const rank = RANK_OF_OFFICE[office];
        return rank && RANKS.indexOf(rank) > RANKS.indexOf(best) ? rank : best;
      }, seat.rank);
      reports.push(earned === seat.rank
        ? `The censors revise the Senate roll. Your place in the speaking order stands at ${R.places[earned]}.`
        : `The censors revise the Senate roll. You move up the speaking order, to place ${R.places[earned]}.`);
      seat = { ...seat, rank: earned };
      // A warning given too late to answer stands until the next review.
      if (warned || recovered) seat = { ...seat, scandal: null, warning: null };
    }
    seat = { ...seat, nextReviewTurn: state.turnNumber + R.intervalSeasons };
  }

  // Nobody is warned while the succession is open.
  if (pater && seat.status === 'member' && seat.scandal && !seat.warning) {
    // Dated to the season just ended, which is when the scandal was seen.
    seat = { ...seat, warning: { turn: state.turnNumber - 1, dignitas: state.lifetimeDignitas } };
    reports.push(
      `There is talk of ${seat.scandal}, and the censors have heard it. Win back ${R.recoveryDignitas} Dignitas `
      + 'before they next revise the roll, or they may strike you from the Senate.',
    );
  }

  return { state: seat === state.senate ? state : { ...state, senate: seat }, reports };
}

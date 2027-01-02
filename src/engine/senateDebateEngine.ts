// ─── The Senate debate (v2 ticket 18) ────────────────────────────────────────
//
// The player's turn in a debate: cross to a speaker, ask to speak, or (by doing
// neither) stay silent. The house is deadlocked whatever he does; the matter
// goes on to the people.

import { adviserOdds } from './adviserEngine';
import { changeRegard } from './loyaltyEngine';
import { effectiveSkill } from './skillEngine';
import { BALANCE } from '../data/balance';
import { MAMERTINE_DEBATE, MAMERTINE_SUMMONS_ID } from '../data/senateDebate';
import type { DebateSide, SenateMove, SenateMoveChoice } from '../models/senate';
import type { GameState } from '../state/gameStore';
import type { RngFn } from '../utils/seededRng';

/** Chance in percent that the house hears the pater well. */
export function speakOdds(state: GameState): number {
  const R = BALANCE.senateDebate.speak;
  const pater = state.family.find(c => c.isPlayer);
  const help = adviserOdds(pater).reduce((sum, f) => sum + f.bonus, 0);
  return Math.max(R.min, Math.min(R.max, R.base + effectiveSkill(pater, 'rhetoric') * R.perRhetoric + help));
}

/** Whether the pater has a turn to take this season. */
export function awaitsTurn(state: GameState): boolean {
  return state.senateMove === null
    && state.senate?.status === 'member'
    && state.summonses.some(s => s.defId === MAMERTINE_SUMMONS_ID && !s.declined);
}

function shiftRegard(state: GameState, changes: Record<string, number>): GameState {
  return {
    ...state,
    clans: state.clans.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => changes[l.id]
        ? changeRegard(l, changes[l.id], 'Your part in the Senate', state.turnNumber)
        : l),
    })),
  };
}

/** Each named speaker's regard moves by what the side he took earns. */
function bySide(side: DebateSide, same: number, other: number): Record<string, number> {
  return Object.fromEntries(
    MAMERTINE_DEBATE.speakers.map(s => [s.leaderId, s.side === side ? same : other]),
  );
}

export function makeSenateMove(
  state: GameState, choice: SenateMoveChoice, rng: RngFn,
): { state: GameState; report: string } | null {
  if (!awaitsTurn(state)) return null;
  const R = BALANCE.senateDebate;
  const record = { debateId: MAMERTINE_DEBATE.id, turn: state.turnNumber };

  if (choice.kind === 'cross') {
    const speaker = MAMERTINE_DEBATE.speakers.find(s => s.leaderId === choice.speakerId);
    if (!speaker) return null;
    const changes = { ...bySide(speaker.side, 0, -R.illWill), [speaker.leaderId]: R.crossGoodwill };
    const move: SenateMove = { ...record, kind: 'cross', side: speaker.side, speakerId: speaker.leaderId };
    return { state: { ...shiftRegard(state, changes), senateMove: move }, report: moveReport(state, move) };
  }

  const success = rng() * 100 < speakOdds(state);
  const move: SenateMove = { ...record, kind: 'speak', side: choice.side, success };
  const next = shiftRegard(state, bySide(choice.side, success ? R.speak.goodwill : 0, -R.illWill));
  const dignitas = success ? R.speak.dignitas : -R.speak.failDignitas;
  return {
    state: { ...next, lifetimeDignitas: Math.max(0, next.lifetimeDignitas + dignitas), senateMove: move },
    report: moveReport(state, move),
  };
}

/** What the player did in the house, as he is told it. */
export function moveReport(state: GameState, move: SenateMove | null): string {
  if (!move) return 'You sat among the fathers and said nothing.';
  if (move.kind === 'cross') {
    const name = state.clans.flatMap(c => c.leaders).find(l => l.id === move.speakerId)?.name;
    return `You crossed the floor to ${name ?? 'a speaker'}, ${move.side} the aid.`;
  }
  return move.success
    ? `You spoke ${move.side} the aid, and the fathers heard you: Dignitas +${BALANCE.senateDebate.speak.dignitas}`
    : `You spoke ${move.side} the aid, and lost your thread: Dignitas −${BALANCE.senateDebate.speak.failDignitas}`;
}

/** How the house divides, in percent. */
export function debateTally(move: SenateMove | null): { for: number; against: number } {
  const R = BALANCE.senateDebate;
  const weight = !move ? 0 : move.kind === 'cross' ? R.swing.cross : move.success ? R.swing.speak : 0;
  const forAid = R.houseFor + (move?.side === 'for' ? weight : -weight);
  return { for: forAid, against: 100 - forAid };
}

/** What a named man remembers of the pater in that session, if anything. */
export function senateMemory(move: SenateMove | null, leaderId: string): string | null {
  const speaker = MAMERTINE_DEBATE.speakers.find(s => s.leaderId === leaderId);
  if (!move || !speaker) return null;
  if (move.speakerId === leaderId) return 'Your house crossed to him in the Senate over aid to the Mamertines, 264 BC.';
  if (speaker.side !== move.side) return 'Your house stood against him in the Senate over aid to the Mamertines, 264 BC.';
  return move.kind === 'speak' && move.success
    ? 'Your house spoke on his side in the Senate over aid to the Mamertines, 264 BC.'
    : null;
}

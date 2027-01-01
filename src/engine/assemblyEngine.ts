/**
 * assemblyEngine.ts — questions that go from the Senate to an assembly: who
 * decides them, what the Senate advises, how each block leans, the count, and
 * what follows from it. Pure.
 */

import { changeRegard } from './loyaltyEngine';
import type { GameState } from '../state/gameStore';
import type { Bill } from '../models/bill';
import type { AssemblyId, ContestId, QuestionLeans, QuestionResult, SenateAdvice, VoteType } from '../models/vote';
import type { RngFn } from '../utils/seededRng';
import { BALANCE } from '../data/balance';
import { MAMERTINE_DEBATE, MAMERTINE_QUESTION_ID } from '../data/senateDebate';
import { VOTE_TYPES } from '../data/voteStanding';
import { VOTE_ASSEMBLIES } from '../data/voteBlocks';
import { getTierFromLevel } from '../models/crisis';
import { calledFavourPull, clearEffort, effortOf } from './campaignMovesEngine';
import { getBlockStandings, outsiderWeight, type StandingState } from './standingEngine';
import { countQuestion, questionOdds } from './voteEngine';
import { describeBill } from './actionImpactText';

export const contestOf = (billId: string): ContestId => `bill:${billId}`;

export const billOfContest = (bills: Bill[], contest: ContestId): Bill | undefined =>
  bills.find(b => contestOf(b.id) === contest);

/** The assembly that decides a bill; null when the Senate does. */
export function assemblyOf(bill: Pick<Bill, 'vote'>): AssemblyId | null {
  const vote = bill.vote ?? 'law';
  if (vote === 'senate') return null;
  return VOTE_TYPES.find(t => t.id === (vote as VoteType))!.assembly;
}

/** The side the house backs: what it chose, else how it voted in the Senate,
 *  else yes to its own proposal. */
export function sideOf(bill: Bill): 'yes' | 'no' | null {
  if (bill.playerSide) return bill.playerSide;
  if (bill.playerVote === 'vote_for') return 'yes';
  if (bill.playerVote === 'vote_against') return 'no';
  return bill.playerSubmitted ? 'yes' : null;
}

/** A bill's support as the Senate weighs it, and the bar the times set. */
export function senateTally(state: Pick<GameState, 'crisis'>, bill: Bill): { support: number; bar: number } {
  const spending = bill.passEffect?.includes('gold-') || bill.passEffect?.includes('treasury-');
  const austerity = getTierFromLevel(state.crisis.economy.level) >= 3;
  const support = austerity && spending ? bill.support - 10 : bill.support;
  const tier = getTierFromLevel(state.crisis.constitution.level);
  const bar = tier >= 4 ? 15 : tier >= 3 ? 10 : tier >= 2 ? 5 : 0;
  return { support, bar };
}

/** What the Senate advises: whether its support clears the bar. */
export function senateAdvice(state: Pick<GameState, 'crisis'>, bill: Bill): boolean {
  const { support, bar } = senateTally(state, bill);
  return support > bar;
}

/** What the Senate says of a question before an assembly: an even house gives
 *  no advice either way. */
export function adviceOn(state: Pick<GameState, 'crisis'>, bill: Bill): SenateAdvice {
  if (assemblyOf(bill) && bill.support === 0) return 'divided';
  return senateAdvice(state, bill) ? 'for' : 'against';
}

export const describeAdvice = (advice: SenateAdvice): string =>
  advice === 'divided' ? 'the Senate was divided' : `the Senate advised ${advice}`;

/** What a question's leans are read from. */
export type QuestionState = StandingState & Pick<GameState, 'campaignEfforts'>;

/** The chance of a yes in each block: the mood, the Senate's weight, and the
 *  house's sway and moves on the side it backs. */
export function questionLeans(state: QuestionState, bill: Bill): QuestionLeans {
  const assembly = assemblyOf(bill)!;
  const { minLean, maxLean } = BALANCE.standing;
  const side = sideOf(bill);
  const sign = side === 'yes' ? 1 : side === 'no' ? -1 : 0;
  const effort = effortOf(state, contestOf(bill.id));
  const favours = state.clans.flatMap(c => c.leaders)
    .filter(l => effort.favoursCalled.includes(l.id))
    .reduce((sum, l) => sum + calledFavourPull(l), 0) * outsiderWeight(state, assembly);
  const mood = bill.support / BALANCE.assembly.supportPerLeanPoint / 100;

  return Object.fromEntries(getBlockStandings(state, assembly).map(({ block, sway }) => {
    const house = sign * (sway + favours + (effort.blockSway[block.id] ?? 0)) / 100;
    return [block.id, Math.min(maxLean, Math.max(minLean, block.baseLean + mood + house))];
  }));
}

/** The chance the question carries as things stand, from 0 to 1. */
export const carryOdds = (state: QuestionState, bill: Bill): number =>
  questionOdds(assemblyOf(bill)!, questionLeans(state, bill));

/** Whether a question of this name already failed this year. */
export const failedThisYear = (state: Pick<GameState, 'failedQuestions' | 'year'>, name: string): boolean =>
  (state.failedQuestions ?? []).some(f => f.name === name && f.year === state.year);

/** A question that falls, at the count or by veto, waits for the year after
 *  `year`, the one it was raised in. */
function recordFailure(state: GameState, name: string, year: number): GameState {
  return {
    ...state,
    failedQuestions: [
      ...(state.failedQuestions ?? []).filter(f => f.year >= year && f.name !== name),
      { name, year },
    ],
  };
}

/** Whether a result had a vote to watch: a veto is settled without one. */
export const wasVoted = (result: QuestionResult): boolean => result.outcome !== 'vetoed';

/** A house that proposed or backed a measure carried against the Senate's
 *  advice is thought less of by those it goes against: leaders already ill
 *  disposed, and any who spoke against it. */
function resentAdviceDefied(state: GameState, bill: Bill, advice: SenateAdvice): GameState {
  const backed = bill.playerSubmitted || sideOf(bill) === 'yes';
  if (advice !== 'against' || !backed) return state;
  const spoke = bill.id.startsWith(MAMERTINE_QUESTION_ID)
    ? MAMERTINE_DEBATE.speakers.filter(s => s.side === 'against').map(s => s.leaderId)
    : [];
  const cost = BALANCE.assembly.regardAgainstAdvice;
  return {
    ...state,
    clans: state.clans.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => (l.relationship < 0 || spoke.includes(l.id)
        ? changeRegard(l, -cost, 'You went against their advice', state.turnNumber)
        : l)),
    })),
  };
}

/** Once a move has been spent on a side, the house cannot change sides. */
export function sideFixed(state: Pick<GameState, 'campaignEfforts'>, billId: string): boolean {
  const effort = effortOf(state, contestOf(billId));
  return effort.spoke || effort.bribed.length > 0 || effort.favoursCalled.length > 0;
}

export const playerIsTribune = (state: Pick<GameState, 'tribuneHolder' | 'family'>): boolean =>
  state.family.some(c => c.id === state.tribuneHolder);

/** The bill is struck out before any count. It stays in `bills` for the caller to drop. */
export function vetoQuestion(
  state: GameState, bill: Bill, year: number = state.year, vetoedBy?: string,
): GameState {
  const result: QuestionResult = {
    billId: bill.id, name: bill.name, assembly: assemblyOf(bill), advice: adviceOn(state, bill),
    outcome: 'vetoed', playerSide: sideOf(bill) ?? undefined, vetoedBy, changes: [],
  };
  const next = recordFailure(clearEffort(state, contestOf(bill.id)), bill.name, year);
  return { ...next, voteResults: [...(next.voteResults ?? []), result] };
}

const changesOf = (state: GameState, bill: Bill, carried: boolean): string[] =>
  describeBill(bill, state)[carried ? 'pass' : 'fail'];

/** Notes what the Senate alone settled. Call before the bill's effect applies. */
export function recordSenateDecision(state: GameState, bill: Bill, carried: boolean): GameState {
  const result: QuestionResult = {
    billId: bill.id, name: bill.name, assembly: null, advice: carried ? 'for' : 'against',
    outcome: carried ? 'carried' : 'rejected', playerSide: sideOf(bill) ?? undefined,
    senate: senateTally(state, bill), changes: changesOf(state, bill, carried),
  };
  return { ...state, voteResults: [...(state.voteResults ?? []), result] };
}

/** Counts a question and applies what follows for the house. The bill's own
 *  pass or fail effect is the caller's to apply. */
export function settleQuestion(
  state: GameState, bill: Bill, rng: RngFn, year: number = state.year,
): { state: GameState; result: QuestionResult; summary: string } {
  const assembly = assemblyOf(bill)!;
  const advice = adviceOn(state, bill);
  const count = countQuestion(assembly, questionLeans(state, bill), rng);
  const carried = count.carried === true;
  const result: QuestionResult = {
    billId: bill.id, name: bill.name, assembly, advice, count,
    outcome: carried ? 'carried' : 'rejected', playerSide: sideOf(bill) ?? undefined,
    changes: changesOf(state, bill, carried),
  };

  const cleared = clearEffort(state, contestOf(bill.id));
  let next = carried ? resentAdviceDefied(cleared, bill, advice) : recordFailure(cleared, bill.name, year);
  if (!carried) result.changes.push('It may not be raised again this year');
  else if (next !== cleared) result.changes.push('Leaders who oppose it think less of your house');
  next = { ...next, voteResults: [...(next.voteResults ?? []), result] };

  const last = count.steps[count.steps.length - 1];
  const body = VOTE_ASSEMBLIES[assembly].name.toLowerCase();
  return {
    state: next,
    result,
    summary: `${carried ? '✓' : '✗'} ${bill.name}: the ${body} vote ${carried ? 'yes' : 'no'}, `
      + `${last.yesTotal} to ${last.noTotal} (${describeAdvice(advice)}).`,
  };
}

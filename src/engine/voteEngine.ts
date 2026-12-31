// Counts a vote block by block, for elections and yes-or-no questions.
// Nothing here is persisted: the same leans and the same stream (from
// deriveRng with a `vote:` key) give the same count after a reload.

import { VOTE_ASSEMBLIES } from '../data/voteBlocks';
import type {
  AssemblyId, Election, ElectionCount, ElectionLeans, ElectionStep,
  QuestionCount, QuestionLeans, QuestionStep, VoteBlock,
} from '../models/vote';
import type { RngFn } from '../utils/seededRng';

function totalUnits(assembly: AssemblyId): number {
  return VOTE_ASSEMBLIES[assembly].blocks.reduce((sum, b) => sum + b.units, 0);
}

/** Units that carry a question, or elect a candidate outright. */
export function winningLine(assembly: AssemblyId): number {
  return Math.floor(totalUnits(assembly) / 2) + 1;
}

// ─── Yes-or-no questions ─────────────────────────────────────────────────────

const yesLean = (block: VoteBlock, leans: QuestionLeans) =>
  Math.min(1, Math.max(0, leans[block.id] ?? block.baseLean));

export function countQuestion(assembly: AssemblyId, leans: QuestionLeans, rng: RngFn): QuestionCount {
  const line = winningLine(assembly);
  const noToReject = totalUnits(assembly) - line + 1;
  const steps: QuestionStep[] = [];
  let yesTotal = 0;
  let noTotal = 0;
  const decided = () => yesTotal >= line || noTotal >= noToReject;

  for (const block of VOTE_ASSEMBLIES[assembly].blocks) {
    if (decided()) break;
    const lean = yesLean(block, leans);
    let yes = 0;
    let no = 0;
    while (yes + no < block.units && !decided()) {
      if (rng() < lean) { yes++; yesTotal++; } else { no++; noTotal++; }
    }
    steps.push({ blockId: block.id, counted: yes + no, yes, no, yesTotal, noTotal });
  }

  return { kind: 'question', assembly, steps, carried: yesTotal >= line, stopped: false };
}

/** One unit declaring in a count played back: its step, and what it said. */
export interface CountBeat {
  step: number;
  yes: boolean;
}

/**
 * The recorded count one unit at a time. A step keeps only its totals, so the
 * order within a block is made up: the side that won is spread evenly and
 * declares last, which keeps a majority from showing before the final unit.
 */
export function countBeats(count: QuestionCount): CountBeat[] {
  const lead = count.carried !== false;
  return count.steps.flatMap((s, step) => {
    const leading = lead ? s.yes : s.no;
    return Array.from({ length: s.counted }, (_, i) => {
      const isLead = Math.floor((i + 1) * leading / s.counted) > Math.floor(i * leading / s.counted);
      return { step, yes: isLead === lead };
    });
  });
}

/** The exact chance the question carries. */
export function questionOdds(assembly: AssemblyId, leans: QuestionLeans): number {
  // chances[n] = chance that exactly n units so far said yes.
  let chances = [1];
  for (const block of VOTE_ASSEMBLIES[assembly].blocks) {
    const lean = yesLean(block, leans);
    for (let unit = 0; unit < block.units; unit++) {
      const next = new Array<number>(chances.length + 1).fill(0);
      chances.forEach((p, n) => {
        next[n] += p * (1 - lean);
        next[n + 1] += p * lean;
      });
      chances = next;
    }
  }
  return chances.slice(winningLine(assembly)).reduce((sum, p) => sum + p, 0);
}

// ─── Elections ───────────────────────────────────────────────────────────────
// Each unit names one candidate per seat. A candidate is elected on reaching the
// winning line; seats nobody fills that way go to the highest totals.

const zeroTally = (ids: string[]): Record<string, number> =>
  Object.fromEntries(ids.map(id => [id, 0]));

function drawChoices(
  candidates: string[], weights: Record<string, number>, picks: number, rng: RngFn,
): string[] {
  const pool = [...candidates];
  const weightOf = (id: string) => Math.max(0, weights[id] ?? 1);
  const chosen: string[] = [];
  while (chosen.length < picks && pool.length > 0) {
    const sum = pool.reduce((s, id) => s + weightOf(id), 0);
    let index: number;
    if (sum > 0) {
      let roll = rng() * sum;
      index = pool.findIndex(id => (roll -= weightOf(id)) < 0);
      if (index < 0) index = pool.length - 1;
    } else {
      index = Math.floor(rng() * pool.length);
    }
    chosen.push(...pool.splice(index, 1));
  }
  return chosen;
}

export function countElection(
  assembly: AssemblyId, election: Election, leans: ElectionLeans, rng: RngFn,
): ElectionCount {
  const { candidates } = election;
  const seats = Math.min(election.seats, candidates.length);
  const line = winningLine(assembly);
  const totals = zeroTally(candidates);
  const elected: string[] = [];
  const steps: ElectionStep[] = [];
  let remaining = totalUnits(assembly);

  // Ties are settled by lot, drawn before the count.
  const lots = new Map(candidates.map(id => [id, rng()]));
  const standing = () => candidates
    .filter(id => !elected.includes(id))
    .sort((a, b) => totals[b] - totals[a] || lots.get(a)! - lots.get(b)!);

  // Certain when the seats are full, or no one outside them can still catch up.
  const certain = () => {
    const open = seats - elected.length;
    if (open === 0) return true;
    const rest = standing();
    if (rest.length <= open) return true;
    return totals[rest[open - 1]] > totals[rest[open]] + remaining;
  };

  for (const block of VOTE_ASSEMBLIES[assembly].blocks) {
    if (certain()) break;
    const votes = zeroTally(candidates);
    const crossed: string[] = [];
    let counted = 0;
    while (counted < block.units && !certain()) {
      for (const id of drawChoices(candidates, leans[block.id] ?? {}, seats, rng)) {
        votes[id]++;
        totals[id]++;
      }
      counted++;
      remaining--;
      for (const id of standing()) {
        if (totals[id] < line || elected.length >= seats) break;
        elected.push(id);
        crossed.push(id);
      }
    }
    steps.push({ blockId: block.id, counted, votes, totals: { ...totals }, elected: crossed });
  }

  elected.push(...standing().slice(0, seats - elected.length));
  return { kind: 'election', assembly, steps, elected, stopped: false };
}

/**
 * The units each candidate can expect if every block is counted through, by
 * trial draws: how a campaign stands against the winning line. Pass a stream
 * other than the one the real count will use.
 */
export function expectedUnits(
  assembly: AssemblyId, election: Election, leans: ElectionLeans, rng: RngFn, trials = 200,
): Record<string, number> {
  const { candidates } = election;
  const seats = Math.min(election.seats, candidates.length);
  const units = zeroTally(candidates);
  for (const block of VOTE_ASSEMBLIES[assembly].blocks) {
    const votes = zeroTally(candidates);
    for (let i = 0; i < trials; i++) {
      for (const id of drawChoices(candidates, leans[block.id] ?? {}, seats, rng)) votes[id]++;
    }
    for (const id of candidates) units[id] += (votes[id] / trials) * block.units;
  }
  return units;
}

/**
 * Each candidate's chance of a seat, by trial counts. Pass a stream other than
 * the one the real count will use.
 */
export function electionOdds(
  assembly: AssemblyId, election: Election, leans: ElectionLeans, rng: RngFn, trials = 500,
): Record<string, number> {
  const wins = zeroTally(election.candidates);
  for (let i = 0; i < trials; i++) {
    for (const id of countElection(assembly, election, leans, rng).elected) wins[id]++;
  }
  for (const id of election.candidates) wins[id] /= trials;
  return wins;
}

// ─── Stopping a count ────────────────────────────────────────────────────────

/**
 * The count as it stood after `stepsHeard` blocks, when something ends it early
 * (an accused going into exile). A finished count cannot be stopped.
 */
export function stopCount<T extends QuestionCount | ElectionCount>(count: T, stepsHeard: number): T {
  if (stepsHeard >= count.steps.length) return count;
  const heard = Math.max(0, stepsHeard);
  if (count.kind === 'question') {
    return { ...count, steps: count.steps.slice(0, heard), carried: null, stopped: true };
  }
  const steps = (count as ElectionCount).steps.slice(0, heard);
  return { ...count, steps, elected: steps.flatMap(s => s.elected), stopped: true };
}

import { VOTE_ASSEMBLIES } from '../src/data/voteBlocks';
import {
  countBeats, countElection, countQuestion, electionOdds, questionOdds, stopCount, winningLine,
} from '../src/engine/voteEngine';
import type { AssemblyId } from '../src/models/vote';
import { deriveRng, makeSeededRng } from '../src/utils/seededRng';

const rng = () => makeSeededRng(7);

const unitsOf = (id: AssemblyId) => VOTE_ASSEMBLIES[id].blocks.reduce((s, b) => s + b.units, 0);

const everyBlock = <T,>(id: AssemblyId, lean: T): Record<string, T> =>
  Object.fromEntries(VOTE_ASSEMBLIES[id].blocks.map(b => [b.id, lean]));

describe('assemblies', () => {
  it('has 193 centuries, with cavalry and first class voting first', () => {
    expect(unitsOf('centuries')).toBe(193);
    expect(VOTE_ASSEMBLIES.centuries.blocks.slice(0, 2).map(b => [b.id, b.units]))
      .toEqual([['cavalry', 18], ['first', 80]]);
  });

  it('has 33 tribes in city and country groups, and a plebs without patricians', () => {
    for (const id of ['tribes', 'plebs'] as const) {
      expect(unitsOf(id)).toBe(33);
      expect(VOTE_ASSEMBLIES[id].blocks.map(b => b.id)).toEqual(['city', 'country']);
    }
    expect(VOTE_ASSEMBLIES.tribes.patriciansVote).toBe(true);
    expect(VOTE_ASSEMBLIES.plebs.patriciansVote).toBe(false);
  });
});

describe('countQuestion', () => {
  it('stops as soon as the yes side has a majority', () => {
    const count = countQuestion('centuries', everyBlock('centuries', 1), rng());
    expect(count.carried).toBe(true);
    expect(count.steps.map(s => [s.blockId, s.counted])).toEqual([['cavalry', 18], ['first', 79]]);
    expect(count.steps[1].yesTotal).toBe(winningLine('centuries'));
  });

  it('stops as soon as the question can no longer carry', () => {
    const count = countQuestion('tribes', everyBlock('tribes', 0), rng());
    expect(count.carried).toBe(false);
    expect(count.steps.reduce((s, step) => s + step.counted, 0)).toBe(17);
  });

  it('uses each block lean', () => {
    const count = countQuestion('tribes', { city: 1, country: 0 }, rng());
    expect(count.steps[0]).toMatchObject({ blockId: 'city', yes: 4, no: 0 });
    expect(count.steps[1]).toMatchObject({ blockId: 'country', yes: 0, yesTotal: 4 });
    expect(count.carried).toBe(false);
  });

  it('gives the same result for the same seed and state', () => {
    const run = () =>
      countQuestion('centuries', everyBlock('centuries', 0.5), deriveRng(99, 3, 'vote:war'));
    expect(run()).toEqual(run());
  });
});

describe('countBeats', () => {
  it.each([1, 0.5, 0])('plays the recorded count, deciding only on the last unit (lean %p)', lean => {
    for (let seed = 1; seed <= 20; seed++) {
      const count = countQuestion('centuries', everyBlock('centuries', lean), makeSeededRng(seed));
      const beats = countBeats(count);
      count.steps.forEach((step, i) => {
        const own = beats.filter(b => b.step === i);
        expect(own.filter(b => b.yes)).toHaveLength(step.yes);
        expect(own).toHaveLength(step.counted);
      });
      expect(beats[beats.length - 1].yes).toBe(count.carried);
      const before = beats.slice(0, -1);
      expect(before.filter(b => b.yes).length).toBeLessThan(winningLine('centuries'));
      expect(before.filter(b => !b.yes).length).toBeLessThan(winningLine('centuries'));
    }
  });
});

describe('questionOdds', () => {
  it('reads the chance of carrying before the count', () => {
    expect(questionOdds('centuries', everyBlock('centuries', 1))).toBeCloseTo(1);
    expect(questionOdds('centuries', everyBlock('centuries', 0))).toBeCloseTo(0);
    expect(questionOdds('tribes', everyBlock('tribes', 0.5))).toBeCloseTo(0.5);
    expect(questionOdds('tribes', { city: 1, country: 0.5 })).toBeGreaterThan(0.5);
  });
});

describe('countElection', () => {
  const two = { candidates: ['a', 'b', 'c', 'd'], seats: 2 };

  it('elects candidates as they reach the winning line, and stops once seats are full', () => {
    const leans = everyBlock('centuries', { a: 1, b: 1, c: 0, d: 0 });
    const count = countElection('centuries', two, leans, rng());
    expect([...count.elected].sort()).toEqual(['a', 'b']);
    expect(count.steps.map(s => s.blockId)).toEqual(['cavalry', 'first']);
    expect(count.steps[1].totals).toMatchObject({ a: 97, b: 97, c: 0 });
    expect(count.steps[1].elected).toHaveLength(2);
  });

  it('fills every seat when nobody reaches the line, stopping once certain', () => {
    const count = countElection(
      'tribes', { candidates: ['a', 'b', 'c', 'd'], seats: 1 }, {}, makeSeededRng(3));
    expect(count.elected).toHaveLength(1);
    const totals = count.steps[count.steps.length - 1].totals;
    const counted = count.steps.reduce((s, step) => s + step.counted, 0);
    const winner = count.elected[0];
    expect(totals[winner]).toBeLessThan(winningLine('tribes'));
    for (const id of ['a', 'b', 'c', 'd'].filter(c => c !== winner)) {
      expect(totals[id] + (33 - counted)).toBeLessThanOrEqual(totals[winner]);
    }
  });

  it('seats every candidate without a count when there is no contest', () => {
    const count = countElection('plebs', { candidates: ['a'], seats: 10 }, {}, rng());
    expect(count.elected).toEqual(['a']);
    expect(count.steps).toEqual([]);
  });

  it('gives each unit one vote per seat', () => {
    const count = countElection(
      'plebs', { candidates: Array.from({ length: 14 }, (_, i) => `c${i}`), seats: 10 }, {}, rng());
    expect(count.elected).toHaveLength(10);
    for (const step of count.steps) {
      expect(Object.values(step.votes).reduce((s, n) => s + n, 0)).toBe(step.counted * 10);
    }
  });

  it('gives the same result for the same seed and state', () => {
    const run = () => countElection('centuries', two, {}, deriveRng(5, 8, 'vote:consul'));
    expect(run()).toEqual(run());
  });
});

describe('electionOdds', () => {
  it('reads each candidate chance of a seat before the count', () => {
    const odds = electionOdds(
      'tribes', { candidates: ['a', 'b', 'c'], seats: 1 },
      everyBlock('tribes', { a: 8, b: 1, c: 1 }), rng(), 200);
    expect(odds.a).toBeGreaterThan(0.95);
    expect(odds.a + odds.b + odds.c).toBeCloseTo(1);
  });
});

describe('stopCount', () => {
  it('cuts a count short with no verdict', () => {
    const full = countQuestion('centuries', everyBlock('centuries', 1), rng());
    const stopped = stopCount(full, 1);
    expect(stopped.steps).toEqual(full.steps.slice(0, 1));
    expect(stopped).toMatchObject({ stopped: true, carried: null });
  });

  it('keeps only those already over the line in an election', () => {
    const full = countElection(
      'centuries', { candidates: ['a', 'b'], seats: 1 },
      everyBlock('centuries', { a: 1, b: 0 }), rng());
    expect(stopCount(full, 1)).toMatchObject({ stopped: true, elected: [] });
  });

  it('cannot stop a count that has finished', () => {
    const full = countQuestion('tribes', everyBlock('tribes', 1), rng());
    expect(stopCount(full, full.steps.length)).toBe(full);
  });
});

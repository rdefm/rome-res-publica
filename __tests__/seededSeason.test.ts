// ─── Seeded season (v2 ticket 02) ───────────────────────────────────────────
// The same state and run seed give the same season: processSeason never
// touches Math.random, streams are independent per system, and endSeason's
// Tribune election draws from the seed too.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import type { GameState } from '../src/state/gameStore';
import { processSeason } from '../src/engine/turnSequencer';
import { deriveRng } from '../src/utils/seededRng';

function newGame(seed: number): GameState {
  useGameStore.getState().startGame('standard');
  useGameStore.setState({ rngSeed: seed });
  return useGameStore.getState();
}

/** A state that pushes processSeason down as many rolling branches as
 *  possible: an election, high crisis, an NPC tribune, clients and a
 *  player-sponsored bill. */
function busyState(seed: number): GameState {
  const base = newGame(seed);
  const track = (id: string) => ({ ...(base.crisis as any)[id], level: 85 });
  return {
    ...base,
    campaigning: 'quaestor',
    campaigningCharacterId: base.family.find(c => c.isPlayer)!.id,
    crisis: { war: track('war'), unrest: track('unrest'), constitution: track('constitution'), economy: track('economy') },
    npcTribuneActive: true,
    bills: base.bills.map(b => ({ ...b, playerSubmitted: true })),
  };
}

function runSeasons(start: GameState, seasons: number) {
  let state = start;
  const results: ReturnType<typeof processSeason>[] = [];
  for (let i = 0; i < seasons; i++) {
    const result = processSeason(state);
    results.push(result);
    // Keep the run alive past terminal flags so later-season systems still roll.
    state = { ...result.nextState, pendingEvents: [], pendingSuccession: null, pendingBirthNaming: null, pendingEpilogue: null };
  }
  return results;
}

afterEach(() => jest.restoreAllMocks());

describe('seeded processSeason', () => {
  test('the same state and seed give a deep-equal result, season after season, without Math.random', () => {
    const start = busyState(1234);
    jest.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('unseeded roll on the season path');
    });
    // A clock that never repeats, so a time-derived id breaks the equality.
    let clock = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => ++clock);

    for (const seed of [1, 2, 3, 4, 5]) {
      const state = { ...start, rngSeed: seed };
      expect(runSeasons(state, 40)).toEqual(runSeasons(state, 40));
    }
  });

  test('different seeds give different seasons', () => {
    const start = busyState(1);
    const a = runSeasons(start, 12);
    const b = runSeasons({ ...start, rngSeed: 2 }, 12);
    expect(a).not.toEqual(b);
  });
});

describe('deriveRng — independent streams', () => {
  const take = (rng: () => number, n: number) => Array.from({ length: n }, () => rng());

  test('drawing from one stream does not shift another', () => {
    const untouched = take(deriveRng(99, 4, 'events'), 3);
    take(deriveRng(99, 4, 'births'), 50);
    expect(take(deriveRng(99, 4, 'events'), 3)).toEqual(untouched);
  });

  test('stream, turn and seed each change the sequence', () => {
    const base = take(deriveRng(99, 4, 'events'), 3);
    expect(take(deriveRng(99, 4, 'births'), 3)).not.toEqual(base);
    expect(take(deriveRng(99, 5, 'events'), 3)).not.toEqual(base);
    expect(take(deriveRng(100, 4, 'events'), 3)).not.toEqual(base);
  });
});

describe('run seed', () => {
  test('each new game gets its own seed', () => {
    useGameStore.getState().startGame('standard');
    const first = useGameStore.getState().rngSeed;
    useGameStore.getState().startGame('standard');
    expect(useGameStore.getState().rngSeed).not.toBe(first);
  });

  test('ending the season twice from the same save gives the same Tribune election', () => {
    const start = newGame(7);
    const candidate = start.family.find(c => c.isPlayer)!.id;

    const outcomes = [0, 1].map(() => {
      useGameStore.setState({ ...start, tribuneCandidateId: candidate });
      useGameStore.getState().endSeason();
      const s = useGameStore.getState();
      return { holder: s.tribuneHolder, log: s.seasonOverlayEvents };
    });
    expect(outcomes[1]).toEqual(outcomes[0]);
  });
});

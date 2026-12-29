// Season-end steps driven through the real processSeason pipeline: bill
// resolution, crisis drift, births and non-paterfamilias deaths.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { INITIAL_STATE } from '../src/state/gameStore';
import type { GameState } from '../src/state/gameStore';
import { processSeason } from '../src/engine/turnSequencer';
import * as seededRng from '../src/utils/seededRng';

function makeState(overrides: Partial<GameState> = {}): GameState {
  return { ...INITIAL_STATE, gameStarted: true, ...overrides };
}

afterEach(() => { jest.restoreAllMocks(); });

test('an overwhelmingly supported bill passes at season end', () => {
  const state = makeState({
    bills: [{
      id: 'test-bill-1', name: 'Test Bill', type: 'optimates', support: 999, turnsLeft: 3,
      passEffect: 'fides+1', failEffect: '',
    } as any],
    rome: { stability: 60, plebs: 60, treasury: 50 }, // no senate suspension
  });
  const { nextState } = processSeason(state);
  expect(nextState.bills.some(b => b.id === 'test-bill-1')).toBe(false);
  expect((nextState.passedBills ?? []).some(b => b.id === 'test-bill-1')).toBe(true);
});

test('a Rome in bad shape moves at least one crisis track', () => {
  const state = makeState({ rome: { stability: 10, plebs: 10, treasury: 5 } });
  const { nextState } = processSeason(state);
  const tracks = ['war', 'unrest', 'constitution', 'economy'] as const;
  expect(tracks.some(t => nextState.crisis[t].level !== state.crisis[t].level)).toBe(true);
});

test('a successful birth roll leaves a child waiting to be named', () => {
  jest.spyOn(seededRng, 'deriveRng').mockReturnValue(() => 0);
  const { nextState } = processSeason(makeState());
  expect(nextState.pendingBirthNaming).not.toBeNull();
});

test('a non-paterfamilias natural death raises a notice naming the dead', () => {
  jest.spyOn(seededRng, 'deriveRng').mockReturnValue(() => 0); // the first family member rolled dies
  const player = INITIAL_STATE.family.find(c => c.isPlayer)!;
  const spouse = { ...player, id: 'spouse-1', name: 'Livia', role: 'spouse' as const, isPlayer: false };
  const state = makeState({ family: [spouse, player], seasonIndex: 3 }); // Winter -> new year

  const { nextState } = processSeason(state);

  expect(nextState.family.some(c => c.id === 'spouse-1')).toBe(false);
  expect(nextState.pendingSuccession).toBeNull();
  const notice = nextState.pendingEvents.find(e => e.defId === 'evt-family-death-natural');
  expect(notice?.targetCharacterId).toBe('spouse-1');
  expect(notice?.bodyText).toContain('Livia');
});

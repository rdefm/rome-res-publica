// ─── Seeded player actions (v2 ticket 03) ───────────────────────────────────
// A chance outcome from a player action is the same after a reload, and a run
// is reproducible from its seed alone.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import type { GameState } from '../src/state/gameStore';

function newGame(seed: number): GameState {
  // newRunSeed is the one unseeded draw; pin it so the whole start is fixed.
  const spy = jest.spyOn(Math, 'random').mockReturnValue(seed / 4294967296);
  useGameStore.getState().startGame('standard');
  spy.mockRestore();
  return useGameStore.getState();
}

/** The game state as data: no store actions, wall-clock stamps or log ids
 *  (a process-wide counter). */
function snapshot(): Record<string, unknown> {
  const data = JSON.parse(JSON.stringify(useGameStore.getState()));
  delete data.lastActiveAt;
  delete data.seasonStartedAt;
  delete data.seasonStatsHistory; // durationSec is wall-clock
  data.log.forEach((entry: { id?: string }) => delete entry.id);
  return data;
}

beforeEach(() => {
  let clock = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => ++clock);
});

afterEach(() => jest.restoreAllMocks());

/** Fails on any Math.random call from game code. Libraries may still use it
 *  (the test environment's source-map sorts with it). */
function forbidGameRolls() {
  const real = Math.random;
  jest.spyOn(Math, 'random').mockImplementation(() => {
    const caller = (new Error().stack ?? '').split('\n').slice(1)
      .find(line => !/jest-mock|seededActions/.test(line));
    if (!caller?.includes('node_modules')) throw new Error('unseeded roll');
    return real();
  });
}

/** Runs `act` twice from the same saved state and returns both results. */
function reloadAndRepeat(save: GameState, act: () => void) {
  return [0, 1].map(replay => {
    useGameStore.setState(save);
    // A reload happens at a different wall-clock time.
    let clock = replay * 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => ++clock);
    forbidGameRolls();
    act();
    jest.restoreAllMocks();
    return snapshot();
  });
}

describe('mid-season actions after a reload', () => {
  function actionSave(): GameState {
    const base = newGame(99);
    useGameStore.setState({
      fides: 500, denarii: 5000, campaigning: 'quaestor',
      campaigningCharacterId: base.family.find(c => c.isPlayer)!.id,
      seasonPlan: { ...base.seasonPlan, midday: { option: 'attend-senate' } }, summonses: [],
      senate: { ...base.senate, status: 'member' },
    });
    return { ...base, ...useGameStore.getState() };
  }

  const player = (s: GameState) => s.family.find(c => c.isPlayer)!;
  const leaderId = (s: GameState) => s.clans[0].leaders[0].id;

  const actions: [string, (s: GameState) => void][] = [
    ['training', s => useGameStore.getState().trainCharacter(player(s).id, 'rhetoric')],
    ['a speech on a bill', s => useGameStore.getState().speechBill(s.bills[0].id, 'for')],
    ['gathering intelligence', s => useGameStore.getState().gatherIntelligence(leaderId(s), player(s).id)],
    ['a campaign speech', () => {
      useGameStore.getState().speakForCampaign('magistracy', 'all');
    }],
    ['a bribe', () => {
      useGameStore.getState().bribeBlock('magistracy', 'country');
    }],
  ];

  test.each(actions)('%s gives the same result', (_name, act) => {
    const save = actionSave();
    const [first, second] = reloadAndRepeat(save, () => act(save));
    expect(first).not.toEqual(JSON.parse(JSON.stringify({ ...first, rngDraws: {} })));
    expect(second).toEqual(first);
  });

  test('a bill submitted again after a reload is argued with the same result', () => {
    const save = actionSave();
    const template = save.bills[0];
    const outcome = (submittedAt: number) => {
      useGameStore.setState({ ...save, bills: [] });
      jest.spyOn(Date, 'now').mockReturnValue(submittedAt);
      useGameStore.getState().submitBill(template);
      const bill = useGameStore.getState().bills[0];
      useGameStore.getState().speechBill(bill.id, 'for');
      return useGameStore.getState().bills[0].support;
    };
    const results = Array.from({ length: 20 }, (_, i) => outcome(i + 1));
    expect(new Set(results).size).toBe(1);
  });

  test('a repeat of an action draws again, and other actions do not shift it', () => {
    const save = actionSave();
    const [billA, billB] = save.bills;
    const speak = (id: string) => useGameStore.getState().speechBill(id, 'for');
    const supportOf = (id: string) => useGameStore.getState().bills.find(b => b.id === id)!.support;

    useGameStore.setState(save);
    speak(billA.id);
    const alone = supportOf(billA.id);

    useGameStore.setState(save);
    speak(billB.id);
    speak(billA.id);
    expect(supportOf(billA.id)).toBe(alone);

    speak(billA.id);
    expect(useGameStore.getState().rngDraws[`speech:${billA.name}`]).toBe(2);
  });
});

describe('a whole run from one seed', () => {
  test('twenty idle seasons end in equal state', () => {
    const run = () => {
      let clock = 0;
      jest.spyOn(Date, 'now').mockImplementation(() => ++clock);
      newGame(2024);
      forbidGameRolls();
      const startTurn = useGameStore.getState().turnNumber;
      for (let i = 0; i < 20; i++) {
        useGameStore.setState({
          activeEvent: null, pendingEvents: [], pendingSuccession: null,
          pendingBirthNaming: null, pendingEpilogue: null,
        });
        useGameStore.getState().endSeason();
      }
      expect(useGameStore.getState().turnNumber).toBe(startTurn + 20);
      jest.restoreAllMocks();
      return snapshot();
    };

    expect(run()).toEqual(run());
  });
});

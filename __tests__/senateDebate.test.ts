// Ticket 18 — the Mamertine debate.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { BALANCE } from '../src/data/balance';
import { MAMERTINE_DEBATE, MAMERTINE_SUMMONS_ID } from '../src/data/senateDebate';
import { speakOdds, debateTally, senateMemory } from '../src/engine/senateDebateEngine';
import { deriveRng } from '../src/utils/seededRng';
import { SaveSchema, CURRENT_SAVE_VERSION } from '../src/state/saveLoad';

const store = () => useGameStore.getState();
const R = BALANCE.senateDebate;
const regard = (id: string) =>
  store().clans.flatMap(c => c.leaders).find(l => l.id === id)!.relationship;
const regards = () => MAMERTINE_DEBATE.speakers.map(s => regard(s.leaderId));
const [SCIPIO, CLAUDIUS, FABIUS] = MAMERTINE_DEBATE.speakers.map(s => s.leaderId);
const appeal = () =>
  [store().activeEvent, ...store().pendingEvents].find(e => e?.defId === 'evt-messana-appeal');

beforeEach(() => {
  store().startGame('sergii');
  useGameStore.setState({ rngSeed: 1 });
});

describe('the summons', () => {
  test('a Sergii run opens with it over midday', () => {
    expect(store().summonses).toEqual([{ defId: MAMERTINE_SUMMONS_ID, block: 'midday', declined: false }]);
  });

  test('the Brutii pater is not called, and cannot move', () => {
    store().startGame('standard');
    expect(store().summonses).toEqual([]);
    store().makeSenateMove({ kind: 'cross', speakerId: CLAUDIUS });
    expect(store().senateMove).toBeNull();
  });

  test('staying away costs Dignitas', () => {
    useGameStore.setState({ lifetimeDignitas: 50 });
    store().setSummonsDeclined('midday', true);
    store().endSeason();
    const line = store().lastSeasonLedger!.blocks.find(b => b.block === 'midday')!;
    expect(line.outcome).toMatch(/stayed away/);
  });

  test('one who stays away has no turn to take', () => {
    store().setSummonsDeclined('midday', true);
    store().makeSenateMove({ kind: 'cross', speakerId: CLAUDIUS });
    expect(store().senateMove).toBeNull();
  });
});

describe('crossing', () => {
  test('wins goodwill with that man and ill will with the other side', () => {
    const before = regards();
    store().makeSenateMove({ kind: 'cross', speakerId: CLAUDIUS });
    expect(regards()).toEqual([
      before[0] - R.illWill, before[1] + R.crossGoodwill, before[2] - R.illWill,
    ]);
    expect(store().senateMove).toMatchObject({ kind: 'cross', side: 'for', speakerId: CLAUDIUS });
  });

  test('is remembered by each man it touched', () => {
    store().makeSenateMove({ kind: 'cross', speakerId: CLAUDIUS });
    const move = store().senateMove;
    expect(senateMemory(move, CLAUDIUS)).toMatch(/crossed to him/);
    expect(senateMemory(move, SCIPIO)).toMatch(/against him/);
    expect(senateMemory(move, 'fabius-buteo')).toBeNull();
  });

  test('is done once: no second move, and no leaving afterwards', () => {
    store().makeSenateMove({ kind: 'cross', speakerId: CLAUDIUS });
    const after = regards();
    store().makeSenateMove({ kind: 'cross', speakerId: FABIUS });
    store().setSummonsDeclined('midday', true);
    expect(regards()).toEqual(after);
    expect(store().summonses[0].declined).toBe(false);
  });
});

describe('asking to speak', () => {
  test('odds rise with rhetoric and stay within bounds', () => {
    const at = (rhetoric: number) => speakOdds({
      ...store(),
      family: store().family.map(c => (c.isPlayer ? { ...c, skills: { ...c.skills, rhetoric } } : c)),
    });
    expect(at(4)).toBe(R.speak.base + 4 * R.speak.perRhetoric);
    // 10 is the most a skill can count for, which stays under the cap on the odds.
    expect(at(10)).toBe(R.speak.base + 10 * R.speak.perRhetoric);
    expect(at(100)).toBe(at(10));
  });

  test('is a seeded check against the shown odds', () => {
    const seen = new Set<boolean>();
    for (let seed = 1; seed <= 40; seed++) {
      store().startGame('sergii');
      useGameStore.setState({ rngSeed: seed, lifetimeDignitas: 50 });
      const expected = deriveRng(seed, store().turnNumber, 'debate')() * 100 < speakOdds(store());
      const before = regard(CLAUDIUS);
      store().makeSenateMove({ kind: 'speak', side: 'for' });
      expect(store().senateMove!.success).toBe(expected);
      expect(regard(CLAUDIUS)).toBe(before + (expected ? R.speak.goodwill : 0));
      expect(store().lifetimeDignitas).toBe(50 + (expected ? R.speak.dignitas : -R.speak.failDignitas));
      seen.add(expected);
    }
    expect(seen.size).toBe(2);
  });
});

describe('silence', () => {
  test('costs and gains nothing', () => {
    const before = regards();
    store().endSeason();
    expect(regards()).toEqual(before);
    expect(store().senateMove).toBeNull();
    const line = store().lastSeasonLedger!.blocks.find(b => b.block === 'midday')!;
    expect(line.outcome).toMatch(/said nothing/);
  });
});

describe('the house', () => {
  test('stays deadlocked whatever the player does', () => {
    expect(debateTally(null).for).toBe(R.houseFor);
    for (const side of ['for', 'against'] as const) {
      const t = debateTally({ debateId: MAMERTINE_DEBATE.id, turn: 1, kind: 'speak', side, success: true });
      expect(Math.abs(t.for - t.against)).toBeLessThanOrEqual(12);
    }
  });

  test('the matter then goes to the people', () => {
    store().endSeason();
    expect(appeal()!.caseState).toEqual({ envoy: 'afterDebate' });
  });

  test('a run without the debate hears the envoys as before', () => {
    store().startGame('standard');
    // Some seeds open the war with Carthage this season, and no envoys come.
    useGameStore.setState({ rngSeed: 1 });
    store().endSeason();
    expect(appeal()!.caseState).toBeUndefined();
  });
});

test('the move is part of the save', () => {
  store().makeSenateMove({ kind: 'cross', speakerId: CLAUDIUS });
  const saved = JSON.parse(JSON.stringify({ ...store(), saveVersion: CURRENT_SAVE_VERSION }));
  expect(SaveSchema.parse(saved)).toBeTruthy();
  expect(() => SaveSchema.parse({ ...saved, senateMove: { kind: 'shout' } })).toThrow();
});

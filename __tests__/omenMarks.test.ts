// Characters ticket 19 — how a person treats omens shapes them, an ignored one
// can come back, and clan leaders meet omens of their own.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { behaviourWarnings } from '../src/engine/behaviourEngine';
import { leaderHeedChance, leaderOmen, omenFor, rivalBattleOmens } from '../src/engine/omenEngine';
import { tickNpcCareers } from '../src/engine/electionEngine';
import { findPerson, traitIds } from '../src/engine/traitEngine';
import { BALANCE } from '../src/data/balance';
import type { Army, MovementOrder } from '../src/models/army';
import type { ClanLeader } from '../src/models/clan';

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
const son = () => store().family.find(c => !c.isPlayer && c.role === 'son')!;
const person = (id: string) => findPerson(store(), id)!;
const { warnAt, gainAt } = BALANCE.behaviour.impiety;

const patch = (id: string, change: object) => useGameStore.setState({
  family: store().family.map(c => (c.id === id ? { ...c, ...change } : c)),
});

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1,
    family: store().family.map(c => ({ ...c, age: c.isPlayer ? 40 : 20, loyalty: 80, traits: [] })),
  });
});

/** The next season, from `from`, whose omen for this key is of `kind`. */
const turnWith = (key: string, kind: 'ill' | 'good', from = 1) => {
  for (let turn = from; turn < 2000; turn++) {
    if (omenFor(store().rngSeed, turn, key)?.kind === kind) return turn;
  }
  throw new Error('no such season');
};

/** Puts this man forward in a season with an ill omen, and answers it. */
const answer = (id: string, choice: 'heed' | 'ignore') => {
  useGameStore.setState({
    turnNumber: turnWith(`candidacy:${id}`, 'ill', store().turnNumber + 1),
    omensAnswered: [], campaigning: null, campaigningCharacterId: null,
  });
  if (id === pater().id) store().declareCampaign('quaestor');
  else store().declareFamilyCampaign(id, 'quaestor');
  expect(store().pendingOmen).not.toBeNull();
  store().answerOmen(choice);
};

describe.each([
  ['ignore', 'impious', 'heed'],
  ['heed', 'pious', 'ignore'],
] as const)('answering ill omens with "%s"', (choice, trait, opposite) => {
  const name = trait === 'pious' ? 'Pious' : 'Impious';

  test.each([['the pater', () => pater().id], ['a relative', () => son().id]])(
    'warns %s first, then gives the trait', (_, pick) => {
      const id = pick();
      for (let i = 0; i < warnAt; i++) answer(id, choice);
      expect(behaviourWarnings(person(id))).toHaveLength(1);
      expect(traitIds(person(id))).not.toContain(trait);
      expect(store().log.some(l => l.text.includes(person(id).name) && l.text.includes(name))).toBe(true);
      for (let i = warnAt; i < gainAt; i++) answer(id, choice);
      expect(traitIds(person(id))).toContain(trait);
      expect(behaviourWarnings(person(id))).toEqual([]);
    });

  test('an answer of the other kind takes one off, and seasons alone do not', () => {
    const id = pater().id;
    for (let i = 0; i < warnAt; i++) answer(id, choice);
    store().endSeason();
    expect(behaviourWarnings(person(id))).toHaveLength(1);
    answer(id, opposite);
    expect(behaviourWarnings(person(id))).toEqual([]);
  });
});

test('the season report carries the warning once', () => {
  for (let i = 0; i < warnAt; i++) answer(son().id, 'ignore');
  const name = son().name;
  store().endSeason();
  expect(store().lastSeasonLedger!.traits!.filter(l => l.includes(name) && l.includes('Impious'))).toHaveLength(1);
  expect(store().pendingTraitReports).toEqual([]);
});

// ─── The omen remembered ─────────────────────────────────────────────────────

describe('an ignored ill omen', () => {
  const attempt = (choice: 'heed' | 'ignore') => {
    // Find a season that has both the omen and, for an ignored one, the echo.
    for (let seed = 1; seed < 200; seed++) {
      store().startGame('standard');
      useGameStore.setState({ rngSeed: seed, family: store().family.map(c => ({ ...c, age: c.isPlayer ? 40 : 20 })) });
      answer(son().id, choice);
      if (choice === 'heed' || store().scheduledFollowUps.length) return;
    }
    throw new Error('never remembered');
  };

  test('can bring a later event that refers to it', () => {
    attempt('ignore');
    expect(store().scheduledFollowUps[0]).toMatchObject({
      defId: 'evt-omen-remembered',
      dueTurn: store().turnNumber + BALANCE.omens.echo.after,
      caseState: { undertaking: 'candidacy' },
      cast: { who: { id: son().id } },
    });
    for (let i = 0; i < BALANCE.omens.echo.after; i++) store().endSeason();
    expect(store().pendingEvents.map(e => e.defId)).toContain('evt-omen-remembered');
  });

  test('a heeded one is not', () => {
    attempt('heed');
    expect(store().scheduledFollowUps).toEqual([]);
  });
});

// ─── Clan leaders ────────────────────────────────────────────────────────────

const leader = (traits: string[]): ClanLeader => ({
  ...store().clans[0].leaders[0],
  age: 45, behaviour: undefined, strain: 0,
  traits: traits.map(id => ({ id, source: 'event' as const })),
});

test('the Pious hold back more often than the Impious, and temperament shifts it', () => {
  const chance = (...traits: string[]) => leaderHeedChance(leader(traits));
  expect(chance('pious')).toBeGreaterThan(chance());
  expect(chance('impious')).toBeLessThan(chance());
  expect(chance('aggressive')).toBeLessThan(chance());
  expect(chance('cautious')).toBeGreaterThan(chance());
});

/** A season and answer for this leader's own omen. */
const leaderTurn = (key: string, man: ClanLeader, putOff: boolean, from = 1) => {
  for (let turn = from; turn < 2000; turn++) {
    const turnNumber = turnWith(key, 'ill', turn);
    if (leaderOmen({ rngSeed: store().rngSeed, turnNumber }, man, key).putOff === putOff) return turnNumber;
  }
  throw new Error('no such season');
};

test('a leader is warned and then shaped by his own omens', () => {
  let man = leader([]);
  let turn = 1;
  const lines: string[] = [];
  for (let i = 0; i < gainAt; i++) {
    turn = leaderTurn('k', man, false, turn + 1);
    const met = leaderOmen({ rngSeed: store().rngSeed, turnNumber: turn }, man, 'k');
    man = met.leader;
    lines.push(...met.reports);
  }
  expect(traitIds(man)).toContain('impious');
  expect(lines[0]).toContain('may become Impious');
});

test('a leader who holds back does not take up the office that year', () => {
  const clans = store().clans.map(c => ({
    ...c, leaders: c.leaders.map(l => ({ ...l, age: 45, currentOffice: null, heldOffices: [] })),
  }));
  const after = tickNpcCareers(clans, 3, () => 0, l => ({ leader: l, putOff: true }));
  expect(after.flatMap(c => c.leaders).every(l => l.currentOffice === null)).toBe(true);
});

test('a rival commander who heeds an omen does not give battle', () => {
  const man = store().clans[0].leaders[0];
  const order: MovementOrder = { path: ['sicilia'], forcedMarch: false, intent: 'attack' };
  const armies = ['rival', 'second'].map(id => ({ id, commanderId: man.id } as Army));
  const turnNumber = leaderTurn(`leader-battle:${man.id}`, man, true);
  const result = rivalBattleOmens(
    { rngSeed: store().rngSeed, turnNumber, armies, clans: store().clans },
    new Map([['rival', order], ['second', order]]));
  expect([...result.orders.values()]).toEqual([null, null]);
  expect(result.heldBack).toHaveLength(1);
  expect(result.heldBack[0]).toContain(man.name);
});

// ─── Saves ───────────────────────────────────────────────────────────────────

test('the counts and pending reports survive a save and reload, and play on alike', async () => {
  answer(son().id, 'ignore');
  answer(son().id, 'ignore');
  await saveProvider.save(store());
  // Read before the season ends, which saves over it.
  const saved = await saveProvider.load();
  store().endSeason();
  const first = { family: store().family, clans: store().clans, follow: store().scheduledFollowUps };
  useGameStore.setState(saved!);
  expect(son().behaviour?.impiety).toBe(warnAt);
  store().endSeason();
  expect({ family: store().family, clans: store().clans, follow: store().scheduledFollowUps }).toEqual(first);
});


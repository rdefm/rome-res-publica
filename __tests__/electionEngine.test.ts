import { useGameStore } from '../src/state/gameStore';
import {
  buildElection,
  getOfficeSeats,
  getYouthFactor,
  projectElection,
  resolveElection,
} from '../src/engine/electionEngine';
import { OFFICES, TRIBUNE_OFFICE } from '../src/data/offices';
import { BALANCE } from '../src/data/balance';
import { countElection, winningLine } from '../src/engine/voteEngine';
import { makeSeededRng } from '../src/utils/seededRng';
import { familyHolds } from '../src/engine/officeTerms';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));

const store = () => useGameStore.getState();
const office = (id: string) => [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === id)!;

beforeEach(() => {
  useGameStore.getState().startGame('standard');
});

const paterId = () => store().family.find(c => c.isPlayer)!.id;
const candidacy = (officeId: any) => ({ officeId, characterId: paterId() });

describe('each office is elected by its assembly', () => {
  test.each([
    ['vigintivirate', 'tribes'], ['quaestor', 'tribes'], ['aedile', 'tribes'],
    ['praetor', 'centuries'], ['consul', 'centuries'], ['censor', 'centuries'],
    ['tribune', 'plebs'],
  ])('%s by the %s', (id, assembly) => {
    expect(buildElection(store(), candidacy(id)).assembly).toBe(assembly);
  });
});

describe('seats', () => {
  test('there are ten Tribunes, serving one year', () => {
    expect(getOfficeSeats('tribune', -264)).toBe(10);
    expect(TRIBUNE_OFFICE.termSeasons).toBe(4);
  });

  test('one praetor until 242 BC, two from then', () => {
    expect(getOfficeSeats('praetor', -264)).toBe(1);
    expect(getOfficeSeats('praetor', -243)).toBe(1);
    expect(getOfficeSeats('praetor', -242)).toBe(2);
    expect(getOfficeSeats('praetor', -241)).toBe(2);
  });
});

describe('the field', () => {
  test('always has more candidates than seats, in the same order each time', () => {
    for (const id of ['quaestor', 'consul', 'tribune']) {
      const built = buildElection(store(), candidacy(id));
      expect(built.election.candidates.length).toBeGreaterThan(built.election.seats);
      expect(buildElection(store(), candidacy(id)).election.candidates).toEqual(built.election.candidates);
    }
  });

  test('no patrician stands for Tribune', () => {
    const patricians = store().clans.flatMap(c => c.leaders).filter(l => l.rank === 'patrician').map(l => l.id);
    const { candidates } = buildElection(store(), candidacy('tribune')).election;
    expect(candidates.filter(id => patricians.includes(id))).toEqual([]);
  });
});

describe('youth', () => {
  test('lowers sway, never to nothing', () => {
    const usual = office('consul').usualAge;
    expect(getYouthFactor(usual, 'consul')).toBe(1);
    expect(getYouthFactor(usual + 10, 'consul')).toBe(1);
    expect(getYouthFactor(usual - 5, 'consul')).toBeLessThan(1);
    expect(getYouthFactor(18, 'consul')).toBe(BALANCE.elections.youthFloor);
  });

  test('cuts the candidate\'s pull in every block', () => {
    const pull = (age: number) => {
      useGameStore.setState({ family: store().family.map(c => (c.isPlayer ? { ...c, age } : c)) });
      const { leans } = buildElection(store(), candidacy('consul'));
      return leans.first!.player;
    };
    expect(pull(20)).toBeLessThan(pull(50));
  });
});

describe('the family tree', () => {
  test('counts in every election', () => {
    for (const id of ['quaestor', 'consul', 'tribune']) {
      useGameStore.setState({ honouredDead: [] });
      const before = buildElection(store(), candidacy(id)).leans;
      useGameStore.setState({ honouredDead: [{ id: 'd', name: 'L. Brutus', office: 'consul' } as any] });
      const after = buildElection(store(), candidacy(id)).leans;
      // The rich are swayed: country tribes, or the first class in the centuries.
      expect((after.country ?? after.first)!.player)
        .toBeGreaterThan((before.country ?? before.first)!.player);
    }
  });
});

describe('resolving an election', () => {
  test('is the vote engine\'s count', () => {
    const built = buildElection(store(), candidacy('consul'));
    const count = countElection(built.assembly, built.election, built.leans, makeSeededRng(7));
    const result = resolveElection(store(), makeSeededRng(7), candidacy('consul'));
    expect(result.won).toBe(count.elected.includes('player'));
    expect(result.playerVotes).toBe(count.steps[count.steps.length - 1].totals.player);
    expect(result.seats).toBe(2);
  });

  test('gives the player\'s place and the cut-off', () => {
    const result = resolveElection(store(), makeSeededRng(3), candidacy('tribune'));
    expect(result.playerRank).toBeGreaterThanOrEqual(1);
    expect(result.won).toBe(result.playerRank <= result.seats);
    expect(result.cutOff).toBeGreaterThan(0);
  });
});

describe('the projection', () => {
  test('sets every candidate against the winning line', () => {
    const projection = projectElection(store(), candidacy('consul'), makeSeededRng(1));
    expect(projection.line).toBe(winningLine('centuries'));
    expect(projection.rows.map(r => r.units)).toEqual(
      [...projection.rows.map(r => r.units)].sort((a, b) => b - a));
    expect(projection.rows[projection.playerRank - 1].isPlayer).toBe(true);
    expect(projection.cutOff).toBe(projection.rows[projection.seats - 1].units);
  });

  test('marks a crowded board as large', () => {
    expect(projectElection(store(), candidacy('tribune'), makeSeededRng(1)).large).toBe(true);
    expect(projectElection(store(), candidacy('consul'), makeSeededRng(1)).large).toBe(false);
  });
});

describe('losing', () => {
  const weak = () => ({
    // Nobody can beat these odds: a child against the whole field.
    family: store().family.map(c => (c.isPlayer ? { ...c, age: 18 } : c)),
    rngSeed: 1,
  });

  test('a lost campaign costs some Dignitas', () => {
    useGameStore.setState({ ...weak(), lifetimeDignitas: 50, seasonIndex: 2 });
    store().declareCampaign('consul');
    store().endSeason();
    expect(store().campaigning).toBeNull();
    expect(familyHolds(store().family)).toBe(false);
    expect(store().lifetimeDignitas).toBeLessThan(50);
  });
});

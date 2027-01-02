// Household staff ticket 08 — better candidates and hidden traits, through the
// store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { searchHelps } from '../src/engine/staffEngine';
import { skillBreakdown, effectiveSkill } from '../src/engine/skillEngine';
import { revealTraits } from '../src/engine/staffAssign';
import { knownTraits, hasHiddenTrait, getTrait } from '../src/engine/traitEngine';
import { makeSeededRng } from '../src/utils/seededRng';
import { BALANCE } from '../src/data/balance';
import type { Staff } from '../src/models/staff';

const store = () => useGameStore.getState();
const S = BALANCE.staff;

/** A house with nothing to help a search: no friendly leader, no clients, no
 *  one who has served. */
function plainHouse(seed = 1) {
  store().startGame('standard');
  useGameStore.setState(s => ({
    rngSeed: seed, summonses: [], denarii: 500, clients: [],
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
    family: s.family.map(({ warService: _, ...c }) => c),
    clans: s.clans.map(c => ({ ...c, leaders: c.leaders.map(l => ({ ...l, relationship: 0 })) })),
  }));
}

const befriend = () => useGameStore.setState(s => ({
  clans: s.clans.map((c, i) => (i ? c : {
    ...c, leaders: c.leaders.map((l, j) => (j ? l : { ...l, relationship: S.helpRegard })),
  })),
}));

const search = () => {
  store().searchStaff('steward', 'afternoon');
  return store().staffSearches[0];
};

beforeEach(() => plainHouse());

describe('better candidates', () => {
  const helps: [string, () => void, RegExp][] = [
    ['a friendly leader', befriend, /is friendly/],
    ['well-kept clients', () => {
      store().startGame('standard');
      const { clients } = store();
      plainHouse();
      useGameStore.setState({ clients: clients.slice(0, 1).flatMap(c => [
        { ...c, id: 'a', attention: undefined, isProvincialClient: false },
        { ...c, id: 'b', attention: undefined, isProvincialClient: false },
      ]) });
    }, /clients well looked after/],
    ['army service', () => useGameStore.setState(s => ({
      family: s.family.map((c, i) => (i ? c : { ...c, warService: [-279] })),
    })), /Army service/],
  ];

  it.each(helps)('come with %s, and the search says so', (_name, help, said) => {
    const without = search();
    expect(without.helped).toEqual([]);
    plainHouse();
    help();
    const withHelp = search();
    expect(withHelp.helped).toEqual([expect.stringMatching(said)]);
    withHelp.candidates.forEach((c, i) => {
      const plain = without.candidates[i];
      expect(c.name).toBe(plain.name);
      expect(c.skills.intrigus).toBe(Math.min(10, plain.skills.intrigus + S.helpSkillBonus));
      expect(c.skills.rhetoric).toBe(plain.skills.rhetoric);
      expect(c.traits).toEqual(plain.traits);
    });
  });

  it('are told of before the search is made', () => {
    befriend();
    expect(searchHelps(store()).map(h => h.helps)).toEqual([true, false, false]);
  });
});

/** The first candidate, over many seeds, with and without something hidden. */
function find(hidden: boolean): Staff {
  for (let seed = 1; seed < 100; seed++) {
    plainHouse(seed);
    const found = search().candidates.find(c => hasHiddenTrait(c) === hidden);
    if (found) return found;
  }
  throw new Error('none found');
}

describe('hidden traits', () => {
  it('are on some candidates and not others', () => {
    expect(find(true).traits.filter(t => t.hidden)).toHaveLength(1);
    const open = find(false);
    expect(knownTraits(open.traits)).toEqual(open.traits);
  });

  it('never repeat one already shown', () => {
    for (let seed = 1; seed < 300; seed++) {
      plainHouse(seed);
      for (const c of search().candidates) {
        expect(new Set(c.traits.map(t => t.id)).size).toBe(c.traits.length);
      }
    }
  });

  const secretDrinker = (): Staff => ({
    ...find(false),
    skills: { rhetoric: 5, martial: 1, intrigus: 5 },
    traits: [{ id: 'silver_tongue', source: 'birth' }, { id: 'heavy_drinker', source: 'birth', hidden: true }],
  });

  it('work from the start without being named', () => {
    const person = secretDrinker();
    const { total, parts } = skillBreakdown(person, 'rhetoric');
    expect(total).toBe(8);
    expect(parts).toEqual([
      { source: 'base', label: 'Base · something is not clear', value: 4 },
      { source: 'trait', label: getTrait('silver_tongue')!.name, value: 4 },
    ]);
    expect(effectiveSkill(person, 'intrigus')).toBe(6);
    expect(knownTraits(person.traits).map(t => t.id)).toEqual(['silver_tongue']);
  });

  it('come out in time', () => {
    const person = secretDrinker();
    const rng = makeSeededRng(1);
    let staff = [person];
    let notices: string[] = [];
    for (let i = 0; i < 100 && !notices.length; i++) ({ staff, notices } = revealTraits(staff, rng));
    expect(notices).toEqual([expect.stringContaining(getTrait('heavy_drinker')!.name)]);
    expect(hasHiddenTrait(staff[0])).toBe(false);
    expect(knownTraits(staff[0].traits)).toHaveLength(2);
  });

  it('are told in the season report', () => {
    useGameStore.setState({ staff: [secretDrinker()] });
    let told = false;
    for (let i = 0; i < 40 && !told; i++) {
      useGameStore.setState({ denarii: 500, pendingEvents: [] });
      store().endSeason();
      told = !!store().lastSeasonLedger && JSON.stringify(store().lastSeasonLedger).includes('has come clear');
    }
    expect(told).toBe(true);
  });

  it('survive a save and reload', async () => {
    const person = secretDrinker();
    useGameStore.setState({ staff: [person] });
    befriend();
    const waiting = search();
    await saveProvider.save(store());
    const saved = await saveProvider.load();
    expect(saved!.staff).toEqual([person]);
    expect(saved!.staffSearches).toEqual([waiting]);
  });
});

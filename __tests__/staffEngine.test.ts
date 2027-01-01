// Household staff ticket 02 — searching for and hiring a steward, through the
// store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { searchBarrier, searchBlock } from '../src/engine/staffEngine';
import { describeDomus } from '../src/engine/domusSummaryEngine';
import { senateClosed, strainForecast } from '../src/engine/dayEngine';
import { effectiveSkill } from '../src/engine/skillEngine';
import { loyaltyStage } from '../src/engine/loyaltyEngine';
import { getTrait, traitsExclude } from '../src/engine/traitEngine';
import { SENATE_CLOSED } from '../src/data/dayBlocks';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();
const S = BALANCE.staff;

function newGame() {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
}

beforeEach(newGame);

const candidates = () => store().staffSearches.find(x => x.role === 'steward')?.candidates ?? [];
const search = (block: 'morning' | 'midday' | 'afternoon' = 'afternoon') => store().searchStaff('steward', block);

describe('searching', () => {
  it('costs the block and the money and gives a few candidates', () => {
    const family = store().family.length;
    search();
    expect(store().denarii).toBe(500 - S.searchCost);
    expect(store().caseWork).toEqual([expect.objectContaining({ block: 'afternoon', search: 'steward' })]);
    expect(candidates()).toHaveLength(S.candidates);
    expect(new Set(candidates().map(c => c.name)).size).toBe(S.candidates);
    expect(store().staff).toEqual([]);
    expect(store().family).toHaveLength(family);
  });

  it('gives the same candidates from the same seed', () => {
    search();
    const first = candidates();
    newGame();
    search();
    expect(candidates()).toEqual(first);
  });

  it('gives candidates who can be compared: skills, wage and traits', () => {
    search();
    for (const c of candidates()) {
      expect(c.wage).toBeGreaterThan(0);
      expect(c.traits.length).toBeGreaterThan(0);
      for (const t of c.traits) expect(getTrait(t.id)).toBeDefined();
      if (c.traits.length === 2) expect(traitsExclude(c.traits[0].id, c.traits[1].id)).toBe(false);
      expect(loyaltyStage(c.loyalty)).toBe('loyal');
      expect(effectiveSkill(c, 'intrigus')).toBeGreaterThan(0);
    }
  });

  it('is refused without the money or a free block, and spends nothing', () => {
    useGameStore.setState({ denarii: S.searchCost - 1 });
    expect(searchBarrier(store())).not.toBeNull();
    search();
    expect(store().caseWork).toEqual([]);
    expect(store().denarii).toBe(S.searchCost - 1);

    useGameStore.setState({ denarii: 500 });
    search();
    search();
    expect(store().denarii).toBe(500 - S.searchCost);
  });

  it('can be made away from Rome, but not by a captive', () => {
    const paterId = store().family.find(c => c.isPlayer)!.id;
    const [first, ...rest] = store().cities;
    useGameStore.setState({
      cities: [{ ...first, playerGovernor: { characterId: paterId } } as typeof first, ...rest],
    });
    expect(searchBarrier(store())).toBeNull();
    search();
    expect(candidates()).toHaveLength(S.candidates);
    expect(store().caseWork).toEqual([expect.objectContaining({ block: 'afternoon', search: 'steward' })]);

    newGame();
    useGameStore.setState({
      family: store().family.map(c => (c.isPlayer
        ? { ...c, captivity: { status: 'imprisoned' as const, demandDenarii: 1, capturedTurn: 1 } } : c)),
    });
    expect(searchBarrier(store())).not.toBeNull();
    search();
    expect(store().caseWork).toEqual([]);
    expect(store().denarii).toBe(500);
  });

  it('has no limit beyond blocks and money', () => {
    search('afternoon');
    search('morning');
    search('midday');
    expect(store().denarii).toBe(500 - 3 * S.searchCost);
    expect(searchBlock(store())).toBeNull();
  });

  it('takes an unplanned block first, and leaves the habit beneath', () => {
    useGameStore.setState({ seasonPlan: { morning: null, midday: null, afternoon: { option: 'rest' }, evening: null } });
    expect(searchBlock(store())).toBe('morning');
    search('afternoon');
    expect(store().seasonPlan.afternoon).toEqual({ option: 'rest' });
  });

  it('counts towards strain, and holds the midday from the Senate', () => {
    useGameStore.setState({
      senate: { ...store().senate, status: 'member' },
      // Enough strain that the forecast is not held at nought.
      family: store().family.map(c => (c.isPlayer ? { ...c, strain: 40 } : c)),
    });
    const before = strainForecast(store())!.after;
    search('midday');
    expect(strainForecast(store())!.after).toBe(before + S.searchStrain - BALANCE.strain.emptyBlock);
    expect(senateClosed(store())).toBe(SENATE_CLOSED.search);
  });

  it('loses the candidates at the season\'s end', () => {
    search();
    store().endSeason();
    expect(store().staffSearches).toEqual([]);
    expect(store().caseWork).toEqual([]);
  });

  it('marks the Household row gold while candidates wait', () => {
    expect(describeDomus(store()).household.hot).toBe(false);
    search();
    const view = describeDomus(store());
    expect(view.household.hot).toBe(true);
    expect(view.hot.family).toBe(true);
    store().turnDownStaff('steward');
    expect(candidates()).toEqual([]);
    expect(describeDomus(store()).household.hot).toBe(false);
  });
});

describe('hiring', () => {
  const hire = () => {
    search();
    const pick = candidates()[0];
    expect(store().hireStaff(pick.id)).toBe(true);
    return pick;
  };

  it('puts one in the household and sends the others away', () => {
    const clients = store().clients.length;
    const family = store().family;
    const pick = hire();
    expect(store().staff).toEqual([pick]);
    expect(store().staffSearches).toEqual([]);
    expect(store().clients).toHaveLength(clients);
    expect(store().family).toBe(family);
    expect(describeDomus(store()).household.summary).toContain(`wages ${pick.wage}`);
  });

  it('asks before replacing the present holder', () => {
    const old = hire();
    search('morning');
    const next = candidates()[1];
    expect(store().hireStaff(next.id)).toBe(false);
    expect(store().staff).toEqual([old]);
    expect(candidates()).toHaveLength(S.candidates);
    expect(store().hireStaff(next.id, true)).toBe(true);
    expect(store().staff).toEqual([next]);
  });

  it('dismisses', () => {
    const pick = hire();
    store().dismissStaff(pick.id);
    expect(store().staff).toEqual([]);
  });

  it('keeps the steward and waiting candidates through a save and reload', async () => {
    const pick = hire();
    search('morning');
    const waiting = candidates();
    await saveProvider.save(store());
    useGameStore.setState({ staff: [], staffSearches: [], caseWork: [] });
    store().loadGame((await saveProvider.load())!);
    expect(store().staff).toEqual([pick]);
    expect(candidates()).toEqual(waiting);
    expect(store().caseWork).toHaveLength(2);
  });

  it('loads a save made before staff with none', async () => {
    const { staff: _s, staffSearches: _ss, ...old } = store();
    await saveProvider.save(old as ReturnType<typeof store>);
    hire();
    store().loadGame((await saveProvider.load())!);
    expect(store().staff).toEqual([]);
    expect(store().staffSearches).toEqual([]);
  });
});

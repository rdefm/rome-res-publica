jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { applyEffectString, calcResourceIncome } from '../src/engine/resourceEngine';
import { processSeason } from '../src/engine/turnSequencer';
import { BALANCE } from '../src/data/balance';
import { HOUSE_FURNISHINGS } from '../src/data/houseFurnishings';
import { EVENT_DEFS } from '../src/data/events';
import { EVENT_PACKAGES } from '../src/data/packages';
import { deriveRng } from '../src/utils/seededRng';

const store = () => useGameStore.getState();
const cfg = BALANCE.house.tabernaImprovement;
const furnishing = (id: string) => HOUSE_FURNISHINGS.find(f => f.id === id)!;
const income = () => calcResourceIncome(store());
const rent = () => {
  store().rentShop(0, 'tavern');
  useGameStore.setState({ denarii: 1000 });
};

/** A run seed whose first fire roll, in the season about to be resolved, does or does not burn. */
function seedWhere(burns: boolean): number {
  const turn = store().turnNumber + 1;
  let seed = 1;
  while ((deriveRng(seed, turn, 'tabernaFire')() < cfg.fireChancePerSeason) !== burns) seed++;
  return seed;
}

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ denarii: 1000, fides: 50 });
});

describe('the household shrine', () => {
  const lose = () => applyEffectString('misfortuneFides-4', store(), { rng: () => 0 }).fides;

  test('adds Fides to each season\'s income', () => {
    const before = income().fidesIncome;
    store().buyFurnishing('household-shrine');
    expect(income().fidesIncome).toBeGreaterThan(before);
  });

  test('halves the Fides lost to misfortune', () => {
    expect(lose()).toBe(46);
    store().buyFurnishing('household-shrine');
    expect(lose()).toBe(48);
    expect(applyEffectString('misfortuneFides-3', store(), { rng: () => 0 }).fides).toBe(49);
  });

  test('softens modest funeral rites and every Fides loss of the household omen', () => {
    const sibyl = EVENT_DEFS.filter(e => e.id.startsWith('evt-shp-sibyl')).flatMap(e => e.choices)
      .map(c => `${c.successEffect}|${c.failureEffect}`);
    const funeral = EVENT_PACKAGES.find(p => p.id === 'evt-succession-funeral')!.cards[0].choices
      .map(c => c.success.effects ?? '');
    const effects = [...sibyl, ...funeral].flatMap(e => e.split('|'));
    expect(effects.filter(e => e.startsWith('fides-'))).toEqual([]);
    expect(effects.filter(e => e.startsWith('misfortuneFides-')).length).toBeGreaterThan(0);
  });
});

describe('the loom', () => {
  const withWomen = (atHome: boolean) => useGameStore.setState({
    family: atHome ? store().family : store().family.filter(c => c.role !== 'spouse' && c.role !== 'daughter'),
  });

  test('adds Fides to the season\'s income while a woman of the house works it', () => {
    withWomen(true);
    const before = income().fidesIncome;
    store().buyFurnishing('loom');
    expect(income().fidesIncome).toBeGreaterThan(before);
  });

  test('earns nothing with no woman at home', () => {
    withWomen(false);
    const before = income().fidesIncome;
    store().buyFurnishing('loom');
    expect(store().house.furnishings).toContain('loom');
    expect(income().fidesIncome).toBe(before);
    expect(furnishing('loom').effectText).toMatch(/wife or grown daughter/);
  });
});

describe('an improved taberna', () => {
  test('earns more', () => {
    rent();
    const before = income().denariiIncome;
    store().improveShop(0);
    expect(store().denarii).toBe(1000 - cfg.cost);
    expect(income().denariiIncome).toBeGreaterThan(before);
  });

  test('needs a tenant, the price, and is improved once', () => {
    store().improveShop(0);
    expect(store().house.improvedShops).toEqual([]);
    rent();
    useGameStore.setState({ denarii: cfg.cost - 1 });
    store().improveShop(0);
    expect(store().house.improvedShops).toEqual([]);
    useGameStore.setState({ denarii: 1000 });
    store().improveShop(0);
    store().improveShop(0);
    expect(store().denarii).toBe(1000 - cfg.cost);
  });

  test('loses the improvement when vacated', () => {
    rent();
    store().improveShop(0);
    store().vacateShop(0);
    expect(store().house.improvedShops).toEqual([]);
  });

  test('burns on the seeded roll, and the player is told', () => {
    rent();
    store().improveShop(0);
    const result = processSeason({ ...store(), rngSeed: seedWhere(true) });
    expect(result.nextState.house.improvedShops).toEqual([]);
    expect(result.nextState.house.shops[0]).toBe('tavern');
    expect(result.events.some(e => /fire/i.test(e))).toBe(true);
  });

  test('stands otherwise', () => {
    rent();
    store().improveShop(0);
    const result = processSeason({ ...store(), rngSeed: seedWhere(false) });
    expect(result.nextState.house.improvedShops).toEqual([0]);
  });

  test('survives save and reload', async () => {
    rent();
    store().improveShop(0);
    await saveProvider.save(store());
    const loaded = await saveProvider.load();
    store().startGame('standard');
    store().loadGame(loaded!);
    expect(store().house.improvedShops).toEqual([0]);
  });
});

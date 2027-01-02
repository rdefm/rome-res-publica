// Ticket 31 — larger grain jars: dear grain, the harvest, and handouts.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { describeHouse } from '../src/engine/floorplanEngine';
import { getGrainCapacity, tickStores } from '../src/engine/houseEngine';
import { HOUSE_FURNISHINGS } from '../src/data/houseFurnishings';
import { BALANCE } from '../src/data/balance';
import type { OwnedHouse } from '../src/models/house';
import type { Client } from '../src/models/client';

const jars = HOUSE_FURNISHINGS.find(f => f.id === 'grain-jars')!;
const full = jars.effect.grainStore!;
const { shortageChancePerSeason: chance, shortageCost, lowAt, handoutFides } = BALANCE.house.grain;
const store = () => useGameStore.getState();

const bare = (): OwnedHouse => ({ ...store().house, furnishings: [], grain: 0 });
const jarred = (grain = full): OwnedHouse => ({ ...bare(), furnishings: ['grain-jars'], grain });

const client = (id: string, extra: Partial<Client> = {}): Client => ({
  id, name: id, type: 'muscle', flavourTitle: 'Tenant farmer', flavourText: '', bonus: {}, acquiredTurn: 0, ...extra,
});

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ denarii: 1000, fides: 10, clients: [client('Aulus', { attention: 1 })] });
});

describe('a season of dear grain', () => {
  test('does not come on a roll at or above the chance', () => {
    expect(tickStores(bare(), 100, chance, false)).toEqual({ house: bare(), denarii: 100, report: [] });
  });

  test('costs a house with no jars the full price', () => {
    const result = tickStores(bare(), 100, 0, false);
    expect(result.denarii).toBe(100 - shortageCost);
    expect(result.report.join()).toMatch(/Grain is dear/);
  });

  test('costs a house with grain in its jars less, and draws one measure', () => {
    const result = tickStores(jarred(), 100, 0, false);
    expect(result.denarii).toBeGreaterThan(100 - shortageCost);
    expect(result.house.grain).toBe(full - 1);
  });

  test('costs the full price once the jars are empty', () => {
    expect(tickStores(jarred(0), 100, 0, false).denarii).toBe(100 - shortageCost);
  });

  test('never takes more than the house has', () => {
    expect(tickStores(bare(), 5, 0, false).denarii).toBe(0);
  });

  test('leaves an overdrawn purse as it stands', () => {
    expect(tickStores(bare(), -50, 0, false).denarii).toBe(-50);
  });
});

describe('the harvest', () => {
  test('fills the jars, and grain is not dear that season', () => {
    const result = tickStores(jarred(0), 100, 0, true);
    expect(result.house.grain).toBe(full);
    expect(result.denarii).toBe(100);
    expect(result.report).toHaveLength(1);
  });

  test('arrives at the season end that brings autumn, and is reported', () => {
    useGameStore.setState({ seasonIndex: 1, house: jarred(0) });
    store().endSeason();
    expect(store().house.grain).toBe(full);
    expect(store().seasonOverlayEvents.some(e => /jars/.test(e))).toBe(true);
  });
});

describe('the jars', () => {
  test('are full when bought', () => {
    store().buyFurnishing('grain-jars');
    expect(store().house.grain).toBe(full);
    expect(getGrainCapacity(store().house)).toBe(full);
  });

  test('show on the floorplan whether grain is low', () => {
    const caption = () => describeHouse(store()).find(r => r.id === 'stores')!.caption;
    expect(caption()).toBe('grain and oil');
    useGameStore.setState({ house: jarred() });
    expect(caption()).toBe(`${full} measures of grain`);
    useGameStore.setState({ house: jarred(lowAt) });
    expect(caption()).toBe('grain low');
    useGameStore.setState({ house: jarred(0) });
    expect(caption()).toBe('grain gone');
  });

  test('keep their grain through save and reload', async () => {
    useGameStore.setState({ house: jarred(2) });
    await saveProvider.save(store());
    const loaded = await saveProvider.load();
    store().startGame('standard');
    store().loadGame(loaded!);
    expect(store().house.grain).toBe(2);
  });
});

describe('handing grain to a client', () => {
  beforeEach(() => useGameStore.setState({ house: jarred() }));

  test('meets their need and earns Fides', () => {
    store().giveGrain('Aulus');
    expect(store().clients[0].attention).toBe(BALANCE.clients.attention.max);
    expect(store().house.grain).toBe(full - 1);
    expect(store().fides).toBe(10 + handoutFides);
  });

  test.each<[string, Partial<Client>, Partial<OwnedHouse> | null]>([
    ['one proven and already attended', { attention: BALANCE.clients.attention.max, attendedSeasons: BALANCE.clients.promoteSeasons }, null],
    ['one in a province', { attention: 1, isProvincialClient: true }, null],
    ['with the jars empty', { attention: 1 }, { grain: 0 }],
  ])('is refused for %s', (_name, extra, house) => {
    useGameStore.setState({ clients: [client('Aulus', extra)] });
    if (house) useGameStore.setState({ house: { ...store().house, ...house } });
    const before = store().house.grain;
    store().giveGrain('Aulus');
    expect(store().fides).toBe(10);
    expect(store().house.grain).toBe(before);
  });
});

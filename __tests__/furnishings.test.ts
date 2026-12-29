jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { describeHouse } from '../src/engine/floorplanEngine';
import { applySuccession } from '../src/engine/inheritanceEngine';
import { getClientLimit } from '../src/engine/houseEngine';
import { BALANCE } from '../src/data/balance';
import { HOUSE_FURNISHINGS } from '../src/data/houseFurnishings';

const benches = HOUSE_FURNISHINGS.find(f => f.id === 'door-benches')!;
const store = () => useGameStore.getState();

function fillClients(n: number) {
  for (let i = 0; i < n; i++) store().addClient('muscle', `Client ${i}`, 'title', 'text');
}

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ denarii: 1000, clients: [] });
});

describe('buying a furnishing', () => {
  test('costs asses and is recorded on the house', () => {
    store().buyFurnishing('door-benches');
    expect(store().denarii).toBe(1000 - benches.cost);
    expect(store().house.furnishings).toEqual(['door-benches']);
  });

  test('cannot be done twice', () => {
    store().buyFurnishing('door-benches');
    store().buyFurnishing('door-benches');
    expect(store().denarii).toBe(1000 - benches.cost);
    expect(store().house.furnishings).toEqual(['door-benches']);
  });

  test('is refused when unaffordable', () => {
    useGameStore.setState({ denarii: benches.cost - 1 });
    store().buyFurnishing('door-benches');
    expect(store().denarii).toBe(benches.cost - 1);
    expect(store().house.furnishings).toEqual([]);
  });

  test('is refused for an unknown id', () => {
    store().buyFurnishing('golden-fountain');
    expect(store().denarii).toBe(1000);
    expect(store().house.furnishings).toEqual([]);
  });

  test('shows in its room on the floorplan', () => {
    const door = () => describeHouse(store()).find(r => r.id === 'door')!;
    expect(door().furnishings).toEqual([]);
    store().buyFurnishing('door-benches');
    expect(door().furnishings.map(f => f.id)).toEqual(['door-benches']);
  });
});

describe('the client limit', () => {
  test('rises with benches', () => {
    expect(getClientLimit(store().house)).toBe(BALANCE.clients.baseSlots);
    store().buyFurnishing('door-benches');
    expect(getClientLimit(store().house)).toBe(BALANCE.clients.baseSlots + benches.effect.clientSlots!);
  });

  test('applies to taking on a client', () => {
    fillClients(BALANCE.clients.baseSlots + 1);
    expect(store().clients).toHaveLength(BALANCE.clients.baseSlots);
    store().buyFurnishing('door-benches');
    fillClients(10);
    expect(store().clients).toHaveLength(getClientLimit(store().house));
  });

  test('applies to taking on a provincial client', () => {
    const city = store().cities[0];
    useGameStore.setState({
      fides: 100,
      cities: store().cities.map(c => c.id === city.id ? { ...c, localSupport: 100, relationshipScore: 100 } : c),
    });
    const clientId = 'campanian_grain_factor';
    fillClients(BALANCE.clients.baseSlots);
    store().recruitCityClient(city.id, clientId);
    expect(store().clients).toHaveLength(BALANCE.clients.baseSlots);
    store().buyFurnishing('door-benches');
    store().recruitCityClient(city.id, clientId);
    expect(store().clients).toHaveLength(BALANCE.clients.baseSlots + 1);
  });
});

describe('furnishings last', () => {
  test('through save and reload', async () => {
    store().buyFurnishing('door-benches');
    await saveProvider.save(store());
    const loaded = await saveProvider.load();
    store().startGame('standard');
    store().loadGame(loaded!);
    expect(store().house.furnishings).toEqual(['door-benches']);
  });

  test('through succession', () => {
    store().buyFurnishing('door-benches');
    const pater = store().family.find(c => c.isPlayer)!;
    const heir = { ...pater, id: 'heir', isPlayer: false, role: 'son' as const, age: 25 };
    useGameStore.setState({
      family: [...store().family, heir],
      pendingSuccession: { deceasedId: pater.id, candidateHeirIds: ['heir'] } as any,
    });
    useGameStore.setState(applySuccession(store(), 'heir', false));
    expect(store().family.find(c => c.id === 'heir')!.isPlayer).toBe(true);
    expect(store().house.furnishings).toEqual(['door-benches']);
  });
});

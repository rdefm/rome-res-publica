jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { describeHouse } from '../src/engine/floorplanEngine';
import { processSeason } from '../src/engine/turnSequencer';
import { BALANCE } from '../src/data/balance';
import { deriveRng } from '../src/utils/seededRng';

const store = () => useGameStore.getState();
const cost = BALANCE.house.roofRepairCost;
const leak = () => useGameStore.setState({ house: { ...store().house, roofLeaking: true } });
const atrium = () => describeHouse(store()).find(r => r.id === 'atrium')!;
const marked = () => atrium().alerts.some(a => a.id === 'agenda-warning-roof');

/** A run seed whose roof roll, in the season about to be resolved, does or does not leak. */
function seedWhere(leaks: boolean): number {
  const turn = store().turnNumber + 1;
  let seed = 1;
  while ((deriveRng(seed, turn, 'roof')() < BALANCE.house.roofLeakChancePerSeason) !== leaks) seed++;
  return seed;
}

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ denarii: 1000 });
});

describe('the roof at season end', () => {
  test('fails on the seeded roll', () => {
    const result = processSeason({ ...store(), rngSeed: seedWhere(true) });
    expect(result.nextState.house.roofLeaking).toBe(true);
    expect(result.events[0]).toMatch(/roof/);
  });

  test('holds otherwise', () => {
    const result = processSeason({ ...store(), rngSeed: seedWhere(false) });
    expect(result.nextState.house.roofLeaking).toBe(false);
  });

  test('costs Dignitas while unmended', () => {
    useGameStore.setState({ lifetimeDignitas: 50, rngSeed: seedWhere(false) });
    const sound = processSeason(store()).nextState.lifetimeDignitas;
    leak();
    const result = processSeason(store());
    expect(result.nextState.lifetimeDignitas).toBe(sound - BALANCE.house.roofDignitasPerSeason);
    expect(result.events[0]).toMatch(/unmended/);
  });
});

describe('a leaking roof', () => {
  test('marks the atrium until mended', () => {
    expect(marked()).toBe(false);
    leak();
    expect(marked()).toBe(true);
    store().mendRoof();
    expect(marked()).toBe(false);
  });

  test('costs asses to mend', () => {
    leak();
    store().mendRoof();
    expect(store().house.roofLeaking).toBe(false);
    expect(store().denarii).toBe(1000 - cost);
  });

  test('cannot be mended when unaffordable, or when sound', () => {
    store().mendRoof();
    expect(store().denarii).toBe(1000);
    leak();
    useGameStore.setState({ denarii: cost - 1 });
    store().mendRoof();
    expect(store().house.roofLeaking).toBe(true);
    expect(store().denarii).toBe(cost - 1);
  });

  test('survives save and reload', async () => {
    leak();
    await saveProvider.save(store());
    const loaded = await saveProvider.load();
    store().startGame('standard');
    store().loadGame(loaded!);
    expect(store().house.roofLeaking).toBe(true);
  });
});

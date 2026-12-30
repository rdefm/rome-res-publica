jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { computeHouseBonuses, isHeavyDisplay, rollTraining, tickHousehold, tickRoof } from '../src/engine/houseEngine';
import { getFurnishingDefinition } from '../src/data/houseFurnishings';
import { processSeason } from '../src/engine/turnSequencer';
import { useGameStore } from '../src/state/gameStore';
import { BALANCE } from '../src/data/balance';
import type { OwnedHouse } from '../src/models/house';

function makeHouse(overrides: Partial<OwnedHouse> = {}): OwnedHouse {
  return {
    locationId: 'subura',
    shops: [null, null, null, null],
    turnAcquired: 1,
    furnishings: [],
    improvedShops: [],
    roofLeaking: false, spoils: [],
    ...overrides,
  };
}

// ─── tickRoof ─────────────────────────────────────────────────────────────────

describe('tickRoof', () => {
  const { roofLeakChancePerSeason: chance, roofDignitasPerSeason: penalty } = BALANCE.house;

  test('a sound roof holds on a roll at or above the leak chance', () => {
    expect(tickRoof(makeHouse(), chance)).toEqual({ house: makeHouse(), dignitasLost: 0, report: null });
  });

  test('a low roll damages it, at no cost in the season it fails', () => {
    const result = tickRoof(makeHouse(), 0);
    expect(result.house.roofLeaking).toBe(true);
    expect(result.dignitasLost).toBe(0);
    expect(result.report).toMatch(/roof/);
  });

  test('each season left unmended costs Dignitas and is reported', () => {
    const result = tickRoof(makeHouse({ roofLeaking: true }), 0.99);
    expect(result.house.roofLeaking).toBe(true);
    expect(result.dignitasLost).toBe(penalty);
    expect(result.report).toMatch(/unmended.*Dignitas/);
  });
});

// ─── The table ────────────────────────────────────────────────────────────────

describe('tickHousehold', () => {
  const { censureChancePerYear: chance, censureDignitas } = BALANCE.house.display;
  const cook = getFurnishingDefinition('kitchen-cook')!.yearlyCost!;

  test('display is heavy only from the threshold, and can be foreseen', () => {
    const house = makeHouse({ furnishings: ['dining-couches'] });
    expect(isHeavyDisplay(house)).toBe(false);
    expect(isHeavyDisplay(house, 'silver-plate')).toBe(true);
  });

  test('heavy display is censured on a low roll only', () => {
    const house = makeHouse({ furnishings: ['dining-couches', 'silver-plate'] });
    expect(tickHousehold(house, 0, 0).dignitasLost).toBe(censureDignitas);
    expect(tickHousehold(house, 0, chance).dignitasLost).toBe(0);
    expect(tickHousehold(makeHouse({ furnishings: ['silver-plate'] }), 0, 0).dignitasLost).toBe(0);
  });

  test("the cook's year is paid and reported", () => {
    const result = tickHousehold(makeHouse({ furnishings: ['kitchen-cook'] }), cook + 5, 0.99);
    expect(result.denarii).toBe(5);
    expect(result.house.furnishings).toEqual(['kitchen-cook']);
    expect(result.reports).toEqual([expect.stringContaining(`-${cook}`)]);
  });

  test('a cook who cannot be paid for is sold, and nothing is taken', () => {
    const result = tickHousehold(makeHouse({ furnishings: ['kitchen-cook'] }), cook - 1, 0.99);
    expect(result.denarii).toBe(cook - 1);
    expect(result.house.furnishings).toEqual([]);
    expect(result.reports).toEqual([expect.stringContaining('sold')]);
  });
});

describe('the new year in processSeason', () => {
  const run = (seasonIndex: number) => {
    useGameStore.getState().startGame('standard');
    const s = useGameStore.getState();
    const house = { ...s.house, furnishings: ['kitchen-cook'] };
    return processSeason({ ...s, seasonIndex, denarii: 500, house });
  };
  const wage = `-${getFurnishingDefinition('kitchen-cook')!.yearlyCost}`;
  const reported = (result: ReturnType<typeof run>) => result.events.some(e => e.includes(wage));

  test('the cook is paid for and reported as Winter turns to Spring', () => {
    expect(reported(run(3))).toBe(true);
  });

  test('and at no other turn of the season', () => {
    expect(reported(run(0))).toBe(false);
  });
});

// ─── computeHouseBonuses ──────────────────────────────────────────────────────

describe('computeHouseBonuses', () => {
  test('null house yields an all-zero total', () => {
    const total = computeHouseBonuses(null, 1);
    expect(total).toEqual({ fides: 0, gold: 0, dignitas: 0, corruptionShield: 0, factionRelPerSeason: 0, factionBias: null });
  });

  test('Palatine location bonus: dignitas/season AND optimates relationship drift', () => {
    const total = computeHouseBonuses(makeHouse({ locationId: 'palatine', shops: [] }), 1);
    expect(total.dignitas).toBeGreaterThan(0);
    expect(total.factionRelPerSeason).toBeGreaterThan(0);
    expect(total.factionBias).toBe('optimates');
  });

  test('Subura location bonus: populares relationship drift, no dignitas', () => {
    const total = computeHouseBonuses(makeHouse({ locationId: 'subura' }), 1);
    expect(total.factionRelPerSeason).toBeGreaterThan(0);
    expect(total.factionBias).toBe('populares');
    expect(total.dignitas).toBe(0);
  });

  test('rented businesses aggregate gold/fides/corruptionShield, empty slots contribute nothing', () => {
    const total = computeHouseBonuses(makeHouse({ shops: ['tavern', 'bakery', null, 'fullers_shop'] }), 1);
    expect(total.gold).toBeGreaterThan(0);   // tavern
    expect(total.fides).toBeGreaterThan(0);  // bakery
    expect(total.corruptionShield).toBeGreaterThan(0); // fuller's shop
  });

  test('unknown location/business ids are a safe no-op contribution', () => {
    expect(() => computeHouseBonuses(makeHouse({
      locationId: 'nope',
      shops: ['nope' as any],
    }), 1)).not.toThrow();
  });
});

// ─── rollTraining ──────────────────────────────────────────────────────────────

describe('rollTraining', () => {
  test('a higher current skill is harder to improve', () => {
    expect(rollTraining(0, 0.5).chance).toBeGreaterThan(rollTraining(10, 0.5).chance);
  });

  test('chance is clamped at both ends', () => {
    expect(rollTraining(999, 0.5).chance).toBeGreaterThan(0);
    expect(rollTraining(-999, 0.5).chance).toBeLessThan(1);
  });

  test('success is the roll falling under the chance', () => {
    expect(rollTraining(0, 0.01).success).toBe(true);
    expect(rollTraining(0, 0.999).success).toBe(false);
  });
});

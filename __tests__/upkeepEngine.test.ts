// Army upkeep at season's end, and the guard on when it falls.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { settleArmyUpkeep, upkeepFalls } from '../src/engine/upkeepEngine';
import { upkeepFor } from '../src/engine/armyEngine';
import type { Army } from '../src/models/army';

const store = () => useGameStore.getState();

beforeEach(() => store().startGame('standard'));

const playerArmy = (): Army => ({
  id: 'army-1', name: 'Legio I', owner: 'player', commanderId: null, location: 'latium', stationedCityId: 'latium',
  units: [{
    id: 'u1', unitClass: 'legionary', strength: 80, veterancy: 'trained', loyalty: 50, elephantSteady: false,
    homeRegion: 'latium', raisedBy: 'player', raisedSeason: 1, campaignsSurvived: 0, wonCrushingVictory: false,
  }],
  stance: 'give_battle', ordersThisSeason: null, fatigued: false, unpaidSeasons: 0,
});
const state = (denarii: number) => ({ ...store(), armies: [playerArmy()], commands: [], denarii });
const cost = () => upkeepFor(playerArmy(), store().theatre, store().cities);

describe('settleArmyUpkeep', () => {
  it('takes a house army\'s upkeep from the purse', () => {
    expect(cost()).toBeGreaterThan(0);
    const settled = settleArmyUpkeep(state(cost() + 7));
    expect(settled.denarii).toBe(7);
    expect(settled.armies[0].unpaidSeasons ?? 0).toBe(0);
  });

  it('leaves the purse alone when it cannot pay', () => {
    expect(settleArmyUpkeep(state(cost() - 1)).denarii).toBe(cost() - 1);
  });

  it('does not fall in endless play', () => {
    expect(upkeepFalls(store())).toBe(true);
    expect(upkeepFalls({ ...store(), endlessMode: true })).toBe(false);
  });
});

// Everyone of the house in a battle risks wounds or death, win or lose.

import { abstractResolver } from '../src/engine/battle/abstractResolver';
import { fateWeights, houseOfficers } from '../src/engine/battle/fates';
import { BALANCE } from '../src/data/balance';
import { makeSeededRng } from '../src/utils/seededRng';
import type { Command } from '../src/models/command';
import type { Army } from '../src/models/army';

const army = (id: string, commanderId: string): Army => ({
  id, name: id, owner: 'rome_state', commanderId, location: 'latium', stationedCityId: 'latium',
  units: [{
    id: `${id}-u`, unitClass: 'legionary', strength: 100, veterancy: 'raw', loyalty: 50, elephantSteady: false,
  }],
  stance: 'give_battle', ordersThisSeason: null, fatigued: false, unpaidSeasons: 0,
} as unknown as Army);

describe('battle odds', () => {
  it('can wound or kill the winners, but never capture them', () => {
    const won = fateWeights(false, false);
    expect(won.killed).toBeGreaterThan(0);
    expect(won.wounded).toBeGreaterThan(0);
    expect(won.captured).toBe(0);
    expect(won.killed).toBeLessThan(fateWeights(true, false).killed);
    expect(fateWeights(true, true)).toBe(BALANCE.battle.risk.wingRouted);
  });

  it('rolls both commanders of a battle, the loser first', () => {
    const result = abstractResolver(
      army('a', 'x'), army('b', 'y'),
      { terrain: BALANCE.battle.terrains.open_plain, generalMartialA: 5, generalMartialB: 5, fatigueA: false, fatigueB: false, defenderSurprised: false },
      makeSeededRng(3),
    );
    expect(result.commanderFateRolls.map(r => r.side))
      .toEqual(result.winner === 'A' ? ['B', 'A'] : ['A', 'B']);
  });

  it('counts the officers of the house, not a leader’s kinsman', () => {
    const posts: Command['posts'] = [
      { kind: 'prefect', personId: 'son', name: 'Son', side: 'family' },
      { kind: 'military-tribune', personId: 'staff-1', name: 'Aulus', side: 'staff' },
      { kind: 'legate', personId: 'leader-1', name: 'A kinsman', side: 'leader' },
    ];
    expect(houseOfficers([{ holderId: 'c', posts } as Command], 'c')).toEqual(['son', 'staff-1']);
    expect(houseOfficers([{ holderId: 'c', posts } as Command], 'other')).toEqual([]);
  });
});

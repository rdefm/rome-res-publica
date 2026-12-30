jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { describeHouse } from '../src/engine/floorplanEngine';
import { buildElection } from '../src/engine/electionEngine';
import { calcResourceIncome } from '../src/engine/resourceEngine';
import { calcPlayerCommandScore } from '../src/engine/commandEngine';
import { processSeason } from '../src/engine/turnSequencer';
import { generateAgenda } from '../src/engine/agendaEngine';
import {
  awardSpoils, computeHouseBonuses, earnsSpoils, getSpoilsBonus, reduceHouseLoss,
} from '../src/engine/houseEngine';
import type { Army } from '../src/models/army';
import { BALANCE } from '../src/data/balance';
import { HOUSE_FURNISHINGS } from '../src/data/houseFurnishings';

const cfg = BALANCE.house.spoils;
const store = () => useGameStore.getState();
const won = (turn = 1) => awardSpoils(store().house, 'Lilybaeum', 'Lucius', turn);

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ denarii: 1000, clients: [] });
});

describe('war spoils', () => {
  test('come only from clear or crushing victories', () => {
    expect(earnsSpoils('crushing')).toBe(true);
    expect(earnsSpoils('clear')).toBe(true);
    expect(earnsSpoils('marginal')).toBe(false);
  });

  test('give Dignitas once, on the winning', () => {
    const award = won();
    expect(award.dignitasGained).toBe(cfg.dignitasOnVictory);
    expect(award.house.spoils).toHaveLength(1);
    expect(computeHouseBonuses(award.house, 1).dignitas).toBe(computeHouseBonuses(store().house, 1).dignitas);
  });

  test('give Fides and votes that fade to a floor', () => {
    const { house } = won(1);
    expect(getSpoilsBonus(house, 1)).toEqual({ fides: cfg.fidesStart, votes: cfg.votesStart });
    const old = { fides: cfg.fidesFloor, votes: cfg.votesFloor };
    expect(getSpoilsBonus(house, 1 + cfg.fadeSeasons)).toEqual(old);
    expect(getSpoilsBonus(house, 1 + cfg.fadeSeasons * 3)).toEqual(old);
  });

  test('stack, and count at elections', () => {
    const pull = () => buildElection(store(), { officeId: 'consul', characterId: null }).leans.first!.player;
    const before = pull();
    useGameStore.setState({ house: won(store().turnNumber).house });
    useGameStore.setState({ house: won(store().turnNumber).house });
    expect(pull()).toBe(before + 2 * cfg.votesStart * BALANCE.standing.pointsPerSpoilsVote);
  });

  test('add to the season\'s Fides income', () => {
    const before = calcResourceIncome(store()).fidesIncome;
    useGameStore.setState({ house: won(store().turnNumber).house });
    expect(calcResourceIncome(store()).fidesIncome).toBeGreaterThan(before);
  });

  test('count in the race for a command', () => {
    const election = { candidateCharacterId: 'x', votes: {} } as any;
    const plain = calcPlayerCommandScore(election, [], [])!;
    expect(calcPlayerCommandScore(election, [], [], 3)).toBe(plain + 3);
  });

  test('reach their floor only at the end of the fade', () => {
    const { house } = won(1);
    expect(getSpoilsBonus(house, cfg.fadeSeasons).fides).toBeGreaterThan(cfg.fidesFloor);
  });

  test('show by the door and in the right ala', () => {
    useGameStore.setState({ house: won().house });
    const rooms = describeHouse(store());
    expect(rooms.find(r => r.id === 'door')!.caption).toContain('spoils');
    expect(rooms.find(r => r.id === 'ala-right')!.caption).toBe('1 set of spoils');
  });

  test('survive save and reload', async () => {
    useGameStore.setState({ house: won().house });
    await saveProvider.save(store());
    const loaded = await saveProvider.load();
    store().startGame('standard');
    store().loadGame(loaded!);
    expect(store().house.spoils[0].battleName).toBe('Lilybaeum');
  });
});

describe('strongbox and account tablets', () => {
  const strongbox = HOUSE_FURNISHINGS.find(f => f.id === 'strongbox-and-tablets')!;

  test('keeps back part of what is taken', () => {
    expect(reduceHouseLoss(store().house, 40)).toBe(40);
    store().buyFurnishing(strongbox.id);
    expect(reduceHouseLoss(store().house, 40)).toBe(40 * (1 - strongbox.effect.lossReduction!));
  });

  test('does not touch money the player chooses to spend', () => {
    store().buyFurnishing(strongbox.id);
    const before = store().denarii;
    store().buyFurnishing('door-benches');
    expect(before - store().denarii).toBe(HOUSE_FURNISHINGS.find(f => f.id === 'door-benches')!.cost);
  });
});

describe('a battle under a family member', () => {
  const army = (id: string, owner: Army['owner'], commanderId: string | null, strength: number): Army => ({
    id, name: id, owner, commanderId, location: 'latium', stationedCityId: 'latium',
    units: [{
      id: `${id}-u`, unitClass: 'legionary', strength, veterancy: 'raw', loyalty: 80,
      elephantSteady: false, homeRegion: 'latium', raisedBy: 'state', raisedSeason: 1,
      campaignsSurvived: 0, wonCrushingVictory: false,
    }],
    stance: 'give_battle', ordersThisSeason: null, fatigued: false, unpaidSeasons: 0,
  });

  function fight(commanderId: string | null) {
    useGameStore.setState({
      armies: [army('rome', 'player', commanderId, 10000), army('foe', 'carthage', null, 1)],
      pendingEngagements: [{ id: 'e1', regionId: 'latium', attackerArmyId: 'rome', defenderArmyId: 'foe' }] as any,
    });
    const dignitas = store().lifetimeDignitas;
    store().resolveEngagementAbstract('e1');
    return store().lifetimeDignitas - dignitas;
  }

  test('brings spoils home', () => {
    const pater = store().family.find(c => c.isPlayer)!;
    expect(fight(pater.id)).toBe(cfg.dignitasOnVictory);
    expect(store().house.spoils.map(s => s.wonBy)).toEqual([pater.name]);
  });

  test('brings none without one in command', () => {
    expect(fight(null)).toBe(0);
    expect(store().house.spoils).toEqual([]);
  });
});

describe('the seasonal extortion drain', () => {
  test('is smaller with the strongbox, and matches the figure shown', () => {
    useGameStore.setState({
      secrets: [{
        id: 's1', subject: { kind: 'family', characterId: store().family[0].id }, holder: 'leader-x',
        potency: 4, status: 'extorting', discovered: true, acquiredSeason: 1, flavorText: '',
      }] as any,
    });
    store().buyFurnishing('strongbox-and-tablets');
    const full = BALANCE.secrets.extortIncomePerPotency * 4;
    const taken = reduceHouseLoss(store().house, full);
    expect(taken).toBeLessThan(full);

    const shown = generateAgenda(store()).find(i => i.id === 'agenda-extortion-active')!;
    expect(shown.detail).toContain(`−${taken} `);
    expect(JSON.stringify(processSeason(store()))).toContain(`Extortion drain: −${taken} `);
  });
});

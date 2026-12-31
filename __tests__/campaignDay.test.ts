// Ticket 34 — the pater's day away from Rome: camp routine, letters, captivity.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore, type CampaignBattleBridgeContext } from '../src/state/gameStore';
import type { BattleOutcome, BattleState } from '../src/models/battle';
import { saveProvider } from '../src/state/saveLoad';
import { findOption, listBlockOptions, resolveSeasonPlan, strainForecast } from '../src/engine/dayEngine';
import { ASSET_DEFINITIONS } from '../src/data/assetDefinitions';
import { resolveEngagement } from '../src/engine/campaignResolver';
import { combine, divide } from '../src/engine/armyEngine';
import { generateAgenda } from '../src/engine/agendaEngine';
import { BALANCE } from '../src/data/balance';
import type { Army, ArmyUnit } from '../src/models/army';
import type { Client } from '../src/models/client';
import type { BlockChoice, BlockId } from '../src/models/day';

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
const camp = BALANCE.day.camp;
const { max } = BALANCE.clients.attention;

const unit: ArmyUnit = {
  id: 'u1', unitClass: 'legionary', strength: 50, veterancy: 'trained', loyalty: 50,
  elephantSteady: false, homeRegion: 'latium', raisedBy: 'state', raisedSeason: 0,
  campaignsSurvived: 0, wonCrushingVictory: false,
};

const army = (overrides: Partial<Army>): Army => ({
  id: 'mine', name: 'Legio I', owner: 'rome_state', commanderId: null, location: 'campania',
  stationedCityId: null, units: [unit], stance: 'give_battle', ordersThisSeason: null,
  fatigued: false, unpaidSeasons: 0, ...overrides,
});

const client: Client = {
  id: 'c0', name: 'Client', type: 'muscle', flavourTitle: '', flavourText: '', bonus: {}, acquiredTurn: 0,
};

const takeTheField = () =>
  useGameStore.setState({ denarii: 10000, armies: [army({ owner: 'player', commanderId: pater().id })] });

const capture = () => useGameStore.setState({
  family: store().family.map(c =>
    c.isPlayer ? { ...c, captivity: { status: 'imprisoned', demandDenarii: 1, capturedTurn: 1 } } : c),
});

const offered = (block: BlockId) => listBlockOptions(store(), block).map(o => o.choice.option);
const mine = () => store().armies.find(a => a.id === 'mine')!;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, clients: [client], summonses: [] });
});

describe('the camp menu', () => {
  test('offers military choices and letters, and no city business', () => {
    takeTheField();
    expect(offered('morning')).toEqual(['inspect-troops', 'plan-strategy', 'send-scouts']);
    expect(offered('midday')).toEqual(offered('evening'));
    expect(offered('afternoon')).toEqual(['drill', 'supplies', 'rest']);
    expect(offered('evening')).toEqual(expect.arrayContaining(['letter-clients', 'letter-accounts']));
    expect(findOption(store(), 'evening', { option: 'dinner-tie', guestIds: ['x'] })).toBeNull();
  });

  test('a posting without an army has no army actions', () => {
    useGameStore.setState({
      cities: store().cities.map((c, i) =>
        i === 0 ? { ...c, playerGovernor: { ...c.playerGovernor!, characterId: pater().id } } : c),
    });
    expect(offered('morning')).toEqual([]);
    expect(offered('afternoon')).toEqual(['supplies', 'rest']);
  });

  test('a captive has no options and no strain forecast', () => {
    takeTheField();
    capture();
    for (const block of ['morning', 'midday', 'afternoon', 'evening'] as const) {
      expect(offered(block)).toEqual([]);
    }
    expect(strainForecast(store())).toBeNull();
  });

  test('inspecting and drilling raise the army', () => {
    takeTheField();
    store().setBlockChoice('morning', { option: 'inspect-troops' });
    store().setBlockChoice('afternoon', { option: 'drill' });
    store().endSeason();
    expect(mine().units[0].loyalty).toBeGreaterThanOrEqual(unit.loyalty + camp.inspectLoyalty);
    expect(mine().units[0].strength).toBe(unit.strength + camp.drillStrength);
  });

  test('a plan lasts one season', () => {
    takeTheField();
    store().setBlockChoice('morning', { option: 'plan-strategy' });
    store().endSeason();
    expect(mine().planned).toBe(true);
    store().setBlockChoice('morning', null);
    store().endSeason();
    expect(mine().planned).toBeUndefined();
  });

  test('the plan and the army\'s preparations survive save and reload', async () => {
    takeTheField();
    store().setBlockChoice('morning', { option: 'send-scouts' });
    store().endSeason();
    await saveProvider.save(store());
    const loaded = (await saveProvider.load())!;
    expect(loaded.seasonPlan.morning).toEqual({ option: 'send-scouts' });
    expect(loaded.armies.find(a => a.id === 'mine')!.scouted).toBe(true);
  });

  test('preparations pass through merging and splitting armies', () => {
    const ready = army({ planned: true, units: [unit, { ...unit, id: 'u2' }] });
    expect(combine(ready, army({ id: 'other' }), 1, 0, 'both')!.planned).toBe(true);
    expect(divide(ready, ['u2'], 'detachment')!.map(a => a.planned)).toEqual([true, true]);
  });
});

describe('preparations in battle', () => {
  const enemy = army({ id: 'foe', owner: 'carthage' });
  const attackerWins = (attacker: Partial<Army>, defender: Partial<Army>, raiding = false) => {
    let wins = 0;
    for (let i = 0; i < 100; i++) {
      let n = 0;
      // First roll decides the winner.
      const rng = () => (n++ === 0 ? (i + 0.5) / 100 : 0.99);
      const out = resolveEngagement(
        { regionId: 'campania', attackerArmyId: 'mine', defenderArmyId: 'foe', raiding },
        [army(attacker), { ...enemy, ...defender }], store().theatre, [], [], rng,
      );
      if (out.logEntries.some(e => e.type === 'battle' && e.winnerArmyId === 'mine')) wins++;
    }
    return wins;
  };

  test('a planned army wins more often', () => {
    expect(attackerWins({ planned: true }, {})).toBeGreaterThan(attackerWins({}, {}));
  });

  test('a scouted army is not surprised by a raid', () => {
    expect(attackerWins({}, { scouted: true }, true)).toBeLessThan(attackerWins({}, {}, true));
  });
});

describe('clients while away', () => {
  const attention = () => store().clients[0].attention ?? max;
  const season = () => {
    useGameStore.setState({ summonses: [], pendingSuccession: null });
    store().endSeason();
  };

  test('neglect runs at half pace on campaign', () => {
    takeTheField();
    season();
    expect(attention()).toBe(max - BALANCE.clients.attention.awayWear);
  });

  test('a letter keeps them', () => {
    takeTheField();
    useGameStore.setState({ clients: [{ ...client, attention: 2 }] });
    store().setBlockChoice('evening', { option: 'letter-clients' });
    season();
    expect(attention()).toBe(max);
  });

  test('the warning on campaign says to write', () => {
    takeTheField();
    useGameStore.setState({ clients: [{ ...client, attention: 1 }] });
    const warning = generateAgenda(store()).find(i => i.id === 'agenda-warning-client-c0')!;
    expect(warning.detail).toContain('Write to your clients');
  });

  test('attention is frozen for a captive', () => {
    takeTheField();
    capture();
    season();
    expect(attention()).toBe(max);
  });
});

describe('two letters a season', () => {
  test('a lesson by each letter cannot take a son past his limit', () => {
    takeTheField();
    const son = { ...pater(), id: 'son', name: 'Titus', role: 'son' as const, isPlayer: false, age: 20,
      skills: { rhetoric: 10, intrigus: 10, martial: 9 } };
    useGameStore.setState({ family: [...store().family.filter(c => c.role !== 'son'), son] });
    for (let seed = 1; seed <= 10; seed++) {
      useGameStore.setState({ rngSeed: seed, summonses: [], pendingSuccession: null });
      store().setBlockChoice('midday', { option: 'letter-son', targetId: 'son' });
      store().setBlockChoice('evening', { option: 'letter-son', targetId: 'son' });
      store().endSeason();
    }
    expect(store().family.find(c => c.id === 'son')!.skills.martial).toBe(10);
  });

  test('one man is asked a favour once, whichever letter', () => {
    takeTheField();
    const [a, b] = store().clans.map(c => c.leaders[0].id);
    const loan = (id: string): BlockChoice => ({ option: 'letter-favour', guestIds: [id], favourId: 'loan' });
    store().setBlockChoice('midday', loan(a));
    expect(findOption(store(), 'evening', loan(a))).toBeNull();
    expect(findOption(store(), 'evening', loan(b))).not.toBeNull();
  });
});

describe('a raid taken into the field', () => {
  /** Strength each side deploys when \`raider\` falls on the other. */
  const deploy = (raider: 'mine' | 'foe', mineOverrides: Partial<Army> = {}) => {
    const defender = raider === 'mine' ? 'foe' : 'mine';
    useGameStore.setState({
      armies: [
        army({ owner: 'player', commanderId: pater().id, ...mineOverrides }),
        army({ id: 'foe', owner: 'carthage', units: [{ ...unit, id: 'u2' }] }),
      ],
      pendingEngagements: [
        { id: 'e', regionId: 'campania', attackerArmyId: raider, defenderArmyId: defender, raiding: true },
      ],
    });
    store().takeTheFieldForEngagement('e');
    const { attackerInput, defenderInput } = store().activeBattleSetup!;
    const strength = (side: typeof attackerInput) => [
      ...Object.values(side.deployment.lanes).flatMap(l => l.units), ...side.deployment.reserve,
    ][0].strength;
    return { rome: strength(attackerInput), carthage: strength(defenderInput) };
  };
  const surprised = Math.round(unit.strength * BALANCE.campaign.abstract.raidSurpriseDefenderPenaltyMult);

  test('surprises whoever is raided', () => {
    expect(deploy('foe')).toEqual({ rome: surprised, carthage: unit.strength });
    expect(deploy('mine')).toEqual({ rome: unit.strength, carthage: surprised });
  });

  /** Fight the staged battle out with nobody losing a man, and give the
   *  winner's strength. The beaten army may scatter. */
  const fought = (victor: 'mine' | 'foe') => {
    const { attackerInput, defenderInput, bridgeCtx } = store().activeBattleSetup!;
    const units = (side: typeof attackerInput) =>
      [...Object.values(side.deployment.lanes).flatMap(l => l.units), ...side.deployment.reserve];
    const wings = { left: { units: [] }, centre: { units: [] }, right: { units: [] } };
    const battle = {
      seed: 1,
      log: [],
      attacker: { wings, reserve: units(attackerInput), withdrawn: [] },
      defender: { wings, reserve: units(defenderInput), withdrawn: [] },
    };
    const outcome = {
      victor: victor === 'mine' ? 'attacker' : 'defender', tier: 'marginal', captainOutcomes: [],
      casualtiesAttacker: {}, casualtiesDefender: {}, veterancyGains: {}, loyaltyDeltas: {},
    };
    store().resolveCampaignBattleOutcome(
      battle as unknown as BattleState, outcome as unknown as BattleOutcome, bridgeCtx as CampaignBattleBridgeContext,
    );
    return store().armies.find(a => a.id === victor)!.units[0].strength;
  };

  test('surprise is gone once the battle is over, for either side', () => {
    deploy('foe');
    expect(fought('mine')).toBe(unit.strength);
    deploy('mine');
    expect(fought('foe')).toBe(unit.strength);
  });

  test('fatigue is not', () => {
    deploy('foe', { fatigued: true });
    expect(fought('mine')).toBe(Math.round(unit.strength * BALANCE.campaign.abstract.fatiguePenaltyMult));
  });

  test('does not surprise a scouted army', () => {
    expect(deploy('foe', { scouted: true })).toEqual({ rome: unit.strength, carthage: unit.strength });
  });
});

describe('a favour by letter', () => {
  test('costs no silver and can be sent only from away', () => {
    const leader = store().clans[0].leaders[0].id;
    const choice: BlockChoice = { option: 'letter-favour', guestIds: [leader], favourId: 'loan' };
    useGameStore.setState({ denarii: 0 });
    expect(findOption(store(), 'evening', choice)).toBeNull();
    takeTheField();
    store().setBlockChoice('evening', choice);
    expect(store().seasonPlan.evening).toEqual(choice);
    useGameStore.setState({ summonses: [], pendingSuccession: null });
    store().endSeason();
    const line = store().lastSeasonLedger!.blocks!.find(r => r.block === 'evening')!;
    expect(line.outcome).toMatch(/refused|lent you/);
  });
});

describe('instructing the steward', () => {
  test('each letter home pays its own bonus', () => {
    takeTheField();
    const spent = (midday: boolean, evening: boolean) => {
      useGameStore.setState({
        seasonPlan: {
          morning: null, afternoon: null,
          midday: midday ? { option: 'letter-accounts' } : null,
          evening: evening ? { option: 'letter-accounts' } : null,
        },
      });
      return resolveSeasonPlan(store(), () => 0).state.denarii - store().denarii;
    };
    useGameStore.setState({
      ownedAssets: [{ definitionId: ASSET_DEFINITIONS.find(a => (a.tiers[0].passiveBonus.gold ?? 0) > 0)!.id, currentTier: 1, turnAcquired: 0 }],
    });
    expect(spent(true, false)).toBeGreaterThan(0);
    expect(spent(true, true)).toBe(2 * spent(true, false));
  });
});

// Ticket 10 — the season plan: four blocks of the pater's day and one button.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import {
  accountsBonus, accountsShare, expectedSeasonAsses, listBlockOptions, payAccounts,
  reconcilePlan,
} from '../src/engine/dayEngine';
import { MONEY } from '../src/data/terms';
import { ASSET_DEFINITIONS } from '../src/data/assetDefinitions';
import { calcHouseholdIncome } from '../src/engine/resourceEngine';
import { estimateProvincialGold } from '../src/engine/cityEngine';
import type { BlockId } from '../src/models/day';
import type { CityState } from '../src/models/city';
import { BALANCE } from '../src/data/balance';
import { getChildSkillCap } from '../src/engine/inheritanceEngine';
import type { Character } from '../src/models/character';
import type { Client } from '../src/models/client';

const store = () => useGameStore.getState();

const ASSET = ASSET_DEFINITIONS.find(a => (a.tiers[0].passiveBonus.gold ?? 0) > 0)!;

const SON: Character = {
  id: 'test-son', name: 'Titus', role: 'son', isPlayer: false, age: 12,
  skills: { rhetoric: 1, martial: 1, intrigus: 1 }, traits: [], ambition: null,
  relationship: 50, familyTrust: 50, officeId: null, heldOffices: [], corruptionScore: 0,
  inheritedTraits: [], ambitionIds: [], reputationScores: {}, formalImperium: 0,
  militaryImperium: 0, raisedLegions: [], veterans: [], parentIds: ['nobody', 'nobody-else'],
};

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1,
    family: [...store().family.filter(c => c.role !== 'son'), SON],
    clients: clients(3),
  });
});

const clients = (n: number) => Array.from({ length: n }, (_, i): Client => ({
  id: `c${i}`, name: `Client ${i}`, type: 'muscle', flavourTitle: '', flavourText: '', bonus: {}, acquiredTurn: 0,
}));

const lessonChoice = { option: 'teach-son', targetId: SON.id } as const;

describe('choosing blocks', () => {
  test('a block holds one choice, changeable and emptiable', () => {
    store().setBlockChoice('afternoon', { option: 'rest' });
    store().setBlockChoice('afternoon', { option: 'accounts' });
    expect(store().seasonPlan.afternoon).toEqual({ option: 'accounts' });
    store().setBlockChoice('afternoon', null);
    expect(store().seasonPlan.afternoon).toBeNull();
  });

  test('an option is refused outside its block', () => {
    store().setBlockChoice('evening', { option: 'accounts' });
    expect(store().seasonPlan.evening).toBeNull();
  });

  test('every option says what it gains, costs and risks', () => {
    const all = (['morning', 'midday', 'afternoon', 'evening'] as const)
      .flatMap(b => listBlockOptions(store(), b));
    expect(all.map(o => o.choice.option)).toEqual(['receive-clients', 'accounts', 'teach-son', 'rest']);
    for (const o of all) {
      expect(o.gains && o.costs && o.risks).toBeTruthy();
    }
  });
});

describe('receiving clients', () => {
  test.each(['standard', 'sergii'] as const)('the %s start opens with one client', start => {
    store().startGame(start);
    expect(store().clients).toHaveLength(1);
    expect(listBlockOptions(store(), 'morning')).toHaveLength(1);
  });

  test('gains more the more clients there are', () => {
    const gain = () => listBlockOptions(store(), 'morning')[0].gains;
    expect(gain()).toContain(`Fides +${3 * BALANCE.day.receiveClients.fidesPerClient}`);
    useGameStore.setState({ clients: clients(5) });
    expect(gain()).toContain(`Fides +${5 * BALANCE.day.receiveClients.fidesPerClient}`);
  });

  test('is not an option without clients, and a carried choice is cleared', () => {
    store().setBlockChoice('morning', { option: 'receive-clients' });
    useGameStore.setState({ clients: [] });
    expect(listBlockOptions(store(), 'morning')).toEqual([]);
    expect(reconcilePlan(store(), store().seasonPlan).cleared.morning).toBeTruthy();
  });
});

describe('ending the season', () => {
  test('block results appear in the ledger', () => {
    store().setBlockChoice('morning', { option: 'receive-clients' });
    store().setBlockChoice('afternoon', { option: 'accounts' });
    store().endSeason();
    expect(store().lastSeasonLedger!.blocks).toEqual([
      { block: 'morning', title: 'Receive your clients', outcome: `Fides +${3 * BALANCE.day.receiveClients.fidesPerClient}` },
      expect.objectContaining({ block: 'afternoon', title: 'Go over the accounts' }),
    ]);
  });

  test('a lesson either raises a skill or says it did not take', () => {
    store().setBlockChoice('afternoon', lessonChoice);
    store().endSeason();
    const { outcome } = store().lastSeasonLedger!.blocks[0];
    const son = store().family.find(c => c.id === SON.id)!;
    if (/rose to/.test(outcome)) {
      expect(Object.values(son.skills).reduce((a, b) => a + b)).toBeGreaterThan(3);
    } else {
      expect(outcome).toMatch(/did not take/);
    }
  });

  test("last season's choices are pre-filled", () => {
    store().setBlockChoice('morning', { option: 'receive-clients' });
    store().endSeason();
    expect(store().seasonPlan.morning).toEqual({ option: 'receive-clients' });
    expect(store().lastSeasonPlan.morning).toEqual({ option: 'receive-clients' });
  });

  test('a choice that is no longer available is cleared and says so', () => {
    store().setBlockChoice('afternoon', lessonChoice);
    const cap = getChildSkillCap(SON.age);
    useGameStore.setState({
      family: store().family.map(c =>
        c.id === SON.id ? { ...c, skills: { rhetoric: cap, martial: cap, intrigus: cap } } : c),
    });
    expect(reconcilePlan(store(), store().seasonPlan).cleared.afternoon).toMatch(/Teach Titus/);
    store().endSeason();
    expect(store().seasonPlan.afternoon).toBeNull();
    expect(store().planNotices.afternoon).toMatch(/no longer possible/);
    expect(store().lastSeasonLedger!.blocks[0].outcome).toMatch(/Not done/);
  });

  test("the pater's death leaves the plan for the heir", () => {
    store().setBlockChoice('afternoon', { option: 'accounts' });
    useGameStore.setState({
      family: store().family.map(c => (c.isPlayer ? { ...c, age: 200 } : c)),
    });
    const planned = store();
    // Death is a yearly roll, so find a seed where it falls.
    for (let seed = 1; seed <= 50 && !store().pendingSuccession; seed++) {
      useGameStore.setState({ ...planned, rngSeed: seed, seasonIndex: 3 });
      store().endSeason();
    }
    expect(store().pendingSuccession).not.toBeNull();
    expect(store().seasonPlan.afternoon).toEqual({ option: 'accounts' });
  });

  test('choosing again removes the notice', () => {
    useGameStore.setState({ planNotices: { afternoon: 'cleared' } });
    store().setBlockChoice('afternoon', { option: 'rest' });
    expect(store().planNotices.afternoon).toBeUndefined();
  });

  test('a captive pater has no day to plan', () => {
    useGameStore.setState({
      family: store().family.map(c =>
        c.isPlayer ? { ...c, captivity: { status: 'imprisoned', demandDenarii: 1, capturedTurn: 1 } } : c),
    });
    expect(listBlockOptions(store(), 'morning')).toEqual([]);
  });

  test('the plan survives save and reload', async () => {
    store().setBlockChoice('afternoon', lessonChoice);
    await saveProvider.save(store());
    expect((await saveProvider.load())!.seasonPlan.afternoon).toEqual(lessonChoice);
  });
});

describe('a corner for lessons', () => {
  const furnish = () => {
    useGameStore.setState({ denarii: 1000 });
    store().buyFurnishing('lesson-corner');
  };
  const lesson = () => listBlockOptions(store(), 'afternoon').find(o => o.choice.option === 'teach-son');

  test('the lesson shows better odds', () => {
    const bare = lesson()!.gains;
    furnish();
    expect(lesson()!.gains).not.toBe(bare);
  });

  test('more lessons take', () => {
    const total = (k: Character['skills']) => k.rhetoric + k.martial + k.intrigus;
    const taken = () => {
      let n = 0;
      for (let seed = 1; seed <= 30; seed++) {
        useGameStore.setState({
          rngSeed: seed, summonses: [], pendingSuccession: null,
          family: [...store().family.filter(c => c.role !== 'son'), SON],
        });
        store().setBlockChoice('afternoon', lessonChoice);
        store().endSeason();
        const { skills } = store().family.find(c => c.id === SON.id)!;
        if (total(skills) > total(SON.skills)) n++;
      }
      return n;
    };
    const bare = taken();
    furnish();
    expect(taken()).toBeGreaterThan(bare);
  });

  test('it offers no lesson for a son too young to learn', () => {
    useGameStore.setState({
      family: store().family.map(c => (c.id === SON.id ? { ...c, age: BALANCE.childGrowth.minTrainingAge - 1 } : c)),
    });
    const bare = listBlockOptions(store(), 'afternoon');
    furnish();
    expect(listBlockOptions(store(), 'afternoon')).toEqual(bare);
  });
});

describe('going over the accounts', () => {
  const skills = (rhetoric: number, intrigus: number) => useGameStore.setState({
    family: store().family.map(c => (c.isPlayer ? { ...c, skills: { ...c.skills, rhetoric, intrigus } } : c)),
  });
  const gains = () => listBlockOptions(store(), 'afternoon').find(o => o.choice.option === 'accounts')!.gains;

  test.each([
    [0, 0, 0.1],
    [4, 3, 0.205],
    [10, 10, 0.4],
    [12, 12, 0.4],
  ])('Rhetoric %i and Intrigus %i make the share %f', (rhetoric, intrigus, share) => {
    skills(rhetoric, intrigus);
    const pater = store().family.find(c => c.isPlayer)!;
    expect(accountsShare(pater)).toBeCloseTo(share);
  });

  test('the bonus is a share of income, and never takes from it', () => {
    expect(accountsBonus(200, 0.25)).toBe(50);
    expect(accountsBonus(0, 0.25)).toBe(0);
    expect(accountsBonus(-80, 0.25)).toBe(0);
  });

  test('the plan shows the share and what it is likely to bring', () => {
    skills(4, 3);
    const about = accountsBonus(expectedSeasonAsses(store()), 0.205);
    expect(gains()).toBe(`${MONEY.title} +20.5% of the season's income (about +${about})`);
  });

  test('the season pays the bonus and the summary says how much', () => {
    const season = (plan: boolean) => {
      store().startGame('standard');
      useGameStore.setState({ rngSeed: 1, ownedAssets: [{ definitionId: ASSET.id, currentTier: 1, turnAcquired: 0 }] });
      if (plan) store().setBlockChoice('afternoon', { option: 'accounts' });
      store().endSeason();
      return store().lastSeasonLedger!;
    };
    const idle = season(false);
    const worked = season(true);
    const gained = worked.resourceDeltas.denarii - idle.resourceDeltas.denarii;
    expect(gained).toBeGreaterThan(0);
    expect(worked.blocks[0].outcome).toContain(`${MONEY.title} +${gained} (`);
  });

  test('each letter home pays, out of household and provincial income together', () => {
    const paterId = store().family.find(c => c.isPlayer)!.id;
    useGameStore.setState({
      family: store().family.map(c => (c.id === paterId ? { ...c, skills: { ...c.skills, rhetoric: 10, intrigus: 10 } } : c)),
    });
    const govern = (city: CityState): CityState => ({
      ...city, status: 'incorporated',
      playerGovernor: {
        characterId: paterId, turnsServed: 0, corruptionAccrued: 0,
        policy: { taxation: 'standard' as const, development: 'maintain' as const, security: 'light_patrol' as const },
      },
    });
    const worth = (city: CityState) => estimateProvincialGold([city], store().family);
    const governed = store().cities.map(govern).sort((a, b) => worth(b) - worth(a))[0];
    const household = calcHouseholdIncome(store()).denarii;
    const provinces = estimateProvincialGold([governed], store().family);
    expect(provinces).toBeGreaterThan(0);
    expect(expectedSeasonAsses({ ...store(), cities: [governed] })).toBe(household + provinces);

    const claims = [{ line: 0, share: 0.4 }, { line: 2, share: 0.4 }];
    const lines = ['midday', 'evening', 'evening'].map(block => ({ block: block as BlockId, title: '', outcome: 'x' }));
    const { results, asses } = payAccounts(claims, lines, 100);
    expect(asses).toBe(80);
    expect(results.map(r => r.outcome)).toEqual([
      `${MONEY.title} +40 (40% of the season's income)`, 'x', `${MONEY.title} +40 (40% of the season's income)`,
    ]);
  });
});

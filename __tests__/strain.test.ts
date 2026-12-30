// Ticket 13 — strain: a busy season builds it, rest and empty blocks ease it,
// and a pater who ignores the warning can fall ill or die of it.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { listBlockOptions, strainForecast, strainText } from '../src/engine/dayEngine';
import { rollStrain } from '../src/engine/strainEngine';
import { getIllnessReduction } from '../src/engine/houseEngine';
import { viewCard } from '../src/engine/cardRunner';
import { generateAgenda } from '../src/engine/agendaEngine';
import { BALANCE } from '../src/data/balance';
import type { SeasonPlan } from '../src/models/day';
import type { EventPackage } from '../src/models/eventPackage';

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
const tune = BALANCE.strain as { deathChance: number; illnessChance: number; dangerAt: number };
const { deathChance, illnessChance, dangerAt } = tune;

const IDLE: SeasonPlan = { morning: null, midday: null, afternoon: null, evening: null };
const BUSY: SeasonPlan = { ...IDLE, morning: { option: 'receive-clients' }, afternoon: { option: 'accounts' } };
const RESTFUL: SeasonPlan = { ...IDLE, afternoon: { option: 'rest' } };

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, summonses: [], seasonPlan: IDLE });
});

afterEach(() => Object.assign(tune, { deathChance, illnessChance, dangerAt }));

const setPater = (patch: { strain?: number; illSeasons?: number }) =>
  useGameStore.setState({ family: store().family.map(c => (c.isPlayer ? { ...c, ...patch } : c)) });

const plan = (seasonPlan: SeasonPlan) => useGameStore.setState({ seasonPlan });

/** The card showing and those queued behind it. */
const notices = () => [store().activeEvent, ...store().pendingEvents].map(e => e?.defId);

const agendaItem = () => generateAgenda(store()).find(i => i.id === 'agenda-strain');

const PACKAGE: EventPackage = {
  id: 'pkg-test', trigger: 'season', conditions: [], weight: 1, start: 'a',
  cards: [{
    id: 'a', title: 'A', body: 'A',
    choices: [{ id: 'try', label: 'Try', check: { base: 60, modifiers: [] }, success: {} }],
  }],
} as unknown as EventPackage;

const choice = () => viewCard(PACKAGE, undefined, store())!.choices[0];

describe('strain by block choice', () => {
  test('a busy season builds it, as forecast, and the ledger says so', () => {
    setPater({ strain: 20 });
    plan(BUSY);
    const { perChoice, emptyBlock } = BALANCE.strain;
    const after = 20 + perChoice['receive-clients'] + perChoice.accounts + 2 * emptyBlock;
    expect(strainForecast(store())).toEqual({ before: 20, after });

    store().endSeason();
    expect(pater().strain).toBe(after);
    expect(store().lastSeasonLedger!.strain).toEqual({ before: 20, after });
  });

  test('rest and empty blocks lower it, never below zero', () => {
    setPater({ strain: 40 });
    plan(RESTFUL);
    store().endSeason();
    expect(pater().strain).toBe(40 + BALANCE.strain.perChoice.rest + 3 * BALANCE.strain.emptyBlock);

    setPater({ strain: 1 });
    useGameStore.setState({ summonses: [], seasonPlan: RESTFUL });
    store().endSeason();
    expect(pater().strain).toBe(0);
  });

  test('an answered summons counts, and the habit under it does not', () => {
    setPater({ strain: 20 });
    plan(RESTFUL);
    useGameStore.setState({ summonses: [{ defId: 'guest-friend', block: 'afternoon', declined: false }] });
    expect(strainForecast(store())!.after).toBe(20 + BALANCE.strain.summons + 3 * BALANCE.strain.emptyBlock);
  });

  test('a pater away from home gains and sheds nothing', () => {
    useGameStore.setState({
      family: store().family.map(c =>
        c.isPlayer ? { ...c, strain: 90, captivity: { status: 'imprisoned' as const, demandDenarii: 1, capturedTurn: 1 } } : c),
    });
    Object.assign(tune, { deathChance: 1 });
    expect(strainForecast(store())).toBeNull();
    store().endSeason();
    expect(pater().strain).toBe(90);
  });
});

describe('warning before consequence', () => {
  test('the agenda warns, and turns critical when harm is possible', () => {
    expect(agendaItem()).toBeUndefined();
    setPater({ strain: BALANCE.strain.warnAt + 6 });
    expect(agendaItem()!.severity).toBe('warning');
    setPater({ strain: BALANCE.strain.dangerAt });
    plan(BUSY);
    expect(agendaItem()!.severity).toBe('critical');
  });

  test('a pater not yet warned is not harmed', () => {
    // Even were one busy season enough to reach danger.
    Object.assign(tune, { deathChance: 1, illnessChance: 1, dangerAt: BALANCE.strain.warnAt });
    setPater({ strain: BALANCE.strain.warnAt - 1 });
    plan(BUSY);
    store().endSeason();
    expect(pater().illSeasons ?? 0).toBe(0);
    expect(store().pendingSuccession).toBeNull();
  });

  test('resting back below danger averts harm', () => {
    Object.assign(tune, { deathChance: 1, illnessChance: 1 });
    setPater({ strain: BALANCE.strain.dangerAt + 5 });
    plan(RESTFUL);
    store().endSeason();
    expect(pater().illSeasons ?? 0).toBe(0);
    expect(store().pendingSuccession).toBeNull();
  });
});

describe('consequences', () => {
  test('illness lasts some seasons and passes', () => {
    Object.assign(tune, { deathChance: 0, illnessChance: 1 });
    setPater({ strain: 90 });
    plan(BUSY);
    store().endSeason();
    expect(pater().illSeasons).toBe(BALANCE.strain.illnessSeasons);
    expect(notices()).toContain('evt-strain-illness');

    Object.assign(tune, { illnessChance: 0 });
    useGameStore.setState({ summonses: [], seasonPlan: RESTFUL });
    store().endSeason();
    expect(pater().illSeasons).toBe(BALANCE.strain.illnessSeasons - 1);
  });

  test('death by strain goes through succession', () => {
    Object.assign(tune, { deathChance: 1 });
    const dead = pater().id;
    setPater({ strain: 90 });
    plan(BUSY);
    store().endSeason();
    expect(store().pendingSuccession?.deceasedId).toBe(dead);
    expect(store().family.some(c => c.id === dead)).toBe(false);
    expect(notices()).toContain('evt-succession-death');
  });
});

describe('judgement', () => {
  test('high strain and illness show in the odds', () => {
    expect(choice().odds).toBe(60);
    setPater({ strain: BALANCE.strain.dangerAt, illSeasons: 2 });
    const { strainPenalty, illnessPenalty } = BALANCE.strain;
    expect(choice().odds).toBe(60 - strainPenalty - illnessPenalty);
    expect(choice().factors).toEqual([
      { label: 'Strain', bonus: -strainPenalty },
      { label: 'Illness', bonus: -illnessPenalty },
    ]);
  });
});

test('strain and illness survive a save', async () => {
  setPater({ strain: 33, illSeasons: 2 });
  await saveProvider.save(store());
  const loaded = await saveProvider.load();
  expect(loaded!.family.find(c => c.isPlayer)).toMatchObject({ strain: 33, illSeasons: 2 });
});

describe('a bench and herb beds in the garden', () => {
  const furnish = () => {
    useGameStore.setState({ denarii: 1000 });
    store().buyFurnishing('garden-bench');
  };

  test('a rest block removes more strain, as the choice says', () => {
    setPater({ strain: 60 });
    plan(RESTFUL);
    const bare = strainForecast(store())!.after;
    furnish();
    const { after } = strainForecast(store())!;
    expect(after).toBeLessThan(bare);
    const rest = listBlockOptions(store(), 'afternoon').find(o => o.choice.option === 'rest')!;
    expect(rest.gains).toContain(strainText(BALANCE.strain.perChoice.rest - (bare - after)));

    store().endSeason();
    expect(pater().strain).toBe(after);
  });

  test('an empty block is no different', () => {
    setPater({ strain: 60 });
    const bare = strainForecast(store());
    furnish();
    expect(strainForecast(store())).toEqual(bare);
  });

  test('illness from strain is less likely', () => {
    const rng = () => 0.15;
    const change = { before: 90, after: 90 };
    Object.assign(tune, { deathChance: 0, illnessChance: 0.2 });
    expect(rollStrain(pater(), change, rng).fellIll).toBe(true);
    furnish();
    expect(rollStrain(pater(), change, rng, getIllnessReduction(store().house)).fellIll).toBe(false);
  });

  test('the season end rolls illness with the garden counted', () => {
    // Certain without the garden; the seeded roll falls between the two odds.
    Object.assign(tune, { deathChance: 0, illnessChance: 1 });
    const fellIll = () => {
      let ill = 0;
      for (let seed = 1; seed <= 20; seed++) {
        setPater({ strain: 90, illSeasons: 0 });
        useGameStore.setState({ rngSeed: seed, summonses: [], seasonPlan: BUSY, pendingSuccession: null });
        store().endSeason();
        if (pater().illSeasons) ill++;
      }
      return ill;
    };
    expect(fellIll()).toBe(20);
    furnish();
    expect(fellIll()).toBeLessThan(20);
  });
});

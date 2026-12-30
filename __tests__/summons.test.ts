// Ticket 12 — a summons or a visitor takes over a block of the pater's day.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { dealSummonses, listBlockOptions } from '../src/engine/dayEngine';
import { generateAgenda } from '../src/engine/agendaEngine';
import { SUMMONSES } from '../src/data/summonses';
import { deriveRng } from '../src/utils/seededRng';
import type { SummonsDef } from '../src/models/day';

const store = () => useGameStore.getState();

const SENATE = SUMMONSES.find(d => d.id === 'senate-session')!;
const GUEST = SUMMONSES.find(d => d.id === 'guest-friend')!;

// The Brutii, given a seat so that the Senate can call them.
const seated = () => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, senate: { ...store().senate, status: 'member' } });
};

beforeEach(seated);

const summon = (def: SummonsDef) =>
  useGameStore.setState({ summonses: [{ defId: def.id, block: def.block, declined: false }] });

const blockLines = (block: string) =>
  store().lastSeasonLedger!.blocks.filter(b => b.block === block);

describe('dealing summonses', () => {
  const always = () => 0;

  test('two cannot claim the same block in one season', () => {
    const rival: SummonsDef = { ...SENATE, id: 'rival' };
    const dealt = dealSummonses(store(), always, [SENATE, rival, GUEST]);
    expect(dealt.map(s => s.defId)).toEqual([SENATE.id, GUEST.id]);
  });

  test('none is dealt to a pater away from home', () => {
    useGameStore.setState({
      family: store().family.map(c =>
        c.isPlayer ? { ...c, captivity: { status: 'imprisoned', demandDenarii: 1, capturedTurn: 1 } } : c),
    });
    expect(dealSummonses(store(), always)).toEqual([]);
  });

  test('a house outside the Senate is not called to it', () => {
    store().startGame('standard');
    expect(dealSummonses(store(), always).map(s => s.defId)).toEqual([GUEST.id]);
  });

  test('a season end deals them for the season to come, from the seed', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      store().startGame('sergii');
      // Past the opening debate, which the start stands for them.
      useGameStore.setState({ rngSeed: seed, summonses: [] });
      store().endSeason();
      const expected = dealSummonses(store(), deriveRng(seed, store().turnNumber, 'summons'));
      expect(store().summonses).toEqual(expected);
      expected.forEach(s => seen.add(s.defId));
    }
    expect([...seen].sort()).toEqual([GUEST.id, SENATE.id].sort());
  });
});

describe('a forced block', () => {
  test('cannot be given another choice', () => {
    summon(GUEST);
    store().setBlockChoice('afternoon', { option: 'accounts' });
    expect(store().seasonPlan.afternoon).toBeNull();
  });

  test('replaces the habit for one season, and the habit returns', () => {
    store().setBlockChoice('afternoon', { option: 'accounts' });
    summon(GUEST);
    store().endSeason();
    expect(blockLines('afternoon')).toEqual([
      { block: 'afternoon', title: GUEST.title, outcome: GUEST.attended },
    ]);
    expect(store().seasonPlan.afternoon).toEqual({ option: 'accounts' });
    expect(store().lastSeasonPlan.afternoon).toEqual({ option: 'accounts' });
  });

  test('a visitor who cannot be refused cannot be declined', () => {
    summon(GUEST);
    store().setSummonsDeclined('afternoon', true);
    expect(store().summonses[0].declined).toBe(false);
  });
});

describe('a refusable summons', () => {
  const cost = SENATE.refusal!.dignitas;

  test('is on the agenda with what refusing costs', () => {
    summon(SENATE);
    const item = generateAgenda(store()).find(i => i.id === 'agenda-summons-midday')!;
    expect(item.detail).toContain(`Dignitas −${cost}`);
  });

  test('staying away costs what it said and frees the block', () => {
    useGameStore.setState({ lifetimeDignitas: 50 });
    summon(SENATE);
    store().endSeason();
    const attending = store().lastSeasonLedger!.resourceDeltas.lifetimeDignitas;

    seated();
    useGameStore.setState({ lifetimeDignitas: 50 });
    summon(SENATE);
    store().setSummonsDeclined('midday', true);
    store().endSeason();

    expect(store().lastSeasonLedger!.resourceDeltas.lifetimeDignitas - attending).toBe(-cost);
    expect(blockLines('midday')).toEqual([
      { block: 'midday', title: SENATE.title, outcome: `You stayed away: Dignitas −${cost}` },
    ]);
  });

  test('once declined, the agenda says so without warning', () => {
    summon(SENATE);
    store().setSummonsDeclined('midday', true);
    const item = generateAgenda(store()).find(i => i.id === 'agenda-summons-midday')!;
    expect(item.severity).toBe('info');
    expect(item.detail).toContain('You mean to stay away');
  });

  test('the summary reports only the standing there was to lose', () => {
    useGameStore.setState({ lifetimeDignitas: 1 });
    summon(SENATE);
    store().setSummonsDeclined('midday', true);
    store().endSeason();
    expect(blockLines('midday')[0].outcome).toBe('You stayed away: Dignitas −1');
  });

  test('once declined, the block can be spent as usual', () => {
    const def: SummonsDef = { ...GUEST, refusal: { dignitas: 1 } };
    const original = [...SUMMONSES];
    SUMMONSES.splice(SUMMONSES.indexOf(GUEST), 1, def);
    try {
      summon(def);
      store().setSummonsDeclined('afternoon', true);
      store().setBlockChoice('afternoon', { option: 'accounts' });
      store().endSeason();
      expect(blockLines('afternoon').map(b => b.title)).toEqual([def.title, 'Go over the accounts']);
    } finally {
      SUMMONSES.splice(0, SUMMONSES.length, ...original);
    }
  });

  test('leaves the block options as they were', () => {
    const before = listBlockOptions(store(), 'midday');
    summon(SENATE);
    expect(listBlockOptions(store(), 'midday')).toEqual(before);
  });
});

test('summonses survive save and reload', async () => {
  summon(SENATE);
  store().setSummonsDeclined('midday', true);
  await saveProvider.save(store());
  expect((await saveProvider.load())!.summonses).toEqual(store().summonses);
});

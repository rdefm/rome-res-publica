// Characters ticket 08 — long heavy strain leads to drink, with a warning first.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { behaviourWarnings } from '../src/engine/behaviourEngine';
import { findPerson, traitIds } from '../src/engine/traitEngine';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();
const { dangerAt } = BALANCE.strain;
const { warnAt, gainAt } = BALANCE.behaviour.drink;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, summonses: [], seasonPlan: { morning: null, midday: null, afternoon: null, evening: null } });
});

const person = (id: string) => findPerson(store(), id)!;

const patch = (id: string, change: object) => useGameStore.setState({
  family: store().family.map(c => (c.id === id ? { ...c, ...change } : c)),
  clans: store().clans.map(clan => ({ ...clan, leaders: clan.leaders.map(l => (l.id === id ? { ...l, ...change } : l)) })),
});

/** Ends a season with him at this strain, well clear of what easing takes off. */
const season = (id: string, strain: number) => {
  patch(id, { strain });
  useGameStore.setState({ summonses: [] });
  store().endSeason();
};
const heavy = (id: string, seasons = 1) => { for (let i = 0; i < seasons; i++) season(id, 100); };
const calm = (id: string) => season(id, 0);

const report = () => store().lastSeasonLedger!.traits ?? [];
const drinks = (id: string) => traitIds(person(id)).includes('heavy_drinker');

const SUBJECTS: [string, () => string][] = [
  ['a relative', () => store().family.find(c => !c.isPlayer && c.age >= BALANCE.behaviour.adultAge)!.id],
  ['the pater', () => store().family.find(c => c.isPlayer)!.id],
  ['a clan leader', () => store().clans[0].leaders[0].id],
];

describe.each(SUBJECTS)('long strain on %s', (_, pick) => {
  let id: string;
  beforeEach(() => {
    id = pick();
    patch(id, { traits: [] });
  });

  test('warns first, in the report and the view, then gives Heavy Drinker with its cause', () => {
    heavy(id, warnAt - 1);
    expect(behaviourWarnings(person(id))).toEqual([]);
    heavy(id);
    const name = person(id).name;
    expect(report().some(l => l.includes(name) && l.includes('Heavy Drinker') && l.includes('strain'))).toBe(true);
    expect(behaviourWarnings(person(id))).toHaveLength(1);
    expect(drinks(id)).toBe(false);

    heavy(id, gainAt - warnAt);
    expect(drinks(id)).toBe(true);
    expect(report()).toContain(`${name} gains the trait Heavy Drinker (long heavy strain).`);
    expect(behaviourWarnings(person(id))).toEqual([]);
  });

  test('lowering strain after the warning prevents it', () => {
    heavy(id, warnAt);
    calm(id);
    expect(behaviourWarnings(person(id))).toEqual([]);
    heavy(id, gainAt - warnAt);
    expect(drinks(id)).toBe(false);
  });
});

test('a child does not take to drink', () => {
  const id = SUBJECTS[0][1]();
  patch(id, { traits: [], age: BALANCE.behaviour.adultAge - 2 });
  heavy(id, gainAt);
  expect(drinks(id)).toBe(false);
  expect(behaviourWarnings(person(id))).toEqual([]);
});

test('strain under the heavy mark never counts', () => {
  const id = SUBJECTS[0][1]();
  patch(id, { traits: [] });
  for (let i = 0; i < gainAt; i++) season(id, dangerAt - 1);
  expect(behaviourWarnings(person(id))).toEqual([]);
});

test('no warning for one who has since taken to drink another way', () => {
  expect(behaviourWarnings({ behaviour: { drink: warnAt }, traits: [{ id: 'heavy_drinker', source: 'event' }] })).toEqual([]);
});

test('the counter survives a save and reload', async () => {
  const [kin, pater, leader] = SUBJECTS.map(([, pick]) => pick());
  patch(kin, { behaviour: { drink: warnAt } });
  patch(pater, { behaviour: { drink: 1 } });
  patch(leader, { behaviour: { drink: warnAt + 1 } });
  await saveProvider.save(store());
  store().startGame('standard');
  store().loadGame((await saveProvider.load())!);
  expect(person(kin).behaviour).toEqual({ drink: warnAt });
  expect(person(pater).behaviour).toEqual({ drink: 1 });
  expect(person(leader).behaviour).toEqual({ drink: warnAt + 1 });
});

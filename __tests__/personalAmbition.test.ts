// Characters ticket 10 — what relatives and leaders want, and learning it.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { PERSONAL_AMBITIONS, LEADER_AMBITION_BY_BIAS } from '../src/data/personalAmbitions';
import { ambitionShown, passAmbitions, revealChance } from '../src/engine/personalAmbitionEngine';
import { changeLoyalty } from '../src/engine/loyaltyEngine';
import { guestList } from '../src/engine/dinnerEngine';
import { BALANCE } from '../src/data/balance';
import type { AmbitionKnowledge } from '../src/models/ambition';

const store = () => useGameStore.getState();
const son = () => store().family.find(c => c.id === 'npc-son')!;
const leaders = () => store().clans.flatMap(c => c.leaders);
const never = () => 0.999;
const always = () => 0;
const learnedTo = (knowledge: AmbitionKnowledge) => ({ ...son(), personalAmbition: { id: 'own-power', knowledge } });

beforeEach(() => { store().startGame('standard'); });

describe('who has one', () => {
  test('every adult relative and leader, and neither the pater nor a child', () => {
    for (const person of store().family) {
      const expected = !person.isPlayer && person.age >= BALANCE.behaviour.adultAge;
      expect(!!person.personalAmbition).toBe(expected);
    }
    for (const leader of leaders()) expect(leader.personalAmbition?.knowledge).toBe('unknown');
  });

  test('every id held or defaulted to is defined', () => {
    const known = new Set(PERSONAL_AMBITIONS.map(a => a.id));
    for (const p of [...store().family, ...leaders()]) {
      if (p.personalAmbition) expect(known).toContain(p.personalAmbition.id);
    }
    for (const id of Object.values(LEADER_AMBITION_BY_BIAS)) expect(known).toContain(id);
  });

  test('a child gains one on coming of age, unknown', () => {
    const family = store().family.map(c =>
      (c.id === 'npc-daughter' ? { ...c, age: BALANCE.behaviour.adultAge } : c));
    const next = passAmbitions(family, store().clans, never, store().rngSeed);
    expect(next.family.find(c => c.id === 'npc-daughter')!.personalAmbition?.knowledge).toBe('unknown');
  });
});

describe('the same run', () => {
  test('a newcomer gets the same one at a season’s end as on loading', async () => {
    const family = [...store().family, { ...son(), id: 'newcomer', personalAmbition: undefined }];
    const passed = passAmbitions(family, store().clans, never, store().rngSeed);
    useGameStore.setState({ family });
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(store().family.find(c => c.id === 'newcomer')!.personalAmbition)
      .toEqual(passed.family.find(c => c.id === 'newcomer')!.personalAmbition);
  });

  test('a child born in play has none until eighteen', () => {
    const child = { ...son(), id: 'child', age: 17, personalAmbition: undefined, parentIds: ['pc-1', 'npc-wife'] as [string, string] };
    const next = passAmbitions([...store().family, child], store().clans, never, store().rngSeed);
    expect(next.family.find(c => c.id === 'child')!.personalAmbition).toBeUndefined();
  });
});

describe('learning it', () => {
  const step = (rng: () => number) => {
    const next = passAmbitions(store().family, store().clans, rng, store().rngSeed);
    useGameStore.setState({ family: next.family, clans: next.clans });
    return next.notices;
  };

  test('goes unknown, hinted, known, and says so', () => {
    expect(ambitionShown(son())).toEqual({ knowledge: 'unknown', text: null });
    expect(step(always).join(' ')).toContain(son().name);
    expect(son().personalAmbition!.knowledge).toBe('hinted');
    expect(ambitionShown(son()).text).not.toContain('Wants');
    step(always);
    expect(ambitionShown(son()).knowledge).toBe('known');
    expect(ambitionShown(son()).text).toContain('Wants');
    expect(step(always).join(' ')).not.toContain(son().name);
  });

  test('closeness and Intrigus each raise the chance, and relatives are easier', () => {
    expect(revealChance({ of: 'relative', value: 100 }, 0)).toBeGreaterThan(0);
    expect(revealChance({ of: 'leader', value: 60 }, 0)).toBeGreaterThan(0);
    expect(revealChance({ of: 'relative', value: 0 }, 5)).toBeGreaterThan(0);
    expect(revealChance({ of: 'leader', value: -50 }, 0)).toBe(0);
    expect(revealChance({ of: 'relative', value: 80 }, 4))
      .toBeGreaterThan(revealChance({ of: 'leader', value: 80 }, 4));
  });

  test('falling to Defiant takes a relative back one step, once', () => {
    const justAbove = { ...learnedTo('known'), loyalty: BALANCE.loyalty.waveringAt };
    const fallen = changeLoyalty(justAbove, -1, 'test', 1);
    expect(fallen.personalAmbition!.knowledge).toBe('hinted');
    expect(changeLoyalty(fallen, -40, 'test', 1).personalAmbition!.knowledge).toBe('hinted');
  });

  test('a dinner guest shows nothing until it is learned', () => {
    expect(guestList(store()).every(g => g.ambition === null)).toBe(true);
  });
});

describe('saves', () => {
  test('what was learned survives a save and reload', async () => {
    useGameStore.setState({ family: store().family.map(c => (c.id === 'npc-son' ? learnedTo('hinted') : c)) });
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(son().personalAmbition).toEqual({ id: 'own-power', knowledge: 'hinted' });
  });

  test('an older save loads with every ambition unknown', async () => {
    const old = {
      ...store(),
      family: store().family.map(({ personalAmbition, ...c }) => ({
        ...c, ambition: c.id === 'npc-wife' ? { type: 'personal_power', priority: 1 } : null, ambitionIds: [],
      })),
      clans: store().clans.map(clan => ({
        ...clan,
        leaders: clan.leaders.map(({ personalAmbition, ...l }) => ({
          ...l, want: l.id === 'claudius-pulcher' ? 'your house answering to him' : undefined,
        })),
      })),
    };
    await saveProvider.save(old as unknown as ReturnType<typeof store>);
    store().loadGame((await saveProvider.load())!);
    const wife = store().family.find(c => c.id === 'npc-wife')!;
    expect(wife.personalAmbition).toEqual({ id: 'own-power', knowledge: 'unknown' });
    expect(wife).not.toHaveProperty('ambition');
    expect(leaders().find(l => l.id === 'claudius-pulcher')!.personalAmbition!.id).toBe('house-answering');
    for (const l of leaders()) expect(l.personalAmbition!.knowledge).toBe('unknown');
  });
});

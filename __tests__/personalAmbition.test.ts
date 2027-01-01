// Characters ticket 10 — what relatives and leaders want, and learning it.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { PERSONAL_AMBITIONS, LEADER_AMBITION_BY_BIAS } from '../src/data/personalAmbitions';
import { ambitionShown, passAmbitions, revealAdvice, revealChance, studyChance } from '../src/engine/personalAmbitionEngine';
import { findOption, listBlockOptions, resolveSeasonPlan } from '../src/engine/dayEngine';
import { applyEffectString } from '../src/engine/resourceEngine';
import { describeEffects } from '../src/engine/actionImpactText';
import { EMPTY_SEASON_PLAN } from '../src/data/dayBlocks';
import { changeLoyalty } from '../src/engine/loyaltyEngine';
import { effectiveSkill } from '../src/engine/skillEngine';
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

describe('spending a block finding out', () => {
  const study = (targetId: string) => ({ option: 'study-ambition' as const, targetId });
  const plan = (targetId: string, ...blocks: ('morning' | 'midday' | 'afternoon')[]) => useGameStore.setState({
    summonses: [],
    seasonPlan: { ...EMPTY_SEASON_PLAN, ...Object.fromEntries(blocks.map(b => [b, study(targetId)])) },
  });
  const pater = () => store().family.find(c => c.isPlayer)!;
  const chance = () => studyChance({ of: 'relative', value: son().loyalty }, effectiveSkill(pater(), 'intrigus'));

  test('offered morning, midday and afternoon for a relative or a leader, with the rule’s chance', () => {
    for (const block of ['morning', 'midday', 'afternoon'] as const) {
      expect(findOption(store(), block, study('npc-son'))!.gains).toContain(`${Math.round(chance() * 100)}%`);
      expect(findOption(store(), block, study(leaders()[0].id))).not.toBeNull();
    }
    expect(findOption(store(), 'evening', study('npc-son'))).toBeNull();
    expect(findOption(store(), 'morning', study(pater().id))).toBeNull();
  });

  test('success moves one step and the season’s results say what was learned', () => {
    plan('npc-son', 'morning');
    const spent = resolveSeasonPlan(store(), always);
    expect(spent.state.family.find(c => c.id === 'npc-son')!.personalAmbition!.knowledge).toBe('hinted');
    expect(spent.results[0].outcome).toContain(son().name);
  });

  test('failure moves nothing, and a roll just under the chance succeeds', () => {
    plan('npc-son', 'morning');
    const missed = resolveSeasonPlan(store(), () => chance());
    expect(missed.state.family.find(c => c.id === 'npc-son')!.personalAmbition!.knowledge).toBe('unknown');
    expect(missed.results[0].outcome).toContain('nothing new');
    const hit = resolveSeasonPlan(store(), () => chance() - 0.001);
    expect(hit.state.family.find(c => c.id === 'npc-son')!.personalAmbition!.knowledge).toBe('hinted');
  });

  test('a leader can be read, twice in a season, and is then no longer offered', () => {
    const id = leaders()[0].id;
    plan(id, 'morning', 'midday', 'afternoon');
    const spent = resolveSeasonPlan(store(), always);
    useGameStore.setState({ clans: spent.state.clans });
    expect(leaders()[0].personalAmbition!.knowledge).toBe('known');
    expect(spent.results[2].outcome).toContain('nothing more');
    expect(listBlockOptions(store(), 'morning').some(o => o.choice.targetId === id)).toBe(false);
  });

  test('the character view points to it', () => {
    expect(revealAdvice({ of: 'relative', value: 60 })).toContain('spend a block');
    expect(revealAdvice({ of: 'relative', value: 60 }, false)).not.toContain('spend a block');
  });

  test('an event outcome moves knowledge without giving the ambition away', () => {
    const before = son().personalAmbition!;
    const lines = describeEffects('ambition:npc-son:1', store());
    expect(lines).toEqual([`You learn more of what ${son().name} wants`]);
    const patch = applyEffectString('ambition:npc-son:1', store(), { rng: always });
    expect(patch.family!.find(c => c.id === 'npc-son')!.personalAmbition).toEqual({ ...before, knowledge: 'hinted' });
    expect(patch.pendingAmbitionReports!.join()).toContain(son().name);
    expect(patch.pendingTraitReports).toBeUndefined();
    expect(describeEffects('ambition:npc-son:-1', store())).toEqual([]);
  });
});

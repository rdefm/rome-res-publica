// Characters ticket 12 — helping and blocking an ambition, and replacing one.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { passAmbitions } from '../src/engine/personalAmbitionEngine';
import { actedFor } from '../src/engine/ambitionActEngine';
import { tickCommands } from '../src/engine/commandEngine';
import { grantOffice } from '../src/engine/officeTerms';
import { applySuccession } from '../src/engine/inheritanceEngine';
import { BALANCE } from '../src/data/balance';
import type { AmbitionKnowledge } from '../src/models/ambition';
import type { Character } from '../src/models/character';

const store = () => useGameStore.getState();
const son = () => store().family.find(c => c.id === 'npc-son')!;
const never = () => 0.999;
const { ambitionHelped, ambitionHurt, office } = BALANCE.loyalty;

const wanting = (id: string, knowledge: AmbitionKnowledge = 'unknown', loyalty = 60): Character =>
  ({ ...son(), loyalty, loyaltyCauses: [], personalAmbition: { id, knowledge } });
const give = (person: Character) =>
  useGameStore.setState({ family: store().family.map(c => (c.id === person.id ? person : c)) });

beforeEach(() => { store().startGame('standard'); });

describe('helping and blocking', () => {
  test('an office raises one who wants power, and its cause does not name the want', () => {
    give(wanting('own-power'));
    const family = grantOffice(store().family, 'npc-son', 'quaestor', 4, 1);
    const after = family.find(c => c.id === 'npc-son')!;
    expect(after.loyalty).toBe(60 + office + ambitionHelped);
    const text = after.loyaltyCauses!.map(c => c.text).join(' ');
    expect(text).toContain('Welcomed the office');
    expect(text).not.toMatch(/power|own right/);
    for (const other of family.filter(c => c.id !== 'npc-son')) {
      expect(other).toEqual(store().family.find(c => c.id === other.id));
    }
  });

  test('service hurts one who wants the house kept safe', () => {
    give(wanting('safe-house'));
    const after = actedFor(store().family, 'npc-son', 'service', 1).find(c => c.id === 'npc-son')!;
    expect(after.loyalty).toBe(60 + ambitionHurt);
  });

  test('an act the ambition does not touch moves nothing', () => {
    give(wanting('honour'));
    expect(actedFor(store().family, 'npc-son', 'intrigue', 1)).toEqual(store().family);
  });

  test('a consul’s army counts', () => {
    give(wanting('safe-house'));
    const family = store().family.map(c => (c.id === 'npc-son' ? { ...c, officeId: 'consul' as const } : c));
    const { state } = tickCommands({
      ...store(), family, commands: [],
      wars: [{ id: 'w', enemyId: 'carthage', active: true } as never],
    }, () => 0.5);
    expect(state.family.find(c => c.id === 'npc-son')!.loyalty).toBe(60 + ambitionHurt);
  });

  test('training through the store counts', () => {
    give(wanting('own-power'));
    useGameStore.setState({ fides: 500 });
    store().trainCharacter('npc-son', 'rhetoric');
    expect(son().loyalty).toBe(60 + ambitionHelped);
  });

  test('sending to the ranks counts', () => {
    give({ ...wanting('safe-house'), age: 20, warService: [] });
    useGameStore.setState({ wars: [{ id: 'w', enemyId: 'carthage', active: true } as never] });
    store().serveInRanks('npc-son');
    expect(son().loyalty).toBe(60 + ambitionHurt);
  });

  test('an heir passed over who wants power loses more', () => {
    give(wanting('own-power'));
    const other = { ...son(), id: 'second', age: 20, personalAmbition: null };
    const state = {
      ...store(), family: [...store().family.filter(c => !c.isPlayer), other],
      pendingSuccession: { eligibleHeirIds: ['npc-son', 'second'] } as never,
    };
    const patch = applySuccession(state, 'second', true);
    expect(patch.family!.find(c => c.id === 'npc-son')!.loyalty)
      .toBe(60 + BALANCE.succession.passedOverHeirLoyalty + ambitionHurt);
  });
});

describe('done with and replaced', () => {
  const pass = (turnNumber: number, patch: Partial<ReturnType<typeof store>> = {}) => {
    const s = { ...store(), ...patch, turnNumber };
    const next = passAmbitions(s.family, s.clans, never, s.rngSeed, s);
    useGameStore.setState({ family: next.family, clans: next.clans });
    return next.notices;
  };
  const gap = BALANCE.ambitions.replaceAfter;

  test('a fulfilled one is said only if known, and a new unknown one follows in time', () => {
    // Grown, so that a new one can follow.
    give({ ...wanting('own-power', 'known'), age: 18 });
    const family = store().family.map(c => (c.id === 'npc-son' ? { ...c, officeId: 'consul' } : c));
    expect(pass(5, { family }).join(' ')).toContain(son().name);
    expect(son().personalAmbition).toBeNull();
    pass(5 + gap - 1);
    expect(son().personalAmbition).toBeNull();
    pass(5 + gap);
    expect(son().personalAmbition).toMatchObject({ knowledge: 'unknown' });
    expect(son().personalAmbition!.id).not.toBe('own-power');
    expect(son().loyalty).toBe(60);
  });

  test('an unknown one ends without a word', () => {
    give({ ...wanting('own-power'), age: 60 });
    expect(pass(5).join(' ')).not.toContain(son().name);
    expect(son().personalAmbition).toBeNull();
  });

  test('a death in the house ends the wish to keep it safe', () => {
    give(wanting('safe-house'));
    pass(1);
    expect(son().personalAmbition).not.toBeNull();
    pass(2, { family: store().family.filter(c => c.id !== 'npc-daughter') });
    expect(son().personalAmbition).toBeNull();
  });

  test('one that nothing undid for long enough is fulfilled', () => {
    give(wanting('safe-house'));
    pass(1);
    pass(12);
    expect(son().personalAmbition).not.toBeNull();
    pass(13);
    expect(son().personalAmbition).toBeNull();
  });

  test('a lost war ends the wish for open sea lanes, and a leader gets another', () => {
    const id = store().clans[0].leaders[0].id;
    const leader = () => store().clans.flatMap(c => c.leaders).find(l => l.id === id)!;
    useGameStore.setState({ clans: store().clans.map(c => ({
      ...c, leaders: c.leaders.map(l => (l.id === id
        ? { ...l, personalAmbition: { id: 'open-sea-lanes', knowledge: 'unknown' as const } } : l)),
    })) });
    pass(1, { wars: [{ id: 'w', active: true } as never] });
    pass(2, { wars: [{ id: 'w', active: false, terminalOutcome: 'humbled' } as never] });
    expect(leader().personalAmbition).toBeNull();
    pass(2 + gap);
    expect(leader().personalAmbition).toMatchObject({ knowledge: 'unknown' });
  });

  test('with nothing else open, the lapsed one comes back', () => {
    const wife = () => store().family.find(c => c.id === 'npc-wife')!;
    give({ ...wife(), personalAmbition: null, ambitionLapsed: { id: 'safe-house', turn: 1 } });
    pass(1 + gap, { lifetimeDignitas: 500 });
    expect(wife().personalAmbition!.id).toBe('safe-house');
  });

  test('a new game watches the house from the start', () => {
    expect(son().personalAmbition!.kin).toContain('npc-daughter');
  });

  test('a patrician consul is no new man', () => {
    const id = store().clans[0].leaders[0].id;
    const leader = () => store().clans.flatMap(c => c.leaders).find(l => l.id === id)!;
    const family = store().family.map(c => (c.id === 'npc-son' ? { ...c, officeId: 'consul' as const } : c));
    pass(1, { family, familyRank: 'patrician' });
    expect(leader().personalAmbition).not.toBeNull();
    pass(2, { family, familyRank: 'plebeian' });
    expect(leader().personalAmbition).toBeNull();
  });

  test('the gap and what is being watched survive a save', async () => {
    give(wanting('own-power'));
    pass(1);
    const held = son().personalAmbition;
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(son().personalAmbition).toEqual(held);

    give({ ...son(), personalAmbition: null, ambitionLapsed: { id: 'own-power', turn: 1 } });
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(son().personalAmbition).toBeNull();
    expect(son().ambitionLapsed).toEqual({ id: 'own-power', turn: 1 });
  });
});

// Estranged relatives and winning them back (characters ticket 16).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { EVENT_PACKAGES } from '../src/data/packages';
import { castFor } from '../src/engine/castEngine';
import { loyaltyStage } from '../src/engine/loyaltyEngine';
import { SaveSchema } from '../src/state/saveLoad';
import type { Character } from '../src/models/character';

const state = () => useGameStore.getState();
const son = () => state().family.find(c => c.role === 'son')!;
const change = (id: string, patch: Partial<Character>) => useGameStore.setState({
  family: state().family.map(c => (c.id === id ? { ...c, ...patch } : c)),
});

/** A new game where only the eldest son is of age to be cast, at `loyalty`. */
function fresh(loyalty: number, patch: Partial<Character> = {}) {
  state().startGame('standard');
  const target = son().id;
  useGameStore.setState({
    family: state().family.map(c => (c.isPlayer ? c
      : c.id === target ? { ...c, age: 20, loyalty, ...patch } : { ...c, age: 5 })),
    denarii: 500,
    rngSeed: 1,
  });
  return target;
}

function raise(defId: string) {
  const cast = castFor(defId, state(), () => 0);
  expect(cast).toBeTruthy();
  useGameStore.setState({
    activeEvent: { defId, cast: cast!, firedAtTurn: state().turnNumber, targetCharacterId: 'pc-1' },
    pendingEvents: [],
  });
}

const TROUBLE = ['evt-loy-scandal', 'evt-loy-leak', 'evt-loy-break'];
const BUILDING = ['evt-loy-quarrel', 'evt-loy-portion', 'evt-loy-levee', 'evt-loy-misgiving'];

test.each(TROUBLE)('%s happens to an Estranged relative and not to a Loyal one', defId => {
  fresh(5);
  expect(castFor(defId, state(), () => 0)?.kin.id).toBe(son().id);
  change(son().id, { loyalty: 100 });
  expect(castFor(defId, state(), () => 0)).toBeNull();
});

test.each(BUILDING)('%s can happen at any stage and can gain, lose or hold loyalty', defId => {
  for (const loyalty of [100, 5]) {
    fresh(loyalty);
    expect(castFor(defId, state(), () => 0)).toBeTruthy();
  }
  const amounts = EVENT_PACKAGES.find(p => p.id === defId)!.cards[0].choices
    .filter(c => !c.shownIf)
    .map(c => Number(/loyalty:\{kin\}:([+-]\d+)/.exec(c.success.effects ?? '')?.[1] ?? 0));
  expect(amounts.some(n => n > 0)).toBe(true);
  expect(amounts.some(n => n < 0)).toBe(true);
  expect(amounts).toContain(0);
});

test.each(['aggressive', 'content', 'ambitious', 'cautious'])('%s opens a choice somewhere', id => {
  const opened = EVENT_PACKAGES.flatMap(p => p.cards).flatMap(c => c.choices)
    .filter(c => c.shownIf?.some(x => x.type === 'trait' && x.id === id));
  expect(opened.length).toBeGreaterThan(0);
});

test('answering a break can keep them, and an Estranged one comes back to Loyal', () => {
  const id = fresh(15);
  raise('evt-loy-break');
  state().resolveEvent('income');
  expect(son().id).toBe(id);
  for (const choice of ['stand', 'grant', 'back', 'heed']) {
    const defId = { stand: 'evt-loy-levee', grant: 'evt-loy-portion', back: 'evt-loy-quarrel', heed: 'evt-loy-misgiving' }[choice]!;
    raise(defId);
    state().resolveEvent(choice);
  }
  expect(loyaltyStage(son().loyalty)).toBe('loyal');
});

test('a break leaves no heir, post or candidacy behind, and the save still loads', () => {
  const id = fresh(5);
  const [city] = state().cities;
  const kin = { source: 'family' as const, id, name: son().name };
  useGameStore.setState({
    cities: state().cities.map(c => (c.id === city.id
      ? { ...c, playerGovernor: { characterId: id, policy: { taxation: 'standard', security: 'standard_garrison', development: 'maintain' }, corruptionAccrued: 0, turnsServed: 0 } }
      : c)),
    armies: state().armies.map((a, i) => (i === 0 ? { ...a, commanderId: id } : a)),
    tribuneCandidateId: id,
    campaigning: 'quaestor',
    campaigningCharacterId: id,
    selectedCharacterId: id,
  });
  const others = state().family.length - 1;
  raise('evt-loy-break');
  useGameStore.setState({
    pendingEvents: [{ defId: 'evt-loy-scandal', cast: { kin }, firedAtTurn: 1, targetCharacterId: 'pc-1' }],
  });
  state().resolveEvent('go');
  // A card already waiting about them does not arrive.
  expect(state().activeEvent).toBeNull();

  expect(state().family).toHaveLength(others);
  expect(state().family.some(c => c.id === id)).toBe(false);
  expect(state().cities[0].playerGovernor).toBeNull();
  expect(state().armies.some(a => a.commanderId === id)).toBe(false);
  expect(state()).toMatchObject({ tribuneCandidateId: null, campaigning: null, campaigningCharacterId: null });
  expect(state().selectedCharacterId).not.toBe(id);
  expect(SaveSchema.safeParse(JSON.parse(JSON.stringify(state()))).success).toBe(true);
});

// v2 ticket 08 — the notices and other weight-zero cards as packages.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { getEventDef, getEventPackage } from '../src/engine/eventEngine';
import { processSeason } from '../src/engine/turnSequencer';
import { EVENT_PACKAGES } from '../src/data/packages';

const store = () => useGameStore.getState();

beforeEach(() => { store().startGame('standard'); });

test('a crisis card still arrives when its tracks are high', () => {
  const { crisis } = store();
  useGameStore.setState({ crisis: {
    ...crisis,
    constitution: { ...crisis.constitution, level: 90 },
    war: { ...crisis.war, level: 90 },
  } });
  const next = processSeason(store()).nextState;
  expect(next.pendingEvents.map(e => e.defId)).toContain('evt-senate-cannot-act');
});

test('the aftermath is a card of the tribune\'s move', () => {
  const moment = { defId: 'evt-gracchan-moment', firedAtTurn: 1, targetCharacterId: 'pc-1' };
  useGameStore.setState({ activeEvent: moment });
  store().resolveEvent('oppose');
  expect(store().activeEvent).toMatchObject({ defId: 'evt-gracchan-moment', cardId: 'aftermath' });
});

test('a save holding the old aftermath event opens on its card', () => {
  const old = { defId: 'evt-gracchan-aftermath', firedAtTurn: 1, targetCharacterId: 'pc-1' };
  store().loadGame({ ...store(), activeEvent: old, pendingEvents: [] });
  expect(store().activeEvent).toEqual({ ...old, defId: 'evt-gracchan-moment', cardId: 'aftermath' });
});

test('the harvest loan still leads to its repayment card', () => {
  useGameStore.setState({ activeEvent: { defId: 'evt-spring-planting', firedAtTurn: 1, targetCharacterId: 'pc-1' } });
  store().resolveEvent('lend');
  expect(store().activeEvent).toMatchObject({ defId: 'evt-spring-planting', cardId: 'repayment' });
});

test('a save holding the old repayment event opens on its card', () => {
  const old = { defId: 'evt-autumn-repayment', firedAtTurn: 1, targetCharacterId: 'pc-1' };
  store().loadGame({ ...store(), activeEvent: old, pendingEvents: [old] });
  const now = { ...old, defId: 'evt-spring-planting', cardId: 'repayment' };
  expect(store().activeEvent).toEqual(now);
  expect(store().pendingEvents).toEqual([now]);
  expect(EVENT_PACKAGES.find(p => p.id === 'evt-autumn-repayment')).toBeUndefined();
});

// v2 revisions 09: the season draw's older events as packages, with the same
// ids, conditions, weights, checks and effects as the definitions they replaced.
// The tutor event has changed since: household staff ticket 13 made it hire him.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { EVENT_PACKAGES } from '../src/data/packages';
import { useGameStore } from '../src/state/gameStore';
import { SaveSchema } from '../src/state/saveLoad';
import BEFORE from './fixtures/random-events-before.json';

/** choice: needs client | check | success effects | failure effects | next event */
const now = (id: string) => {
  const pkg = EVENT_PACKAGES.find(p => p.id === id)!;
  return {
    conditions: pkg.conditions,
    weight: pkg.weight,
    ...(pkg.seasons ? { seasons: pkg.seasons } : {}),
    choices: Object.fromEntries(pkg.cards[0].choices.map(c => {
      const client = c.requires?.[0].condition;
      const check = c.check && 'atLeast' in c.check ? `${c.check.skill} ${c.check.atLeast}` : '';
      // The harvest loan's repayment was an event of its own; now it is a card.
      const next = c.success.next === 'repayment' ? 'evt-autumn-repayment' : '';
      return [c.id, [
        client?.type === 'hasClient' ? client.clientType : '',
        check, c.success.effects ?? '', c.failure?.effects ?? '', next,
      ].join('|')];
    })),
  };
};

test.each(Object.entries(BEFORE))('%s is as it was', (id, before) => {
  expect(EVENT_PACKAGES.find(p => p.id === id)!.trigger).toBe('season');
  expect(now(id)).toEqual(before);
});

test('the season draw holds them in their old order', () => {
  const ids = Object.keys(BEFORE);
  expect(EVENT_PACKAGES.slice(0, ids.length).map(p => p.id)).toEqual(ids);
});

test('a save holding events in the old shape loads, and they resolve', () => {
  const store = () => useGameStore.getState();
  store().startGame('standard');
  const old = (defId: string) => ({ defId, firedAtTurn: 1, targetCharacterId: 'pc-1' });
  const save = JSON.parse(JSON.stringify({
    ...store(),
    activeEvent: old('evt-spring-lustration'),
    pendingEvents: [{ ...old('evt-client-muscle-offer'), clientName: 'Varro' }, old('evt-autumn-repayment')],
  }));
  expect(SaveSchema.safeParse(save).success).toBe(true);
  store().loadGame(save);

  const { fides, denarii } = store();
  store().resolveEvent('commission');
  expect([store().fides, store().denarii]).toEqual([fides + 4, denarii - 20]);

  expect(store().activeEvent?.defId).toBe('evt-client-muscle-offer');
  const clients = store().clients.length;
  store().resolveEvent('accept');
  expect(store().clients).toHaveLength(clients + 1);

  expect(store().activeEvent).toMatchObject({ defId: 'evt-spring-planting', cardId: 'repayment' });
  const before = store().denarii;
  store().resolveEvent('accept');
  expect(store().denarii).toBe(before + 30);
  expect(store().activeEvent).toBeNull();
});

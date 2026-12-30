// Ticket 20 — the step the store and the event tool share.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { stepPackage } from '../src/engine/packageStep';
import { makeSeededRng } from '../src/utils/seededRng';
import { newPackage } from '../tools/event-tool/model';
import { sampleState } from '../tools/event-tool/sample';

const instance = { defId: 'pkg-x', firedAtTurn: 1, targetCharacterId: 'pc-1' };
const waiting = { defId: 'other', firedAtTurn: 1, targetCharacterId: 'pc-1' };
const rng = () => makeSeededRng(1);

test('a choice that ends the event shows the next one queued and schedules the follow-up', () => {
  const pkg = newPackage('pkg-x', 'any');
  pkg.cards[0].choices[0].success = { effects: 'fides+5', followUp: { card: 'start', after: 2 } };
  const state = { ...sampleState(), pendingEvents: [waiting] };
  const step = stepPackage(pkg, instance, 'go', state, rng)!;
  expect(step.patch).toMatchObject({
    fides: state.fides + 5,
    activeEvent: waiting,
    pendingEvents: [],
    scheduledFollowUps: [{ defId: 'pkg-x', cardId: 'start', dueTurn: 3 }],
  });
});

test('a locked choice does nothing and draws no effect roll', () => {
  const pkg = newPackage('pkg-x', 'any');
  pkg.cards[0].choices[0].cost = { denarii: 10_000 };
  const effectRng = jest.fn(rng);
  expect(stepPackage(pkg, instance, 'go', sampleState(), effectRng)).toBeNull();
  expect(effectRng).not.toHaveBeenCalled();
});

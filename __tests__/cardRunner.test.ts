// Ticket 06 — a card from a data file: visible odds, seeded checks, effects and
// a next card from one choice, locked choices with a reason, and reload.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { viewCard, resolveChoice } from '../src/engine/cardRunner';
import { getEventPackage } from '../src/engine/eventEngine';
import { processSeason } from '../src/engine/turnSequencer';

const ID = 'pkg-tenants-seed-corn';
const pkg = getEventPackage(ID)!;
const store = () => useGameStore.getState();

/** A new game with the proof event open on its first card. */
function openEvent(seed = 1) {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: seed,
    denarii: 500,
    clients: [],
    pendingEvents: [],
    activeEvent: { defId: ID, firedAtTurn: store().turnNumber, targetCharacterId: 'pc-1' },
  });
}

const choice = (id: string) => viewCard(pkg, store().activeEvent?.cardId, store())!.choices.find(c => c.id === id)!;

describe('the card before choosing', () => {
  test('shows the odds of a check and what moves them', () => {
    openEvent();
    const argue = choice('argue');
    const rhetoric = store().family.find(c => c.isPlayer)!.skills.rhetoric;
    expect(argue.factors).toEqual([{ label: `Rhetoric ${rhetoric}`, bonus: rhetoric * 5 }]);
    expect(argue.odds).toBe(Math.min(100, 30 + rhetoric * 5));
  });

  test('a locked choice says why and cannot be taken', () => {
    openEvent();
    expect(choice('lean').locked).toBe('You have no client who would stand there for you.');
    const before = store().activeEvent;
    store().resolveEvent('lean');
    expect(store().activeEvent).toBe(before);
  });

  test('a choice the player cannot pay for is locked', () => {
    openEvent();
    useGameStore.setState({ denarii: 10 });
    expect(choice('pay').locked).toBe('You do not have 60 asses.');
  });
});

describe('choosing', () => {
  test('applies the cost and effects and goes to the next card', () => {
    openEvent();
    const { denarii, fides } = store();
    store().resolveEvent('pay');
    expect(store().denarii).toBe(denarii - 60);
    expect(store().fides).toBe(fides + 6);
    expect(store().activeEvent).toMatchObject({ defId: ID, cardId: 'grateful' });
    store().resolveEvent('done');
    expect(store().activeEvent).toBeNull();
  });

  test('success and failure lead to different cards', () => {
    openEvent();
    expect(resolveChoice(pkg, 'door', 'argue', store(), () => 0)!.nextCardId).toBe('grateful');
    expect(resolveChoice(pkg, 'door', 'argue', store(), () => 0.999)!.nextCardId).toBe('refused');
  });

  test('the seed decides the check, and both results happen', () => {
    const cardAfter = (seed: number) => {
      openEvent(seed);
      store().resolveEvent('argue');
      return store().activeEvent!.cardId;
    };
    const results = Array.from({ length: 30 }, (_, seed) => cardAfter(seed));
    expect(new Set(results)).toEqual(new Set(['grateful', 'refused']));
    expect(Array.from({ length: 30 }, (_, seed) => cardAfter(seed))).toEqual(results);
  });
});

describe('reload mid-event', () => {
  test('gives the same card and the same result', async () => {
    for (let seed = 0; seed < 8; seed++) {
      openEvent(seed);
      await saveProvider.save(store());
      store().resolveEvent('argue');
      const first = { card: store().activeEvent!.cardId, fides: store().fides };

      openEvent(seed + 100);
      store().loadGame((await saveProvider.load())!);
      expect(store().activeEvent).toMatchObject({ defId: ID });
      store().resolveEvent('argue');
      expect({ card: store().activeEvent!.cardId, fides: store().fides }).toEqual(first);
    }
  });

  test('keeps a later card', async () => {
    openEvent();
    store().resolveEvent('pay');
    await saveProvider.save(store());
    openEvent();
    store().loadGame((await saveProvider.load())!);
    expect(store().activeEvent).toMatchObject({ defId: ID, cardId: 'grateful' });
  });
});

test('the season draw can deal the event', () => {
  store().startGame('standard');
  const dealt = Array.from({ length: 200 }, (_, seed) =>
    processSeason({ ...store(), rngSeed: seed, pendingEvents: [], flags: { messanaResolved: true } }).nextState.pendingEvents,
  ).some(events => events.some(e => e.defId === ID));
  expect(dealt).toBe(true);
});

test('the card runner imports no React or React Native', () => {
  const fs = require('fs');
  const path = require('path');
  const source = fs.readFileSync(path.join(__dirname, '../src/engine/cardRunner.ts'), 'utf8');
  expect(source).not.toMatch(/from 'react/);
});

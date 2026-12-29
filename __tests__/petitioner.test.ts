// Ticket 11 — receiving clients in the morning can bring a petitioner, who
// returns seasons later.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { EVENT_PACKAGES } from '../src/data/packages';
import { viewCard } from '../src/engine/cardRunner';
import { evalCondition } from '../src/engine/eventEngine';
import { processSeason } from '../src/engine/turnSequencer';
import type { ScheduledFollowUp } from '../src/models/event';

const PETITIONER = 'pkg-petitioner-potter';
/** A seed whose first season brings the potter when clients are received. */
const SEED = 1;

const store = () => useGameStore.getState();
const pkg = () => EVENT_PACKAGES.find(p => p.id === PETITIONER)!;
const queued = () => [store().activeEvent, ...store().pendingEvents].filter(e => e !== null);
const petitioner = () => queued().find(e => e!.defId === PETITIONER);

function start(seed: number) {
  store().startGame('sergii');
  // messanaResolved keeps the forced war appeal out of the way.
  useGameStore.setState({ rngSeed: seed, pendingEvents: [], activeEvent: null, flags: { messanaResolved: true } });
}

function endSeason() {
  useGameStore.setState({ activeEvent: null, pendingEvents: [] });
  store().endSeason();
}

/** Receive clients, end the season, and open the potter's card. */
function meetPotter() {
  start(SEED);
  store().setBlockChoice('morning', { option: 'receive-clients' });
  endSeason();
  const instance = petitioner()!;
  expect(instance).toBeDefined();
  useGameStore.setState({ activeEvent: instance, pendingEvents: [] });
  return instance;
}

test('a block choice is a trigger condition', () => {
  start(SEED);
  const condition = { type: 'dayChoice', block: 'morning', option: 'receive-clients' } as const;
  expect(evalCondition(condition, store())).toBe(false);
  store().setBlockChoice('morning', { option: 'receive-clients' });
  expect(evalCondition(condition, store())).toBe(true);
});

test('the potter never comes to a morning without clients received', () => {
  for (let seed = 1; seed <= 20; seed++) {
    start(seed);
    endSeason();
    expect(petitioner()).toBeUndefined();
  }
});

test('a choice that could not be carried out brings nobody', () => {
  for (let seed = 1; seed <= 20; seed++) {
    start(seed);
    store().setBlockChoice('morning', { option: 'receive-clients' });
    useGameStore.setState({ clients: [] });
    endSeason();
    expect(petitioner()).toBeUndefined();
  }
});

test('one or two events are dealt a season, counting cards that come due', () => {
  const dealt = (seed: number, scheduledFollowUps: ScheduledFollowUp[]) => {
    start(seed);
    useGameStore.setState({ scheduledFollowUps });
    const before = { ...store(), pendingEvents: [] };
    return processSeason(before).nextState.pendingEvents.filter(e => !e.defId.startsWith('evt-war-'));
  };
  const counts = new Set<number>();
  for (let seed = 1; seed <= 20; seed++) {
    const events = dealt(seed, []);
    expect(new Set(events.map(e => e.defId)).size).toBe(events.length);
    counts.add(events.length);
  }
  expect([...counts].sort()).toEqual([1, 2]);

  const due = { defId: PETITIONER, cardId: 'repaid', dueTurn: 0, targetCharacterId: 'pc-1' };
  for (let seed = 1; seed <= 20; seed++) {
    expect(dealt(seed, [due, due])).toHaveLength(2);
  }

  // A card about to be dropped, its cast gone and no fallback, takes no place.
  const lost = { ...due, cast: { friend: { source: 'client' as const, id: 'gone', name: 'Gone' } } };
  for (let seed = 1; seed <= 20; seed++) {
    expect(dealt(seed, [lost, lost]).length).toBeGreaterThan(0);
  }
});

test('the card shows a check, and paying brings him back seasons later', () => {
  const instance = meetPotter();
  const view = viewCard(pkg(), instance.cardId, store())!;
  expect(view.choices.find(c => c.id === 'credit')!.odds).toBeGreaterThan(0);

  const money = store().denarii;
  store().resolveEvent('lend');
  expect(store().denarii).toBeLessThan(money);
  const [followUp] = store().scheduledFollowUps;
  expect(followUp).toMatchObject({ defId: PETITIONER, cardId: 'repaid' });

  const seasons = followUp.dueTurn - store().turnNumber;
  expect(seasons).toBeGreaterThan(1);
  for (let i = 1; i < seasons; i++) {
    endSeason();
    expect(petitioner()).toBeUndefined();
  }
  endSeason();
  expect(petitioner()).toMatchObject({ cardId: 'repaid' });

  useGameStore.setState({ activeEvent: petitioner()!, pendingEvents: [] });
  const clients = store().clients.length;
  store().resolveEvent('take-him-on');
  expect(store().clients).toHaveLength(clients + 1);
  expect(store().clients.at(-1)!.name).toBe('Numerius Afranius');
});

test('the check is settled by the seed', () => {
  const outcome = () => {
    meetPotter();
    store().resolveEvent('credit');
    return { fides: store().fides, followUps: store().scheduledFollowUps };
  };
  expect(outcome()).toEqual(outcome());
});

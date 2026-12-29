// Ticket 07 — roles cast from real people, and follow-up cards seasons later.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { EVENT_PACKAGES } from '../src/data/packages';
import { viewCard } from '../src/engine/cardRunner';
import { fillCast } from '../src/engine/castEngine';
import { isEventEligible } from '../src/engine/eventEngine';
import { processSeason } from '../src/engine/turnSequencer';
import type { EventPackage } from '../src/models/eventPackage';
import type { Client } from '../src/models/client';

const PKG: EventPackage = {
  id: 'pkg-test-cast',
  trigger: 'queued',
  conditions: [],
  weight: 1,
  cast: [
    { role: 'friend', from: 'client', clientType: 'muscle' },
    { role: 'rival', from: 'leader' },
  ],
  start: 'ask',
  cards: [
    {
      id: 'ask', title: '{friend} at the door', body: '{friend} owes {rival}.', image: 'portrait-paterfamilias',
      choices: [
        {
          id: 'help', label: 'Help {friend}',
          success: { effects: 'leaderRel:{rival}:-7', followUp: { card: 'back', after: 2, fallback: 'mourn' } },
        },
        { id: 'help-no-fallback', label: 'Help', success: { followUp: { card: 'back', after: 2 } } },
        { id: 'refuse', label: 'Refuse', success: { effects: 'loseClient:{friend}' } },
      ],
    },
    { id: 'back', title: 'Back', body: '{friend} returns.', image: 'portrait-paterfamilias', choices: [{ id: 'done', label: 'Done', success: {} }] },
    { id: 'mourn', title: 'Gone', body: '{friend} will not return.', image: 'portrait-paterfamilias', choices: [{ id: 'done', label: 'Done', success: {} }] },
  ],
};

const store = () => useGameStore.getState();
const client = (id: string, name: string, type: Client['type'] = 'muscle'): Client =>
  ({ id, name, type, flavourTitle: 't', flavourText: 'f', bonus: {}, acquiredTurn: 0 });
const leaders = () => store().clans.flatMap(c => c.leaders);

beforeAll(() => { EVENT_PACKAGES.push(PKG); });
afterAll(() => { EVENT_PACKAGES.splice(EVENT_PACKAGES.indexOf(PKG), 1); });

/** A new game with the cast event open. */
function openEvent(seed = 1) {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: seed, pendingEvents: [], clients: [client('c-1', 'Titus')], flags: { messanaResolved: true } });
  const cast = fillCast(PKG.cast!, store(), () => 0)!;
  useGameStore.setState({
    activeEvent: { defId: PKG.id, firedAtTurn: store().turnNumber, targetCharacterId: 'pc-1', cast },
  });
  return cast;
}

/** Ends seasons until the follow-up shows or `n` have passed; 1-based, or 0. */
function seasonsUntilFollowUp(n: number): number {
  for (let i = 1; i <= n; i++) {
    useGameStore.setState({ activeEvent: null });
    store().endSeason();
    const s = store();
    if ([s.activeEvent, ...s.pendingEvents].some(e => e?.defId === PKG.id)) return i;
  }
  return 0;
}

const followUp = () => [store().activeEvent, ...store().pendingEvents].find(e => e?.defId === PKG.id)!;

describe('casting', () => {
  test('fills each role from the right people, and the choice of person varies', () => {
    store().startGame('standard');
    useGameStore.setState({ clients: [client('c-1', 'Titus'), client('c-2', 'Gaius'), client('c-3', 'Aulus', 'votingSway')] });
    const casts = [0, 0.99].map(r => fillCast(PKG.cast!, store(), () => r)!);
    for (const cast of casts) {
      expect(['c-1', 'c-2']).toContain(cast.friend.id);
      expect(leaders().map(l => l.id)).toContain(cast.rival.id);
    }
    expect(casts[0].rival.id).not.toBe(casts[1].rival.id);
  });

  test('family roles follow relation and age, never the player, and nobody is cast twice', () => {
    store().startGame('standard');
    const relative = store().family.find(c => !c.isPlayer)!;
    const cast = fillCast([{ role: 'kin', from: 'family', relation: [relative.role] }], store(), () => 0)!;
    expect(cast.kin).toMatchObject({ source: 'family', name: relative.name });
    expect(fillCast([{ role: 'kin', from: 'family', relation: ['paterfamilias'] }], store(), () => 0)).toBeNull();
    expect(fillCast([{ role: 'kin', from: 'family', minAge: 200 }], store(), () => 0)).toBeNull();
    useGameStore.setState({ clients: [client('c-1', 'Titus')] });
    expect(fillCast([{ role: 'a', from: 'client' }, { role: 'b', from: 'client' }], store(), () => 0)).toBeNull();
  });

  test('an event whose roles cannot be filled is not eligible', () => {
    store().startGame('standard');
    useGameStore.setState({ clients: [] });
    expect(isEventEligible(PKG, store())).toBe(false);
    useGameStore.setState({ clients: [client('c-1', 'Titus')] });
    expect(isEventEligible(PKG, store())).toBe(true);
  });

  test('the season draw casts the event it deals', () => {
    const seasonPkg = { ...PKG, id: 'pkg-test-draw', trigger: 'season' as const, weight: 1000 };
    EVENT_PACKAGES.push(seasonPkg);
    try {
      openEvent();
      const dealt = processSeason({ ...store(), pendingEvents: [] }).nextState.pendingEvents
        .find(e => e.defId === seasonPkg.id)!;
      expect(dealt.cast!.friend.name).toBe('Titus');
    } finally {
      EVENT_PACKAGES.splice(EVENT_PACKAGES.indexOf(seasonPkg), 1);
    }
  });

  test('a nextEvent effect casts the event it queues, or drops it', () => {
    const { applyEffectString } = require('../src/engine/resourceEngine');
    openEvent();
    const queue = () => applyEffectString(`nextEvent:${PKG.id}`, store(), { rng: () => 0 }).pendingEvents ?? [];
    expect(queue()[0].cast.friend.name).toBe('Titus');
    useGameStore.setState({ clients: [] });
    expect(queue()).toEqual([]);
  });
});

describe('text and effects use the cast', () => {
  test('card text names the cast', () => {
    const cast = openEvent();
    const view = viewCard(PKG, undefined, store(), cast)!;
    expect(view.card.title).toBe('Titus at the door');
    expect(view.card.body).toBe(`Titus owes ${cast.rival.name}.`);
    expect(view.choices[0].label).toBe('Help Titus');
  });

  test('effects apply to the cast', () => {
    const cast = openEvent();
    const rel = () => leaders().find(l => l.id === cast.rival.id)!.relationship;
    const before = rel();
    store().resolveEvent('help');
    expect(rel()).toBe(before - 7);

    openEvent();
    store().resolveEvent('refuse');
    expect(store().clients).toEqual([]);
  });
});

test('familyTrust moves the trust of a cast relative', () => {
  const { applyEffectString } = require('../src/engine/resourceEngine');
  store().startGame('standard');
  const kin = store().family.find(c => !c.isPlayer)!;
  const patched = applyEffectString(`familyTrust:${kin.id}:-4`, store(), { rng: () => 0 });
  expect(patched.family.find((c: { id: string }) => c.id === kin.id).familyTrust).toBe(kin.familyTrust - 4);
});

describe('follow-ups', () => {
  test('arrives after the set number of seasons with the same cast', () => {
    const cast = openEvent();
    store().resolveEvent('help');
    expect(store().activeEvent).toBeNull();
    expect(seasonsUntilFollowUp(3)).toBe(2);
    expect(followUp()).toMatchObject({ cardId: 'back', cast });
    expect(store().scheduledFollowUps).toEqual([]);
  });

  test('survives save and reload', async () => {
    const cast = openEvent();
    store().resolveEvent('help');
    await saveProvider.save(store());
    openEvent();
    store().loadGame((await saveProvider.load())!);
    expect(seasonsUntilFollowUp(3)).toBe(2);
    expect(followUp()).toMatchObject({ cardId: 'back', cast });
  });

  test('a new game forgets them', () => {
    openEvent();
    store().resolveEvent('help');
    store().startGame('standard');
    expect(store().scheduledFollowUps).toEqual([]);
  });

  test('a cast member who is gone brings the fallback card', () => {
    openEvent();
    store().resolveEvent('help');
    useGameStore.setState({ clients: [] });
    expect(seasonsUntilFollowUp(3)).toBe(2);
    expect(followUp().cardId).toBe('mourn');
  });

  test('a proscribed leader counts as gone', () => {
    const cast = openEvent();
    store().resolveEvent('help');
    useGameStore.setState({
      clans: store().clans.map(c => ({
        ...c, leaders: c.leaders.map(l => (l.id === cast.rival.id ? { ...l, proscribed: true } : l)),
      })),
    });
    expect(seasonsUntilFollowUp(3)).toBe(2);
    expect(followUp().cardId).toBe('mourn');
  });

  test('with no fallback the follow-up is dropped', () => {
    openEvent();
    store().resolveEvent('help-no-fallback');
    useGameStore.setState({ clients: [] });
    expect(seasonsUntilFollowUp(3)).toBe(0);
    expect(store().scheduledFollowUps).toEqual([]);
  });
});

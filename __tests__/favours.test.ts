// Ticket 14 — wants, and favours owed and owing.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { EVENT_PACKAGES } from '../src/data/packages';
import { STARTING_CLANS } from '../src/data/startingClans';
import { viewCard } from '../src/engine/cardRunner';
import { applyEffectString } from '../src/engine/resourceEngine';
import { lintPackage, lintEffectString } from '../src/engine/packageLint';
import { isFading, memoryWith, wantOf } from '../src/engine/relationshipEngine';
import { BALANCE } from '../src/data/balance';
import type { EventPackage } from '../src/models/eventPackage';

const PKG: EventPackage = {
  id: 'pkg-test-favour',
  trigger: 'queued',
  conditions: [],
  weight: 1,
  cast: [{ role: 'friend', from: 'leader' }],
  start: 'ask',
  cards: [{
    id: 'ask', title: '{friend}', body: '{friend} is here.', image: 'portrait-paterfamilias',
    choices: [
      {
        id: 'call-in', label: 'Call in what {friend} owes',
        cost: { favour: '{friend}' },
        success: { effects: 'fides+5' },
      },
      { id: 'no', label: 'Let it be', success: {} },
      {
        id: 'ask', label: 'Ask',
        success: { effects: 'createObligation:{friend}:youOwe:You asked {friend} for help' },
      },
    ],
  }],
};

const store = () => useGameStore.getState();
const WHO = 'valerius-flaccus';

/** Applies an effect string to the store, as a choice would. */
function run(effects: string) {
  useGameStore.setState(applyEffectString(effects, store(), { rng: () => 0 }));
}

function openEvent() {
  const name = store().clans.flatMap(c => c.leaders).find(l => l.id === WHO)!.name;
  useGameStore.setState({
    pendingEvents: [],
    activeEvent: {
      defId: PKG.id, firedAtTurn: store().turnNumber, targetCharacterId: 'pc-1',
      cast: { friend: { source: 'leader', id: WHO, name } },
    },
  });
}

const view = () => viewCard(PKG, undefined, store(), store().activeEvent!.cast)!.choices[0];

beforeAll(() => { EVENT_PACKAGES.push(PKG); });
afterAll(() => { EVENT_PACKAGES.splice(EVENT_PACKAGES.indexOf(PKG), 1); });
beforeEach(() => { store().startGame('standard'); });

describe('wants', () => {
  test('every starting leader states one, and a generated leader still has one', () => {
    for (const leader of STARTING_CLANS.flatMap(c => c.leaders)) expect(leader.want).toBeTruthy();
    expect(wantOf({ ...STARTING_CLANS[0].leaders[0], want: undefined })).toBeTruthy();
  });
});

describe('favour effects', () => {
  test('create records who owes whom, why and when', () => {
    run(`createObligation:${WHO}:youOwe:He backed your cousin`);
    expect(store().obligations).toEqual([expect.objectContaining({
      personId: WHO, clanId: 'valerii', direction: 'youOwe', reason: 'He backed your cousin',
      madeTurn: store().turnNumber, madeYear: -264, madeSeasonIndex: 0,
    })]);
  });

  test('spend and cancel settle the oldest open favour and keep the record', () => {
    run(`createObligation:${WHO}:theyOwe:First|createObligation:${WHO}:theyOwe:Second`);
    run(`spendObligation:${WHO}:theyOwe`);
    run(`cancelObligation:${WHO}:theyOwe`);
    expect(store().obligations.map(o => [o.reason, o.settled?.how])).toEqual([
      ['First', 'spent'], ['Second', 'cancelled'],
    ]);
  });

  test('settling a favour that does not exist changes nothing', () => {
    run(`createObligation:${WHO}:youOwe:Yours`);
    run(`spendObligation:${WHO}:theyOwe`);
    expect(store().obligations[0].settled).toBeUndefined();
  });

  test('the lint rejects an unknown person or direction', () => {
    const refs = {
      event: new Set<string>(), leader: new Set([WHO]), city: new Set<string>(),
      enemy: new Set<string>(), client: new Set<string>(), character: new Set<string>(), person: new Set<string>(),
      trait: new Set<string>(),
    };
    expect(lintEffectString(`createObligation:${WHO}:theyOwe:Why`, refs, 'x')).toEqual([]);
    expect(lintEffectString('createObligation:nobody:theyOwe:Why', refs, 'x')).toHaveLength(1);
    expect(lintEffectString(`spendObligation:${WHO}:sideways`, refs, 'x')).toHaveLength(1);
    const lintRefs = { effects: refs, images: new Set(['portrait-paterfamilias']) };
    expect(lintPackage(PKG, lintRefs)).toEqual([]);
    const bad = JSON.parse(JSON.stringify(PKG));
    bad.cards[0].choices[0].cost.favour = 'nobody';
    expect(lintPackage(bad, lintRefs)).toHaveLength(1);
  });
});

describe('a choice that spends a favour', () => {
  test('is locked, with a reason, until that person owes you', () => {
    openEvent();
    run(`createObligation:${WHO}:youOwe:You owe him, not he you`);
    expect(view().locked).toMatch(/owes you no favour/);
    store().resolveEvent('call-in');
    expect(store().activeEvent?.defId).toBe(PKG.id);
  });

  test('spends it when taken', () => {
    openEvent();
    run(`createObligation:${WHO}:theyOwe:You dined him`);
    expect(view().locked).toBeUndefined();
    expect(view().costText).toMatch(/^Spends a favour .+ owes you$/);
    const fides = store().fides;
    store().resolveEvent('call-in');
    expect(store().fides).toBe(fides + 5);
    expect(store().obligations[0].settled).toEqual({ how: 'spent', turn: store().turnNumber });
  });
});

describe('a favour made by a choice', () => {
  test('names the person in its reason', () => {
    openEvent();
    const name = store().activeEvent!.cast!.friend.name;
    store().resolveEvent('ask');
    expect(store().obligations[0]).toMatchObject({ personId: WHO, reason: `You asked ${name} for help` });
  });
});

describe('over time', () => {
  test('an old favour fades but is still there to spend', () => {
    run(`createObligation:${WHO}:theyOwe:Long ago`);
    const made = store().obligations[0];
    const later = made.madeTurn + BALANCE.favours.fadeAfterSeasons;
    expect(isFading(made, later - 1)).toBe(false);
    expect(isFading(made, later)).toBe(true);
    useGameStore.setState({ turnNumber: later });
    run(`spendObligation:${WHO}:theyOwe`);
    expect(store().obligations).toHaveLength(1);
    expect(store().obligations[0].settled?.how).toBe('spent');
  });

  test('what was owed by a dead man is still shown under his successor', () => {
    run(`createObligation:${WHO}:youOwe:He stood by you`);
    const shown = memoryWith(store().obligations, 'valerii-heir', 'valerii', new Set(['valerii-heir']));
    expect(shown.map(o => o.reason)).toEqual(['He stood by you']);
  });

  test('favours survive a save and load', async () => {
    run(`createObligation:${WHO}:youOwe:He stood by you`);
    const before = store().obligations;
    await saveProvider.save(store());
    store().startGame('standard');
    store().loadGame((await saveProvider.load())!);
    expect(store().obligations).toEqual(before);
  });
});

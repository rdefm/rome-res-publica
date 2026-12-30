// Ticket 23 — the veteran's debt: the hearing, the judgment and what follows.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { viewCard } from '../src/engine/cardRunner';
import { caseStateOf } from '../src/engine/caseState';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { EVENT_PACKAGES } from '../src/data/packages';
import { EVENT_IMAGES } from '../src/data/eventImages';
import { GLOSSARY_TERMS } from '../src/data/glossaryTerms';
import type { CaseState } from '../src/models/event';
import type { EventPackage } from '../src/models/eventPackage';

const CASE = 'pkg-veterans-debt';
const NAME = 'Titus Volusius';

const store = () => useGameStore.getState();
const pkg = () => EVENT_PACKAGES.find(p => p.id === CASE)!;
const client = () => store().clients.find(c => c.name === NAME);
const card = () => store().activeEvent?.cardId;
const state = () => caseStateOf(pkg(), store().activeEvent!, store().rngSeed);
const view = () => viewCard(pkg(), card(), store(), store().activeEvent!.cast, state())!;
const choice = (id: string) => view().choices.find(c => c.id === id);
const backer = () => store().clans.flatMap(c => c.leaders)[0];
const friend = () => store().clans.flatMap(c => c.leaders)[1];

function pick(id: string) {
  expect(choice(id)).toBeDefined();
  expect(choice(id)!.locked).toBeUndefined();
  store().resolveEvent(id);
}

function endSeason() {
  useGameStore.setState({ activeEvent: null, pendingEvents: [] });
  store().endSeason();
  useGameStore.setState({ summonses: [] });
}

/** Takes the case and brings it to its hearing with `found` already known. */
function hearing(found: CaseState = {}, seed = 1) {
  store().startGame('sergii');
  const member = (l: { id: string; name: string }) => ({ source: 'leader' as const, id: l.id, name: l.name });
  useGameStore.setState({
    rngSeed: seed, pendingEvents: [], summonses: [], flags: { messanaResolved: true },
    activeEvent: {
      defId: CASE, firedAtTurn: 1, targetCharacterId: 'pc-1',
      cast: { backer: member(backer()), friend: member(friend()) },
    },
  });
  store().resolveEvent('take');
  useGameStore.setState(s => ({
    cases: s.cases.map(c => ({ ...c, caseState: { ...c.caseState, ...found }, hearingTurn: s.turnNumber + 1 })),
    fides: 50, denarii: 500,
  }));
  endSeason();
  const event = [store().activeEvent, ...store().pendingEvents].find(e => e?.defId === CASE)!;
  useGameStore.setState({ activeEvent: event, pendingEvents: [], fides: 50, denarii: 500 });
}

/** The judgment card with the judge leaning `lean`. */
function judgment(lean: number, found: CaseState = {}) {
  hearing(found);
  useGameStore.setState(s => ({
    activeEvent: { ...s.activeEvent!, cardId: 'judgment', caseState: { ...s.activeEvent!.caseState, lean } },
  }));
}

/** Argues the whole hearing, taking the first of `wanted` on each card. */
function argue(wanted: string[]) {
  while (card() !== 'judgment') pick(wanted.find(id => choice(id) && !choice(id)!.locked)!);
}

/** The first seed on which `play` leaves the judge in `band`. */
function seedFor(band: string, found: CaseState, wanted: string[]) {
  for (let seed = 1; seed <= 200; seed++) {
    hearing(found, seed);
    argue(wanted);
    if (view().meter!.band === band) return seed;
  }
  throw new Error(`no seed leaves the judge ${band}`);
}

test('the package passes the content lint, and its terms are in the glossary', () => {
  const refs = { effects: gameEffectRefs(EVENT_PACKAGES.map(p => p.id)), images: new Set(Object.keys(EVENT_IMAGES)) };
  expect(lintPackage(pkg(), refs)).toEqual([]);
  const terms = new Set(GLOSSARY_TERMS.map(t => t.id));
  expect(pkg().cards.flatMap(c => c.term ?? []).filter(id => !terms.has(id))).toEqual([]);
});

test('a meter must show a number', () => {
  const p = JSON.parse(JSON.stringify(pkg())) as EventPackage;
  p.cards.find(c => c.id === 'opening')!.meter!.state = 'swore';
  const refs = { effects: gameEffectRefs([CASE]), images: new Set(Object.keys(EVENT_IMAGES)) };
  expect(lintPackage(p, refs)).toContain(`${CASE} › opening › meter: state 'swore' is not a declared number`);
});

describe('the exchanges', () => {
  test('the judge is seen to lean, and shifts', () => {
    hearing();
    pick('go');
    expect(view().meter).toMatchObject({ value: 40, band: 'between you', max: 100 });
    pick('pity');
    expect(view().meter!.value).toBe(45);
  });

  test('what was found decides what can be argued', () => {
    hearing({ truth: 'padded' });
    pick('go');
    expect(choice('law')).toBeUndefined();
    pick('pity');
    expect(choice('witnesses-padded')).toBeUndefined();

    hearing({ truth: 'padded', readTablets: true, witnesses: 'found' });
    pick('go');
    expect(choice('law')).toBeDefined();
    pick('pity');
    expect(choice('witnesses-padded')).toBeDefined();
  });

  test('later turns depend on earlier ones', () => {
    hearing({ truth: 'usury' });
    pick('go');
    pick('form');
    expect(card()).toBe('reply-form');
    expect(choice('words')).toBeDefined();
    pick('swear-usury');
    expect(choice('oath')).toBeDefined();
    expect(choice('form-again')).toBeDefined();
    expect(choice('law-again')).toBeUndefined();

    hearing();
    pick('go');
    pick('pity');
    expect(choice('words')).toBeUndefined();
    pick('rest');
    expect(choice('oath')).toBeUndefined();
    expect(choice('form-again')).toBeUndefined();
  });

  test('law and form move a judge more than pity', () => {
    const best = (id: string) => pkg().cards.find(c => c.id === 'opening')!.choices
      .find(c => c.id === id)!.success.changes!.reduce((n, ch) => n + ('add' in ch ? ch.add : 0), 0);
    expect(best('law')).toBeGreaterThan(best('pity'));
    expect(best('form')).toBeGreaterThan(best('pity'));
  });

  test('an ancestor\'s name and a favour owed are locked until held', () => {
    hearing();
    pick('go');
    useGameStore.setState({ lifetimeDignitas: 0 });
    expect(choice('house')!.locked).toBe('Your house has not the name for it yet.');
    useGameStore.setState({ lifetimeDignitas: 30 });
    pick('house');
    pick('rest');
    expect(choice('friend')!.locked).toContain('owes you no favour');
    useGameStore.setState({ obligations: [{
      id: 'o', personId: friend().id, personName: friend().name, clanId: 'x', direction: 'theyOwe',
      reason: 'test', madeTurn: 1, madeYear: -264, madeSeasonIndex: 0,
    }] });
    pick('friend');
    expect(store().obligations[0].settled?.how).toBe('spent');
  });

  test('no one preparation decides it: the same findings can win or lose', () => {
    const found = { truth: 'padded', readTablets: true, witnesses: 'found', lender: 'found' };
    const wanted = ['go', 'law', 'witnesses-padded', 'law-again'];
    expect(seedFor('your way', found, wanted)).not.toBe(seedFor('between you', found, wanted));
  });

  test('no run of certain choices wins it', () => {
    const gains = (id: string) => Math.max(...pkg().cards.find(c => c.id === id)!.choices
      .filter(c => !c.check)
      .map(c => c.success.changes?.reduce((n, ch) => n + ('add' in ch ? ch.add : 0), 0) ?? 0));
    const reply = Math.max(gains('reply-law'), gains('reply-form'), gains('reply-pity'));
    expect(40 + gains('opening') + reply + gains('rejoinder')).toBeLessThan(65);
  });

  test('every turn is the player\'s own choice', () => {
    for (const c of ['opening', 'reply-law', 'reply-form', 'reply-pity', 'rejoinder']) {
      expect(pkg().cards.find(x => x.id === c)!.choices.length).toBeGreaterThan(2);
    }
  });
});

describe('the endings', () => {
  const resentment = () => backer().relationship;

  test('won: argued through to it, he keeps the farm and the backer resents it', () => {
    const found = { truth: 'padded', readTablets: true, witnesses: 'found' };
    const seed = seedFor('your way', found, ['go', 'law', 'witnesses-padded', 'law-again']);
    hearing(found, seed);
    argue(['go', 'law', 'witnesses-padded', 'law-again']);
    const [fides, rel] = [store().fides, resentment()];
    expect(choice('split-pay')).toBeUndefined();
    pick('won');
    expect(store().fides).toBe(fides + 5);
    expect(resentment()).toBe(rel - 20);
    expect(client()).toBeDefined();
    expect(store().scheduledFollowUps).toMatchObject([{ cardId: 'after-win' }]);
  });

  test('split: asking for time leaves a favour owed to the backer', () => {
    judgment(50);
    pick('split-time');
    expect(store().obligations).toMatchObject([{ personId: backer().id, direction: 'youOwe' }]);
    expect(store().scheduledFollowUps).toMatchObject([{ cardId: 'after-split' }]);
  });

  test('lost: paying keeps him, at the price of the debt and the stake', () => {
    judgment(20);
    pick('lost-free');
    expect(store().denarii).toBe(500 - 150 - 50);
    expect(store().fides).toBe(46);
    expect(client()).toBeDefined();
  });

  test('lost: letting him be taken loses the client', () => {
    judgment(20);
    pick('lost-taken');
    expect(store().denarii).toBe(450);
    expect(store().fides).toBe(40);
    expect(client()).toBeUndefined();
    expect(store().scheduledFollowUps).toMatchObject([{ cardId: 'after-taken' }]);
  });

  test('settled at the door, there is no judgment', () => {
    hearing();
    pick('settle');
    expect(store().denarii).toBe(300);
    expect(store().activeEvent).toBeNull();
    expect(store().flags.veteransDebtSettled).toBe(true);
  });

  test('adjourned: the file reopens with its findings, and the hearing comes once more', () => {
    for (let seed = 1; seed <= 50; seed++) {
      hearing({ readTablets: true }, seed);
      useGameStore.setState(s => ({ activeEvent: { ...s.activeEvent!, caseReports: ['tablets'] } }));
      pick('omen');
      if (store().cases.length) break;
    }
    expect(store().cases[0]).toMatchObject({
      hearingTurn: store().turnNumber + 1, reports: ['tablets'], caseState: { adjourned: true, readTablets: true },
    });
    store().chooseInCase(CASE, 'farm');
    store().resolveEvent('done');
    endSeason();
    const again = [store().activeEvent, ...store().pendingEvents].find(e => e?.defId === CASE)!;
    expect(again).toMatchObject({ cardId: 'hearing', caseReports: ['tablets', 'farm'] });
    useGameStore.setState({ activeEvent: again, pendingEvents: [] });
    expect(choice('omen')).toBeUndefined();
  });

  test('an honest win is only thanked, whatever he kept back', () => {
    judgment(80, { truth: 'concealed' });
    pick('won');
    const after = viewCard(pkg(), 'after-win', store(), undefined, { truth: 'concealed', swore: false })!;
    expect(after.choices.map(c => c.id)).toEqual(['thanks']);
    expect(after.card.body).not.toContain('falsehood');
  });

  test('a split and a loss can each be argued to', () => {
    const found = { truth: 'concealed' };
    seedFor('between you', found, ['go', 'pity', 'rest', 'mercy']);
    seedFor('against you', found, ['go', 'form', 'swear-concealed', 'oath']);
  });

  test('an adjourned case survives a save and reload', async () => {
    for (let seed = 1; seed <= 50 && !store().cases.length; seed++) {
      hearing({}, seed);
      useGameStore.setState(s => ({ activeEvent: { ...s.activeEvent!, caseReports: ['farm'] } }));
      pick('omen');
    }
    const cases = store().cases;
    await saveProvider.save(store());
    useGameStore.setState({ cases: [] });
    store().loadGame((await saveProvider.load())!);
    expect(store().cases).toEqual(cases);
  });

  test('a lie that won comes back', () => {
    judgment(80, { truth: 'concealed', swore: true });
    pick('won');
    const due = store().scheduledFollowUps[0].dueTurn;
    while (store().turnNumber < due) endSeason();
    const event = [store().activeEvent, ...store().pendingEvents].find(e => e?.defId === CASE)!;
    useGameStore.setState({ activeEvent: event, pendingEvents: [] });
    expect(view().card.body).toContain('falsehood');
    const fides = store().fides;
    pick('answer');
    expect(store().fides).toBe(fides - 6);
  });
});

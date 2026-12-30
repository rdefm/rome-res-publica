// Ticket 22 — the veteran's debt: the request, the case file and its leads.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { viewCard } from '../src/engine/cardRunner';
import { caseTimeLeft } from '../src/engine/caseEngine';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { EVENT_PACKAGES } from '../src/data/packages';
import { EVENT_IMAGES } from '../src/data/eventImages';
import { BALANCE } from '../src/data/balance';
import { atFile, awaitHearing, choose, startPlay } from '../tools/event-tool/play';
import type { Play } from '../tools/event-tool/play';
import { deleteStateVar, renameStateVar } from '../tools/event-tool/model';
import type { EventPackage } from '../src/models/eventPackage';

const CASE = 'pkg-veterans-debt';
const NAME = 'Titus Volusius';
const LEADS = ['tablets', 'witnesses', 'comrades', 'lender', 'farm', 'press'];

const store = () => useGameStore.getState();
const pkg = () => EVENT_PACKAGES.find(p => p.id === CASE)!;
const open = () => store().cases[0];
const client = () => store().clients.find(c => c.name === NAME);

/** The veteran at the door, with nothing else going on. */
function arrive(seed = 1) {
  store().startGame('sergii');
  const [backer, friend] = store().clans.flatMap(c => c.leaders);
  const member = (l: typeof backer) => ({ source: 'leader' as const, id: l.id, name: l.name });
  useGameStore.setState({
    rngSeed: seed, pendingEvents: [], summonses: [], flags: { messanaResolved: true },
    activeEvent: {
      defId: CASE, firedAtTurn: 1, targetCharacterId: 'pc-1',
      cast: { backer: member(backer), friend: member(friend) },
    },
  });
}

function take(seed = 1) {
  arrive(seed);
  store().resolveEvent('take');
}

const choices = () => viewCard(pkg(), 'file', store(), undefined, open().caseState)!.choices;

/** Follows a lead and reads the report. */
function follow(id: string) {
  store().chooseInCase(CASE, id);
  if (store().activeEvent) store().resolveEvent('done');
}

function endSeason() {
  useGameStore.setState({ activeEvent: null, pendingEvents: [] });
  store().endSeason();
  useGameStore.setState({ summonses: [] });
}

test('the package passes the content lint', () => {
  const refs = { effects: gameEffectRefs(EVENT_PACKAGES.map(p => p.id)), images: new Set(Object.keys(EVENT_IMAGES)) };
  expect(lintPackage(pkg(), refs)).toEqual([]);
});

describe('the request', () => {
  test('taking the case opens its file and makes the veteran a client', () => {
    take();
    expect(client()).toMatchObject({ type: 'muscle' });
    expect(open()).toMatchObject({ defId: CASE, hearingTurn: store().turnNumber + 2, reports: [] });
    expect(store().activeEvent).toBeNull();
    expect(caseTimeLeft(store(), open())).toEqual({ now: 2, total: 4, seasons: 2 });
  });

  test('refusing costs what the card said, and opens nothing', () => {
    arrive();
    const before = store().fides;
    store().resolveEvent('refuse');
    expect(store().fides).toBe(before - 3);
    expect(client()).toBeUndefined();
    expect(store().cases).toEqual([]);
  });
});

describe('leads', () => {
  test('each takes a midday or an afternoon, an empty one first', () => {
    take();
    store().setBlockChoice('afternoon', { option: 'accounts' });
    follow('tablets');
    expect(store().caseWork).toEqual([{ block: 'midday', defId: CASE, lead: 'Have the loan tablets read' }]);
    follow('farm');
    expect(store().caseWork.map(w => w.block)).toEqual(['midday', 'afternoon']);
    expect(open().reports).toEqual(['tablets', 'farm']);
    expect(choices().filter(c => LEADS.includes(c.id)).every(c => c.locked)).toBe(true);

    // The third is refused, and a spent block cannot be planned.
    store().chooseInCase(CASE, 'comrades');
    expect(open().reports).toHaveLength(2);
    store().setBlockChoice('afternoon', { option: 'rest' });
    expect(store().seasonPlan.afternoon).toEqual({ option: 'accounts' });
  });

  test('the spent block replaces its habit for that season only, and adds no strain', () => {
    take();
    store().setBlockChoice('afternoon', { option: 'accounts' });
    follow('tablets');
    follow('farm');
    const before = store().denarii;
    useGameStore.setState(s => ({ family: s.family.map(c => (c.isPlayer ? { ...c, strain: 20 } : c)) }));
    const pater = store().family.find(c => c.isPlayer)!;
    endSeason();
    expect(store().lastSeasonLedger!.blocks).toEqual(expect.arrayContaining([
      expect.objectContaining({ block: 'afternoon', title: 'Work on the case' }),
    ]));
    expect(store().family.find(c => c.isPlayer)!.strain)
      .toBe(Math.max(0, (pater.strain ?? 0) + 2 * BALANCE.strain.emptyBlock));
    expect(store().denarii).not.toBe(before + BALANCE.day.accounts.asses);
    expect(store().caseWork).toEqual([]);
    expect(store().seasonPlan.afternoon).toEqual({ option: 'accounts' });
  });

  test('a summoned block cannot be spent', () => {
    take();
    useGameStore.setState({ summonses: [{ defId: 'senate-session', block: 'midday', declined: false }] });
    expect(caseTimeLeft(store(), open()).now).toBe(1);
    follow('tablets');
    follow('farm');
    expect(store().caseWork.map(w => w.block)).toEqual(['afternoon']);
  });

  test('a stayed-away summons frees the block, and cannot then be answered', () => {
    take();
    useGameStore.setState({ summonses: [{ defId: 'senate-session', block: 'midday', declined: true }] });
    follow('tablets');
    follow('farm');
    store().setSummonsDeclined('midday', false);
    expect(store().summonses[0].declined).toBe(true);
  });
});

describe('the truth', () => {
  const report = (card: string, truth: string) =>
    viewCard(pkg(), card, store(), undefined, { truth })!.card.body;

  test('differs between runs', () => {
    const seen = new Set<unknown>();
    for (let seed = 1; seed <= 60; seed++) {
      take(seed);
      seen.add(open().caseState!.truth);
    }
    expect([...seen].sort()).toEqual(['concealed', 'padded', 'usury']);
  });

  test('can put the client in the wrong', () => {
    arrive();
    expect(report('tablets', 'concealed')).toContain('second entry');
  });

  test('is not settled by the tablets alone', () => {
    arrive();
    expect(report('tablets', 'usury')).toBe(report('tablets', 'padded'));
    expect(report('witnesses-found', 'usury')).not.toBe(report('witnesses-found', 'padded'));
  });
});

describe('the countdown and the ways out', () => {
  test('the hearing arrives at the end of the second season, with what was found', () => {
    take();
    follow('tablets');
    endSeason();
    expect(store().cases).toHaveLength(1);
    expect(caseTimeLeft(store(), open())).toEqual({ now: 2, total: 2, seasons: 1 });
    useGameStore.setState({ activeEvent: null, pendingEvents: [] });
    store().endSeason();
    expect(store().cases).toEqual([]);
    const hearing = [store().activeEvent, ...store().pendingEvents].find(e => e?.defId === CASE);
    expect(hearing).toMatchObject({ cardId: 'hearing', caseState: { readTablets: true } });
  });

  test('settling costs silver and closes the case', () => {
    take();
    const before = store().denarii;
    store().chooseInCase(CASE, 'settle');
    expect(store().denarii).toBe(before - 100);
    expect(store().cases).toEqual([]);
    expect(client()).toBeDefined();
  });

  test('dropping him costs Fides and the client, and no other', () => {
    take();
    const others = store().clients.length - 1;
    const before = store().fides;
    store().chooseInCase(CASE, 'drop');
    expect(store().fides).toBe(before - 5);
    expect(client()).toBeUndefined();
    expect(store().clients).toHaveLength(others);
    expect(store().cases).toEqual([]);
  });

  test('a case lapses when its client is gone, and takes no more leads', () => {
    take();
    useGameStore.setState({ clients: [] });
    store().chooseInCase(CASE, 'tablets');
    expect(store().caseWork).toEqual([]);
    endSeason();
    expect(store().cases).toEqual([]);
  });
});

describe('the lint and the tool on case files', () => {
  const refs = { effects: gameEffectRefs([CASE]), images: new Set(Object.keys(EVENT_IMAGES)) };
  const copy = () => JSON.parse(JSON.stringify(pkg())) as EventPackage;
  const card = (p: EventPackage, id: string) => p.cards.find(c => c.id === id)!;

  test('a variant must ask about declared state', () => {
    const p = copy();
    card(p, 'tablets').variants![0].when[0].name = 'gone';
    expect(lintPackage(p, refs)).toContain(`${CASE} › tablets › variant: undefined state 'gone'`);
  });

  test('a report card may change nothing', () => {
    const p = copy();
    card(p, 'tablets').choices[0].success = { changes: [{ name: 'sawFarm', to: true }] };
    expect(lintPackage(p, refs).join()).toContain('changes nothing');
  });

  test('a lead belongs on the file, and the file is a hub', () => {
    const p = copy();
    delete card(p, 'file').hub;
    card(p, 'door').choices[1].lead = true;
    const problems = lintPackage(p, refs).join();
    expect(problems).toContain('must be a hub');
    expect(problems).toContain('a lead belongs on the case file card');
  });

  test('renaming and deleting state reaches card variants', () => {
    const p = copy();
    renameStateVar(p, 'truth', 'cause');
    expect(card(p, 'tablets').variants![0].when[0].name).toBe('cause');
    deleteStateVar(p, 'cause');
    expect(card(p, 'tablets').variants).toBeUndefined();
  });
});

test('an open case survives a save and reload', async () => {
  take();
  follow('witnesses');
  const saved = { cases: store().cases, caseWork: store().caseWork };
  await saveProvider.save(store());
  useGameStore.setState({ cases: [], caseWork: [] });
  store().loadGame((await saveProvider.load())!);
  expect({ cases: store().cases, caseWork: store().caseWork }).toEqual(saved);
});

test('the event tool plays a case from the door to its hearing', () => {
  const start = startPlay(pkg(), { family: 'sergii', denarii: 200 }, 1) as Play;
  const taken = choose(pkg(), start, 'take');
  expect(atFile(pkg(), taken)).toBe(true);
  const read = choose(pkg(), taken, 'tablets');
  expect(read.instance!.cardId).toBe('tablets');
  const back = choose(pkg(), read, 'done');
  expect(atFile(pkg(), back)).toBe(true);
  expect(awaitHearing(pkg(), back).instance!.cardId).toBe('hearing');
});

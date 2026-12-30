// Ticket 15 — the evening's guests: build a tie or ask a favour.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { findOption, resolveSeasonPlan, strainForecast } from '../src/engine/dayEngine';
import { favourOptions, guestList } from '../src/engine/dinnerEngine';
import { lintPackage } from '../src/engine/packageLint';
import { EVENT_PACKAGES } from '../src/data/packages';
import { BALANCE } from '../src/data/balance';
import { getFurnishingDefinition } from '../src/data/houseFurnishings';
import type { BlockChoice } from '../src/models/day';
import type { EventPackage } from '../src/models/eventPackage';

const store = () => useGameStore.getState();
const DINNER = BALANCE.day.dinner;

const WRITTEN = {
  id: 'pkg-test-dinner-favour',
  trigger: 'favour',
  favour: { label: 'A word from {guest}', gains: 'He speaks for your cousin', base: 70 },
  conditions: [],
  weight: 0,
  cast: [{ role: 'guest', from: 'leader' }],
  start: 'word',
  cards: [{
    id: 'word',
    title: '{guest} keeps his word',
    body: '{guest} speaks.',
    image: 'portrait-paterfamilias',
    choices: [{ id: 'ok', label: 'Thank him', success: { effects: 'fides+5' } }],
  }],
} as unknown as EventPackage;

beforeAll(() => { EVENT_PACKAGES.push(WRITTEN); });
afterAll(() => { EVENT_PACKAGES.splice(EVENT_PACKAGES.indexOf(WRITTEN), 1); });

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, denarii: 500, obligations: [], campaigning: null, campaignVotes: {} });
});

const guestIds = () => guestList(store()).map(g => g.id);
const leader = (id: string) => store().clans.flatMap(c => c.leaders).find(l => l.id === id)!;
const tie = (ids: string[]): BlockChoice => ({ option: 'dinner-tie', guestIds: ids });
const ask = (favourId: string, id = guestIds()[0]): BlockChoice =>
  ({ option: 'dinner-favour', guestIds: [id], favourId });

/** The season's plan carried out with the evening's roll fixed. */
function dine(choice: BlockChoice, roll = 0) {
  store().setBlockChoice('evening', choice);
  expect(store().seasonPlan.evening).toEqual(choice);
  return resolveSeasonPlan(store(), () => roll);
}

describe('the guest list', () => {
  test("shows each person's want and standing", () => {
    const guests = guestList(store());
    expect(guests.length).toBeGreaterThan(3);
    for (const g of guests) expect(g.want && g.standing).toBeTruthy();
  });

  test('says who is already in debt to whom', () => {
    useGameStore.setState({ obligations: dine(ask('loan')).state.obligations });
    expect(guestList(store())[0].owed).toBe('You owe him a favour.');
  });
});

describe('building a tie', () => {
  test('raises regard with each guest and costs per couch', () => {
    const ids = guestIds().slice(0, 3);
    const before = ids.map(id => leader(id).relationship);
    const { state, results, carriedOut } = dine(tie(ids));
    const after = state.clans.flatMap(c => c.leaders);
    ids.forEach((id, i) => expect(after.find(l => l.id === id)!.relationship)
      .toBe(Math.min(100, before[i] + DINNER.relationshipGain)));
    expect(state.denarii).toBe(500 - 3 * DINNER.assesPerGuest);
    expect(state.obligations).toHaveLength(0);
    expect(results.map(r => r.block)).toEqual(['evening']);
    expect(carriedOut.evening).toEqual(tie(ids));
  });

  test('takes no more guests than there are couches, nor any it cannot feed', () => {
    store().setBlockChoice('evening', tie(guestIds().slice(0, DINNER.maxGuests + 1)));
    expect(store().seasonPlan.evening).toBeNull();
    useGameStore.setState({ denarii: DINNER.assesPerGuest - 1 });
    store().setBlockChoice('evening', tie(guestIds().slice(0, 1)));
    expect(store().seasonPlan.evening).toBeNull();
  });

  test('adds no strain', () => {
    useGameStore.setState({ family: store().family.map(c => (c.isPlayer ? { ...c, strain: 40 } : c)) });
    store().setBlockChoice('evening', tie(guestIds().slice(0, 1)));
    const dined = strainForecast(store())!.after;
    store().setBlockChoice('evening', null);
    expect(dined).toBe(strainForecast(store())!.after - BALANCE.strain.emptyBlock);
    expect(findOption(store(), 'evening', tie(guestIds().slice(0, 1)))!.costs).not.toContain('Strain');
  });
});

describe('asking a favour', () => {
  test('shows the odds and what moves them', () => {
    const id = guestIds()[0];
    const loan = favourOptions(store(), id).find(f => f.id === 'loan')!;
    expect(loan.odds).toBe(DINNER.baseOdds + Math.round(leader(id).relationship * DINNER.oddsPerRegard));
    expect(loan.factors[0].bonus).toBe(loan.odds - DINNER.baseOdds);
    expect(findOption(store(), 'evening', ask('loan'))!.gains).toContain(`${loan.odds}% chance`);
  });

  test('a granted loan pays out and leaves the house owing', () => {
    const { state, results } = dine(ask('loan'));
    expect(state.denarii).toBe(500 - DINNER.assesPerGuest + DINNER.loanAsses);
    expect(state.obligations).toEqual([expect.objectContaining({ personId: guestIds()[0], direction: 'youOwe' })]);
    expect(results[0].outcome).toContain('owe him a favour');
  });

  test('a refused one costs the dinner and nothing more', () => {
    const { state, results } = dine(ask('loan'), 0.999);
    expect(state.denarii).toBe(500 - DINNER.assesPerGuest);
    expect(state.obligations).toHaveLength(0);
    expect(results[0].outcome).toContain('refused');
  });

  test('cannot be asked of a man already owed', () => {
    useGameStore.setState({ obligations: dine(ask('loan')).state.obligations });
    expect(favourOptions(store(), guestIds()[0]).every(f => f.locked)).toBe(true);
    expect(findOption(store(), 'evening', ask('loan'))).toBeNull();
  });

  test('votes are offered only during a campaign, and pledge the guest', () => {
    const id = guestIds()[0];
    expect(favourOptions(store(), id).map(f => f.id)).not.toContain('votes');
    useGameStore.setState({ campaigning: 'quaestor' });
    expect(dine(ask('votes')).state.campaignVotes[id]).toBe('for');
  });

  test('a written favour brings its own card, cast with the guest', () => {
    const id = guestIds()[1];
    expect(favourOptions(store(), id).find(f => f.id === WRITTEN.id)!.label).toBe(`A word from ${leader(id).name}`);
    const { state } = dine(ask(WRITTEN.id, id));
    expect(state.pendingEvents).toContainEqual(expect.objectContaining({
      defId: WRITTEN.id,
      cast: { guest: { source: 'leader', id, name: leader(id).name } },
    }));
    expect(state.obligations).toHaveLength(1);
  });

  test('a written favour keeps to its seasons', () => {
    const id = guestIds()[0];
    WRITTEN.seasons = [(store().seasonIndex + 1) % 4];
    expect(favourOptions(store(), id).map(f => f.id)).not.toContain(WRITTEN.id);
    delete WRITTEN.seasons;
  });

  test('the lint wants a guest role on a written favour', () => {
    const refs = { images: new Set(['portrait-paterfamilias']), effects: {} as never };
    const bare = { ...WRITTEN, cast: [], cards: [{ ...WRITTEN.cards[0], title: 'x', body: 'y', choices: [
      { id: 'ok', label: 'Ok', success: {} },
    ] }], favour: { label: 'x', gains: 'y' } };
    expect(lintPackage(bare, refs)).toEqual([expect.stringContaining("'guest'")]);
  });
});

describe('a furnished table', () => {
  const furnish = (...furnishings: string[]) =>
    useGameStore.setState({ house: { ...store().house, furnishings } });
  const effect = (id: string) => getFurnishingDefinition(id)!.effect;

  test('couches and a cook raise what a tie wins, and say so', () => {
    furnish('dining-couches', 'kitchen-cook');
    const gain = DINNER.relationshipGain + effect('dining-couches').dinnerRegard! + effect('kitchen-cook').dinnerRegard!;
    const id = guestIds()[0];
    const before = leader(id).relationship;
    const offered = findOption(store(), 'evening', tie([id]))!.gains;
    expect(offered).toContain(`+${gain}`);
    expect(offered).toContain('Better couches');
    const { state } = dine(tie([id]));
    expect(state.clans.flatMap(c => c.leaders).find(l => l.id === id)!.relationship)
      .toBe(Math.min(100, before + gain));
  });

  test("silver and a cook raise a favour's odds, listed with what moves them", () => {
    const id = guestIds()[0];
    const loan = () => favourOptions(store(), id).find(f => f.id === 'loan')!;
    const bare = loan().odds;
    furnish('silver-plate', 'kitchen-cook');
    const added = effect('silver-plate').dinnerOdds! + effect('kitchen-cook').dinnerOdds!;
    expect(loan().odds).toBe(Math.min(DINNER.maxOdds, bare + added));
    expect(loan().factors.map(f => f.label)).toContain('Silver on the table');
  });
});

test('a dinner survives a save and load', async () => {
  const choice = ask('loan');
  store().setBlockChoice('evening', choice);
  await saveProvider.save(store());
  useGameStore.setState({ seasonPlan: { morning: null, midday: null, afternoon: null, evening: null } });
  expect((await saveProvider.load())!.seasonPlan!.evening).toEqual(choice);
});

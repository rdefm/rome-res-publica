// Household staff ticket 14 — unusual people offer themselves, through the store
// with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { EVENT_PACKAGES } from '../src/data/packages';
import { viewCard } from '../src/engine/cardRunner';
import { getEventPackage, isEventEligible } from '../src/engine/eventEngine';
import { HOUSEHOLD_ROLES, STAFF_ROLES } from '../src/data/staffRoles';
import { STAFF_OFFERS } from '../src/data/staffOffers';

const store = () => useGameStore.getState();

const OFFERS = STAFF_OFFERS.map(o => ({
  ...o,
  pkg: EVENT_PACKAGES.find(p => p.cards[0].choices.some(
    c => c.success.effects?.includes(`hireStaff:${o.role}:${o.name}`)))!,
}));

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500, pendingEvents: [], activeEvent: null,
    flags: { messanaResolved: true },
  });
});

function open(id: string) {
  useGameStore.setState({
    activeEvent: { defId: id, firedAtTurn: store().turnNumber, targetCharacterId: 'pc-1' },
  });
}

it('has an offer for each household role, under names no search draws', () => {
  expect(new Set(STAFF_OFFERS.map(o => o.role))).toEqual(new Set(HOUSEHOLD_ROLES.map(r => r.id)));
  const searched = STAFF_ROLES.flatMap(r => r.names);
  expect(STAFF_OFFERS.filter(o => searched.includes(o.name))).toEqual([]);
});

it('has every person an offer package names written down', () => {
  const named = EVENT_PACKAGES.filter(p => p.id.startsWith('evt-offer-'))
    .flatMap(p => p.cards.flatMap(c => c.choices))
    .flatMap(c => c.success.effects?.match(/hireStaff:\w+:\w+/) ?? []);
  expect(named.sort()).toEqual(STAFF_OFFERS.map(o => `hireStaff:${o.role}:${o.name}`).sort());
});

describe.each(OFFERS)('$name', ({ name, role, origin, age, traits, pkg }) => {
  const choices = () => viewCard(getEventPackage(pkg.id)!, undefined, store(), undefined)!.choices;
  const hire = () => pkg.cards[0].choices.find(c => c.success.effects?.includes('hireStaff'))!;
  const decline = () => pkg.cards[0].choices.find(c => c !== hire())!;

  it('comes only while the role is empty and the past is recent enough', () => {
    expect(isEventEligible(pkg, store())).toBe(true);
    useGameStore.setState({ year: -260 });
    expect(isEventEligible(pkg, store())).toBe(true);
    useGameStore.setState({ year: -259 });
    expect(isEventEligible(pkg, store())).toBe(false);
    useGameStore.setState({
      year: -264,
      staff: [{
        id: 'x', name: 'Dama', age: 30, role, origin: 'A freedman',
        skills: { rhetoric: 1, martial: 1, intrigus: 1 }, traits: [], loyalty: 75, wage: 3,
      }],
    });
    expect(isEventEligible(pkg, store())).toBe(false);
  });

  it('joins as written, with what is hidden flagged before the choice', () => {
    open(pkg.id);
    const line = choices().find(c => c.id === hire().id)!.success.map(l => l.text).join('\n');
    expect(line).toContain(`${name} joins as your`);
    expect(line.includes(`Something is not clear`)).toBe(traits.some(t => t.hidden));

    store().resolveEvent(hire().id);
    const [joined] = store().staff;
    expect(joined).toMatchObject({ name, role, origin, age });
    expect(joined.traits).toEqual(traits);
    expect(line).toContain(`${joined.wage} `);
    expect(store().denarii).toBe(500 - hire().cost!.denarii!);
  });

  it('can be declined, and does not come back', () => {
    open(pkg.id);
    expect(decline().cost).toBeUndefined();
    store().resolveEvent(decline().id);
    expect(store().staff).toHaveLength(0);
    expect(store().denarii).toBe(500);
    expect(isEventEligible(pkg, store())).toBe(false);
  });

  it('does not come back after joining and being let go', () => {
    open(pkg.id);
    store().resolveEvent(hire().id);
    useGameStore.setState({ staff: [] });
    expect(isEventEligible(pkg, store())).toBe(false);
  });

  it('survives a save and reload', async () => {
    open(pkg.id);
    store().resolveEvent(hire().id);
    await saveProvider.save(store());
    const loaded = await saveProvider.load();
    expect(loaded?.staff).toEqual(store().staff);
  });
});

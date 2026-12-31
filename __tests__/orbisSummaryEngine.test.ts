// v2 revisions 16 — the Orbis summary rows: what each says, which need the
// player, and where agenda items land.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { describeOrbis } from '../src/engine/orbisSummaryEngine';
import { describeRoma } from '../src/engine/romaSummaryEngine';
import { generateAgenda } from '../src/engine/agendaEngine';
import { useGameStore, type GameState } from '../src/state/gameStore';

function quietState(overrides: Partial<GameState> = {}): GameState {
  useGameStore.getState().startGame('standard');
  return { ...useGameStore.getState(), armies: [], campaignLog: null, ...overrides } as GameState;
}

const army = (overrides = {}) => ({
  id: 'a1', name: 'Legio I', owner: 'player', commanderId: null, location: 'latium',
  stationedCityId: 'latium', units: [], stance: 'give_battle', ordersThisSeason: null,
  fatigued: false, unpaidSeasons: 0, ...overrides,
}) as any;

const withCity = (s: GameState, id: string, change: object): GameState =>
  ({ ...s, cities: s.cities.map(c => (c.id === id ? { ...c, ...change } : c)) });

const otherCity = (s: GameState) => s.cities.find(c => c.id !== 'latium')!.id;

describe('describeOrbis', () => {
  test('offers the replay only while there are movements to watch', () => {
    expect(describeOrbis(quietState()).movements).toBeNull();
    expect(describeOrbis(quietState({ campaignLog: { turnNumber: 1, entries: [] } })).movements).toBeNull();

    const view = describeOrbis(quietState({
      campaignLog: {
        turnNumber: 1,
        entries: [{ type: 'move', armyId: 'a1', armyName: 'Legio I', from: 'latium', to: 'campania', text: '' }],
      } as any,
    }));
    expect(view.movements?.summary).toBe('1 army moved · watch');
    expect(view.hot.map).toBe(true);
  });

  test('lists the house’s armies, and marks an unpaid one', () => {
    const view = describeOrbis(quietState({
      armies: [army({ unpaidSeasons: 1 }), army({ id: 'a2', owner: 'carthage' })],
    }));
    expect(view.armies.legions.map(r => r.sheet)).toEqual([{ kind: 'region', id: 'latium', armyId: 'a1' }]);
    expect(view.armies.legions[0].hot).toBe(true);
    expect(view.hot.armies).toBe(true);
  });

  test('an open officer post needs the player, in Orbis and in Roma', () => {
    const s = quietState();
    const man = s.family.find(c => c.isPlayer)!;
    const state = {
      ...s,
      family: [{ ...man, age: 30, warService: [{ year: s.year }] }],
      commands: [{
        id: 'c1', holderId: 'x', holderOwner: 'player', posts: [], petitions: [], refused: [],
        warChest: 0, expiresSeason: 9,
      }],
    } as unknown as GameState;

    const view = describeOrbis(state);
    expect(view.armies.officers.summary).toMatch(/open to your house/);
    expect(view.armies.officers.hot).toBe(true);
    expect(describeRoma(state).senate.war.hot).toBe(true);
    expect(describeOrbis({ ...state, commands: [] }).armies.officers.hot).toBe(false);
  });

  test('an army with no commander needs the player', () => {
    const row = (overrides: object) =>
      describeOrbis(quietState({ armies: [army(overrides)] })).armies.legions[0];
    expect(row({}).hot).toBe(true);
    expect(row({ commanderId: 'x' }).hot).toBe(false);
  });

  test('a campaign with officer decisions waiting needs the player', () => {
    const s = quietState();
    const id = otherCity(s);
    const row = (resolved: boolean) => describeOrbis(withCity(s, id, { officerVolunteer: { resolved } }))
      .armies.campaigns.find(r => r.sheet.kind === 'city' && r.sheet.id === id)!;
    expect(row(false).hot).toBe(true);
    expect(row(true).hot).toBe(false);
  });

  test('a city with a campaign, revolt or cohorts opens on its military tab', () => {
    const s = quietState();
    const id = otherCity(s);
    const view = describeOrbis(withCity(s, id, { revoltActive: true }));
    const row = view.armies.campaigns.find(r => r.sheet.kind === 'city' && r.sheet.id === id)!;
    expect(row.sheet).toEqual({ kind: 'city', id, tab: 'military' });
    expect(row.hot).toBe(true);
  });

  test('holdings list Latium and any city the house has a foot in', () => {
    const s = quietState();
    const id = otherCity(s);
    const ids = (state: GameState) =>
      describeOrbis(state).holdings.cities.map(r => r.sheet.kind === 'city' && r.sheet.id);
    const bare = withCity(s, id, { localSupport: 0, ownedAssets: [], playerGovernor: null, playerAmbassador: null });
    expect(ids(bare)).toContain('latium');
    expect(ids(bare)).not.toContain(id);
    expect(ids(withCity(bare, id, { localSupport: 10 }))).toContain(id);
  });

  test('every city abroad can still be reached', () => {
    const s = quietState();
    expect(describeOrbis(s).holdings.abroad).toHaveLength(s.cities.filter(c => c.id !== 'latium').length);
  });
});

describe('agenda links into Orbis', () => {
  test('an unpaid army lands on Armies with its region sheet', () => {
    const item = generateAgenda(quietState({ armies: [army({ unpaidSeasons: 1 })] }))
      .find(i => i.id === 'agenda-critical-army-unpaid-a1')!;
    expect(item.target).toEqual({
      tab: 'Orbis', section: 'armies', sheet: { kind: 'region', id: 'latium', armyId: 'a1' },
    });
  });

  test('a province without a governor lands on Holdings, and is marked there', () => {
    const base = quietState({ heldOffices: ['praetor'] });
    const id = otherCity(base);
    const s = withCity(base, id, { status: 'incorporated', playerGovernor: null });
    const item = generateAgenda(s).find(i => i.id === `agenda-governor-idle-${id}`)!;
    expect(item.target).toEqual({ tab: 'Orbis', section: 'holdings', sheet: { kind: 'city', id } });

    const view = describeOrbis(s);
    expect(view.holdings.cities.find(r => r.sheet.kind === 'city' && r.sheet.id === id)?.hot).toBe(true);
    expect(view.hot.holdings).toBe(true);
  });
});

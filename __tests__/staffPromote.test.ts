// Household staff ticket 12 — promoting a client who has been well looked after,
// through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { tendClients } from '../src/engine/clientEngine';
import { mayPromote, promotedStaff } from '../src/engine/staffPromote';
import { BALANCE } from '../src/data/balance';
import type { Client } from '../src/models/client';
import type { Staff } from '../src/models/staff';

const store = () => useGameStore.getState();
const NEEDED = BALANCE.clients.promoteSeasons;
const { max } = BALANCE.clients.attention;

const client = (over: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Corvus', type: 'muscle', flavourTitle: 'Porter', flavourText: '',
  bonus: { martialBonus: 2 }, acquiredTurn: 1, wealthClass: 'fourth', tribe: 'city', ...over,
});

const eligible = (over: Partial<Client> = {}) => client({ attendedSeasons: NEEDED, ...over });

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500, clients: [], staff: [],
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
});

const season = (clients: Client[], received: boolean, turn = 5) =>
  tendClients(clients, received, 1, turn).clients;

describe('seasons looked after', () => {
  it('counts each season fully attended, up to what is needed', () => {
    let clients = [client()];
    for (let i = 0; i < NEEDED + 2; i++) clients = season(clients, true, i);
    expect(clients[0].attendedSeasons).toBe(NEEDED);
  });

  it('starts again after one neglected season, even one following a received one', () => {
    let clients = season(season([client()], true, 1), true, 2);
    expect(clients[0].attendedSeasons).toBe(2);
    clients = season(clients, false, 3);
    expect(clients[0].attendedSeasons).toBe(0);
  });

  it('counts a season in which a gift was given', () => {
    useGameStore.setState({
      clients: [client({ attention: max - 1, attendedSeasons: 1 })],
      house: { ...store().house, grain: 2 },
    });
    store().giveGrain('c1');
    const [tended] = season(store().clients, false, store().turnNumber);
    expect(tended.attendedSeasons).toBe(2);
    // The gift counts for its own season only.
    expect(season([tended], false, store().turnNumber + 1)[0].attendedSeasons).toBe(0);
  });

  it('lets grain stand in for receiving an unproven client, once a season', () => {
    useGameStore.setState({
      clients: [client({ attention: max, attendedSeasons: NEEDED - 1 })],
      house: { ...store().house, grain: 3 },
    });
    store().giveGrain('c1');
    store().giveGrain('c1');
    expect(store().house.grain).toBe(2);
    expect(season(store().clients, false, store().turnNumber)[0].attendedSeasons).toBe(NEEDED);
  });

  it('counts grain given while the pater is held captive, and otherwise stands still', () => {
    useGameStore.setState({
      clients: [
        client({ attention: max - 1, attendedSeasons: 1 }),
        client({ id: 'c2', attention: max - 1, attendedSeasons: 1 }),
      ],
      house: { ...store().house, grain: 2 },
      family: store().family.map(c => (c.isPlayer ? { ...c, captivity: { captor: 'Carthage' } as never } : c)),
    });
    store().giveGrain('c1');
    store().endSeason();
    const count = (id: string) => store().clients.find(c => c.id === id)!.attendedSeasons;
    expect(count('c1')).toBe(2);
    expect(count('c2')).toBe(1);
  });

  it('is counted at the season’s end', () => {
    useGameStore.setState({
      clients: [client()],
      seasonPlan: { morning: { option: 'receive-clients' }, midday: null, afternoon: null, evening: null },
    });
    store().endSeason();
    expect(store().clients.find(c => c.id === 'c1')!.attendedSeasons).toBe(1);
  });
});

describe('promoting', () => {
  it('is refused before the count is complete and to provincial clients', () => {
    useGameStore.setState({
      clients: [
        client({ id: 'new', attendedSeasons: NEEDED - 1 }),
        eligible({ id: 'far', isProvincialClient: true }),
      ],
    });
    for (const id of ['new', 'far']) {
      expect(mayPromote(store().clients.find(c => c.id === id)!)).toBe(false);
      expect(store().promoteClient(id, 'bodyguard')).toBe(false);
    }
    expect(store().staff).toEqual([]);
    expect(store().clients).toHaveLength(2);
  });

  it('turns the client into the staff member shown beforehand', () => {
    useGameStore.setState({ clients: [eligible()] });
    const shown = promotedStaff(store(), 'c1', 'bodyguard')!;

    expect(store().promoteClient('c1', 'bodyguard')).toBe(true);
    expect(store().clients).toEqual([]);
    const [hired] = store().staff;
    expect(hired).toEqual(expect.objectContaining({
      name: 'Corvus', role: 'bodyguard', skills: shown.skills, wage: shown.wage, age: shown.age,
      loyalty: BALANCE.staff.promotedLoyalty,
    }));
    expect(hired.loyalty).toBeGreaterThan(BALANCE.staff.startLoyalty);
    expect(hired.wage).toBeGreaterThan(0);
  });

  it('gives skills by the kind of client', () => {
    useGameStore.setState({ clients: [eligible(), eligible({ id: 'c2', name: 'Fadius', type: 'votingSway' })] });
    const muscle = promotedStaff(store(), 'c1', 'adviser')!.skills;
    const voter = promotedStaff(store(), 'c2', 'adviser')!.skills;
    expect(muscle.martial).toBeGreaterThan(voter.martial);
    expect(voter.rhetoric).toBeGreaterThan(muscle.rhetoric);
  });

  it('asks before replacing the holder of a filled role, who hands on the charge', () => {
    const paterId = store().family.find(c => c.isPlayer)!.id;
    useGameStore.setState({ clients: [eligible()] });
    const holder: Staff = { ...promotedStaff(store(), 'c1', 'bodyguard')!, id: 'old', name: 'Ursus', assignedTo: paterId };
    useGameStore.setState({ staff: [holder] });

    expect(store().promoteClient('c1', 'bodyguard')).toBe(false);
    expect(store().clients).toHaveLength(1);

    expect(store().promoteClient('c1', 'bodyguard', true)).toBe(true);
    expect(store().staff).toEqual([expect.objectContaining({ name: 'Corvus', assignedTo: paterId })]);
  });

  it('survives a save and reload', async () => {
    useGameStore.setState({
      clients: [eligible(), client({ id: 'c2', attendedSeasons: 2, giftedOnTurn: 3 })],
    });
    store().promoteClient('c1', 'steward');
    await saveProvider.save(store());
    const loaded = (await saveProvider.load())!;
    expect(loaded.staff.map(s => s.name)).toEqual(['Corvus']);
    expect(loaded.clients).toEqual([expect.objectContaining({ attendedSeasons: 2, giftedOnTurn: 3 })]);
  });
});

describe('taken on as a lieutenant', () => {
  it('leaves the client list and can take a post, replacing no one', () => {
    useGameStore.setState({ clients: [eligible(), eligible({ id: 'c2', name: 'Varro' })] });
    expect(store().promoteClient('c1', 'lieutenant')).toBe(true);
    expect(store().promoteClient('c2', 'lieutenant')).toBe(true);
    expect(store().clients).toEqual([]);
    expect(store().staff.map(s => s.role)).toEqual(['lieutenant', 'lieutenant']);
  });
});

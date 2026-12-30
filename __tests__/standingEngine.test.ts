import { VOTE_ASSEMBLIES } from '../src/data/voteBlocks';
import { VOTE_TYPES } from '../src/data/voteStanding';
import { buildClient } from '../src/engine/clientEngine';
import { STARTING_CLANS } from '../src/data/startingClans';
import { EVENT_PACKAGES } from '../src/data/packages';
import { getBlockStandings, standingLeans, StandingState } from '../src/engine/standingEngine';
import type { AssemblyId, VoteBlockId } from '../src/models/vote';
import type { Client } from '../src/models/client';

const client = (over: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Titus Volusius', type: 'muscle', flavourTitle: 'Veteran', flavourText: '',
  bonus: {}, acquiredTurn: 1, wealthClass: 'third', tribe: 'country', ...over,
});

const state = (over: Partial<StandingState> = {}): StandingState => ({
  clients: [], obligations: [], clans: [], honouredDead: [], house: null as any,
  munificenceUsage: {}, turnNumber: 10, familyRank: 'plebeian', ...over,
});

const sway = (s: StandingState, assembly: AssemblyId, block: VoteBlockId) =>
  getBlockStandings(s, assembly).find(b => b.block.id === block)!.sway;

const leader = (over: object = {}) => ({ id: 'l1', name: 'M. Valerius', votes: 16, rank: 'plebeian', ...over });
const clans = (l = leader()) => [{ id: 'valerii', leaders: [l] }] as any;
const owed = [{ id: 'o1', personId: 'l1', direction: 'theyOwe' }] as any;

describe('standingEngine', () => {
  test('returns the assembly blocks in voting order, unmoved with nothing built', () => {
    for (const id of ['centuries', 'tribes', 'plebs'] as AssemblyId[]) {
      const standings = getBlockStandings(state(), id);
      expect(standings.map(b => b.block.id)).toEqual(VOTE_ASSEMBLIES[id].blocks.map(b => b.id));
      expect(standings.every(b => b.sway === 0 && b.sources.length === 0)).toBe(true);
    }
  });

  test('every vote type names a real assembly', () => {
    for (const type of VOTE_TYPES) expect(VOTE_ASSEMBLIES[type.assembly]).toBeDefined();
  });

  test('a recruit is given a class and a tribe', () => {
    const veteran = buildClient('c', 'Titus', 'muscle', 'Veteran', '', 1, () => 0.5);
    expect(veteran).toMatchObject({ wealthClass: 'third', tribe: 'country' });
    const stranger = buildClient('c', 'Titus', 'votingSway', 'Client', '', 1, () => 0.5);
    expect(stranger).toMatchObject({ wealthClass: 'second', tribe: 'country' });
  });

  test('a client counts in their own class and tribe only', () => {
    const s = state({ clients: [client()] });
    expect(sway(s, 'centuries', 'third')).toBeGreaterThan(0);
    expect(sway(s, 'centuries', 'fifth')).toBe(0);
    expect(sway(s, 'tribes', 'country')).toBeGreaterThan(0);
    expect(sway(s, 'tribes', 'city')).toBe(0);
  });

  test('a neglected client counts less, and a provincial one not at all', () => {
    const full = sway(state({ clients: [client()] }), 'tribes', 'country');
    const neglected = sway(state({ clients: [client({ attention: 1 })] }), 'tribes', 'country');
    expect(neglected).toBeGreaterThan(0);
    expect(neglected).toBeLessThan(full);
    const far = client({ isProvincialClient: true, wealthClass: undefined, tribe: undefined });
    expect(sway(state({ clients: [far] }), 'tribes', 'country')).toBe(0);
  });

  test('an owed favour brings the leader\'s followers to every block', () => {
    const s = state({ clans: clans(), obligations: owed });
    expect(getBlockStandings(s, 'centuries').every(b => b.sway > 0)).toBe(true);
    const youOwe = [{ ...owed[0], direction: 'youOwe' }];
    expect(sway(state({ clans: clans(), obligations: youOwe }), 'centuries', 'first')).toBe(0);
    const spent = [{ ...owed[0], settled: { how: 'spent', turn: 2 } }];
    expect(sway(state({ clans: clans(), obligations: spent }), 'centuries', 'first')).toBe(0);
  });

  test('a marriage tie brings followers too, and a proscribed leader brings none', () => {
    expect(sway(state({ clans: clans(leader({ married: true })) }), 'tribes', 'city')).toBeGreaterThan(0);
    const gone = clans(leader({ married: true, proscribed: true }));
    expect(sway(state({ clans: gone, obligations: owed }), 'tribes', 'city')).toBe(0);
  });

  test('ancestors and spoils sway the rich, not the city', () => {
    const ancestors = state({ honouredDead: [{ id: 'a' } as any] });
    const spoils = state({
      house: { furnishings: [], storedFurnishings: [], spoils: [{ id: 's', turnNumber: 10 }] } as any,
    });
    for (const s of [ancestors, spoils]) {
      expect(sway(s, 'centuries', 'first')).toBeGreaterThan(0);
      expect(sway(s, 'centuries', 'unarmed')).toBe(0);
      expect(sway(s, 'tribes', 'country')).toBeGreaterThan(0);
      expect(sway(s, 'tribes', 'city')).toBe(0);
    }
  });

  test('money spent in public sways the city, and is forgotten', () => {
    const feast = state({ munificenceUsage: { 'public-feast': { lastUsedTurn: 10 } } });
    const games = state({ munificenceUsage: { 'grand-games': { lastUsedTurn: 10 } } });
    for (const s of [feast, games]) {
      expect(sway(s, 'tribes', 'city')).toBeGreaterThan(0);
      expect(sway(s, 'tribes', 'country')).toBe(0);
      expect(sway(s, 'centuries', 'unarmed')).toBeGreaterThan(0);
      expect(sway(s, 'centuries', 'first')).toBe(0);
    }
    expect(sway(games, 'tribes', 'city')).toBeGreaterThan(sway(feast, 'tribes', 'city'));
    expect(sway({ ...games, turnNumber: 40 }, 'tribes', 'city')).toBe(0);
  });

  test('a patrician moves the plebs with much less weight, and only there', () => {
    const base = { clients: [client()], clans: clans(), obligations: owed };
    const plebeian = state(base);
    const patrician = state({ ...base, familyRank: 'patrician' });
    expect(sway(patrician, 'plebs', 'country')).toBeGreaterThan(0);
    expect(sway(patrician, 'plebs', 'country')).toBeLessThan(sway(plebeian, 'plebs', 'country') / 2);
    expect(sway(patrician, 'tribes', 'country')).toBe(sway(plebeian, 'tribes', 'country'));
    const rich = state({ familyRank: 'patrician', honouredDead: [{ id: 'a' } as any], munificenceUsage: { 'public-feast': { lastUsedTurn: 10 } } });
    expect(getBlockStandings(rich, 'plebs').every(b => b.sway === 0)).toBe(true);
  });

  test('a patrician\'s tie to another patrician does not reach the plebs', () => {
    const s = state({ familyRank: 'patrician', clans: clans(leader({ rank: 'patrician', married: true })), obligations: owed });
    expect(sway(s, 'plebs', 'city')).toBe(0);
    expect(sway(s, 'tribes', 'city')).toBeGreaterThan(0);
  });

  test('there are plebeian leaders as well as patrician ones', () => {
    const ranks = STARTING_CLANS.flatMap(c => c.leaders).map(l => l.rank);
    expect(new Set(ranks)).toEqual(new Set(['patrician', 'plebeian']));
  });

  test('an event grants a favour owed to the house', () => {
    const pkg = EVENT_PACKAGES.find(p => p.id === 'pkg-clan-leader-short')!;
    const effects = pkg.cards[0].choices.map(c => c.success.effects);
    expect(effects.filter(e => e?.includes('createObligation:{asker}:theyOwe'))).toHaveLength(2);
  });

  test('leans add the sway to the block, held within bounds', () => {
    const leans = standingLeans(getBlockStandings(state({ clients: [client()] }), 'tribes'));
    expect(leans.city).toBe(0.5);
    expect(leans.country).toBeGreaterThan(0.5);
    const huge = state({ clients: Array.from({ length: 50 }, (_, i) => client({ id: `c${i}` })) });
    expect(standingLeans(getBlockStandings(huge, 'tribes')).country).toBe(0.95);
  });
});

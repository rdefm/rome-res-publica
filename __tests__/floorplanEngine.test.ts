jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { describeHouse, type FloorplanRoom } from '../src/engine/floorplanEngine';
import { withMask } from '../src/engine/inheritanceEngine';
import { applyCommanderFate } from '../src/engine/battle/armyBattleBridge';
import { useGameStore, type GameState } from '../src/state/gameStore';

const INITIAL = useGameStore.getState() as GameState;

function makeState(overrides: Partial<GameState> = {}): GameState {
  // The opening Claudius secret is cleared so a test starts from a quiet house.
  return { ...INITIAL, pendingAmbitionScopes: [], secrets: [], ...overrides };
}

const room = (rooms: FloorplanRoom[], id: string) => rooms.find(r => r.id === id)!;
const roomOf = (rooms: FloorplanRoom[], characterId: string) =>
  rooms.filter(r => r.occupants.some(o => o.id === characterId)).map(r => r.id);

const pater = INITIAL.family.find(c => c.isPlayer)!;
const member = (id: string, role: string, extra: object = {}) =>
  ({ ...pater, id, name: `${id} Test`, role, isPlayer: false, corruptionScore: 0, ...extra }) as any;

const FAMILY = [
  pater,
  member('wife', 'spouse'),
  member('daughter', 'daughter'),
  member('son', 'son'),
  member('brother', 'brother'),
];

describe('describeHouse', () => {
  test('lists every room of the fixed plan, in the same order whatever the state', () => {
    const ids = describeHouse(makeState()).map(r => r.id);
    expect(ids).toEqual([
      'door', 'cubiculum-master', 'atrium', 'cubiculum-daughters', 'cubiculum-sons',
      'cubiculum-spare', 'ala-left', 'ala-right', 'stores', 'tablinum',
      'triclinium', 'kitchen', 'hortus',
    ]);
    expect(describeHouse(makeState({ family: [] })).map(r => r.id)).toEqual(ids);
  });

  test('each family member at home is in one room', () => {
    const rooms = describeHouse(makeState({ family: FAMILY }));
    expect(roomOf(rooms, pater.id)).toEqual(['tablinum']);
    expect(roomOf(rooms, 'wife')).toEqual(['atrium']);
    expect(roomOf(rooms, 'daughter')).toEqual(['atrium']);
    expect(roomOf(rooms, 'son')).toEqual(['cubiculum-sons']);
    expect(roomOf(rooms, 'brother')).toEqual(['cubiculum-spare']);
  });

  test('a captive, a posted governor and a commander in the field are not at home', () => {
    const rooms = describeHouse(makeState({
      family: [
        pater,
        member('son', 'son', { captivity: { status: 'imprisoned', demandDenarii: 0, capturedTurn: 1 } }),
        member('wife', 'spouse'),
        member('brother', 'brother'),
      ],
      cities: [{ ...INITIAL.cities[0], playerGovernor: { characterId: 'wife' } as any }],
      armies: [{ commanderId: 'brother', location: 'sicilia' } as any],
    }));
    expect(roomOf(rooms, 'son')).toEqual([]);
    expect(roomOf(rooms, 'wife')).toEqual([]);
    expect(roomOf(rooms, 'brother')).toEqual([]);
  });

  test('a commander whose army is in Latium still sleeps at home', () => {
    const rooms = describeHouse(makeState({
      family: [pater, member('brother', 'brother')],
      armies: [{ commanderId: 'brother', location: 'latium' } as any],
    }));
    expect(roomOf(rooms, 'brother')).toEqual(['cubiculum-spare']);
  });

  test('a quiet house marks no room', () => {
    const rooms = describeHouse(makeState({ family: FAMILY }));
    expect(rooms.flatMap(r => r.alerts)).toEqual([]);
  });

  test('a family matter marks the room its subject is in', () => {
    const rooms = describeHouse(makeState({
      family: [pater, member('son', 'son', { corruptionScore: 95 })],
    }));
    expect(room(rooms, 'cubiculum-sons').alerts).toHaveLength(1);
    expect(room(rooms, 'tablinum').alerts).toHaveLength(0);
  });

  test('a birth to name marks the master bedroom', () => {
    const rooms = describeHouse(makeState({ pendingBirthNaming: {} as any }));
    expect(room(rooms, 'cubiculum-master').alerts).toHaveLength(1);
  });

  test('a new ambition to choose marks the tablinum', () => {
    const rooms = describeHouse(makeState({ pendingAmbitionScopes: ['family'] }));
    expect(room(rooms, 'tablinum').alerts).toHaveLength(1);
  });

  test('ancestor masks count the recorded honoured dead', () => {
    const dead = { id: 'a-1', name: 'Marcus', age: 60, turnNumber: 4, rememberedDetail: 'x' };
    expect(room(describeHouse(makeState()), 'ala-left').caption).toBe('no masks yet');
    expect(room(describeHouse(makeState({ honouredDead: [dead] })), 'ala-left').caption).toBe('1 ancestor mask');
  });
});

describe('who gets a mask', () => {
  const man = (heldOffices: string[], extra: object = {}) => member('uncle', 'brother', { age: 50, heldOffices, ...extra });

  test('anyone who held a curule office, head of the house or not', () => {
    expect(withMask([], man(['quaestor', 'praetor']), [], 9)).toEqual([
      { id: 'uncle', name: 'uncle Test', age: 50, turnNumber: 9, rememberedDetail: 'who served Rome as Praetor' },
    ]);
  });

  test('not a man whose only offices were lower ones', () => {
    expect(withMask([], man(['quaestor', 'tribune']), [], 9)).toEqual([]);
    expect(withMask([], man([]), [], 9)).toEqual([]);
  });

  test("the player's own offices count, another member's do not borrow them", () => {
    expect(withMask([], man([], { isPlayer: true }), ['consul'], 9)).toHaveLength(1);
    expect(withMask([], man([]), ['consul'], 9)).toEqual([]);
  });

  test('a commander killed in battle gets his mask', () => {
    const slice = {
      family: [pater, man(['consul'])], flags: {}, pendingEvents: [], pendingSuccession: null,
      cadetBranch: null, pendingEpilogue: null, honouredDead: [],
    };
    const result = applyCommanderFate('uncle', 'killed', slice, {
      turnNumber: 5, playerCharacterId: pater.id, heldOffices: [], gensName: 'Junia', rng: () => 0.5,
    });
    expect(result.slice.honouredDead.map(d => d.id)).toEqual(['uncle']);
  });

  test('a house secret or demand marks the tablinum', () => {
    const rooms = describeHouse(makeState({ pendingSecretDemand: { leaderId: 'x' } as any }));
    expect(room(rooms, 'tablinum').alerts.map(a => a.id)).toEqual(['agenda-secret-demand-pending']);
  });

  test('only the Sergii begin with masks', () => {
    useGameStore.getState().startGame('sergii');
    expect(useGameStore.getState().honouredDead.length).toBeGreaterThan(0);
    useGameStore.getState().startGame('standard');
    expect(useGameStore.getState().honouredDead).toEqual([]);
  });
});

import { describeHouse, type FloorplanRoom } from '../src/engine/floorplanEngine';
import { applySuccession } from '../src/engine/inheritanceEngine';
import { useGameStore, type GameState } from '../src/state/gameStore';

const INITIAL = useGameStore.getState() as GameState;

function makeState(overrides: Partial<GameState> = {}): GameState {
  return { ...INITIAL, pendingAmbitionScopes: [], ...overrides };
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

describe('honoured dead', () => {
  test('succession records the dead head of the house', () => {
    const state = makeState({
      family: [member('son', 'son', { age: 25 })],
      pendingSuccession: {
        deceasedId: 'old', deceasedName: 'Marcus', deceasedAge: 61,
        rememberedDetail: 'who served Rome as Consul', eligibleHeirIds: ['son'],
      },
      turnNumber: 9,
    });
    expect(applySuccession(state, 'son', false).honouredDead).toEqual([
      { id: 'old', name: 'Marcus', age: 61, turnNumber: 9, rememberedDetail: 'who served Rome as Consul' },
    ]);
  });

  test('a head of the house removed by a court gets no mask', () => {
    const state = makeState({
      family: [member('son', 'son', { age: 25 })],
      pendingSuccession: {
        deceasedId: 'old', deceasedName: 'Marcus', deceasedAge: 61,
        rememberedDetail: 'x', eligibleHeirIds: ['son'], unhonoured: true,
      },
    });
    expect(applySuccession(state, 'son', false).honouredDead).toBeUndefined();
  });
});

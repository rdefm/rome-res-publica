// v2 revisions 14 — the Domus summary rows: what each says, which need the
// player, and where agenda items land.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { describeDomus } from '../src/engine/domusSummaryEngine';
import { generateAgenda } from '../src/engine/agendaEngine';
import { useGameStore, type GameState } from '../src/state/gameStore';

/** A fresh game with nothing waiting on the player. */
function quietState(overrides: Partial<GameState> = {}): GameState {
  useGameStore.getState().startGame('standard');
  return {
    ...useGameStore.getState(),
    pendingAmbitionScopes: [], secrets: [], clients: [], cases: [],
    ...overrides,
  };
}

const client = (id: string, attention: number) =>
  ({ id, name: `${id} Test`, type: 'muscle', bonus: {}, attention }) as any;

describe('describeDomus', () => {
  test('one row per family member, the pater marked as the player', () => {
    const s = quietState();
    const { family } = describeDomus(s);
    expect(family.map(r => r.sheet)).toEqual(s.family.map(c => ({ kind: 'character', id: c.id })));
    const pater = s.family.find(c => c.isPlayer)!;
    const row = family.find(r => r.title === `${pater.name} (you)`)!;
    expect(row.summary).toContain(`${pater.age}`);
    expect(row.summary).toContain('Strain');
  });

  test('a client close to leaving is hot, sorts first and marks the section', () => {
    const view = describeDomus(quietState({ clients: [client('content', 4), client('neglected', 1)] }));
    expect(view.clients.map(r => r.sheet)).toEqual([
      { kind: 'client', id: 'neglected' },
      { kind: 'client', id: 'content' },
    ]);
    expect(view.clients[0]).toMatchObject({ hot: true });
    expect(view.clients[1]).toMatchObject({ hot: false });
    expect(view.hot.clients).toBe(true);
  });

  test('content clients leave the section unmarked', () => {
    expect(describeDomus(quietState({ clients: [client('content', 4)] })).hot.clients).toBe(false);
  });

  test('a matter listed under Clients does not mark the House too', () => {
    const view = describeDomus(quietState({ clients: [client('neglected', 1)] }));
    expect(view.hot).toMatchObject({ clients: true, house: false });
  });

  test('a leaking roof marks the House section', () => {
    const s = quietState();
    const leaking = { ...s, house: { ...s.house, roofLeaking: true } };
    expect(describeDomus(leaking).hot.house).toBe(true);
  });
});

describe('agenda items name a section and a sheet in Domus', () => {
  const item = (s: GameState, id: string) => generateAgenda(s).find(i => i.id === id)!;

  test('a neglected client opens that client', () => {
    const s = quietState({ clients: [client('neglected', 1)] });
    expect(item(s, 'agenda-warning-client-neglected').target).toEqual({
      tab: 'Domus', section: 'clients', sheet: { kind: 'client', id: 'neglected' },
    });
  });

  test('the leaking roof opens the atrium', () => {
    const s = quietState();
    const leaking = { ...s, house: { ...s.house, roofLeaking: true } };
    expect(item(leaking, 'agenda-warning-roof').target).toEqual({
      tab: 'Domus', section: 'house', sheet: { kind: 'room', id: 'atrium' },
    });
  });

  test('a man coming of age opens his sheet, and his row is hot', () => {
    const s = quietState();
    const son = { ...s.family[0], id: 'son-t', name: 'Son Test', isPlayer: false, role: 'son', age: 17 } as any;
    const grown = { ...s, family: [...s.family, son] };
    expect(item(grown, 'agenda-coming-of-age-son-t').target).toMatchObject({
      tab: 'Domus', section: 'family', sheet: { kind: 'character', id: 'son-t' },
    });
    const view = describeDomus(grown);
    expect(view.family.find(r => r.title === 'Son Test')!.hot).toBe(true);
    expect(view.hot.family).toBe(true);
  });
});

// v2 revisions 15 — the Roma summary rows: what each says, which need the
// player, and where agenda items land.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { describeRoma } from '../src/engine/romaSummaryEngine';
import { generateAgenda } from '../src/engine/agendaEngine';
import { SENATE_CLOSED } from '../src/data/dayBlocks';
import { useGameStore, type GameState } from '../src/state/gameStore';

/** A fresh game, the house holding a Senate seat, with nothing waiting on it. */
function quietState(overrides: Partial<GameState> = {}): GameState {
  useGameStore.getState().startGame('standard');
  const s = useGameStore.getState();
  return {
    ...s,
    senate: { ...s.senate, status: 'member' },
    pendingAmbitionScopes: [], secrets: [], bills: [],
    ...overrides,
  } as GameState;
}

// A Senate-only bill about to fail.
const failing = {
  id: 'b1', name: 'Lex Testia', turnsLeft: 1, support: -5, vote: 'senate',
} as any;
const expiring = (s: GameState) =>
  generateAgenda(s).find(i => i.id === 'agenda-bill-expiring-b1')!;

describe('a failing bill in the agenda', () => {
  test('says how to open the Senate when the midday is not given to it', () => {
    const item = expiring(quietState({ bills: [failing], seasonPlan: {} as any }));
    expect(item.severity).toBe('warning');
    expect(item.detail).toContain(SENATE_CLOSED.notChosen);
  });

  test('asks nothing of a house with no seat', () => {
    const s = quietState({ bills: [failing] });
    const item = expiring({ ...s, senate: { ...s.senate, status: 'outside' } } as GameState);
    expect(item.severity).toBe('info');
    expect(describeRoma({ ...s, bills: [], senate: { ...s.senate, status: 'outside' } } as GameState).attendance?.option)
      .toBe('attend-assembly');
  });

  test('asks nothing when the midday is spent on a case', () => {
    const s = quietState({ bills: [failing], seasonPlan: {} as any });
    const item = expiring({
      ...s, caseWork: [{ caseId: 'c', leadId: 'l', block: 'midday', turnNumber: s.turnNumber }],
    } as any);
    expect(item.severity).toBe('info');
    expect(item.detail).toContain(SENATE_CLOSED.caseWork);
  });

  test('is a plain warning while attending', () => {
    const item = expiring(quietState({
      bills: [failing], seasonPlan: { midday: { option: 'attend-senate' } } as any,
    }));
    expect(item.detail).not.toContain(SENATE_CLOSED.notChosen);
  });
});

describe('describeRoma', () => {
  test('offers the Senate block until it is chosen', () => {
    expect(describeRoma(quietState({ seasonPlan: {} as any })).attendance)
      .toMatchObject({ option: 'attend-senate', chosen: false });
    expect(describeRoma(quietState({ seasonPlan: { midday: { option: 'attend-senate' } } as any }))
      .attendance).toMatchObject({ chosen: true });
  });

  test('one offices row per grown member of the house', () => {
    const s = quietState();
    expect(describeRoma(s).offices.men.map(r => r.sheet.kind === 'offices' && r.sheet.id).sort())
      .toEqual(s.family.filter(c => c.age >= 18).map(c => c.id).sort());
  });

  test('a row for each assembly of voters', () => {
    expect(describeRoma(quietState()).offices.voters.map(r => r.sheet)).toEqual([
      { kind: 'voters', id: 'centuries' },
      { kind: 'voters', id: 'tribes' },
      { kind: 'voters', id: 'plebs' },
    ]);
  });

  test('petitions mark the war row and the Senate, and the agenda item opens it', () => {
    const s = quietState({ commands: [{ petitions: [{}], posts: [], refused: [] }] as any });
    const view = describeRoma(s);
    expect(view.senate.war.hot).toBe(true);
    expect(view.senate.war.summary).toContain('1 petition');
    expect(view.hot.senate).toBe(true);
    expect(generateAgenda(s).find(i => i.id === 'agenda-command-petitions')!.target!.sheet)
      .toEqual({ kind: 'war' });
  });

  test('a secret demand marks the leader’s clan', () => {
    const base = quietState();
    const clan = base.clans[0];
    const s = { ...base, pendingSecretDemand: { leaderId: clan.leaders[0].id } } as GameState;
    expect(describeRoma(s).people.hotClans).toContain(clan.id);
    expect(describeRoma(s).hot.people).toBe(true);
    expect(generateAgenda(s).find(i => i.id === 'agenda-secret-demand-pending')!.target)
      .toMatchObject({ expandedClanId: clan.id, sheet: { kind: 'clan', id: clan.id } });
  });
});

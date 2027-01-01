import { useGameStore, type GameState } from '../src/state/gameStore';
import {
  characterStatus, officeLine, ransomOptions, trainingOptions,
} from '../src/engine/characterViewEngine';
import { serveBarrier, canServeInRanks } from '../src/engine/officerEngine';
import type { Character } from '../src/models/character';
import { BALANCE } from '../src/data/balance';

const fresh = () => {
  useGameStore.getState().startGame('standard');
  useGameStore.setState({ fides: 500, denarii: 5000, trainedThisSeason: [] });
  return useGameStore.getState() as GameState;
};
const pater = () => useGameStore.getState().family.find(c => c.isPlayer)!;
const son = () => useGameStore.getState().family.find(c => !c.isPlayer && c.role === 'son')!;
const change = (id: string, patch: Partial<Character>) =>
  useGameStore.setState(s => ({ family: s.family.map(c => (c.id === id ? { ...c, ...patch } : c)) }));
const grown = { age: 20, parentIds: undefined, skills: { rhetoric: 3, martial: 3, intrigus: 3 } };
const captive = { status: 'awaiting_ransom' as const, demandDenarii: 150, capturedTurn: 1 };

describe('training someone who is not free', () => {
  test.each([
    ['ill', () => change(pater().id, { illSeasons: 2 }), () => pater().id],
    ['captive', () => { change(son().id, { ...grown, captivity: captive }); }, () => son().id],
    ['imprisoned', () => { change(son().id, { ...grown, captivity: { ...captive, status: 'imprisoned' } }); }, () => son().id],
  ])('one who is %s is not trained, and each row says why', (_, set, id) => {
    fresh();
    set();
    const before = useGameStore.getState();
    const person = before.family.find(c => c.id === id())!;
    useGameStore.getState().trainCharacter(person.id, 'martial');
    const after = useGameStore.getState();
    expect(after.fides).toBe(before.fides);
    expect(after.trainedThisSeason).toEqual([]);
    for (const row of trainingOptions(after, person)) {
      expect(row.disabled).toBe(true);
      expect(row.detail).toMatch(/not now/);
    }
  });

  test('one who is away can still be trained', () => {
    fresh();
    change(son().id, grown);
    useGameStore.setState(s => ({
      cities: s.cities.map((c, i) => (i === 0
        ? { ...c, playerGovernor: { characterId: son().id } as never } : c)),
    }));
    expect(characterStatus(useGameStore.getState(), son()).label).toMatch(/^Away/);
    useGameStore.getState().trainCharacter(son().id, 'martial');
    expect(useGameStore.getState().trainedThisSeason).toContain(son().id);
  });

  test('a row shows the base step, the cost by base and the total', () => {
    fresh();
    change(son().id, { ...grown, traits: [{ id: 'soldier_born', source: 'birth' }] });
    const row = trainingOptions(useGameStore.getState(), son()).find(r => r.skill === 'martial')!;
    expect(row.detail).toContain('Base 3 → 4');
    expect(row.detail).toContain('total 7 → 8');
    expect(row.cost).toBe(`${BALANCE.training.fidesCostPerTargetLevel * 4} Fides`);
  });
});

describe('status and office', () => {
  test('a consul of the house holding a command is shown as away', () => {
    fresh();
    useGameStore.setState({ commands: [{ holderId: son().id, posts: [] } as never] });
    expect(characterStatus(useGameStore.getState(), son()).label).toMatch(/^Away/);
  });

  test('captivity, illness and home are told apart', () => {
    fresh();
    expect(characterStatus(useGameStore.getState(), son()).alert).toBe(false);
    change(pater().id, { illSeasons: 2 });
    expect(characterStatus(useGameStore.getState(), pater()).label).toBe('Ill · 2 seasons');
    change(son().id, { captivity: captive });
    expect(characterStatus(useGameStore.getState(), son()).label).toMatch(/^Captive/);
  });

  test('the office and the seasons left are named', () => {
    fresh();
    change(son().id, { officeId: 'quaestor', officeSeasons: 3 });
    expect(officeLine(useGameStore.getState(), son())).toBe('Quaestor · 3 seasons left');
    change(son().id, { officeId: null });
    expect(officeLine(useGameStore.getState(), son())).toBe('No office');
  });
});

describe('ransom choices', () => {
  const taken = () => { fresh(); change(son().id, { captivity: captive }); };
  const options = () => ransomOptions(useGameStore.getState(), son());

  test('a captive offers pay, negotiate and refuse, each with its cost', () => {
    taken();
    expect(options().map(o => o.choice)).toEqual(['pay', 'negotiate', 'refuse']);
    expect(options()[0].cost).toContain('150');
    expect(options()[1].cost).toContain(`${BALANCE.war.ransom.negotiateFidesCost} Fides`);
  });

  test('what cannot be afforded is disabled, as the store would refuse it', () => {
    taken();
    useGameStore.setState({ denarii: 0, fides: 0 });
    expect(options().map(o => o.disabled)).toEqual([true, true, false]);
  });

  test('once refused the choices go, and he stays held', () => {
    taken();
    useGameStore.getState().refuseRansom(son().id);
    expect(options()).toEqual([]);
    expect(characterStatus(useGameStore.getState(), son()).label).toMatch(/^Captive/);
  });
});

describe('sending to the legions', () => {
  test('the reason given agrees with what the War panel offers', () => {
    fresh();
    change(son().id, grown);
    const state = useGameStore.getState();
    expect(serveBarrier(state, son()) === null).toBe(canServeInRanks(state, son()));
    useGameStore.setState({ wars: [] });
    expect(serveBarrier(useGameStore.getState(), son())).toBe('Rome is at peace');
  });
});

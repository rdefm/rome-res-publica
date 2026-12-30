import { grantOffice, tickOfficeTerms, vacateDeadMansOffice } from '../src/engine/officeTerms';
import { processSeason } from '../src/engine/turnSequencer';
import { sittingConsuls } from '../src/engine/commandEngine';
import { calcResourceIncome } from '../src/engine/resourceEngine';
import { useGameStore, GameState } from '../src/state/gameStore';
import { BALANCE } from '../src/data/balance';
import { generateAgenda } from '../src/engine/agendaEngine';

const fresh = () => {
  useGameStore.getState().startGame('standard');
  return useGameStore.getState() as GameState;
};
const pater = (s: GameState) => s.family.find(c => c.isPlayer)!;
const kinsman = (s: GameState) => s.family.find(c => !c.isPlayer && c.role === 'son')!;
const seated = (s: GameState) => {
  let family = grantOffice(s.family, pater(s).id, 'consul', 4);
  family = grantOffice(family, kinsman(s).id, 'quaestor', 1);
  return { ...s, family };
};

describe('each man keeps his own office', () => {
  test('a second win leaves the first man in office', () => {
    const s = seated(fresh());
    expect(pater(s).officeId).toBe('consul');
    expect(kinsman(s).officeId).toBe('quaestor');
    expect(kinsman(s).heldOffices).toContain('quaestor');
  });

  test('each term runs and ends on its own', () => {
    const { family, ended } = tickOfficeTerms(seated(fresh()).family);
    expect(ended.map(c => c.officeId)).toEqual(['quaestor']);
    expect(family.find(c => c.isPlayer)).toMatchObject({ officeId: 'consul', officeSeasons: 3 });
  });

  test("the season's end reports a kinsman's term by name", () => {
    const s = seated(fresh());
    const { nextState, events } = processSeason(s);
    expect(events).toContain(`${kinsman(s).name}'s term as Quaestor has ended.`);
    expect(pater(nextState).officeId).toBe('consul');
    expect(kinsman(nextState).officeId).toBeNull();
  });

  test('the consulship follows the man, not the office last won', () => {
    const s = { ...seated(fresh()), currentOffice: 'quaestor' as const };
    expect(sittingConsuls(s).filter(k => k.owner === 'player').map(k => k.id)).toEqual([pater(s).id]);
  });

  test('a man in office cannot declare; another still can', () => {
    const base = seated(fresh());
    const free = { ...base, family: base.family.map(c => (c.isPlayer ? c : { ...c, officeId: null })) };
    useGameStore.setState(free);
    useGameStore.getState().declareCampaign('censor');
    expect(useGameStore.getState().campaigning).toBeNull();
    useGameStore.getState().declareFamilyCampaign(kinsman(free).id, 'quaestor');
    expect(useGameStore.getState().campaigning).toBe('quaestor');
  });

  test('the slot empties when its holder is dead', () => {
    const base = fresh();
    const s = { ...base, currentOffice: 'consul' as const, officeSeasons: 3, officeHolderId: 'gone' };
    expect(vacateDeadMansOffice(s)).toMatchObject({ currentOffice: null, officeHolderId: null });
    const living = { ...s, officeHolderId: pater(s).id };
    expect(vacateDeadMansOffice(living)).toBe(living);
  });

  test("the pater draws his own office in full and a share of his kinsmen's", () => {
    const s = fresh();
    const bonus = BALANCE.income.officeFidesBonus;
    const without = calcResourceIncome(s).fidesIncome;
    expect(calcResourceIncome(seated(s)).fidesIncome - without)
      .toBe(bonus.consul + Math.floor(bonus.quaestor * BALANCE.income.officeFidesKinShare));
  });

  test("a kinsman's office does not silence the pater's election reminder", () => {
    const base = fresh();
    const s = { ...base, seasonIndex: 0, family: grantOffice(base.family, kinsman(base).id, 'quaestor', 4) };
    const only = { ...s, family: s.family.filter(c => c.isPlayer || c.id === kinsman(base).id) };
    const item = generateAgenda({ ...only, currentOffice: 'quaestor' }).find(i => i.title.includes('could stand for'));
    expect(item?.title).toContain(pater(s).name);
  });

  test('an heir who heads the house stands and takes office in his own name', () => {
    const base = fresh();
    const heirId = kinsman(base).id;
    useGameStore.setState({ family: base.family.map(c => ({ ...c, isPlayer: c.id === heirId })) });
    useGameStore.getState().declareCampaign('quaestor');
    expect(useGameStore.getState().campaigningCharacterId).toBe(heirId);
  });
});

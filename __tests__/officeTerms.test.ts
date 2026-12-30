import { grantOffice, tickOfficeTerms, vacateDeadMansOffice } from '../src/engine/officeTerms';
import { processSeason } from '../src/engine/turnSequencer';
import { sittingConsuls } from '../src/engine/commandEngine';
import { calcResourceIncome } from '../src/engine/resourceEngine';
import { useGameStore, GameState } from '../src/state/gameStore';
import { calcLevyCost } from '../src/engine/troopEngine';
import { BALANCE } from '../src/data/balance';
import { generateAgenda } from '../src/engine/agendaEngine';
import { isAedileActive } from '../src/engine/munificenceEngine';
import { checkCondition } from '../src/engine/ambitionEngine';
import { resolveOfficeAction } from '../src/engine/officeActionEngine';
import { officeHolderFor, officeEventMan, resolveEventChoice } from '../src/engine/eventEngine';
import { EVENT_DEFS } from '../src/data/events';
import { applyEffectString } from '../src/engine/resourceEngine';
import { shouldTriggerTrial } from '../src/engine/trialEngine';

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

describe("the house uses an office's powers whichever man holds it", () => {
  const sonIn = (officeId: 'aedile' | 'consul' | 'quaestor', seasons = 4) => {
    const s = fresh();
    return { ...s, family: grantOffice(s.family, kinsman(s).id, officeId, seasons) };
  };

  test("a son's aedileship earns the discount", () => {
    expect(isAedileActive(sonIn('aedile'))).toBe(true);
  });

  test("a son's office completes the ambition to hold it", () => {
    const s = sonIn('consul');
    expect(checkCondition({ type: 'hold_office', officeId: 'consul' }, s)).toBe(true);
    expect(checkCondition({ type: 'hold_office', officeId: 'consul' }, s, pater(s).id)).toBe(false);
  });

  test("an office action is rolled with the holder's skill", () => {
    const base = sonIn('quaestor');
    const s = {
      ...base,
      flags: { ...base.flags, activeCampaignExists: true },
      family: base.family.map(c => ({ ...c, skills: { ...c.skills, intrigus: c.isPlayer ? 0 : 10 } })),
    };
    const patch = resolveOfficeAction('forge-generals-accounts', kinsman(s).id, s, () => 0);
    expect(patch.flags?.['quaestor-forge-success']).toBe(true);
  });

  test("a son's office sanctions his own levy", () => {
    useGameStore.setState(sonIn('quaestor'));
    const before = useGameStore.getState() as GameState;
    useGameStore.getState().raiseLevy(kinsman(before).id, before.cities[0].id);
    const after = useGameStore.getState();
    expect(before.denarii - after.denarii).toBe(calcLevyCost(60, before.crisisLevel, true));
  });

  test('two men whose terms end both show in the agenda', () => {
    const base = sonIn('quaestor', 1);
    const s = { ...base, family: grantOffice(base.family, pater(base).id, 'consul', 1) };
    const titles = generateAgenda(s).filter(i => i.id.startsWith('agenda-office-term-')).map(i => i.title);
    expect(titles).toEqual(expect.arrayContaining([
      `${pater(s).name}'s term as Consul ends`,
      `${kinsman(s).name}'s term as Quaestor ends`,
    ]));
  });
});

describe("an office event goes to the man who holds the office", () => {
  const def = EVENT_DEFS.find(d => d.id === 'evt-off-quaestor-account-whisper')!;
  const choice = def.choices.find(c => c.id === 'investigate-quietly')!;
  const sonQuaestor = () => {
    const s = fresh();
    const family = grantOffice(s.family, kinsman(s).id, 'quaestor', 4)
      .map(c => ({ ...c, skills: { ...c.skills, intrigus: c.isPlayer ? 0 : 10 } }));
    return { ...s, family, clients: [], ownedAssets: [] };
  };

  test('it is raised for the son and rolls his skill', () => {
    const s = sonQuaestor();
    const man = officeHolderFor(def, s.family)!;
    expect(man.id).toBe(kinsman(s).id);
    expect(resolveEventChoice(choice, s, man.id).succeeded).toBe(true);
    expect(resolveEventChoice(choice, s).succeeded).toBe(false);
  });

  test('it stays his after the term ends', () => {
    const s = sonQuaestor();
    const ended = s.family.map(c => ({ ...c, officeId: null }));
    expect(officeEventMan(def, { targetCharacterId: kinsman(s).id }, ended)?.id).toBe(kinsman(s).id);
  });

  test('choosing through the store rolls the son', () => {
    const s = sonQuaestor();
    useGameStore.setState(s);
    useGameStore.setState({
      activeEvent: { defId: def.id, firedAtTurn: 1, targetCharacterId: kinsman(s).id },
      pendingEvents: [],
    });
    const before = useGameStore.getState().lifetimeDignitas;
    useGameStore.getState().resolveEvent(choice.id);
    expect(useGameStore.getState().lifetimeDignitas).toBe(before + 5);
  });
});

describe('personal results are the man\'s own', () => {
  const scores = (family: GameState['family']) => ({
    pater: family.find(c => c.isPlayer)!.corruptionScore,
    son: family.find(c => c.role === 'son')!.corruptionScore,
  });
  const corrupt = (s: GameState, pater: number, son: number) => ({
    ...s,
    family: s.family.map(c => (c.isPlayer ? { ...c, corruptionScore: pater }
      : c.id === kinsman(s).id ? { ...c, corruptionScore: son } : c)),
  });

  test('corruption, skill and secret go to the actor', () => {
    const s = corrupt(fresh(), 0, 0);
    const patch = applyEffectString('corruption+6|martial+1|createLatentSecret:embezzlement', s, {
      rng: () => 0.5, actorId: kinsman(s).id,
    });
    expect(scores(patch.family!)).toEqual({ pater: 0, son: 6 });
    expect(patch.family!.find(c => c.id === kinsman(s).id)!.skills.martial).toBe(kinsman(s).skills.martial + 1);
    expect(patch.latentSecrets!.at(-1)!.characterId).toBe(kinsman(s).id);
  });

  test("a son's bribe in an office event is on him", () => {
    const base = corrupt(fresh(), 0, 0);
    const s = { ...base, family: grantOffice(base.family, kinsman(base).id, 'aedile', 4) };
    useGameStore.setState(s);
    useGameStore.setState({
      activeEvent: { defId: 'evt-off-aedile-market-weights', firedAtTurn: 1, targetCharacterId: kinsman(s).id },
      pendingEvents: [],
    });
    useGameStore.getState().resolveEvent('look-away');
    expect(scores(useGameStore.getState().family)).toEqual({ pater: 0, son: 6 });
  });

  test("a son's corruption can bring him to trial", () => {
    const base = corrupt(fresh(), 0, 80);
    const s = {
      ...base,
      trials: [],
      tribuneHolder: null,
      familyReputations: Object.fromEntries(base.clans.map(c => [c.id, -100])),
    };
    expect(shouldTriggerTrial(s, () => 0)).toMatchObject({ charge: 'peculatus', accusedId: kinsman(s).id });
  });

  test("a son's corruption fades, and a crisis does not add to it", () => {
    const base = corrupt(fresh(), 10, 10);
    expect(scores(processSeason({ ...base, crisisLevel: 0 }).nextState.family)).toEqual({ pater: 9, son: 9 });
    const crisis = Object.fromEntries(
      Object.entries(base.crisis).map(([id, track]) => [id, { ...track, level: 80 }]),
    ) as GameState['crisis'];
    expect(scores(processSeason({ ...base, crisis }).nextState.family)).toEqual({ pater: 12, son: 10 });
  });
});

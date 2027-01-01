import { grantOffice, tickOfficeTerms } from '../src/engine/officeTerms';
import { processSeason } from '../src/engine/turnSequencer';
import { sittingConsuls } from '../src/engine/commandEngine';
import { calcResourceIncome } from '../src/engine/resourceEngine';
import { useGameStore, GameState } from '../src/state/gameStore';
import { calcLevyCost } from '../src/engine/troopEngine';
import { BALANCE } from '../src/data/balance';
import { OFFICES } from '../src/data/offices';
import { generateAgenda } from '../src/engine/agendaEngine';
import { isAedileActive } from '../src/engine/munificenceEngine';
import { checkCondition } from '../src/engine/ambitionEngine';
import { evaluateGates, resolveOfficeAction } from '../src/engine/officeActionEngine';
import { officeHolderFor, officeEventMan, getEventPackage } from '../src/engine/eventEngine';
import { resolveChoice } from '../src/engine/cardRunner';
import { applyEffectString } from '../src/engine/resourceEngine';
import { shouldTriggerTrial } from '../src/engine/trialEngine';

// Omens would put candidacies off; omenEngine.test.ts covers them.
beforeAll(() => { BALANCE.omens.chance = 0; });

const fresh = () => {
  useGameStore.getState().startGame('standard');
  return useGameStore.getState() as GameState;
};
const pater = (s: GameState) => s.family.find(c => c.isPlayer)!;
const kinsman = (s: GameState) => s.family.find(c => !c.isPlayer && c.role === 'son')!;
const seated = (s: GameState) => {
  let family = grantOffice(s.family, pater(s).id, 'consul', 4, 1);
  family = grantOffice(family, kinsman(s).id, 'quaestor', 1, 1);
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
    const s = seated(fresh());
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

  test('the house keeps no office slot of its own', () => {
    const s = seated(fresh());
    for (const key of ['currentOffice', 'officeSeasons', 'officeHolderId']) {
      expect(s).not.toHaveProperty(key);
      expect(processSeason(s).nextState).not.toHaveProperty(key);
    }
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
    const s = { ...base, seasonIndex: 0, family: grantOffice(base.family, kinsman(base).id, 'quaestor', 4, 1) };
    const only = { ...s, family: s.family.filter(c => c.isPlayer || c.id === kinsman(base).id) };
    const item = generateAgenda(only).find(i => i.title.includes('could stand for'));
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
    return { ...s, family: grantOffice(s.family, kinsman(s).id, officeId, seasons, 1) };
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
    const s = { ...base, family: grantOffice(base.family, pater(base).id, 'consul', 1, 1) };
    const titles = generateAgenda(s).filter(i => i.id.startsWith('agenda-office-term-')).map(i => i.title);
    expect(titles).toEqual(expect.arrayContaining([
      `${pater(s).name}'s term as Consul ends`,
      `${kinsman(s).name}'s term as Quaestor ends`,
    ]));
  });
});

describe("an office event goes to the man who holds the office", () => {
  const def = getEventPackage('evt-off-quaestor-account-whisper')!;
  const choice = def.cards[0].choices.find(c => c.id === 'investigate-quietly')!;
  const sonQuaestor = () => {
    const s = fresh();
    const family = grantOffice(s.family, kinsman(s).id, 'quaestor', 4, 1)
      .map(c => ({ ...c, skills: { ...c.skills, intrigus: c.isPlayer ? 0 : 10 } }));
    return { ...s, family, clients: [], ownedAssets: [] };
  };

  test('it is raised for the son and rolls his skill', () => {
    const s = sonQuaestor();
    const man = officeHolderFor(def, s.family)!;
    expect(man.id).toBe(kinsman(s).id);
    const rolls = (rollerId?: string) =>
      resolveChoice(def, 'start', choice.id, s, () => 0, undefined, {}, { rollerId })!.succeeded;
    expect(rolls(man.id)).toBe(true);
    expect(rolls()).toBe(false);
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
    const s = { ...base, family: grantOffice(base.family, kinsman(base).id, 'aedile', 4, 1) };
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

describe.each([
  ['dictator', 'resolve-crisis'],
  ['consul', 'senatus-consultum'],
] as const)('once per term: the %s\'s %s', (officeId, actionId) => {
  const action = OFFICES.find(o => o.id === officeId)!.inOfficeActions!.find(a => a.id === actionId)!;
  const paterId = () => pater(useGameStore.getState()).id;
  const use = () => useGameStore.getState().takeOfficeAction(actionId, paterId());
  const allowed = () => evaluateGates(action, paterId(), useGameStore.getState()).allowed;

  beforeEach(() => {
    const s = fresh();
    useGameStore.setState({ fides: 100, family: grantOffice(s.family, pater(s).id, officeId, 4, 1) });
  });

  test('can be used once, from a new game\'s flags', () => {
    expect(allowed()).toBe(true);
    use();
    expect(useGameStore.getState().fides).toBe(100 - action.spend!.fides!);
    expect(allowed()).toBe(false);
    use();
    expect(useGameStore.getState().fides).toBe(100 - action.spend!.fides!);
  });

  test('is still used after a season, and available again in a new term', () => {
    use();
    useGameStore.setState({ family: tickOfficeTerms(useGameStore.getState().family).family });
    expect(allowed()).toBe(false);
    useGameStore.setState({ family: grantOffice(useGameStore.getState().family, paterId(), officeId, 4, 1) });
    expect(allowed()).toBe(true);
  });
});

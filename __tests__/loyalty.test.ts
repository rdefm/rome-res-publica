// Characters ticket 09 — loyalty, its stages, and what moves it.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { skillBreakdown } from '../src/engine/skillEngine';
import { loyaltyStage } from '../src/engine/loyaltyEngine';
import { tickAllCities } from '../src/engine/cityEngine';
import { speechOptions } from '../src/engine/campaignMovesEngine';
import { attemptGather } from '../src/engine/secretEngine';
import { grantOffice } from '../src/engine/officeTerms';
import { appointFamily, petitionForPost } from '../src/engine/officerEngine';
import { resolveTrialOutcome } from '../src/engine/trialEngine';
import { applyEffectString } from '../src/engine/resourceEngine';
import { evalCondition } from '../src/engine/eventEngine';
import { describeEffects } from '../src/engine/actionImpactText';
import { lintPackage } from '../src/engine/packageLint';
import { AMBITION_DEFINITIONS } from '../src/data/ambitionDefinitions';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();
const L = BALANCE.loyalty;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [],
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
});

const pater = () => store().family.find(c => c.isPlayer)!;
const relatives = () => store().family.filter(c => !c.isPlayer);
const son = () => store().family.find(c => c.role === 'son')!;
const person = (id: string) => store().family.find(c => c.id === id)!;
const patch = (id: string, change: object) => useGameStore.setState({
  family: store().family.map(c => (c.id === id ? { ...c, ...change } : c)),
});
const loyalties = () => Object.fromEntries(relatives().map(c => [c.id, c.loyalty]));

describe('stages', () => {
  it('run from Loyal down to Estranged', () => {
    expect([100, L.loyalAt, L.loyalAt - 1, L.waveringAt, L.waveringAt - 1, L.defiantAt, L.defiantAt - 1, 0]
      .map(loyaltyStage)).toEqual(
      ['loyal', 'loyal', 'wavering', 'wavering', 'defiant', 'defiant', 'estranged', 'estranged']);
  });

  it('take from every skill below Loyal, and the breakdown says so', () => {
    const man = { ...son(), traits: [], skills: { rhetoric: 5, martial: 5, intrigus: 5 }, loyalty: L.loyalAt - 1 };
    for (const skill of ['rhetoric', 'martial', 'intrigus'] as const) {
      expect(skillBreakdown(man, skill).total).toBe(4);
      expect(skillBreakdown(man, skill).parts).toContainEqual({ source: 'loyalty', label: 'Loyalty: Wavering', value: -1 });
    }
    expect(skillBreakdown({ ...man, isPlayer: true }, 'martial').total).toBe(5);
  });
});

describe('a Wavering relative does worse than a Loyal one from the same seed', () => {
  const at = (loyalty: number, martial = 6) => {
    patch(son().id, { loyalty, traits: [], skills: { rhetoric: 6, martial, intrigus: 6 } });
    return son();
  };

  it('as governor', () => {
    const imperium = (loyalty: number) => {
      // A Martial at which one point shows after rounding.
      const man = at(loyalty, 3);
      const owned = store().cities.find(c => c.status !== 'foreign' && c.status !== 'heartland')!;
      const city = { ...owned, status: 'province' as const, playerGovernor: {
        ...(owned.playerGovernor ?? {}), characterId: man.id, turnsServed: 0,
        policy: { taxation: 'standard' as const, security: 'full_occupation' as const, development: 'maintain' as const },
      } };
      return tickAllCities([city as never], store(), () => 0.99).totalImperiumDelta;
    };
    expect(imperium(L.loyalAt - 1)).toBeLessThan(imperium(100));
  });

  it('as candidate', () => {
    const odds = (loyalty: number) => {
      const man = at(loyalty);
      useGameStore.setState({ campaigning: 'quaestor', campaigningCharacterId: man.id });
      return speechOptions(store(), 'magistracy')[0].odds;
    };
    expect(odds(L.loyalAt - 1)).toBeLessThan(odds(100));
  });

  it('as agent', () => {
    const leaderId = store().clans[0].leaders[0].id;
    // A roll only the better man's chance covers.
    const roll = (BALANCE.secrets.gatherBaseChance + 5.5 * BALANCE.secrets.gatherPerIntrigus);
    const attempt = (loyalty: number) => {
      const { id } = at(loyalty);
      return attemptGather(store(), leaderId, id, roll, () => 0.5).success;
    };
    expect(attempt(100)).toBe(true);
    expect(attempt(L.loyalAt - 1)).toBe(false);
  });
});

describe('what moves loyalty', () => {
  beforeEach(() => {
    // Without ambitions, which have their own say (ambitionLife.test.ts).
    useGameStore.setState({
      family: store().family.map(c => (c.isPlayer ? c : { ...c, loyalty: 60, personalAmbition: null })),
    });
  });

  it('a lesson raises the son who has it', () => {
    const pupil = son();
    patch(pupil.id, { age: 12, skills: { rhetoric: 0, martial: 0, intrigus: 0 } });
    const others = loyalties();
    useGameStore.setState({
      seasonPlan: { morning: null, midday: null, afternoon: { option: 'teach-son', targetId: pupil.id }, evening: null },
    });
    store().endSeason();
    expect(loyalties()).toEqual({ ...others, [pupil.id]: 60 + L.lesson });
    expect(person(pupil.id).loyaltyCauses?.[0].text).toBe('A lesson from their father');
  });

  it('an office raises the man who holds it', () => {
    const others = loyalties();
    const family = grantOffice(store().family, son().id, 'quaestor', 4, 1);
    useGameStore.setState({ family });
    expect(loyalties()).toEqual({ ...others, [son().id]: 60 + L.office });
  });

  it('a post granted raises the man given it', () => {
    const man = son();
    patch(man.id, { age: 30, warService: [-270], heldOffices: ['quaestor', 'aedile', 'praetor'] });
    const command = {
      id: 'cmd', holderId: pater().id, holderOwner: 'player' as const, grantedSeason: 0, expiresSeason: 9,
      posts: [], petitions: [], refused: [],
    };
    const others = loyalties();
    const result = appointFamily({ ...store(), commands: [command as never] }, 'cmd', man.id, 'military-tribune')!;
    useGameStore.setState({ family: result.patch.family! });
    expect(loyalties()).toEqual({ ...others, [man.id]: 60 + L.office });

    const leader = store().clans[0].leaders[0];
    const rival = { ...command, holderId: leader.id, holderOwner: 'rome_rival' as const };
    const petition = petitionForPost(
      { ...store(), commands: [rival as never], family: store().family.map(c => ({ ...c, loyalty: 60 })) },
      'cmd', man.id, 'military-tribune', false, () => 0,
    )!;
    expect(petition.patch.family!.find(c => c.id === man.id)!.loyalty).toBe(60 + L.office);
  });

  it('an embassy raises the man sent', () => {
    const others = loyalties();
    const city = store().cities.find(c => c.status === 'foreign')!;
    const result = applyEffectString(`assignAmbassador:${city.id}:${son().id}`, store(), { rng: () => 0.5 });
    useGameStore.setState({ family: result.family! });
    expect(loyalties()).toEqual({ ...others, [son().id]: 60 + L.office });
  });

  it('an army raises the man given it, once while they keep it', () => {
    const man = son();
    const others = loyalties();
    store().spawnArmy({
      id: 'army-test', name: 'Legio Test', owner: 'player', commanderId: null, location: 'latium',
      stationedCityId: 'latium', units: [], stance: 'avoid_battle', ordersThisSeason: null,
      fatigued: false, unpaidSeasons: 0,
    } as never);
    store().assignArmyCommander('army-test', man.id);
    store().assignArmyCommander('army-test', man.id);
    expect(loyalties()).toEqual({ ...others, [man.id]: 60 + L.office });
  });

  it('naming another heir costs only the one passed over', () => {
    const [first, second] = store().family.filter(c => !c.isPlayer);
    useGameStore.setState({
      family: store().family.filter(c => !c.isPlayer),
      pendingSuccession: {
        deceasedId: 'pc-1', deceasedName: 'Marcus', deceasedAge: 60,
        rememberedDetail: '', eligibleHeirIds: [first.id, second.id],
      },
    });
    const others = loyalties();
    const result = applyEffectString('succeedPaterfamilias:alt', store(), { rng: () => 0.5 });
    const after = Object.fromEntries(result.family!.map(c => [c.id, c.loyalty]));
    expect(after).toEqual({ ...others, [first.id]: 60 + BALANCE.succession.passedOverHeirLoyalty });
  });

  it('an execution costs every other member of the house', () => {
    const accused = son();
    const trial = {
      id: 't', seat: 'defense', charge: 'peculatus', status: 'in_session', npcStrength: 200, juryLean: 0,
      defendant: { kind: 'family', characterId: accused.id },
      playerPrep: {
        logos: 0, ethos: 0, pathos: 0, actionsUsed: [], witnesses: [], bribedClanIds: [], praetorBribed: false,
      },
      session: null, approach: 'sympathy',
    };
    const { trial: resolved, state } = resolveTrialOutcome(store(), trial as never, null, 0, 0, () => 0.5);
    expect(resolved.outcome).toBe('executed');
    for (const c of state.family.filter(m => !m.isPlayer)) expect(c.loyalty).toBe(60 + L.execution);
    expect(state.family.find(c => c.isPlayer)!.loyalty).toBe(pater().loyalty);
  });

  describe('an expired ambition', () => {
    const definition = {
      id: 'test-loyalty', scope: 'character' as const, title: 'A test', description: '', flavourText: '',
      completionCondition: { type: 'hold_office' as const, officeId: 'censor' },
      reward: {}, expiresInTurns: 1, consequence: { loyaltyDelta: -10 },
    };
    beforeAll(() => { AMBITION_DEFINITIONS.push(definition); });
    afterAll(() => { AMBITION_DEFINITIONS.pop(); });

    const expire = (scope: 'character' | 'family', assignedCharacterId?: string) => {
      useGameStore.setState({ ambitions: [{
        definitionId: definition.id, scope, assignedCharacterId,
        status: 'active', turnActivated: 0, turnsRemaining: 1,
      }] });
      store().endSeason();
    };

    it('costs the person whose it was', () => {
      const man = son();
      const others = loyalties();
      expire('character', man.id);
      expect(loyalties()).toEqual({ ...others, [man.id]: 50 });
    });

    it('costs nobody if it was the pater’s or the house’s', () => {
      const others = loyalties();
      expire('character', pater().id);
      expire('family');
      expect(loyalties()).toEqual(others);
    });
  });
});

describe('events', () => {
  it('change one relative’s loyalty, and say so', () => {
    const man = son();
    const effect = `loyalty:${man.id}:-12`;
    const result = applyEffectString(effect, store(), { rng: () => 0.5, reason: 'A quarrel' });
    expect(result.family!.find(c => c.id === man.id)).toMatchObject({
      loyalty: man.loyalty - 12, loyaltyCauses: [{ text: 'A quarrel', amount: -12, turn: store().turnNumber }],
    });
    expect(describeEffects(effect, store())[0]).toContain('-12 loyalty from');
  });

  it('can require a stage, exactly or worse', () => {
    const met = (stage: 'wavering' | 'defiant', orWorse?: boolean) =>
      evalCondition({ type: 'loyalty', stage, orWorse }, store());
    patch(son().id, { loyalty: L.waveringAt - 1 });
    expect(met('defiant')).toBe(true);
    expect(met('wavering')).toBe(false);
    expect(met('wavering', true)).toBe(true);
  });

  it('are checked for a stage that exists and a relative who can have it', () => {
    const pkg = (condition: object) => ({
      id: 'x', trigger: 'season', weight: 1, start: 'a', conditions: [condition],
      cards: [{ id: 'a', title: 'A', body: 'B', choices: [{ id: 'c', label: 'C', success: { text: 't' } }] }],
    });
    const problems = (condition: object) => lintPackage(pkg(condition), { effects: { city: new Set<string>() }, images: new Set<string>() } as never).join('\n');
    expect(problems({ type: 'loyalty', stage: 'sullen' })).toContain('stage');
    expect(problems({ type: 'loyalty', stage: 'defiant', who: 'pater' })).toContain('cannot ask about');
  });
});

describe('a save from before loyalty', () => {
  it('loads with its trust as loyalty', async () => {
    const old = JSON.parse(JSON.stringify({
      ...store(),
      family: store().family.map(({ loyalty, ...c }) => ({ ...c, familyTrust: 55, relationship: 80 })),
    }));
    await saveProvider.save(old);
    store().loadGame((await saveProvider.load())!);
    for (const c of store().family) {
      expect(c.loyalty).toBe(55);
      expect(c).not.toHaveProperty('familyTrust');
      expect(c).not.toHaveProperty('relationship');
    }
  });

  it('keeps loyalty and its causes through a save and reload', async () => {
    const id = son().id;
    const causes = [{ text: 'A quarrel', amount: -5, turn: 1 }];
    patch(id, { loyalty: 42, loyaltyCauses: causes });
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(person(id)).toMatchObject({ loyalty: 42, loyaltyCauses: causes });
  });
});

// A relative asked to train or stand for office may say no (characters ticket 13).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { agreementOdds } from '../src/engine/requestEngine';
import { saveProvider } from '../src/state/saveLoad';
import type { Character, HeldTrait } from '../src/models/character';
import type { PersonalAmbition } from '../src/models/ambition';
import type { Army } from '../src/models/army';
import * as seededRng from '../src/utils/seededRng';
import { BALANCE } from '../src/data/balance';

// Omens would put candidacies off; omenEngine.test.ts covers them.
beforeAll(() => { BALANCE.omens.chance = 0; });

const state = () => useGameStore.getState();
const pater = () => state().family.find(c => c.isPlayer)!;
const son = () => state().family.find(c => !c.isPlayer && c.role === 'son')!;
const change = (id: string, patch: Partial<Character>) =>
  useGameStore.setState(s => ({ family: s.family.map(c => (c.id === id ? { ...c, ...patch } : c)) }));

const trait = (id: string): HeldTrait => ({ id, source: 'birth' });
const defiant = BALANCE.loyalty.defiantAt;

/** A fresh run with a grown, loyal son who has no traits or ambition. */
function fresh(patch: Partial<Character> = {}) {
  state().startGame('standard');
  useGameStore.setState({ fides: 500, trainedThisSeason: [] });
  change(son().id, {
    age: 25, parentIds: undefined, officeId: null, traits: [], personalAmbition: null,
    loyalty: 100, skills: { rhetoric: 3, martial: 3, intrigus: 3 }, ...patch,
  });
}

/** Every seeded draw returns `value`. */
const pinRoll = (value: number) =>
  jest.spyOn(seededRng, 'deriveRng').mockReturnValue(() => value);

afterEach(() => jest.restoreAllMocks());

const train = { kind: 'train', skill: 'martial' } as const;
const office = { kind: 'office', officeId: 'quaestor' } as const;

describe('the chance of agreement', () => {
  test('the pater is never asked', () => {
    fresh();
    expect(agreementOdds(pater(), train)).toBeNull();
    expect(agreementOdds(pater(), office)).toBeNull();
  });

  test.each([100, BALANCE.loyalty.waveringAt])('at loyalty %i they agree when nothing clashes', loyalty => {
    fresh({ loyalty });
    expect(agreementOdds(son(), train)!.chance).toBe(100);
    expect(agreementOdds(son(), office)!.chance).toBe(100);
  });

  test('a Defiant or Estranged one may refuse anything, and the stage is the reason', () => {
    fresh({ loyalty: defiant });
    const odds = agreementOdds(son(), train)!;
    expect(odds).toMatchObject({ baseLabel: 'Defiant', chance: BALANCE.requests.baseByStage.defiant });
    fresh({ loyalty: 0 });
    expect(agreementOdds(son(), office)!.chance).toBe(BALANCE.requests.baseByStage.estranged);
  });

  test.each([
    ['aggressive', { kind: 'train', skill: 'rhetoric' } as const],
    ['content', office],
    ['ambitious', office],
    ['cautious', office],
  ])('%s changes the odds of a request and is named', (id, request) => {
    fresh({ loyalty: defiant });
    const plain = agreementOdds(son(), request)!.chance;
    change(son().id, { traits: [trait(id)] });
    const odds = agreementOdds(son(), request)!;
    expect(odds.chance).not.toBe(plain);
    expect(odds.factors).toHaveLength(1);
  });

  test('a Defiant one is never certain to agree', () => {
    fresh({ loyalty: defiant, traits: [trait('ambitious')], personalAmbition: { id: 'own-power', knowledge: 'known' } });
    expect(agreementOdds(son(), office)!.chance).toBe(BALANCE.requests.maxRefusableChance);
  });

  test('an ambition is named only once known', () => {
    const held = (knowledge: PersonalAmbition['knowledge']) => ({ id: 'own-power', knowledge });
    fresh({ loyalty: defiant, personalAmbition: held('hinted') });
    expect(agreementOdds(son(), office)!.factors).toEqual([
      { label: 'Something is drawing them on', bonus: BALANCE.requests.ambitionHelps },
    ]);
    change(son().id, { personalAmbition: held('known') });
    expect(agreementOdds(son(), office)!.factors[0].label).toMatch(/^Wants power/);
  });
});

describe('asking', () => {
  test('a Defiant son can refuse, and nothing is spent', () => {
    fresh({ loyalty: defiant });
    pinRoll(0.999);
    const { fides, actionsThisSeason, log } = state();
    const reply = state().trainCharacter(son().id, 'martial');
    expect(reply).toMatch(/refuses/);
    expect(state()).toMatchObject({ fides, actionsThisSeason, log, trainedThisSeason: [] });

    expect(state().declareFamilyCampaign(son().id, 'quaestor')).toMatch(/refuses/);
    expect(state().campaigningCharacterId).not.toBe(son().id);

    useGameStore.setState({ familyRank: 'plebeian' });
    expect(state().declareTribuneCandidate(son().id)).toMatch(/refuses/);
    expect(state().tribuneCandidateId).toBeNull();
  });

  test('the answer matches the odds shown', () => {
    fresh({ loyalty: defiant });
    const { chance } = agreementOdds(son(), train)!;
    pinRoll((chance - 1) / 100);
    expect(state().trainCharacter(son().id, 'martial')).toBeNull();
    expect(state().trainedThisSeason).toContain(son().id);
    jest.restoreAllMocks();
    fresh({ loyalty: defiant });
    pinRoll(chance / 100);
    expect(state().trainCharacter(son().id, 'martial')).toMatch(/refuses/);
  });

  test('asking twice in a season gives the same answer, also after a reload', async () => {
    fresh({ loyalty: defiant });
    // Over enough seasons both answers come up.
    const answers = new Set<boolean>();
    // Loading gives him an ambition if he has none, which moves the chance: load first.
    useGameStore.setState({ rngSeed: 1 });
    await saveProvider.save(state());
    state().loadGame((await saveProvider.load())!);
    for (let turn = 1; turn <= 20; turn++) {
      useGameStore.setState({ turnNumber: turn, campaigning: null, campaigningCharacterId: null });
      await saveProvider.save(state());
      const first = state().declareFamilyCampaign(son().id, 'quaestor');
      state().loadGame((await saveProvider.load())!);
      expect(state().declareFamilyCampaign(son().id, 'quaestor')).toBe(first);
      answers.add(first === null);
    }
    expect(answers.size).toBe(2);
  });
});

// ─── Service, command and intrigue (characters ticket 14) ────────────────────

const newAsks = [
  { kind: 'service' },
  { kind: 'post', post: 'legate' },
  { kind: 'command' },
  { kind: 'intrigue' },
  { kind: 'embassy' },
] as const;

describe('service, command and intrigue', () => {
  test.each(newAsks)('$kind: nothing is certain of a Defiant one, and traits tell', request => {
    fresh({ loyalty: defiant });
    const plain = agreementOdds(son(), request)!.chance;
    expect(plain).toBe(BALANCE.requests.baseByStage.defiant);
    change(son().id, { traits: [trait('content')] });
    expect(agreementOdds(son(), request)!.chance).toBeLessThan(plain);
    expect(agreementOdds(pater(), request)).toBeNull();
  });

  const army = (commanderId: string | null): Army => ({
    id: 'a1', name: 'Legio I', owner: 'player', commanderId, location: 'latium', stationedCityId: 'latium',
    units: [1, 2].map(n => ({
      id: `u${n}`, unitClass: 'heavy_infantry', strength: 100, loyalty: 60, veterancy: 'raw',
    })) as unknown as Army['units'],
    stance: 'avoid_battle', ordersThisSeason: null, fatigued: false, unpaidSeasons: 0,
  });

  test('a refused army command leaves the army as it was', () => {
    fresh({ loyalty: defiant });
    useGameStore.setState({ armies: [army(null)] });
    pinRoll(0.999);
    const { armies, family, log } = state();
    expect(state().assignArmyCommander('a1', son().id)).toMatch(/refuses/);
    expect(state().divideArmy('a1', ['u1'], son().id)).toMatch(/refuses/);
    expect(state()).toMatchObject({ armies, family, log });
  });

  test('a refused service or campaign spends nothing', () => {
    fresh({ loyalty: defiant, age: 20, warService: [] });
    useGameStore.setState(s => ({
      wars: [{ ...s.wars[0], enemyId: 'carthage', active: true } as never],
    }));
    pinRoll(0.999);
    const { family, cities, actionsThisSeason, log } = state();
    expect(state().serveInRanks(son().id)).toMatch(/refuses/);
    expect(state().startCampaign(cities[0].id, 'suppression', son().id)).toMatch(/refuses/);
    expect(state()).toMatchObject({ family, cities, actionsThisSeason, log });
  });

  test('a refused post is neither asked of the consul nor filled', () => {
    fresh({ loyalty: defiant, heldOffices: ['quaestor'] });
    const leader = state().clans[0].leaders[0];
    const command = (id: string, holderId: string, holderOwner: 'player' | 'rome_rival') => ({
      id, holderId, holderOwner, warChest: 0, expiresSeason: 99, extended: false,
      posts: [], petitions: [], refused: [],
    });
    useGameStore.setState({
      commands: [
        command('theirs', leader.id, 'rome_rival'), command('ours', pater().id, 'player'),
      ] as never,
    });
    pinRoll(0.999);
    const { commands, obligations, rngDraws, log } = state();
    expect(state().petitionForPost('theirs', son().id, 'legate', true)).toMatch(/refuses/);
    expect(state().appointOfficer('ours', son().id, 'legate')).toMatch(/refuses/);
    expect(state()).toMatchObject({ commands, obligations, rngDraws, log });
  });

  test('a refused agent spends no Fides and draws nothing', () => {
    fresh({ loyalty: defiant });
    const leader = state().clans[0].leaders[0];
    pinRoll(0.999);
    const { fides, secrets, clans, rngDraws, log } = state();
    expect(state().gatherIntelligence(leader.id, son().id)).toMatch(/refuses/);
    expect(state()).toMatchObject({ fides, secrets, clans, rngDraws, log });
  });

  test('a refused captaincy is answered, and changes nothing', () => {
    fresh({ loyalty: defiant });
    pinRoll(0.999);
    const { family, log, rngDraws } = state();
    expect(state().askCaptain(son().id)).toMatch(/refuses/);
    expect(state().askCaptain(pater().id)).toBeNull();
    expect(state()).toMatchObject({ family, log, rngDraws });
  });

  test('a refused ambassador is not put to the Senate', () => {
    fresh({ loyalty: defiant });
    const city = state().cities.find(c => c.status === 'unincorporated' || c.status === 'foreign')!;
    useGameStore.setState({ selectedCharacterId: son().id });
    pinRoll(0.999);
    const { bills, fides, log } = state();
    expect(state().seekAmbassadorPosting(city.id)).toMatch(/refuses/);
    expect(state()).toMatchObject({ bills, fides, log });
  });
});

describe('leading a wing', () => {
  test.each([
    ['own-power', BALANCE.loyalty.ambitionHelped],
    ['safe-house', BALANCE.loyalty.ambitionHurt],
  ])('is felt by a man with %s, less than commanding', (id, full) => {
    fresh({ loyalty: 50, personalAmbition: { id, knowledge: 'known' } });
    state().startSandboxBattle();
    const { attackerInput, defenderInput } = state().activeBattleSetup!;
    const { lanes } = attackerInput.deployment;
    const deployment = { ...attackerInput.deployment, lanes: { ...lanes, left: { ...lanes.left, captainId: son().id } } };
    state().commitDeployment(deployment, defenderInput.deployment);
    expect(state().activeBattle).not.toBeNull();
    const felt = son().loyalty! - 50;
    expect(Math.sign(felt)).toBe(Math.sign(full));
    expect(Math.abs(felt)).toBeLessThan(Math.abs(full));
  });
});

// A relative asked to train or stand for office may say no (characters ticket 13).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { agreementOdds } from '../src/engine/requestEngine';
import { saveProvider } from '../src/state/saveLoad';
import type { Character, HeldTrait } from '../src/models/character';
import type { PersonalAmbition } from '../src/models/ambition';
import * as seededRng from '../src/utils/seededRng';
import { BALANCE } from '../src/data/balance';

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

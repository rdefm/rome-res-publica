// Arranging a clan marriage names the relative who marries (characters ticket 15).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { agreementOdds } from '../src/engine/requestEngine';
import {
  isMarried, marriageCandidates, marriageLine, noMarriageReason, proposedPartner,
} from '../src/engine/marriageEngine';
import { applySuccession, getHeirOrder, needsSpouse } from '../src/engine/inheritanceEngine';
import { PERSONAL_AMBITIONS } from '../src/data/personalAmbitions';
import { saveProvider } from '../src/state/saveLoad';
import type { Character, HeldTrait } from '../src/models/character';
import * as seededRng from '../src/utils/seededRng';
import { BALANCE } from '../src/data/balance';

// Omens would put these decisions off; omenEngine.test.ts covers them.
beforeAll(() => { BALANCE.omens.chance = 0; });

const state = () => useGameStore.getState();
const son = () => state().family.find(c => c.id === sonId)!;
const leader = () => state().clans[0].leaders[0];
const clan = () => state().clans[0];
const trait = (id: string): HeldTrait => ({ id, source: 'birth' });
const change = (id: string, patch: Partial<Character>) =>
  useGameStore.setState(s => ({ family: s.family.map(c => (c.id === id ? { ...c, ...patch } : c)) }));

let sonId = '';

/** A fresh run whose only marriageable relative is a loyal son of 25. */
function fresh(patch: Partial<Character> = {}) {
  state().startGame('standard');
  const first = state().family.find(c => c.role === 'son')!;
  sonId = first.id;
  useGameStore.setState(s => ({
    fides: 500,
    family: s.family.filter(c => c.isPlayer || c.role === 'spouse' || c.id === sonId),
  }));
  change(sonId, { age: 25, traits: [], personalAmbition: null, loyalty: 100, captivity: null, ...patch });
}

const arrange = (id = sonId) => state().arrangeMarriageForum(leader().id, id);
const wife = () => state().family.find(c => c.role === 'wife');
const partnerOf = (c: Character) => proposedPartner(state(), clan(), leader().id, c);

/** Every seeded draw returns `value`. */
const pinRoll = (value: number) =>
  jest.spyOn(seededRng, 'deriveRng').mockReturnValue(() => value);

/** A daughter of 20 in place of the son. */
function freshDaughter() {
  fresh({ role: 'daughter', age: 20 });
}

afterEach(() => jest.restoreAllMocks());

describe('who can marry', () => {
  test('a grown, unmarried relative; never the pater or his wife', () => {
    fresh();
    expect(marriageCandidates(state()).map(c => c.id)).toEqual([sonId]);
  });

  test.each([
    ['a child', { age: 17 }],
    ['a captive', { captivity: { status: 'imprisoned' as const, demandDenarii: 10, capturedTurn: 1 } }],
    ['an ill one', { illSeasons: 2 }],
  ])('not %s, and the reason is given', (_, patch) => {
    fresh(patch);
    expect(marriageCandidates(state())).toEqual([]);
    expect(noMarriageReason(state())).toEqual(expect.any(String));
  });

  test('nothing is spent on one who cannot', () => {
    fresh({ age: 10 });
    expect(arrange()).toBeNull();
    expect(state().fides).toBe(500);
    expect(leader().married).toBeFalsy();
  });
});

test('a daughter on trial cannot be married away', () => {
  freshDaughter();
  useGameStore.setState({
    trials: [{ status: 'preparing', defendant: { kind: 'family', characterId: sonId } } as any],
  });
  expect(marriageCandidates(state())).toEqual([]);
});

describe('the proposed partner', () => {
  test('is the same person all season, and carries the clan name', () => {
    fresh();
    const first = partnerOf(son());
    expect(partnerOf(son())).toEqual(first);
    expect(first.name).toMatch(/ Cornelia$/);
    expect(first.traits.length).toBeGreaterThan(0);
  });

  test('a shared trait raises the chance and an opposite one lowers it', () => {
    fresh({ loyalty: BALANCE.loyalty.defiantAt });
    const odds = (own: string, theirs: string) => {
      change(sonId, { traits: [trait(own)] });
      return agreementOdds(son(), { kind: 'marriage', partnerTraits: [trait(theirs)] })!.chance;
    };
    const base = BALANCE.requests.baseByStage.defiant;
    expect(odds('aggressive', 'aggressive')).toBe(base + BALANCE.requests.partner.shared);
    expect(odds('aggressive', 'cautious')).toBe(base + BALANCE.requests.partner.opposed);
    expect(odds('aggressive', 'content')).toBe(base);
  });
});

describe('arranging it', () => {
  test('a son brings his wife into the house, and both are married', () => {
    fresh();
    const bride = partnerOf(son());
    expect(arrange()).toBeNull();
    expect(state().fides).toBe(500 - BALANCE.diplomacy.arrangeMarriageFidesCost);
    expect(leader().married).toBe(true);
    expect(wife()).toMatchObject({ id: bride.id, name: bride.name });
    expect(isMarried(son(), state().family)).toBe(true);
    expect(isMarried(wife()!, state().family)).toBe(true);
    expect(marriageLine(state(), son())).toBe(`Married to ${bride.name}, of ${clan().name}`);
    expect(marriageCandidates(state())).toEqual([]);
  });

  test('he cannot marry again until she dies', () => {
    fresh();
    arrange();
    const fides = state().fides;
    expect(arrange()).toBeNull();
    expect(state().fides).toBe(fides);
    useGameStore.setState(s => ({ family: s.family.filter(c => c.role !== 'wife') }));
    expect(marriageCandidates(state()).map(c => c.id)).toEqual([sonId]);
  });

  test('the death of the clan leader does not end it', () => {
    fresh();
    arrange();
    useGameStore.setState(s => ({
      clans: s.clans.map(c => ({ ...c, leaders: c.leaders.slice(1) })),
    }));
    expect(isMarried(son(), state().family)).toBe(true);
  });

  test('a daughter leaves the house for the clan', () => {
    freshDaughter();
    expect(arrange()).toBeNull();
    expect(state().family.some(c => c.id === sonId)).toBe(false);
    expect(wife()).toBeUndefined();
    expect(leader().married).toBe(true);
  });

  test('it counts as a marriage for what they want', () => {
    const cares = PERSONAL_AMBITIONS.find(a => a.helps.includes('marriage'))!;
    fresh({ loyalty: 80, personalAmbition: { id: cares.id, knowledge: 'known' } });
    pinRoll(0);
    arrange();
    expect(son().loyalty).not.toBe(80);
  });

  test('a refusal spends nothing', () => {
    fresh({ loyalty: 0 });
    pinRoll(0.99);
    const before = { fides: state().fides, family: state().family, clans: state().clans, actions: state().actionsThisSeason };
    expect(arrange()).toContain('refuses');
    expect({ fides: state().fides, family: state().family, clans: state().clans, actions: state().actionsThisSeason })
      .toEqual(before);
  });
});

describe('a married son who becomes head of the house', () => {
  test('keeps his wife, and no other is found for him', () => {
    fresh();
    arrange();
    const widowId = state().family.find(c => c.role === 'spouse')!.id;
    const paterId = state().family.find(c => c.isPlayer)!.id;
    useGameStore.setState(s => ({ family: s.family.filter(c => c.id !== paterId) }));
    const { family } = applySuccession(state(), sonId, false);
    expect(family!.filter(c => c.role === 'spouse').map(c => c.id)).toEqual([wife()!.id]);
    expect(family!.find(c => c.id === widowId)!.role).toBe('wife');
    expect(needsSpouse(family!)).toBe(false);
    // Once she is dead and he has taken another, he is not shown as widowed.
    const heir = family!.find(c => c.id === sonId)!;
    const remarried = family!.map(c => (c.id === wife()!.id ? { ...c, id: 'another' } : c));
    expect(marriageLine({ family: remarried, clans: state().clans }, heir)).toBeNull();
  });
});

test('a wife is never an heir', () => {
  fresh();
  arrange();
  const w = wife()!;
  expect(getHeirOrder(state().family, 'nobody').map(c => c.id)).not.toContain(w.id);
});

test('a marriage survives a save and a load', async () => {
  fresh();
  arrange();
  const wifeId = wife()!.id;
  await saveProvider.save(state());
  const loaded = (await saveProvider.load())!;
  expect(loaded.family.find(c => c.id === sonId)!.marriage).toEqual({ clanId: clan().id, partnerId: wifeId });
  expect(loaded.family.find(c => c.id === wifeId)!.role).toBe('wife');
});

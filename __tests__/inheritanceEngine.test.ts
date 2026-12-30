// Phase 3, Chunks P3-C/P3-D — mortality, death-detection & cadet-branch
// tests. This file only covers the P3-C/P3-D additions to
// inheritanceEngine.ts; the pre-existing birth/trait functions in that file
// had no dedicated test file before P3-C either (verified) and are out of
// this file's scope. Remarriage (needsSpouse/generateSpouse) is a later
// addition, covered below — it exists specifically to keep the pre-existing
// birth mechanic alive across successions, so it belongs alongside the
// other succession-adjacent tests here rather than starting a new file.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import {
  mortalityChance, rollsDead, getHeirOrder, detectPaterfamiliasDeath,
  generateCadet, promoteCadetToParterfamilias, needsSpouse, generateSpouse,
  isBirthEligible, applySuccession, listInheritance,
  isGrowingUp, getChildSkillCap, computeChildSkillTargets, applyChildPassiveGrowth,
} from '../src/engine/inheritanceEngine';
import { resolveDeathNotice } from '../src/data/cadetEvents';
import { useGameStore } from '../src/state/gameStore';
import { addObligation, isFading } from '../src/engine/relationshipEngine';
import { clientStanding, tendClients } from '../src/engine/clientEngine';
import type { Client } from '../src/models/client';
import { BALANCE } from '../src/data/balance';
import type { Character, CadetBranch } from '../src/models/character';

function makeCharacter(overrides: Partial<Character> = {}): Character {
  return {
    id: 'pc-1', name: 'Marcus', role: 'paterfamilias', isPlayer: true, age: 42,
    skills: { rhetoric: 6, martial: 3, intrigus: 4 },
    traits: [], ambition: null, relationship: 100, familyTrust: 100,
    officeId: null, heldOffices: [], corruptionScore: 0, inheritedTraits: [], ambitionIds: [], reputationScores: {},
    formalImperium: 0, militaryImperium: 0, raisedLegions: [], veterans: [],
    ...overrides,
  };
}

describe('mortalityChance', () => {
  test('matches the exact band boundaries in BALANCE.succession.mortalityByAge', () => {
    for (const band of BALANCE.succession.mortalityByAge) {
      expect(mortalityChance(band.minAge)).toBe(band.annualChance);
    }
  });

  test('monotonically non-decreasing across the age range', () => {
    let prev = 0;
    for (let age = 0; age <= 100; age++) {
      const chance = mortalityChance(age);
      expect(chance).toBeGreaterThanOrEqual(prev);
      prev = chance;
    }
  });

  test('negligible under 50, steep past 70 (explicit design direction)', () => {
    expect(mortalityChance(30)).toBeLessThan(0.01);
    expect(mortalityChance(75)).toBeGreaterThan(mortalityChance(65));
    expect(mortalityChance(65)).toBeGreaterThan(mortalityChance(55));
  });
});

describe('rollsDead', () => {
  test('never true at age 0 across many trials (chance is ~0.2%, not exactly 0 — statistical, not absolute)', () => {
    let deaths = 0;
    const trials = 2000;
    for (let i = 0; i < trials; i++) {
      if (rollsDead(makeCharacter({ age: 0 }), Math.random)) deaths++;
    }
    // Loose statistical bound — flags a formula regression without being flaky.
    expect(deaths).toBeLessThan(trials * 0.02);
  });

  test('a 95-year-old dies far more often than a 20-year-old across many trials', () => {
    let oldDeaths = 0;
    let youngDeaths = 0;
    const trials = 2000;
    for (let i = 0; i < trials; i++) {
      if (rollsDead(makeCharacter({ age: 95 }), Math.random)) oldDeaths++;
      if (rollsDead(makeCharacter({ age: 20 }), Math.random)) youngDeaths++;
    }
    expect(oldDeaths).toBeGreaterThan(youngDeaths);
  });
});

describe('getHeirOrder', () => {
  test('eldest son > eldest daughter > eldest spouse, excluding the deceased', () => {
    const family = [
      makeCharacter({ id: 'pc-1' }),
      makeCharacter({ id: 'son-young', role: 'son', age: 10, isPlayer: false }),
      makeCharacter({ id: 'son-old', role: 'son', age: 20, isPlayer: false }),
      makeCharacter({ id: 'daughter-1', role: 'daughter', age: 25, isPlayer: false }),
      makeCharacter({ id: 'spouse-1', role: 'spouse', age: 40, isPlayer: false }),
    ];
    const order = getHeirOrder(family, 'pc-1').map(c => c.id);
    expect(order).toEqual(['son-old', 'son-young', 'daughter-1', 'spouse-1']);
  });

  test('empty when no eligible relative exists', () => {
    const family = [makeCharacter({ id: 'pc-1' })];
    expect(getHeirOrder(family, 'pc-1')).toEqual([]);
  });

  test('excludes the deceased even if somehow still in the family array', () => {
    const family = [makeCharacter({ id: 'pc-1' }), makeCharacter({ id: 'son-1', role: 'son', age: 20, isPlayer: false })];
    const order = getHeirOrder(family, 'son-1'); // deceased is son-1, not pc-1
    expect(order.some(c => c.id === 'son-1')).toBe(false);
  });
});

describe('detectPaterfamiliasDeath', () => {
  test('a non-paterfamilias death is simple removal, no pendingSuccession', () => {
    const family = [makeCharacter({ id: 'pc-1' }), makeCharacter({ id: 'son-1', role: 'son', age: 20, isPlayer: false })];
    const result = detectPaterfamiliasDeath(family, 'son-1', []);
    expect(result.family.find(c => c.id === 'son-1')).toBeUndefined();
    expect(result.family.find(c => c.id === 'pc-1')).toBeDefined();
    expect(result.pendingSuccession).toBeNull();
  });

  test('a paterfamilias death removes them and builds a PendingSuccession, does NOT reassign isPlayer', () => {
    const family = [makeCharacter({ id: 'pc-1' }), makeCharacter({ id: 'son-1', role: 'son', age: 20, isPlayer: false })];
    const result = detectPaterfamiliasDeath(family, 'pc-1', []);
    expect(result.family.find(c => c.id === 'pc-1')).toBeUndefined();
    const heir = result.family.find(c => c.id === 'son-1')!;
    expect(heir.isPlayer).toBe(false); // NOT reassigned here — succeedPaterfamilias's job
    expect(result.pendingSuccession).not.toBeNull();
    expect(result.pendingSuccession!.deceasedId).toBe('pc-1');
    expect(result.pendingSuccession!.eligibleHeirIds).toEqual(['son-1']);
  });

  test('empty eligibleHeirIds when no eligible heir exists (extinction case — not resolved by this chunk)', () => {
    const family = [makeCharacter({ id: 'pc-1' })];
    const result = detectPaterfamiliasDeath(family, 'pc-1', []);
    expect(result.pendingSuccession!.eligibleHeirIds).toEqual([]);
  });

  test('rememberedDetail references the highest held office when heldOffices is non-empty', () => {
    const family = [makeCharacter({ id: 'pc-1' }), makeCharacter({ id: 'son-1', role: 'son', age: 20, isPlayer: false })];
    const result = detectPaterfamiliasDeath(family, 'pc-1', ['quaestor', 'consul']);
    expect(result.pendingSuccession!.rememberedDetail.toLowerCase()).toContain('consul');
  });

  test('rememberedDetail is template-light and non-empty for a paterfamilias with no offices/traits', () => {
    const family = [makeCharacter({ id: 'pc-1', traits: [] }), makeCharacter({ id: 'son-1', role: 'son', age: 20, isPlayer: false })];
    const result = detectPaterfamiliasDeath(family, 'pc-1', []);
    expect(result.pendingSuccession!.rememberedDetail.length).toBeGreaterThan(0);
  });
});

// ─── Phase 3, Chunk P3-D — Cadet Branch ──────────────────────────────────────

function makeCadet(overrides: Partial<CadetBranch> = {}): CadetBranch {
  return {
    id: 'cadet-1', name: 'Quintus Brutia', age: 30,
    skills: { rhetoric: 3, martial: 3, intrigus: 3 },
    trait: 'cautious', characterization: 'careful with money and careful with words',
    metCount: 0, standing: 40, alive: true,
    ...overrides,
  };
}

describe('generateCadet', () => {
  test('produces a valid CadetBranch within BALANCE.cadet bounds', () => {
    const cadet = generateCadet('Brutia', Math.random);
    expect(cadet.age).toBeGreaterThanOrEqual(BALANCE.cadet.ageMin);
    expect(cadet.age).toBeLessThanOrEqual(BALANCE.cadet.ageMax);
    expect(cadet.skills.rhetoric).toBeGreaterThanOrEqual(BALANCE.cadet.skillMin);
    expect(cadet.skills.rhetoric).toBeLessThanOrEqual(BALANCE.cadet.skillMax);
    expect(cadet.name).toContain('Brutia');
    expect(cadet.alive).toBe(true);
    expect(cadet.metCount).toBe(0);
    expect(cadet.characterization.length).toBeGreaterThan(0);
  });

  test('two generated cadets have distinct ids', () => {
    const a = generateCadet('Brutia', Math.random);
    const b = generateCadet('Brutia', Math.random);
    expect(a.id).not.toBe(b.id);
  });
});

describe('promoteCadetToParterfamilias', () => {
  const stateStub = {
    highestOfficeEverHeld: null as string | null,
    heldOffices: [] as string[],
    paterfamiliasGenerations: 1,
  } as any;

  test('promotes the cadet into a fresh 2-person family, halves the legacy multiplier, clears cursus', () => {
    const cadet = makeCadet();
    const patch = promoteCadetToParterfamilias(cadet, stateStub, Math.random);
    expect(patch.family).toHaveLength(2);
    const newHead = patch.family!.find(c => c.id === cadet.id)!;
    expect(newHead.isPlayer).toBe(true);
    expect(newHead.role).toBe('paterfamilias');
    expect(newHead.name).toBe(cadet.name);
    const spouse = patch.family!.find(c => c.id !== cadet.id)!;
    expect(spouse.role).toBe('spouse');
    expect(patch.cadetBranchUsed).toBe(true);
    expect(patch.legacyPenaltyMult).toBe(BALANCE.cadet.legacyPenaltyMult);
    expect(patch.currentOffice).toBeNull();
    expect(patch.heldOffices).toEqual([]);
    expect(patch.pendingSuccession).toBeNull();
    expect(patch.regency).toBeNull();
    expect(patch.paterfamiliasGenerations).toBe(2);
  });
});

describe('applySuccession', () => {
  test('makes the heir the player and does not touch flags', () => {
    const heir = makeCharacter({ id: 'heir-1', isPlayer: false, age: 25 });
    const stateStub = {
      family: [heir],
      highestOfficeEverHeld: null,
      heldOffices: [],
      paterfamiliasGenerations: 1,
      flags: { 'some-other-flag': true },
    } as any;

    const patch = applySuccession(stateStub, 'heir-1', false);
    expect(patch.flags).toBeUndefined();
    expect(patch.family!.find(c => c.id === 'heir-1')!.isPlayer).toBe(true);
  });
});

describe('needsSpouse', () => {
  test('true for an eligible-age paterfamilias with no spouse in the family', () => {
    const family = [makeCharacter({ age: 30 })];
    expect(needsSpouse(family)).toBe(true);
  });

  test('false once a spouse exists, regardless of who else is in the family', () => {
    const family = [
      makeCharacter({ age: 30 }),
      makeCharacter({ id: 'spouse-1', role: 'spouse', isPlayer: false, age: 28 }),
    ];
    expect(needsSpouse(family)).toBe(false);
  });

  test('false outside the 18-54 eligible age window, even without a spouse', () => {
    expect(needsSpouse([makeCharacter({ age: 17 })])).toBe(false);
    expect(needsSpouse([makeCharacter({ age: 55 })])).toBe(false);
  });

  test('false with no paterfamilias at all (defensive — should not happen in practice)', () => {
    expect(needsSpouse([])).toBe(false);
  });
});

describe('generateSpouse', () => {
  test('produces a valid, adult, non-player spouse Character', () => {
    const spouse = generateSpouse('Brutus', Math.random);
    expect(spouse.role).toBe('spouse');
    expect(spouse.isPlayer).toBe(false);
    expect(spouse.age).toBeGreaterThanOrEqual(18);
    expect(spouse.age).toBeLessThanOrEqual(32);
    expect(spouse.name.endsWith('Brutus')).toBe(true);
  });

  test('two generated spouses have distinct ids', () => {
    const a = generateSpouse('Brutus', Math.random);
    const b = generateSpouse('Brutus', Math.random);
    expect(a.id).not.toBe(b.id);
  });

  test('a freshly-generated spouse satisfies isBirthEligible alongside an eligible paterfamilias — closes the remarriage → births loop', () => {
    const player = makeCharacter({ age: 30, isPlayer: true });
    const spouse = generateSpouse('Brutus', Math.random);
    expect(needsSpouse([player])).toBe(true);
    expect(isBirthEligible([player])).toBe(false); // no spouse yet
    expect(needsSpouse([player, spouse])).toBe(false);
    expect(isBirthEligible([player, spouse])).toBe(true); // remarriage unblocks births
  });
});

describe('resolveDeathNotice (cadetEvents.ts)', () => {
  const p = {
    deceasedId: 'pc-1', deceasedName: 'Marcus', deceasedAge: 60,
    rememberedDetail: 'who lived a private life', eligibleHeirIds: [] as string[],
  };

  test('has-heir case still fires the plain P3-C death card', () => {
    const result = resolveDeathNotice({ ...p, eligibleHeirIds: ['son-1'] }, null, false, 10, 'Brutia', Math.random);
    expect(result.notice.defId).toBe('evt-succession-death');
    expect(result.cadetBranch).toBeUndefined();
    expect(result.pendingEpilogue).toBeUndefined();
  });

  test('no-heir + cadet available (alive) fires the continuation offer using the existing cadet unchanged', () => {
    const cadet = makeCadet({ alive: true });
    const result = resolveDeathNotice(p, cadet, false, 10, 'Brutia', Math.random);
    expect(result.notice.defId).toBe('evt-cadet-succession');
    expect(result.cadetBranch).toEqual(cadet);
  });

  test('no-heir + cadet dead lazily regenerates a fresh one', () => {
    const deadCadet = makeCadet({ alive: false });
    const result = resolveDeathNotice(p, deadCadet, false, 10, 'Brutia', Math.random);
    expect(result.notice.defId).toBe('evt-cadet-succession');
    expect(result.cadetBranch).not.toEqual(deadCadet);
    expect(result.cadetBranch?.alive).toBe(true);
  });

  test('no-heir + cadetBranchUsed already true goes straight to the dark ending, no cadet touched', () => {
    const result = resolveDeathNotice(p, makeCadet(), true, 10, 'Brutia', Math.random);
    expect(result.notice.defId).toBe('evt-succession-no-heir');
    expect(result.cadetBranch).toBeUndefined();
    expect(result.pendingEpilogue).toBe('gens_ends');
  });
});

// ─── Child growth curve (2026-07) ───────────────────────────────────────────

describe('isGrowingUp', () => {
  test('false with no parentIds, regardless of age (pre-existing/legacy character)', () => {
    expect(isGrowingUp(makeCharacter({ age: 5, parentIds: undefined }))).toBe(false);
  });

  test('true with parentIds set and age under 18', () => {
    expect(isGrowingUp(makeCharacter({ age: 10, parentIds: ['p1', 'p2'] }))).toBe(true);
  });

  test('false with parentIds set but age 18 or older (adult, curve no longer applies)', () => {
    expect(isGrowingUp(makeCharacter({ age: 18, parentIds: ['p1', 'p2'] }))).toBe(false);
  });
});

describe('getChildSkillCap', () => {
  test('returns bracketCapUnder10 below age 10', () => {
    expect(getChildSkillCap(0)).toBe(BALANCE.childGrowth.bracketCapUnder10);
    expect(getChildSkillCap(9)).toBe(BALANCE.childGrowth.bracketCapUnder10);
  });

  test('returns bracketCap10to17 from age 10 up', () => {
    expect(getChildSkillCap(10)).toBe(BALANCE.childGrowth.bracketCap10to17);
    expect(getChildSkillCap(17)).toBe(BALANCE.childGrowth.bracketCap10to17);
  });
});

describe('computeChildSkillTargets', () => {
  test('averages both parents live skills, within +/-1 of the midpoint', () => {
    const parentA = makeCharacter({ id: 'pa', skills: { rhetoric: 4, martial: 4, intrigus: 4 } });
    const parentB = makeCharacter({ id: 'pb', skills: { rhetoric: 8, martial: 8, intrigus: 8 } });
    const child = makeCharacter({ id: 'kid', age: 5, parentIds: ['pa', 'pb'] });
    const target = computeChildSkillTargets(child, [parentA, parentB, child], Math.random);
    expect(target.rhetoric).toBeGreaterThanOrEqual(5);
    expect(target.rhetoric).toBeLessThanOrEqual(7);
  });

  test('falls back to the single found parent for both slots when the other is missing', () => {
    const parentA = makeCharacter({ id: 'pa', skills: { rhetoric: 6, martial: 6, intrigus: 6 } });
    const child = makeCharacter({ id: 'kid', age: 5, parentIds: ['pa', 'missing-parent'] });
    const target = computeChildSkillTargets(child, [parentA, child], () => 0.5); // rng=0.5 -> +0 offset
    expect(target.rhetoric).toBe(6);
  });

  test('returns the child skills unchanged when neither parent can be found', () => {
    const child = makeCharacter({ id: 'kid', age: 5, parentIds: ['gone-1', 'gone-2'], skills: { rhetoric: 2, martial: 2, intrigus: 2 } });
    const target = computeChildSkillTargets(child, [child], Math.random);
    expect(target).toEqual(child.skills);
  });
});

describe('applyChildPassiveGrowth', () => {
  test('never touches a character without parentIds (legacy/adult, exempt)', () => {
    const adult = makeCharacter({ id: 'adult-1', age: 30, skills: { rhetoric: 3, martial: 3, intrigus: 3 } });
    const result = applyChildPassiveGrowth([adult], () => 0); // rng=0 would always grow if eligible
    expect(result[0].skills).toEqual(adult.skills);
  });

  test('grows a growing-up child toward the parent target when rng always succeeds', () => {
    const parentA = makeCharacter({ id: 'pa', skills: { rhetoric: 8, martial: 8, intrigus: 8 } });
    const parentB = makeCharacter({ id: 'pb', skills: { rhetoric: 8, martial: 8, intrigus: 8 } });
    const child = makeCharacter({ id: 'kid', age: 5, parentIds: ['pa', 'pb'], skills: { rhetoric: 1, martial: 1, intrigus: 1 } });
    const result = applyChildPassiveGrowth([parentA, parentB, child], () => 0); // always grows, no random offset
    const grownChild = result.find(c => c.id === 'kid')!;
    expect(grownChild.skills.rhetoric).toBe(2);
  });

  test('never exceeds the age-bracket cap even when the parent target is higher', () => {
    const parentA = makeCharacter({ id: 'pa', skills: { rhetoric: 10, martial: 10, intrigus: 10 } });
    const parentB = makeCharacter({ id: 'pb', skills: { rhetoric: 10, martial: 10, intrigus: 10 } });
    const child = makeCharacter({
      id: 'kid', age: 5, parentIds: ['pa', 'pb'],
      skills: { rhetoric: BALANCE.childGrowth.bracketCapUnder10, martial: BALANCE.childGrowth.bracketCapUnder10, intrigus: BALANCE.childGrowth.bracketCapUnder10 },
    });
    const result = applyChildPassiveGrowth([parentA, parentB, child], () => 0); // always-succeed rng
    const grownChild = result.find(c => c.id === 'kid')!;
    expect(grownChild.skills.rhetoric).toBe(BALANCE.childGrowth.bracketCapUnder10);
  });

  test('never grows when rng always fails the passiveGrowthChancePerYear roll', () => {
    const parentA = makeCharacter({ id: 'pa', skills: { rhetoric: 10, martial: 10, intrigus: 10 } });
    const parentB = makeCharacter({ id: 'pb', skills: { rhetoric: 10, martial: 10, intrigus: 10 } });
    const child = makeCharacter({ id: 'kid', age: 5, parentIds: ['pa', 'pb'], skills: { rhetoric: 1, martial: 1, intrigus: 1 } });
    const result = applyChildPassiveGrowth([parentA, parentB, child], () => 0.999); // always fails the roll
    const grownChild = result.find(c => c.id === 'kid')!;
    expect(grownChild.skills.rhetoric).toBe(1);
  });
});

describe('CADET_EVENT_DEFS — content sanity', () => {
  test('evt-cadet-visit has non-zero weight (enters the random pool); evt-cadet-succession is weight 0 (force-injected only)', () => {
    const { CADET_EVENT_DEFS } = require('../src/data/cadetEvents');
    const visit = CADET_EVENT_DEFS.find((d: any) => d.id === 'evt-cadet-visit');
    const succession = CADET_EVENT_DEFS.find((d: any) => d.id === 'evt-cadet-succession');
    expect(visit.weight).toBeGreaterThan(0);
    expect(succession.weight).toBe(0);
  });

  test('evt-cadet-visit is gated on the maxVisits-exhausted flag, not always eligible', () => {
    const { CADET_EVENT_DEFS } = require('../src/data/cadetEvents');
    const visit = CADET_EVENT_DEFS.find((d: any) => d.id === 'evt-cadet-visit');
    expect(visit.conditions).toEqual([{ type: 'flag', key: 'cadet-visits-exhausted', equals: false }]);
  });
});

// ─── Heirs inherit (v2 ticket 17) ───────────────────────────────────────────

describe('what the heir takes on', () => {
  const store = () => useGameStore.getState();
  const notice = () => [store().activeEvent, ...store().pendingEvents]
    .find(e => e?.defId === 'evt-succession-inheritance');
  const leader = (id: string) => store().clans.flatMap(c => c.leaders).find(l => l.id === id)!;
  const max = BALANCE.clients.attention.max;
  const WHO = 'valerius-flaccus';

  const client = (i: number): Client => ({
    id: `client-${i}`, name: `Client ${i}`, type: 'publicSupport', flavourTitle: 'Potter',
    flavourText: '', bonus: {}, acquiredTurn: 1,
  });

  /** Kills the pater of a new game and confirms the eldest heir. */
  function succeed(seed = 1) {
    store().startGame('standard');
    const pater = store().family.find(c => c.isPlayer)!;
    const son = makeCharacter({ id: 'son-heir', name: 'Titus', role: 'son', isPlayer: false, age: 25 });
    const death = detectPaterfamiliasDeath([...store().family, son], pater.id, []);
    const event = { defId: 'evt-succession-heir', firedAtTurn: store().turnNumber, targetCharacterId: pater.id };
    const flaccus = { ...leader(WHO), relationship: 60 };
    useGameStore.setState({
      rngSeed: seed,
      family: death.family,
      pendingSuccession: death.pendingSuccession,
      clans: store().clans.map(c => ({ ...c, leaders: c.leaders.map(l => (l.id === WHO ? flaccus : l)) })),
      obligations: addObligation([], store(), WHO, 'youOwe', 'He stood surety for you.'),
      clients: [
        ...Array.from({ length: 12 }, (_, i) => client(i)),
        { ...client(99), isProvincialClient: true },
      ],
      summonses: [{ defId: 'senate-session', block: 'midday', declined: true }],
      activeEvent: event,
      pendingEvents: [{ ...event, defId: 'evt-family-death-natural' }],
    });
    store().resolveEvent('confirm-eldest');
  }

  test('regard moves toward neutral and open favours show as fading', () => {
    succeed();
    expect(leader(WHO).relationship).toBe(60 * BALANCE.succession.inheritedRegardShare);
    const [owed] = store().obligations;
    expect(owed.settled).toBeUndefined();
    expect(isFading(owed, store().turnNumber)).toBe(true);
  });

  test('clan standing passes whole', () => {
    store().startGame('standard');
    const before = store().familyReputations;
    succeed();
    expect(store().familyReputations).toEqual(before);
  });

  test('every client passes, and some local ones need winning over', () => {
    succeed();
    const { clients } = store();
    expect(clients).toHaveLength(13);
    const wavering = clients.filter(c => clientStanding(c).standing === 'warned');
    expect(wavering.length).toBeGreaterThan(0);
    expect(wavering.length).toBeLessThan(12);
    expect(clients.find(c => c.isProvincialClient)!.attention ?? max).toBe(max);
    // Receiving them wins them over.
    const received = tendClients(clients, true).clients;
    expect(received.every(c => clientStanding(c).standing !== 'warned')).toBe(true);
  });

  test('the same seed gives the same waverers', () => {
    succeed(7);
    const first = store().clients;
    succeed(7);
    expect(store().clients).toEqual(first);
  });

  test("the dead man's choice to stay away is not the heir's", () => {
    succeed();
    expect(store().summonses).toEqual([{ defId: 'senate-session', block: 'midday', declined: false }]);
  });

  test('the succession summary lists what was inherited', () => {
    succeed();
    const body = notice()!.bodyText!;
    expect(body).toContain('Titus');
    expect(body).toContain('house');
    expect(body).toContain('Client 0');
    expect(body).toContain('need winning over');
    expect(body).toContain('He stood surety for you');
    expect(body).toContain(leader(WHO).name);
  });

  test('events already waiting are not repeated', () => {
    succeed();
    const queued = [store().activeEvent!, ...store().pendingEvents].map(e => e.defId);
    expect(queued).toEqual(['evt-family-death-natural', 'evt-succession-inheritance']);
  });

  test('a favour with someone since dead is not listed', () => {
    succeed();
    const gone = { ...store().obligations[0], id: 'obl-gone', personId: 'nobody' };
    useGameStore.setState({ obligations: [...store().obligations, gone] });
    expect(listInheritance(store(), []).houseOwes.map(o => o.id)).not.toContain('obl-gone');
  });

  test('no son holds money or property: it all belongs to the house', () => {
    store().startGame('standard');
    const son = makeCharacter({ id: 'son-heir', role: 'son', isPlayer: false, age: 25 });
    for (const c of [...store().family, son]) {
      expect(Object.keys(c).filter(k => /denarii|money|asset|house|property/i.test(k))).toEqual([]);
    }
    expect(store().ownedAssets.every(a => !a.assignedCharacterId)).toBe(true);
  });
});

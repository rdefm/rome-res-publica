// Ticket 13 — strain: a busy season builds it, rest and empty blocks ease it,
// and a pater who ignores the warning can fall ill or die of it.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { listBlockOptions, strainForecast, strainText } from '../src/engine/dayEngine';
import { rollStrain, recentCauses } from '../src/engine/strainEngine';
import { findPerson } from '../src/engine/traitEngine';
import { applyEffectString } from '../src/engine/resourceEngine';
import { evalCondition } from '../src/engine/eventEngine';
import { describeEffectLines } from '../src/engine/actionImpactText';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { ageAndProcessMortality } from '../src/engine/reputationEngine';
import { applySuccession } from '../src/engine/inheritanceEngine';
import { EVENT_PACKAGES } from '../src/data/packages';
import { CONDITION_TYPES, newCondition, changeStrainEffect, describeEffect } from '../tools/event-tool/model';
import { sampleState } from '../tools/event-tool/sample';
import { getIllnessReduction } from '../src/engine/houseEngine';
import { viewCard } from '../src/engine/cardRunner';
import { generateAgenda } from '../src/engine/agendaEngine';
import { BALANCE } from '../src/data/balance';
import type { SeasonPlan } from '../src/models/day';
import type { EventPackage } from '../src/models/eventPackage';

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
const tune = BALANCE.strain as { deathChance: number; illnessChance: number; dangerAt: number };
const { deathChance, illnessChance, dangerAt } = tune;

const IDLE: SeasonPlan = { morning: null, midday: null, afternoon: null, evening: null };
const BUSY: SeasonPlan = { ...IDLE, morning: { option: 'receive-clients' }, afternoon: { option: 'accounts' } };
const RESTFUL: SeasonPlan = { ...IDLE, afternoon: { option: 'rest' } };

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, summonses: [], seasonPlan: IDLE });
});

afterEach(() => Object.assign(tune, { deathChance, illnessChance, dangerAt }));

const setPater = (patch: { strain?: number; illSeasons?: number }) =>
  useGameStore.setState({ family: store().family.map(c => (c.isPlayer ? { ...c, ...patch } : c)) });

const plan = (seasonPlan: SeasonPlan) => useGameStore.setState({ seasonPlan });

/** The card showing and those queued behind it. */
const notices = () => [store().activeEvent, ...store().pendingEvents].map(e => e?.defId);

const agendaItem = () => generateAgenda(store()).find(i => i.id === 'agenda-strain');

const PACKAGE: EventPackage = {
  id: 'pkg-test', trigger: 'season', conditions: [], weight: 1, start: 'a',
  cards: [{
    id: 'a', title: 'A', body: 'A',
    choices: [{ id: 'try', label: 'Try', check: { base: 60, modifiers: [] }, success: {} }],
  }],
} as unknown as EventPackage;

const choice = () => viewCard(PACKAGE, undefined, store())!.choices[0];

describe('strain by block choice', () => {
  test('a busy season builds it, as forecast, and the ledger says so', () => {
    setPater({ strain: 20 });
    plan(BUSY);
    const { perChoice, emptyBlock } = BALANCE.strain;
    const after = 20 + perChoice['receive-clients'] + perChoice.accounts + 2 * emptyBlock;
    expect(strainForecast(store())).toEqual({ before: 20, after });

    store().endSeason();
    expect(pater().strain).toBe(after);
    expect(store().lastSeasonLedger!.strain).toEqual({ before: 20, after });
  });

  test('rest and empty blocks lower it, never below zero', () => {
    setPater({ strain: 40 });
    plan(RESTFUL);
    store().endSeason();
    expect(pater().strain).toBe(40 + BALANCE.strain.perChoice.rest + 3 * BALANCE.strain.emptyBlock);

    setPater({ strain: 1 });
    useGameStore.setState({ summonses: [], seasonPlan: RESTFUL });
    store().endSeason();
    expect(pater().strain).toBe(0);
  });

  test('an answered summons counts, and the habit under it does not', () => {
    setPater({ strain: 20 });
    plan(RESTFUL);
    useGameStore.setState({ summonses: [{ defId: 'guest-friend', block: 'afternoon', declined: false }] });
    expect(strainForecast(store())!.after).toBe(20 + BALANCE.strain.summons + 3 * BALANCE.strain.emptyBlock);
  });

  test('a pater away from home gains and sheds nothing', () => {
    useGameStore.setState({
      family: store().family.map(c =>
        c.isPlayer ? { ...c, strain: 90, captivity: { status: 'imprisoned' as const, demandDenarii: 1, capturedTurn: 1 } } : c),
    });
    Object.assign(tune, { deathChance: 1 });
    expect(strainForecast(store())).toBeNull();
    store().endSeason();
    expect(pater().strain).toBe(90);
  });
});

describe('warning before consequence', () => {
  test('the agenda warns, and turns critical when harm is possible', () => {
    expect(agendaItem()).toBeUndefined();
    setPater({ strain: BALANCE.strain.warnAt + 6 });
    expect(agendaItem()!.severity).toBe('warning');
    setPater({ strain: BALANCE.strain.dangerAt });
    plan(BUSY);
    expect(agendaItem()!.severity).toBe('critical');
  });

  test('a pater not yet warned is not harmed', () => {
    // Even were one busy season enough to reach danger.
    Object.assign(tune, { deathChance: 1, illnessChance: 1, dangerAt: BALANCE.strain.warnAt });
    setPater({ strain: BALANCE.strain.warnAt - 1 });
    plan(BUSY);
    store().endSeason();
    expect(pater().illSeasons ?? 0).toBe(0);
    expect(store().pendingSuccession).toBeNull();
  });

  test('resting back below danger averts harm', () => {
    Object.assign(tune, { deathChance: 1, illnessChance: 1 });
    setPater({ strain: BALANCE.strain.dangerAt + 5 });
    plan(RESTFUL);
    store().endSeason();
    expect(pater().illSeasons ?? 0).toBe(0);
    expect(store().pendingSuccession).toBeNull();
  });
});

describe('consequences', () => {
  test('illness lasts some seasons and passes', () => {
    Object.assign(tune, { deathChance: 0, illnessChance: 1 });
    setPater({ strain: 90 });
    plan(BUSY);
    store().endSeason();
    expect(pater().illSeasons).toBe(BALANCE.strain.illnessSeasons);
    expect(notices()).toContain('evt-strain-illness');

    Object.assign(tune, { illnessChance: 0 });
    useGameStore.setState({ summonses: [], seasonPlan: RESTFUL });
    store().endSeason();
    expect(pater().illSeasons).toBe(BALANCE.strain.illnessSeasons - 1);
  });

  test('death by strain goes through succession', () => {
    Object.assign(tune, { deathChance: 1 });
    const dead = pater().id;
    setPater({ strain: 90 });
    plan(BUSY);
    store().endSeason();
    expect(store().pendingSuccession?.deceasedId).toBe(dead);
    expect(store().family.some(c => c.id === dead)).toBe(false);
    expect(notices()).toContain('evt-succession-death');
  });
});

describe('judgement', () => {
  test('high strain and illness show in the odds', () => {
    expect(choice().odds).toBe(60);
    setPater({ strain: BALANCE.strain.dangerAt, illSeasons: 2 });
    const { strainPenalty, illnessPenalty } = BALANCE.strain;
    expect(choice().odds).toBe(60 - strainPenalty - illnessPenalty);
    expect(choice().factors).toEqual([
      { label: 'Strain', bonus: -strainPenalty },
      { label: 'Illness', bonus: -illnessPenalty },
    ]);
  });
});

test('strain and illness survive a save', async () => {
  setPater({ strain: 33, illSeasons: 2 });
  await saveProvider.save(store());
  const loaded = await saveProvider.load();
  expect(loaded!.family.find(c => c.isPlayer)).toMatchObject({ strain: 33, illSeasons: 2 });
});

describe('a bench and herb beds in the garden', () => {
  const furnish = () => {
    useGameStore.setState({ denarii: 1000 });
    store().buyFurnishing('garden-bench');
  };

  test('a rest block removes more strain, as the choice says', () => {
    setPater({ strain: 60 });
    plan(RESTFUL);
    const bare = strainForecast(store())!.after;
    furnish();
    const { after } = strainForecast(store())!;
    expect(after).toBeLessThan(bare);
    const rest = listBlockOptions(store(), 'afternoon').find(o => o.choice.option === 'rest')!;
    expect(rest.gains).toContain(strainText(BALANCE.strain.perChoice.rest - (bare - after)));

    store().endSeason();
    expect(pater().strain).toBe(after);
  });

  test('an empty block is no different', () => {
    setPater({ strain: 60 });
    const bare = strainForecast(store());
    furnish();
    expect(strainForecast(store())).toEqual(bare);
  });

  test('illness from strain is less likely', () => {
    const rng = () => 0.15;
    const change = { before: 90, after: 90 };
    Object.assign(tune, { deathChance: 0, illnessChance: 0.2 });
    expect(rollStrain(pater(), change, rng).fellIll).toBe(true);
    furnish();
    expect(rollStrain(pater(), change, rng, getIllnessReduction(store().house)).fellIll).toBe(false);
  });

  test('the season end rolls illness with the garden counted', () => {
    // Certain without the garden; the seeded roll falls between the two odds.
    Object.assign(tune, { deathChance: 0, illnessChance: 1 });
    const fellIll = () => {
      let ill = 0;
      for (let seed = 1; seed <= 20; seed++) {
        setPater({ strain: 90, illSeasons: 0 });
        useGameStore.setState({ rngSeed: seed, summonses: [], seasonPlan: BUSY, pendingSuccession: null });
        store().endSeason();
        if (pater().illSeasons) ill++;
      }
      return ill;
    };
    expect(fellIll()).toBe(20);
    furnish();
    expect(fellIll()).toBeLessThan(20);
  });
});

// Characters ticket 07 — relatives and clan leaders carry strain too.

const relative = () => store().family.find(c => c.role === 'son' && c.age >= 17)!;
const leader = () => store().clans[0].leaders[0];
const anyone = (id: string) => findPerson(store(), id)!;

const setAnyone = (id: string, patch: object) =>
  useGameStore.setState({
    family: store().family.map(c => (c.id === id ? { ...c, ...patch } : c)),
    clans: store().clans.map(clan => ({
      ...clan, leaders: clan.leaders.map(l => (l.id === id ? { ...l, ...patch } : l)),
    })),
  });

const captive = { status: 'imprisoned' as const, demandDenarii: 1, capturedTurn: 1 };

const posted = (id: string, part: 'playerGovernor' | 'playerAmbassador') =>
  useGameStore.setState({
    cities: store().cities.map((c, i) => (i === 0
      ? { ...c, status: part === 'playerGovernor' ? 'incorporated' : c.status, [part]: {
        characterId: id, policy: { taxation: 'standard', security: 'standard_garrison', development: 'maintain' },
        corruptionAccrued: 0, personalRapport: 0, turnsServed: 0,
        actionsUsedThisTurn: [], intelRevealed: 0,
      } } as typeof c
      : c)),
  });

const command = (holderId: string) => ({
  id: 'cmd-test', holderId, holderOwner: 'rome_rival' as const, grantedSeason: 1, expiresSeason: 99,
  battlesWon: 0, battlesLost: 0, warChest: 0, posts: [], petitions: [], refused: [],
});

const trialOf = (leaderId: string) => ({
  id: 'trial-test', seat: 'prosecution' as const, charge: 'ambitus' as const, chargeSource: 'accusation' as const,
  prosecutor: { kind: 'player' as const, speakerId: pater().id },
  defendant: { kind: 'leader' as const, leaderId },
  filedSeason: 1, startsSeason: 99,
  playerPrep: { logos: 0, pathos: 0, ethos: 0, actionsUsed: [], witnesses: [], bribedClanIds: [], praetorBribed: false },
  approach: 'procedure' as const, speakerId: pater().id, npcStrength: 10, juryLean: 0,
  consumedSecretIds: [], status: 'preparing' as const, session: null,
});

describe('strain on a relative', () => {
  const { ease, relative: rise } = BALANCE.strain;

  test.each<[string, (id: string) => void, number]>([
    ['captivity', id => setAnyone(id, { captivity: captive }), rise.captive],
    ['governing', id => posted(id, 'playerGovernor'), rise.governor],
    ['an embassy', id => posted(id, 'playerAmbassador'), rise.ambassador],
    ['a command', id => useGameStore.setState({ commands: [{ ...command(id), holderOwner: 'player' }] as never }), rise.war],
  ])('rises from %s, less the season\u2019s easing', (_source, arrange, amount) => {
    const { id } = relative();
    setAnyone(id, { strain: 20 });
    arrange(id);
    store().endSeason();
    expect(anyone(id).strain).toBe(20 + amount - ease);
    expect(recentCauses(anyone(id), store().turnNumber)).toHaveLength(1);
  });

  test('eases with nothing to strain him, never below zero', () => {
    const { id } = relative();
    setAnyone(id, { strain: 20 });
    store().endSeason();
    expect(anyone(id).strain).toBe(20 - ease);
    setAnyone(id, { strain: 1 });
    store().endSeason();
    expect(anyone(id).strain).toBe(0);
  });

  test('never makes him ill or kills him', () => {
    Object.assign(tune, { deathChance: 1, illnessChance: 1 });
    const { id } = relative();
    setAnyone(id, { strain: 100 });
    store().endSeason();
    expect(store().family.find(c => c.id === id)!.illSeasons ?? 0).toBe(0);
    expect(store().family.some(c => c.id === id)).toBe(true);
  });
});

describe('strain on a clan leader', () => {
  const { ease, leader: rise } = BALANCE.strain;
  const quiet = () => setAnyone(leader().id, { currentOffice: null, turnsLeftInOffice: null, strain: 20 });

  test.each<[string, (id: string) => void, number]>([
    ['office', id => setAnyone(id, { currentOffice: 'quaestor', turnsLeftInOffice: 3 }), rise.office],
    ['a command', id => useGameStore.setState({ commands: [command(id)] as never }), rise.command],
    ['a trial', id => useGameStore.setState({ trials: [trialOf(id)] }), rise.trial],
  ])('rises from %s, less the season\u2019s easing', (_source, arrange, amount) => {
    quiet();
    const { id } = leader();
    arrange(id);
    store().endSeason();
    expect(anyone(id).strain).toBe(20 + amount - ease);
  });

  test('eases with nothing to strain him', () => {
    quiet();
    const { id } = leader();
    store().endSeason();
    expect(anyone(id).strain).toBe(20 - ease);
  });
});

describe('events and strain', () => {
  const run = (effects: string) =>
    useGameStore.setState(applyEffectString(effects, store(), { rng: () => 0, reason: 'A bad night' }));

  test.each<[string, () => string]>([
    ['a relative', () => relative().id],
    ['a clan leader', () => leader().id],
  ])('change the strain of %s, and record why', (_who, pick) => {
    const id = pick();
    setAnyone(id, { strain: 10 });
    run(`strain:${id}:15`);
    expect(anyone(id).strain).toBe(25);
    expect(recentCauses(anyone(id), store().turnNumber)).toEqual(['A bad night']);
    run(`strain:${id}:-200`);
    expect(anyone(id).strain).toBe(0);
    expect(recentCauses(anyone(id), store().turnNumber)).toEqual([]);
  });

  test('change the pater\u2019s strain, and the forecast follows', () => {
    setPater({ strain: 10 });
    run('strain:pater:20');
    expect(strainForecast(store())!.before).toBe(30);
  });

  test('can require a level, of one person or anyone in the house', () => {
    const { id } = relative();
    setAnyone(id, { strain: 60 });
    const asks = (who: string | undefined, value: number) =>
      evalCondition({ type: 'strain', who, op: 'gte', value }, store());
    expect(asks(undefined, 60)).toBe(true);
    expect(asks(undefined, 61)).toBe(false);
    expect(asks(id, 60)).toBe(true);
    expect(asks('pater', 60)).toBe(false);
    expect(evalCondition({ type: 'strain', who: 'kin', op: 'gte', value: 60 }, store(), { kin: { id } } as never)).toBe(true);
  });

  test('say what they do', () => {
    const { id, name } = relative();
    expect(describeEffectLines(`strain:${id}:15`, store())).toEqual([{ text: `+15 strain for ${name}`, tone: 'bad' }]);
    expect(describeEffectLines('strain:pater:-5', store())[0].tone).toBe('good');
  });

  test('are checked for content', () => {
    const copy: EventPackage = JSON.parse(JSON.stringify(EVENT_PACKAGES.find(p => p.id === 'evt-drink-trouble-kin')));
    const problems = () =>
      lintPackage(copy, { effects: gameEffectRefs([copy.id]), images: new Set([copy.cards[0].image]) });
    copy.conditions = [{ type: 'strain', op: 'gte', value: 50 }];
    copy.cards[0].choices[0].success.effects = 'strain:{kin}:10';
    expect(problems()).toEqual([]);
    copy.conditions = [{ type: 'strain', who: 'kin', op: 'gte', value: 50 }];
    copy.cards[0].choices[0].success.effects = 'strain:{kin}:lots';
    expect(problems()).toHaveLength(2);
  });

  test('can be written in the event tool', () => {
    const condition = newCondition('strain');
    expect(CONDITION_TYPES.strain).toBeTruthy();
    expect(condition).toMatchObject({ type: 'strain', op: 'gte' });
    expect(describeEffect(changeStrainEffect('pater', -10), () => 'the paterfamilias'))
      .toBe('the paterfamilias strain -10');
  });
});

test('a leader who succeeds a dead one starts with none', () => {
  const clans = store().clans.map(clan => ({
    ...clan, leaders: clan.leaders.map(l => ({ ...l, age: 200, strain: 80 })),
  }));
  const { clans: after, death } = ageAndProcessMortality(clans, () => 0);
  const successor = after.flatMap(c => c.leaders).find(l => l.id === death!.successorId)!;
  expect(successor.strain ?? 0).toBe(0);
});

test('an heir who becomes pater keeps his', () => {
  const heir = store().family.find(c => c.role === 'son' && c.age >= 17)!;
  setAnyone(heir.id, { strain: 42 });
  const patch = applySuccession(store(), heir.id, false);
  expect(patch.family!.find(c => c.id === heir.id)!.strain).toBe(42);
});

test('everyone\u2019s strain and its causes survive a save', async () => {
  const son = relative().id;
  const lord = leader().id;
  for (const id of [son, lord]) setAnyone(id, { strain: 33, strainCauses: [{ text: 'Captivity', turn: 1 }] });
  await saveProvider.save(store());
  store().startGame('standard');
  store().loadGame((await saveProvider.load())!);
  for (const id of [son, lord]) {
    expect(anyone(id)).toMatchObject({ strain: 33, strainCauses: [{ text: 'Captivity', turn: 1 }] });
  }
});

test('a season\u2019s causes are gone after the season that follows it', () => {
  const { id } = relative();
  setAnyone(id, { strain: 40, captivity: captive });
  store().endSeason();
  expect(recentCauses(anyone(id), store().turnNumber)).toEqual(['Captivity']);
  setAnyone(id, { captivity: null });
  store().endSeason();
  expect(recentCauses(anyone(id), store().turnNumber)).toEqual([]);
});

test('the event tool can start a playtest with strained relatives and leaders', () => {
  const state = sampleState({ otherStrain: 60 });
  expect(evalCondition({ type: 'strain', op: 'gte', value: 60 }, state)).toBe(true);
  expect(state.clans[0].leaders[0].strain).toBe(60);
});

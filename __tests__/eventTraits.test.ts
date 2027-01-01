// Characters ticket 06 — events require, cast by, give and take traits.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { EVENT_PACKAGES } from '../src/data/packages';
import { STARTING_FAMILY } from '../src/data/startingFamily';
import { STARTING_CLANS } from '../src/data/startingClans';
import { fillCast } from '../src/engine/castEngine';
import { isEventEligible, evalCondition } from '../src/engine/eventEngine';
import { describeEffectLines } from '../src/engine/actionImpactText';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { applyEffectString } from '../src/engine/resourceEngine';
import { traitIds, traitsExclude, findTraitHolder } from '../src/engine/traitEngine';
import { effectiveSkill } from '../src/engine/skillEngine';
import { rollLeaderTrait } from '../src/engine/reputationEngine';
import { resolveInheritedTraits } from '../src/engine/inheritanceEngine';
import { TRAIT_DEFINITIONS } from '../src/data/traits';
import type { EventPackage } from '../src/models/eventPackage';
import type { CastRole } from '../src/models/eventPackage';

const store = () => useGameStore.getState();
const pkg = (id: string) => EVENT_PACKAGES.find(p => p.id === id)!;
const person = (id: string) => findTraitHolder(store(), id)!;
const run = (effects: string) =>
  useGameStore.setState(applyEffectString(effects, store(), { rng: () => 0, reason: 'A test' }));

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ pendingEvents: [], activeEvent: null, flags: { messanaResolved: true } });
});

const relative = () => store().family.find(c => c.role === 'son' && c.age >= 17)!;
const leader = () => store().clans[0].leaders[0];

describe.each([['a relative', relative], ['a clan leader', leader]])('Heavy Drinker on %s', (_who, pick) => {
  test('changes skills only while held, and both changes reach the season ledger', () => {
    const { id, name } = pick();
    const before = { r: effectiveSkill(person(id), 'rhetoric'), i: effectiveSkill(person(id), 'intrigus') };

    run(`addTrait:${id}:heavy_drinker`);
    expect(traitIds(person(id))).toContain('heavy_drinker');
    expect(effectiveSkill(person(id), 'rhetoric')).toBe(Math.max(0, before.r - 1));
    expect(effectiveSkill(person(id), 'intrigus')).toBe(Math.min(10, before.i + 1));
    expect(person(id).traits!.find(t => t.id === 'heavy_drinker'))
      .toEqual({ id: 'heavy_drinker', source: 'event', from: 'A test' });

    run(`removeTrait:${id}:heavy_drinker`);
    expect(effectiveSkill(person(id), 'rhetoric')).toBe(before.r);

    store().endSeason();
    expect(store().lastSeasonLedger!.traits).toEqual(expect.arrayContaining([
      `${name} gains the trait Heavy Drinker (A test).`,
      `${name} loses the trait Heavy Drinker (A test).`,
    ]));
    expect(store().pendingTraitReports).toEqual([]);
  });
});

test('a choice on a shipped card gives the trait, named for the card', () => {
  const event = pkg('evt-drink-rival-cups');
  const cast = fillCast(event.cast!, store(), () => 0)!;
  useGameStore.setState({
    denarii: 500,
    activeEvent: { defId: event.id, firedAtTurn: store().turnNumber, targetCharacterId: 'pc-1', cast },
  });
  store().resolveEvent('pour');
  expect(person(cast.lord.id).traits!.find(t => t.id === 'heavy_drinker')!.from).toBe('A Guest Who Stays');
});

describe('vices', () => {
  const rolls = Array.from({ length: 200 }, (_, i) => i / 200);
  const sequence = (values: number[]) => () => values.shift() ?? 0.999;

  test('no generated leader starts with one', () => {
    for (const r of rolls) expect(rollLeaderTrait(sequence([0, r]))).not.toBe('heavy_drinker');
  });

  test('a child gets one only from a parent', () => {
    const [father, mother] = store().family.map(c => ({ ...c, traits: [] }));
    const mutation = (r: number) => sequence([...TRAIT_DEFINITIONS.filter(t => t.heritable).map(() => 0.999), 0, r]);
    for (const r of rolls) expect(resolveInheritedTraits(father, mother, mutation(r))).not.toContain('heavy_drinker');
    const drinker = { ...father, traits: [{ id: 'heavy_drinker', source: 'birth' as const }] };
    expect(resolveInheritedTraits(drinker, mother, () => 0.05)).toContain('heavy_drinker');
  });
});

describe('casting and conditions', () => {
  const role: CastRole = { role: 'sot', from: 'family', trait: 'heavy_drinker' };

  test('a role asking for a trait is filled only by someone who has it', () => {
    expect(fillCast([role], store(), () => 0)).toBeNull();
    expect(isEventEligible(pkg('evt-drink-trouble-kin'), store())).toBe(false);
    const son = relative();
    run(`addTrait:${son.id}:heavy_drinker`);
    expect(fillCast([role], store(), () => 0)!.sot.id).toBe(son.id);
    expect(isEventEligible(pkg('evt-drink-trouble-kin'), store())).toBe(true);
    expect(fillCast([{ role: 'x', from: 'family', withoutTrait: 'heavy_drinker' }], store(), () => 0)!.x.id)
      .not.toBe(son.id);
  });

  test('a condition can ask about the pater, a cast person or the house', () => {
    const holds = (who?: string, cast?: Parameters<typeof evalCondition>[2]) =>
      evalCondition({ type: 'trait', id: 'heavy_drinker', equals: true, who }, store(), cast);
    const lord = leader();
    run(`addTrait:${lord.id}:heavy_drinker`);
    expect([holds(), holds('pater'), holds('lord', { lord: { source: 'leader', id: lord.id, name: lord.name } })])
      .toEqual([false, false, true]);
    run('addTrait:pater:heavy_drinker');
    expect([holds(), holds('pater')]).toEqual([true, true]);
  });
});

describe('opposites', () => {
  test('Aggressive and Cautious, Ambitious and Content, cannot both be held', () => {
    expect(traitsExclude('aggressive', 'cautious')).toBe(true);
    expect(traitsExclude('content', 'ambitious')).toBe(true);
    const son = relative();
    run(`addTrait:${son.id}:ambitious`);
    run(`addTrait:${son.id}:content`);
    expect(traitIds(person(son.id))).not.toContain('ambitious');
  });

  test('nobody starts with both of a pair', () => {
    const everyone = [...STARTING_FAMILY, ...STARTING_CLANS.flatMap(c => c.leaders)];
    for (const p of everyone) {
      const ids = traitIds(p);
      expect(ids.filter(a => ids.some(b => traitsExclude(a, b)))).toEqual([]);
    }
  });
});

test('the choice-impact text names the person, the trait and what it pushes out', () => {
  const son = relative();
  expect(describeEffectLines(`addTrait:${son.id}:heavy_drinker`, store()))
    .toEqual([{ text: `${son.name} gains the trait Heavy Drinker`, tone: 'bad' }]);
  run(`addTrait:${son.id}:cautious`);
  expect(describeEffectLines(`addTrait:${son.id}:aggressive`, store())[0].text).toContain('loses the trait Cautious');
});

describe('the content check', () => {
  const base = pkg('evt-drink-trouble-kin');
  const problems = (edit: (p: EventPackage) => void) => {
    const copy: EventPackage = JSON.parse(JSON.stringify(base));
    edit(copy);
    return lintPackage(copy, { effects: gameEffectRefs([copy.id]), images: new Set([copy.cards[0].image]) });
  };

  test.each<[string, (p: EventPackage) => void]>([
    ['cast', p => { p.cast = [{ role: 'kin', from: 'family', trait: 'sot' }]; }],
    ['condition', p => { p.conditions = [{ type: 'trait', id: 'sot', equals: true }]; }],
    ['effect', p => { p.cards[0].choices[0].success.effects = 'addTrait:{kin}:sot'; }],
    ['who', p => { p.conditions = [{ type: 'trait', id: 'heavy_drinker', equals: true, who: 'kin' }]; }],
  ])('rejects a bad %s', (_name, edit) => {
    expect(problems(() => {})).toEqual([]);
    expect(problems(edit)).toHaveLength(1);
  });
});

test('a pending report and a trait’s origin survive save and reload', async () => {
  const son = relative();
  run(`addTrait:${son.id}:heavy_drinker`);
  await saveProvider.save(store());
  store().startGame('standard');
  store().loadGame((await saveProvider.load())!);
  expect(person(son.id).traits!.find(t => t.id === 'heavy_drinker')!.from).toBe('A test');
  expect(store().pendingTraitReports).toHaveLength(1);
});

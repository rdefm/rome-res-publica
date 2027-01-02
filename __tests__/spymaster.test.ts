// Household staff ticket 09 — a spymaster, through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { dismissalLoss, staffServes } from '../src/engine/staffEngine';
import { effectiveSkill, skillBreakdown } from '../src/engine/skillEngine';
import { gatherChance, gatherOdds, npcGatherTick } from '../src/engine/secretEngine';
import { learningHelps } from '../src/engine/spymasterEngine';
import { revealTraits } from '../src/engine/staffAssign';
import { makeSeededRng } from '../src/utils/seededRng';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();

beforeAll(() => { BALANCE.omens.chance = 0; });

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
    family: store().family.map(c =>
      (c.isPlayer ? { ...c, age: 40, traits: [], skills: { ...c.skills, intrigus: 3 } } : c)),
  });
});

const pater = () => store().family.find(c => c.isPlayer)!;
const son = () => store().family.find(c => c.role === 'son')!;
const spymaster = () => store().staff.find(s => s.role === 'spymaster')!;

/** A spymaster of Intrigus 6 and no traits, who so adds 2. */
function hireSpymaster() {
  store().searchStaff('spymaster', 'morning');
  store().hireStaff(store().staffSearches[0].candidates[0].id);
  useGameStore.setState({ staff: [{ ...spymaster(), traits: [], skills: { ...spymaster().skills, intrigus: 6 } }] });
  return spymaster();
}

/** Every leader hostile, so that each rolls against the house. */
const hostile = () => ({
  ...store(),
  clans: store().clans.map(c => ({ ...c, leaders: c.leaders.map(l => ({ ...l, relationship: -50 })) })),
});

describe('a spymaster', () => {
  it('adds Intrigus to the pater alone, named in the breakdown', () => {
    const ofSon = effectiveSkill(son(), 'intrigus');
    const hired = hireSpymaster();
    expect(effectiveSkill(pater(), 'intrigus')).toBe(5);
    expect(skillBreakdown(pater(), 'intrigus').parts).toContainEqual(
      { source: 'staff', label: `${hired.name}, spymaster`, value: 2 },
    );
    expect(effectiveSkill(son(), 'intrigus')).toBe(ofSon);
    expect(staffServes(spymaster(), store().family)).toBe('Serves the house · +2 Intrigus');
    expect(dismissalLoss(store(), spymaster())).toBe(`${pater().name}, Intrigus 5 → 3. `);
    store().dismissStaff(hired.id);
    expect(effectiveSkill(pater(), 'intrigus')).toBe(3);
  });

  it('shows their part in the odds of gathering, for the pater and for others', () => {
    const plain = { pater: gatherOdds([], pater(), 0), son: gatherOdds([], son(), 0) };
    expect(plain.son).toEqual({ chance: gatherChance(effectiveSkill(son(), 'intrigus'), 0), why: null });
    const { name } = hireSpymaster();
    const help = 2 * BALANCE.staff.spymasterGatherPerIntrigus;

    const ofSon = gatherOdds(store().staff, son(), 0);
    expect(ofSon.chance).toBeCloseTo(plain.son.chance + help);
    expect(ofSon.why).toBe(`${name}, spymaster +${Math.round(help * 100)}%`);

    const ofPater = gatherOdds(store().staff, pater(), 0);
    const whole = help + 2 * BALANCE.secrets.gatherPerIntrigus;
    expect(ofPater.chance).toBeCloseTo(plain.pater.chance + whole);
    expect(ofPater.why).toBe(`${name}, spymaster +${Math.round(whole * 100)}%`);
  });

  it('lets rivals gather less from the same seed, and tells of what was uncovered', () => {
    const unguarded = hostile();
    hireSpymaster();
    const guarded = hostile();
    let without = 0;
    let withOne = 0;
    let told = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const a = npcGatherTick(unguarded, makeSeededRng(seed));
      const b = npcGatherTick(guarded, makeSeededRng(seed));
      expect(a.uncovered).toEqual([]);
      without += a.secrets.length;
      withOne += b.secrets.length;
      told += b.uncovered.length;
    }
    expect(withOne).toBeLessThan(without);
    expect(told).toBeGreaterThan(0);
    const leader = guarded.clans[0].leaders[0];
    const caught = npcGatherTick(guarded, () => BALANCE.secrets.npcGatherBase - 0.01);
    expect(caught.clans[0].leaders[0].familyGroundwork).toBe(0);
    const notice = caught.uncovered[0];
    expect(notice).toBe(`${spymaster().name}, spymaster, uncovered an attempt by ${leader.name} to learn your family's secrets.`);
  });

  it('helps the pater learn ambitions', () => {
    expect(learningHelps(pater())).toEqual([]);
    const { name } = hireSpymaster();
    expect(learningHelps(pater())).toEqual([
      { label: `${name}, spymaster`, chance: 2 * BALANCE.staff.spymasterLearnPerIntrigus },
    ]);
  });

  it('brings out what other staff hide sooner', () => {
    const hired = hireSpymaster();
    const hider = { ...hired, id: 'other', role: 'steward' as const, traits: [{ id: 'pious', source: 'birth' as const, hidden: true }] };
    const roll = () => BALANCE.staff.hiddenRevealChance + 0.1;
    expect(revealTraits([hider], roll).notices).toHaveLength(0);
    expect(revealTraits([hider, hired], roll).notices).toHaveLength(1);
  });

  it('survives a save and reload', async () => {
    hireSpymaster();
    await saveProvider.save(store());
    const loaded = (await saveProvider.load())!;
    store().startGame('standard');
    store().loadGame(loaded);
    expect(effectiveSkill(pater(), 'intrigus')).toBe(5);
  });
});

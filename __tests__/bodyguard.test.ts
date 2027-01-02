// Household staff ticket 06 — a bodyguard, through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { assignOptions, dismissalLoss, staffServes } from '../src/engine/staffEngine';
import { effectiveSkill, skillBreakdown, staffSkillBonus } from '../src/engine/skillEngine';
import { viewCard } from '../src/engine/cardRunner';
import { getEventPackage } from '../src/engine/eventEngine';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
});

const pater = () => store().family.find(c => c.isPlayer)!;
const son = () => store().family.find(c => c.role === 'son')!;
const guard = () => store().staff.find(s => s.role === 'bodyguard')!;
const martial = (id: string) => effectiveSkill(store().family.find(c => c.id === id), 'martial');

function hireGuard() {
  useGameStore.setState({ caseWork: [] });
  store().searchStaff('bodyguard', 'morning');
  store().hireStaff(store().staffSearches[0].candidates[0].id);
  // With no ambition, so that moving them does not move their loyalty.
  useGameStore.setState({ staff: [{ ...guard(), personalAmbition: null }] });
  return guard();
}

describe('a bodyguard', () => {
  it('adds Martial to the one guarded, named in the breakdown, and moves with them', () => {
    const hired = hireGuard();
    const bonus = staffSkillBonus(hired, 'martial');
    const [ofPater, ofSon] = [martial(pater().id), martial(son().id)];
    expect(bonus).toBeGreaterThan(0);

    store().assignStaff(hired.id, pater().id);
    expect(martial(pater().id)).toBe(Math.min(10, ofPater + bonus));
    expect(skillBreakdown(pater(), 'martial').parts).toContainEqual(
      { source: 'staff', label: `${hired.name}, bodyguard`, value: bonus },
    );
    expect(skillBreakdown(pater(), 'rhetoric').parts.some(p => p.source === 'staff')).toBe(false);
    expect(staffServes(guard(), store().family)).toBe(`Guards ${pater().name} · +${bonus} Martial`);

    store().assignStaff(hired.id, son().id);
    expect(martial(pater().id)).toBe(ofPater);
    expect(martial(son().id)).toBe(Math.min(10, ofSon + bonus));

    store().assignStaff(hired.id, null);
    expect(martial(son().id)).toBe(ofSon);
  });

  it('says what each would gain, and what dismissing them takes away', () => {
    const hired = hireGuard();
    const before = martial(son().id);
    const after = Math.min(10, before + staffSkillBonus(hired, 'martial'));
    const option = () => assignOptions(store(), guard()).find(o => o.id === son().id)!;
    expect(option().detail).toBe(`Martial ${before} → ${after}`);
    store().assignStaff(hired.id, son().id);
    expect(option().detail).toBe(`Now · Martial ${before} → ${after}`);
    expect(dismissalLoss(store(), guard())).toBe(`${son().name}, Martial ${after} → ${before}. `);
  });

  it('takes the bonus with them when dismissed, or gone unpaid', () => {
    const before = martial(pater().id);
    store().assignStaff(hireGuard().id, pater().id);
    store().dismissStaff(guard().id);
    expect(martial(pater().id)).toBe(before);

    store().assignStaff(hireGuard().id, pater().id);
    useGameStore.setState({ staff: [{ ...guard(), wageState: 'leaving' }], denarii: -10_000 });
    store().endSeason();
    expect(store().staff).toEqual([]);
    expect(pater().attendants).toBeUndefined();
  });

  it('adds less at each stage of loyalty lost', () => {
    const hired = hireGuard();
    store().assignStaff(hired.id, son().id);
    const { loyalAt, waveringAt, defiantAt } = BALANCE.loyalty;
    const bonuses = [loyalAt, waveringAt, defiantAt, 0].map(loyalty => {
      useGameStore.setState({ staff: [{ ...guard(), skills: { ...guard().skills, martial: 9 }, traits: [], loyalty }] });
      return skillBreakdown(son(), 'martial').parts.find(p => p.source === 'staff')?.value ?? 0;
    });
    expect(bonuses).toEqual([3, 2, 1, 0]);
  });

  it('never takes Martial past 10', () => {
    const hired = hireGuard();
    useGameStore.setState({
      family: store().family.map(c => (c.isPlayer ? { ...c, skills: { ...c.skills, martial: 10 } } : c)),
    });
    store().assignStaff(hired.id, pater().id);
    expect(martial(pater().id)).toBe(10);
  });

  it('is still there after save and reload', async () => {
    store().assignStaff(hireGuard().id, son().id);
    const total = martial(son().id);
    await saveProvider.save(store());
    const loaded = (await saveProvider.load())!;
    expect(loaded.family.some(c => 'attendants' in c)).toBe(false);
    store().startGame('standard');
    store().loadGame(loaded);
    expect(martial(son().id)).toBe(total);
    expect(son().attendants).toEqual([guard()]);
  });
});

describe('in the assassination attempt', () => {
  const pkg = getEventPackage('evt-assassination-attempt')!;
  const choices = () => viewCard(pkg, undefined, store())!.choices.filter(c => c.odds !== undefined);

  it('gives a guarded pater better odds, with the reason', () => {
    const plain = choices();
    const hired = hireGuard();
    const bonus = staffSkillBonus(hired, 'martial');
    store().assignStaff(hired.id, pater().id);
    const reason = { label: `${hired.name} guards you`, bonus: bonus * BALANCE.staff.bodyguardOddsPerMartial };
    expect(plain).toHaveLength(2);
    choices().forEach((choice, i) => {
      expect(choice.factors).toContainEqual(reason);
      expect(choice.odds).toBeGreaterThan(plain[i].odds!);
    });
  });

  it('is not changed by a bodyguard who guards another', () => {
    const plain = choices();
    store().assignStaff(hireGuard().id, son().id);
    expect(choices()).toEqual(plain);
  });
});

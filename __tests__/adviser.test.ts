// Household staff ticket 07 — an adviser, through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { assignOptions, dismissalLoss, staffServes } from '../src/engine/staffEngine';
import { effectiveSkill, skillBreakdown } from '../src/engine/skillEngine';
import { canvassTargets, speechOptions } from '../src/engine/campaignMovesEngine';
import { favourOptions } from '../src/engine/dinnerEngine';
import { petitionOdds } from '../src/engine/officerEngine';
import { speakOdds } from '../src/engine/senateDebateEngine';
import { listBlockOptions } from '../src/engine/dayEngine';
import { adviserLearning } from '../src/engine/adviserEngine';
import { revealChance } from '../src/engine/personalAmbitionEngine';
import type { Command } from '../src/models/command';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();

beforeAll(() => { BALANCE.omens.chance = 0; });

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
    family: store().family.map(c =>
      (c.isPlayer ? { ...c, age: 40, traits: [], skills: { ...c.skills, rhetoric: 4 } } : c)),
  });
  store().declareCampaign('quaestor');
});

const pater = () => store().family.find(c => c.isPlayer)!;
const son = () => store().family.find(c => c.role === 'son')!;
const adviser = () => store().staff.find(s => s.role === 'adviser')!;
const leaderId = () => store().clans[0].leaders[0].id;

/** An adviser of Rhetoric 6 and no traits, who so adds 2. */
function hireAdviser() {
  useGameStore.setState({ caseWork: [] });
  store().searchStaff('adviser', 'morning');
  store().hireStaff(store().staffSearches[0].candidates[0].id);
  // With no ambition, so that moving them does not move their loyalty.
  useGameStore.setState({
    staff: [{ ...adviser(), personalAmbition: null, traits: [], skills: { ...adviser().skills, rhetoric: 6 } }],
  });
  return adviser();
}

const direct = () => 2 * BALANCE.staff.adviserOddsPerRhetoric;
const directFactor = () => ({ label: `${adviser().name}, adviser`, bonus: direct() });

/** The four political actions, as this one would make them now. */
const odds = (personId: string) => ({
  petition: petitionOdds(
    store(), { holderId: leaderId() } as Command, store().family.find(c => c.id === personId)!, 'prefect', false,
  ),
  speech: speechOptions(store(), 'magistracy')[0],
  favour: favourOptions(store(), leaderId())[0],
  speak: speakOdds(store()),
  canvass: canvassTargets(store())[0],
});

describe('an adviser', () => {
  it('adds Rhetoric to the one advised, named in the breakdown, and moves with them', () => {
    const hired = hireAdviser();
    const ofSon = effectiveSkill(son(), 'rhetoric');
    store().assignStaff(hired.id, pater().id);
    expect(effectiveSkill(pater(), 'rhetoric')).toBe(6);
    expect(skillBreakdown(pater(), 'rhetoric').parts).toContainEqual(
      { source: 'staff', label: `${hired.name}, adviser`, value: 2 },
    );
    expect(skillBreakdown(pater(), 'martial').parts.some(p => p.source === 'staff')).toBe(false);
    expect(staffServes(adviser(), store().family)).toBe(`Advises ${pater().name} · +2 Rhetoric`);

    store().assignStaff(hired.id, son().id);
    expect(effectiveSkill(pater(), 'rhetoric')).toBe(4);
    expect(effectiveSkill(son(), 'rhetoric')).toBe(Math.min(10, ofSon + 2));
    expect(assignOptions(store(), adviser()).find(o => o.id === son().id)!.detail)
      .toBe(`Now · Rhetoric ${ofSon} → ${ofSon + 2}`);
    expect(dismissalLoss(store(), adviser())).toBe(`${son().name}, Rhetoric ${ofSon + 2} → ${ofSon}. `);
  });

  it('shows their part in every political action of the one advised', () => {
    const hired = hireAdviser();
    const plain = odds(pater().id);
    store().assignStaff(hired.id, pater().id);
    const advised = odds(pater().id);

    expect(advised.petition).toBeCloseTo(plain.petition + direct() / 100);
    expect(advised.favour.factors).toContainEqual(directFactor());
    expect(advised.favour.odds).toBe(plain.favour.odds + direct());
    expect(advised.speech.factors).toContainEqual(directFactor());
    expect(advised.speech.odds)
      .toBe(plain.speech.odds + direct() + 2 * BALANCE.canvassing.speech.oddsPerRhetoric);
    expect(advised.speak).toBe(plain.speak + direct() + 2 * BALANCE.senateDebate.speak.perRhetoric);
    // Rhetoric 4 → 6 adds 1 of its own, and the adviser 2 more.
    expect(advised.canvass.factors).toEqual([
      { label: 'Rhetoric 6', bonus: 1 },
      { label: `${hired.name}, adviser`, bonus: 2 * BALANCE.staff.adviserSwayPerRhetoric },
    ]);
    expect(advised.canvass.max).toBeGreaterThan(plain.canvass.max);
  });

  it('leaves the actions of one not advised as they were', () => {
    const plain = odds(pater().id);
    store().assignStaff(hireAdviser().id, son().id);
    expect(odds(pater().id)).toEqual(plain);
  });

  it('gives no help once their loyalty has taken the whole bonus', () => {
    const hired = hireAdviser();
    const plain = odds(pater().id);
    store().assignStaff(hired.id, pater().id);
    useGameStore.setState({ staff: [{ ...adviser(), loyalty: 0 }] });
    expect(odds(pater().id)).toEqual(plain);
  });

  it('improves the chance to learn an ambition only while advising the pater, and says why', () => {
    const studies = () => listBlockOptions(store(), 'midday').filter(o => o.choice.option === 'study-ambition');
    const hired = hireAdviser();
    store().assignStaff(hired.id, son().id);
    expect(adviserLearning(pater())).toBeNull();
    const plain = studies();
    expect(plain.length).toBeGreaterThan(0);

    store().assignStaff(hired.id, pater().id);
    const help = adviserLearning(pater())!;
    expect(help.chance).toBeCloseTo(2 * BALANCE.staff.adviserLearnPerRhetoric);
    expect(studies().some(o => o.gains.includes(`${hired.name}, adviser +15`))).toBe(true);
    expect(revealChance({ of: 'leader', value: 60 }, 0, help.chance))
      .toBeCloseTo(revealChance({ of: 'leader', value: 60 }, 0) + help.chance);
  });

  it('is still there after save and reload', async () => {
    store().assignStaff(hireAdviser().id, pater().id);
    await saveProvider.save(store());
    const loaded = (await saveProvider.load())!;
    store().startGame('standard');
    store().loadGame(loaded);
    expect(effectiveSkill(pater(), 'rhetoric')).toBe(6);
  });
});

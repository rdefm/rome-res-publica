// v2 revisions 19 — a campaign the house commands plays out in the War Room.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { processSeason } from '../src/engine/turnSequencer';
import { describeOrbis } from '../src/engine/orbisSummaryEngine';
import type { CampaignAllocation } from '../src/engine/campaignEngine';
import { BALANCE } from '../src/data/balance';
import type { CampaignState } from '../src/models/city';

// Omens would put these decisions off; omenEngine.test.ts covers them.
beforeAll(() => { BALANCE.omens.chance = 0; });

const rules = BALANCE.warRoom;
const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
const CITY = 'syracuse';
const city = () => store().cities.find(c => c.id === CITY)!;
const campaign = () => city().activeCampaign!;

const cheap: CampaignAllocation = { manpower: 'press', strategy: 'probe', morale: 'loot' };
const commit = (allocation = cheap) => store().commitCampaignSeason(CITY, allocation);

const patchCity = (change: object) => useGameStore.setState({
  cities: store().cities.map(c => (c.id === CITY ? { ...c, ...change } : c)),
});
const patchCampaign = (change: Partial<CampaignState>) =>
  patchCity({ activeCampaign: { ...campaign(), ...change } });

const row = () => describeOrbis(store()).armies.campaigns
  .find(r => r.sheet.kind === 'city' && r.sheet.id === CITY)!;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({ rngSeed: 1, denarii: 1000, fides: 100 });
  patchCity({
    revoltActive: true,
    localSupport: 40,
    playerGovernor: { characterId: pater().id, policy: 'balanced', corruptionAccrued: 0, turnsServed: 0 },
  });
  store().startCampaign(CITY, 'suppression');
});

describe('committing a season', () => {
  test('a governor with no cohorts there still makes progress, and pays for it', () => {
    commit({ manpower: 'standard', strategy: 'probe', morale: 'pay' });
    expect(campaign().campaignProgress).toBeGreaterThan(0);
    expect(store().denarii).toBe(950);
  });

  test('one commit a season', () => {
    commit();
    const after = campaign().campaignProgress;
    commit();
    expect(campaign().campaignProgress).toBe(after);
  });

  test('a season that cannot be paid for is not committed', () => {
    useGameStore.setState({ denarii: 0 });
    commit({ manpower: 'elite', strategy: 'probe', morale: 'pay' });
    expect(campaign().campaignProgress).toBe(0);
  });

  test.each([
    [rules.decisiveEnemyMax, 'victory'],
    [rules.victoryEnemyMax, 'strategic_win'],
    [rules.victoryEnemyMax + 1, 'pyrrhic'],
  ])('reaching 100 with enemy strength %i ends as %s and quells the revolt', (enemyStrength, outcome) => {
    const dignitas = store().lifetimeDignitas;
    patchCampaign({ campaignProgress: 99, enemyStrength });
    commit();
    expect(campaign()).toMatchObject({ resolved: true, outcome, campaignProgress: 100 });
    expect(city().revoltActive).toBe(false);
    expect(store().lifetimeDignitas).toBeGreaterThan(dignitas);
  });
});

describe('the season limit', () => {
  test('a campaign short of 100 at the limit is lost', () => {
    useGameStore.setState({ lifetimeDignitas: 100 });
    patchCampaign({ turnsElapsed: rules.maxSeasons - 1 });
    const { nextState, events } = processSeason(store());
    const after = nextState.cities.find(c => c.id === CITY)!;
    expect(after.activeCampaign).toMatchObject({ resolved: true, outcome: 'defeat' });
    expect(events.join(' ')).toMatch(/DEFEAT/);
  });

  test('an earlier season only counts', () => {
    const { nextState } = processSeason(store());
    expect(nextState.cities.find(c => c.id === CITY)!.activeCampaign)
      .toMatchObject({ resolved: false, turnsElapsed: 1 });
  });
});

describe('an officer on the house’s campaign', () => {
  const officer = () => store().family.find(c => !c.isPlayer && c.age >= 18)
    ?? store().family.find(c => !c.isPlayer)!;

  // Nothing in him would make him refuse the duty.
  beforeEach(() => useGameStore.setState({
    family: store().family.map(c => (c.isPlayer ? c : { ...c, loyalty: 100, traits: [], personalAmbition: null })),
  }));

  test('each successful decision adds progress', () => {
    store().volunteerOfficer(CITY, officer().id);
    for (let i = 0; i < 3; i++) store().resolveOfficerDecision(CITY, i, false);
    const successes = city().officerVolunteer!.successCount;
    expect(successes).toBeGreaterThan(0);
    expect(campaign().campaignProgress).toBe(successes * rules.officerProgressPerSuccess);
  });

  test('his success can finish the campaign, which releases him', () => {
    patchCampaign({ campaignProgress: 99 });
    store().volunteerOfficer(CITY, officer().id);
    for (let i = 0; i < 3 && !campaign().resolved; i++) store().resolveOfficerDecision(CITY, i, false);
    expect(campaign().resolved).toBe(true);
    expect(city().officerVolunteer).toBeNull();
  });

  test('the commander cannot serve under himself', () => {
    store().volunteerOfficer(CITY, pater().id);
    expect(city().officerVolunteer).toBeNull();
  });
});

describe('the Orbis row', () => {
  // No one left to send, so only the War Room can be what waits.
  const alone = () => useGameStore.setState({ family: [pater()] });

  test('is gold until the season is committed, then not, despite the revolt', () => {
    alone();
    expect(row().hot).toBe(true);
    commit();
    expect(row().hot).toBe(false);
  });

  test('is gold again the next season', () => {
    alone();
    commit();
    useGameStore.setState({ turnNumber: store().turnNumber + 1 });
    expect(row().hot).toBe(true);
  });

  test('a finished campaign waits on nobody', () => {
    alone();
    patchCampaign({ resolved: true, outcome: 'defeat' });
    expect(row().hot).toBe(false);
  });
});

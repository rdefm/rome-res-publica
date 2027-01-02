// Household staff ticket 16 — lieutenants, and staff on a consul's officer
// posts, through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { petitionOdds, postBarrier, findOfficer } from '../src/engine/officerEngine';
import { describeHousehold } from '../src/engine/staffEngine';
import { effectiveSkill, skillBreakdown, staffSkillBonus } from '../src/engine/skillEngine';
import { applyStaffFates, battleCaptains } from '../src/engine/battle/musterEngine';
import { agreementOdds } from '../src/engine/requestEngine';
import { ransomOptions } from '../src/engine/characterViewEngine';
import { ageStaff } from '../src/engine/staffAssign';
import { settleWages, wagesDue } from '../src/engine/staffPay';
import { BALANCE } from '../src/data/balance';
import type { Command } from '../src/models/command';
import type { Staff } from '../src/models/staff';

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;

const command = (over: Partial<Command> = {}): Command => ({
  id: 'cmd', holderId: pater().id, holderOwner: 'player', grantedSeason: 1, expiresSeason: 99,
  battlesWon: 0, battlesLost: 0, warChest: 0, posts: [], petitions: [], refused: [], ...over,
});

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500, staff: [], commands: [],
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
});

function search(role: 'lieutenant' | 'bodyguard') {
  useGameStore.setState({ caseWork: [] });
  store().searchStaff(role, 'morning');
  return store().staffSearches.find(s => s.role === role)!.candidates;
}

/** Hired with no ambition, so that nothing but the rules moves their loyalty. */
function hire(role: 'lieutenant' | 'bodyguard', over: Partial<Staff> = {}): Staff {
  const [candidate] = search(role);
  store().hireStaff(candidate.id);
  useGameStore.setState({
    staff: store().staff.map(s => (s.id === candidate.id ? { ...s, personalAmbition: null, ...over } : s)),
  });
  return member(candidate.id);
}

const member = (id: string) => store().staff.find(s => s.id === id)!;

describe('a lieutenant', () => {
  it('is found by search, several are kept, and each draws a wage', () => {
    const first = hire('lieutenant');
    expect(store().staffSearches).toEqual([]);
    const second = hire('lieutenant');
    expect(store().staff.map(s => s.id)).toEqual([first.id, second.id]);
    expect(describeHousehold(store())).toEqual({
      summary: `0 of 5 roles · 2 lieutenants · wages ${first.wage + second.wage}`, hot: false,
    });
  });

  it('is named tribune or prefect under a consul of the house, never legate', () => {
    const lieutenant = hire('lieutenant');
    useGameStore.setState({ commands: [command()] });
    const [cmd] = store().commands;
    expect(postBarrier(store(), cmd, lieutenant, 'military-tribune')).toBeNull();
    expect(postBarrier(store(), cmd, lieutenant, 'legate')).toBe('Only a senator may be legate');

    expect(store().appointOfficer('cmd', lieutenant.id, 'prefect')).toBeNull();
    expect(store().commands[0].posts).toEqual(
      [{ kind: 'prefect', personId: lieutenant.id, name: lieutenant.name, side: 'staff' }],
    );
    expect(member(lieutenant.id).away).toBe(true);
    expect(member(lieutenant.id).warService).toEqual([store().year]);
  });

  it('is petitioned for under a rival with a kinsman’s odds', () => {
    const lieutenant = hire('lieutenant');
    const leader = store().clans[0].leaders[0];
    useGameStore.setState({ commands: [command({ holderId: leader.id, holderOwner: 'rome_rival' })] });
    const son = store().family.find(c => c.role === 'son')!;
    // A kinsman of the same Martial and service.
    const kinsman = { ...son, traits: [], loyalty: 100, warService: [-265], skills: lieutenant.skills };
    const [cmd] = store().commands;
    const odds = (man: Staff | typeof kinsman) => petitionOdds(store(), cmd, man, 'military-tribune', false);
    expect(odds({ ...lieutenant, loyalty: 100 })).toBeCloseTo(odds(kinsman));
  });

  it('captains a wing only for the consul whose post they hold', () => {
    const lieutenant = hire('lieutenant');
    useGameStore.setState({ commands: [command()] });
    const captains = () => battleCaptains(store(), pater().id).map(c => c.characterId);
    expect(captains()).not.toContain(lieutenant.id);
    store().appointOfficer('cmd', lieutenant.id, 'prefect');
    expect(captains()).toContain(lieutenant.id);
    expect(battleCaptains(store(), pater().id).find(c => c.characterId === lieutenant.id)!.martial)
      .toBe(effectiveSkill(member(lieutenant.id), 'martial'));
  });

  it('comes home when the command ends', () => {
    const lieutenant = hire('lieutenant');
    useGameStore.setState({ commands: [command()] });
    store().appointOfficer('cmd', lieutenant.id, 'prefect');
    useGameStore.setState({ commands: [] });
    expect(member(lieutenant.id).away).toBeUndefined();
  });

  it('may refuse a post only once Defiant, with the odds shown', () => {
    const lieutenant = hire('lieutenant');
    expect(agreementOdds(lieutenant, { kind: 'post', post: 'prefect' })).toBeNull();
    expect(agreementOdds(lieutenant, { kind: 'command' })).toBeNull();
    const sullen = agreementOdds({ ...lieutenant, loyalty: 20 }, { kind: 'post', post: 'prefect' })!;
    expect(sullen.chance).toBeLessThan(100);
    expect(sullen.baseLabel).toBeTruthy();
  });
});

describe('one held captive', () => {
  it('draws no wage, loses nothing by it and keeps their place', () => {
    const held = hire('lieutenant', {
      loyalty: 10, wageState: 'leaving', captivity: { status: 'imprisoned', demandDenarii: 100, capturedTurn: 1 },
    });
    const free = hire('lieutenant');
    expect(wagesDue(store().staff)).toBe(free.wage);
    const after = settleWages(store().staff, 0, 5);
    expect(after.staff.map(s => s.id)).toEqual([held.id, free.id]);
    expect(after.staff[0]).toMatchObject({ loyalty: 10 });
    expect(after.staff[0].wageState).toBeUndefined();
    expect(after.wagesPaid).toBe(0);
  });

  it('takes no gift and is not retired for age', () => {
    const lieutenant = hire('lieutenant', {
      age: 74, captivity: { status: 'imprisoned', demandDenarii: 100, capturedTurn: 1 },
    });
    const before = store().denarii;
    store().giftStaff(lieutenant.id);
    expect(store().denarii).toBe(before);
    expect(ageStaff([lieutenant], () => 0.999).staff).toHaveLength(1);
  });
});

describe('a member of staff on a post', () => {
  it('needs army service', () => {
    const guard = hire('bodyguard', { origin: 'A Samnite' });
    useGameStore.setState({ commands: [command()] });
    expect(postBarrier(store(), store().commands[0], guard, 'prefect')).toBe('He has not served with the legions');
    expect(store().appointOfficer('cmd', guard.id, 'prefect')).toBeNull();
    expect(store().commands[0].posts).toEqual([]);
  });

  it('gives no bonus at home while away, and it returns with them', () => {
    const guard = hire('bodyguard', { origin: 'A veteran of the legions' });
    store().assignStaff(guard.id, pater().id);
    const bonus = staffSkillBonus(member(guard.id), 'martial');
    expect(bonus).toBeGreaterThan(0);
    const withThem = effectiveSkill(pater(), 'martial');
    const own = withThem - bonus;

    useGameStore.setState({ commands: [command()] });
    store().appointOfficer('cmd', guard.id, 'prefect');
    expect(effectiveSkill(pater(), 'martial')).toBeLessThanOrEqual(own);
    expect(skillBreakdown(pater(), 'martial').parts).toContainEqual(
      { source: 'staff', label: `${guard.name}, bodyguard: away with the army`, value: 0 },
    );

    useGameStore.setState({ commands: [] });
    expect(effectiveSkill(pater(), 'martial')).toBe(withThem);
  });

  it('leaves the post free when they leave the household', () => {
    const lieutenant = hire('lieutenant');
    useGameStore.setState({ commands: [command()] });
    store().appointOfficer('cmd', lieutenant.id, 'prefect');
    store().dismissStaff(lieutenant.id);
    expect(store().commands[0].posts).toEqual([]);
  });
});

describe('what battle does to them', () => {
  const fate = (id: string, result: string) => applyStaffFates(
    { staff: store().staff, flags: {}, pendingEvents: [] }, [{ characterId: id, result }], pater().id, 5,
  );

  it('wounds, and a dead man leaves the household', () => {
    const lieutenant = hire('lieutenant');
    expect(fate(lieutenant.id, 'wounded').flags[`wounded-cooldown-${lieutenant.id}`])
      .toBe(BALANCE.battle.wounds.durationTurns);
    expect(fate(lieutenant.id, 'killed').staff).toEqual([]);
  });

  it('captures, and the ransom brings them home', () => {
    const lieutenant = hire('lieutenant');
    useGameStore.setState({ staff: fate(lieutenant.id, 'captured').staff });
    const captive = findOfficer(store(), lieutenant.id)!;
    expect(ransomOptions(store(), captive).map(o => o.choice)).toEqual(['pay', 'negotiate', 'refuse']);
    const before = store().denarii;
    store().payRansom(lieutenant.id);
    expect(member(lieutenant.id).captivity).toBeNull();
    expect(store().denarii).toBe(before - BALANCE.war.ransom.baseDenarii);
  });
});

describe('saves', () => {
  it('keeps a posted lieutenant through a save and reload', async () => {
    const lieutenant = hire('lieutenant');
    useGameStore.setState({ commands: [command()] });
    store().appointOfficer('cmd', lieutenant.id, 'prefect');
    await saveProvider.save(store());
    const loaded = (await saveProvider.load())!;
    expect(loaded.staff).toMatchObject([{ id: lieutenant.id, role: 'lieutenant', warService: [store().year] }]);
    expect(loaded.commands[0].posts[0].side).toBe('staff');
  });
});

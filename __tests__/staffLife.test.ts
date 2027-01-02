// Household staff ticket 10 — strain, ambitions and refusals, through the store
// with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { assignStaff, moveOdds } from '../src/engine/staffEngine';
import { giftBarrier, passStaffStrain } from '../src/engine/staffCare';
import { assignStaffAmbitions, passAmbitions } from '../src/engine/personalAmbitionEngine';
import { settleWages, stewardGain } from '../src/engine/staffPay';
import { staffSkillBonus } from '../src/engine/skillEngine';
import { listBlockOptions } from '../src/engine/dayEngine';
import type { Staff } from '../src/models/staff';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();
const S = BALANCE.staff;
const never = () => 0.999;

const pater = () => store().family.find(c => c.isPlayer)!;

function member(over: Partial<Staff> = {}): Staff {
  return {
    id: 'staff-guard', name: 'Ursus', age: 30, role: 'bodyguard', origin: 'A freedman',
    skills: { rhetoric: 2, martial: 9, intrigus: 2 }, traits: [], loyalty: 75, wage: 8, ...over,
  };
}

const only = () => store().staff[0];
const hold = (over: Partial<Staff> = {}) => useGameStore.setState({ staff: [member(over)] });

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
});

describe('strain', () => {
  const pass = (staff: Staff[], roll: number) => passStaffStrain(staff, 1, () => roll);

  it('rises on a bad roll and eases on a good one', () => {
    expect(pass([member({ strain: 40 })], 0.999).staff[0].strain).toBeGreaterThan(40);
    expect(pass([member({ strain: 40 })], 0).staff[0].strain).toBeLessThan(40);
  });

  it('rises further with the wage unpaid', () => {
    const paid = pass([member({ strain: 40 })], 0.5).staff[0].strain!;
    const unpaid = pass([member({ strain: 40, wageState: 'unpaid' })], 0.5).staff[0].strain!;
    expect(unpaid).toBe(paid + S.unpaidStrain);
  });

  it('warns first and then leads to drink', () => {
    let staff = [member({ strain: 100 })];
    const reports: string[] = [];
    for (let season = 1; season <= BALANCE.behaviour.drink.gainAt; season++) {
      const passed = pass(staff.map(s => ({ ...s, strain: 100 })), 0.999);
      staff = passed.staff;
      reports.push(...passed.reports);
      if (season === BALANCE.behaviour.drink.warnAt) expect(reports.join()).toContain('may become a');
    }
    expect(staff[0].traits.map(t => t.id)).toContain('heavy_drinker');
  });

  it('is still moved by an unpaid season spent on leave, which then ends', () => {
    const [after] = pass([member({ strain: 40, wageState: 'unpaid', onLeave: true })], 0.999).staff;
    expect(after.strain).toBeGreaterThan(40);
    expect(after.onLeave).toBeUndefined();
  });

  it('is moved at a season’s end', () => {
    hold({ strain: 60 });
    store().endSeason();
    expect(only().strain).not.toBe(60);
  });
});

describe('looking after them', () => {
  it('a gift costs money, wins loyalty, eases strain and helps one saving', () => {
    hold({ strain: 30, personalAmbition: { id: 'money-put-by', knowledge: 'unknown' } });
    store().giftStaff(only().id);
    expect(store().denarii).toBe(500 - S.gift.cost);
    expect(only().strain).toBe(30 - S.gift.strain);
    expect(only().loyalty).toBe(75 + S.gift.loyalty + BALANCE.loyalty.ambitionHelped);
    useGameStore.setState({ denarii: 0 });
    expect(giftBarrier(store())).not.toBeNull();
    const before = only();
    store().giftStaff(before.id);
    expect(only()).toBe(before);
  });

  it('time off eases strain and costs what they bring the following season', () => {
    hold({ strain: 60, assignedTo: pater().id });
    store().grantStaffLeave(only().id);
    expect(only().strain).toBe(60 - S.leaveStrain);
    expect(staffSkillBonus(only(), 'martial')).toBeGreaterThan(0);
    expect(stewardGain(member({ role: 'steward', onLeave: true }))).toBe(0);
    store().grantStaffLeave(only().id);
    expect(only().strain).toBe(60 - S.leaveStrain);
    store().endSeason();
    expect(only().leaveBooked).toBeUndefined();
    expect(staffSkillBonus(only(), 'martial')).toBe(0);
    store().endSeason();
    expect(only().onLeave).toBeUndefined();
    expect(staffSkillBonus(only(), 'martial')).toBeGreaterThan(0);
  });
});

describe('ambitions', () => {
  it('gives each one ambition, of those open to their role', () => {
    for (let i = 0; i < 40; i++) {
      const [tutor] = assignStaffAmbitions([member({ id: `s${i}`, role: 'tutor' })], 1, store());
      expect(['one-roof', 'standing-house', 'money-put-by']).toContain(tutor.personalAmbition!.id);
      expect(assignStaffAmbitions([tutor], 2, store())[0]).toBe(tutor);
    }
  });

  it('comes with one hired', () => {
    store().searchStaff('steward', 'afternoon');
    store().hireStaff(store().staffSearches[0].candidates[0].id);
    expect(only().personalAmbition).toEqual(expect.objectContaining({ knowledge: 'unknown' }));
  });

  it('is learned with the seasons and by a block spent', () => {
    hold({ personalAmbition: { id: 'one-roof', knowledge: 'unknown' } });
    const passed = passAmbitions(store().family, store().clans, () => 0, 1, store());
    expect(passed.staff[0].personalAmbition!.knowledge).toBe('hinted');

    const study = listBlockOptions(store(), 'afternoon').find(o => o.choice.targetId === 'staff-guard');
    expect(study).toBeDefined();
    let seed = 1;
    do {
      useGameStore.setState({ rngSeed: seed++, turnNumber: 1 });
      hold({ personalAmbition: { id: 'one-roof', knowledge: 'unknown' } });
      store().setBlockChoice('afternoon', study!.choice);
      store().endSeason();
    } while (only().personalAmbition!.knowledge === 'unknown' && seed < 30);
    expect(only().personalAmbition!.knowledge).not.toBe('unknown');
  });

  it('is fulfilled by paid seasons, and not sooner', () => {
    const saving = { id: 'money-put-by', knowledge: 'known' as const, since: 1 };
    const at = (paidRun: number) => {
      hold({ paidRun, personalAmbition: saving });
      return passAmbitions(store().family, store().clans, never, 1, store());
    };
    expect(at(7).staff[0].personalAmbition).not.toBeNull();
    expect(at(8).staff[0].personalAmbition).toBeNull();
  });

  it('is hurt by going unpaid, which starts the count again', () => {
    const before = member({ paidRun: 5, personalAmbition: { id: 'money-put-by', knowledge: 'unknown' } });
    const { staff: [after] } = settleWages([before], 0, 1);
    expect(after.paidRun).toBe(0);
    expect(after.loyalty).toBe(75 - S.unpaidLoyalty + BALANCE.loyalty.ambitionHurt);
  });

  it('is helped or hurt by a change of whom they serve', () => {
    hold({ personalAmbition: { id: 'charge-rises', knowledge: 'unknown' } });
    store().assignStaff(only().id, pater().id);
    expect(only().loyalty).toBe(75 + BALANCE.loyalty.ambitionHelped);
    store().assignStaff(only().id, null);
    expect(only().loyalty).toBe(75 + BALANCE.loyalty.ambitionHelped + BALANCE.loyalty.ambitionHurt);
  });
});

describe('refusing a move', () => {
  it('is only for the Defiant', () => {
    expect(moveOdds(member({ loyalty: 75 }), pater().id)).toBeNull();
    expect(moveOdds(member({ loyalty: 50 }), pater().id)).toBeNull();
    const odds = moveOdds(member({ loyalty: 30, traits: [{ id: 'content', source: 'birth' }] }), pater().id)!;
    expect(odds.chance).toBeLessThan(BALANCE.requests.baseByStage.defiant);
    expect(odds.factors).toHaveLength(1);
  });

  it('spends and changes nothing, and stands for the season', () => {
    let seed = 0;
    let reply: string | null = null;
    while (reply === null) {
      useGameStore.setState({ rngSeed: ++seed });
      hold({ loyalty: 30 });
      reply = store().assignStaff(only().id, pater().id);
    }
    expect(only().assignedTo).toBeUndefined();
    expect(only().loyalty).toBe(30);
    expect(store().denarii).toBe(500);
    expect(store().assignStaff(only().id, pater().id)).toBe(reply);
    expect(assignStaff(store(), only().id, pater().id)).toEqual({ refused: reply });
  });

  it('does not stop a dismissal', () => {
    hold({ loyalty: 5 });
    store().dismissStaff(only().id);
    expect(store().staff).toEqual([]);
  });
});

describe('saves', () => {
  it('keeps what is new about a member of staff', async () => {
    hold({
      strain: 20, strainCauses: [{ text: 'A hard season', turn: 1 }], behaviour: { drink: 1 }, paidRun: 3,
      onLeave: true, leaveBooked: true, personalAmbition: { id: 'one-roof', knowledge: 'hinted', since: 1 },
    });
    const before = only();
    await saveProvider.save(store());
    useGameStore.setState({ staff: [] });
    store().loadGame((await saveProvider.load())!);
    expect(only()).toEqual(before);
  });

  it('gives an ambition to one saved without', async () => {
    hold();
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(only().personalAmbition).toBeDefined();
  });
});

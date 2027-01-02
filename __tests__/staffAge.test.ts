// Household staff ticket 11 — staff age, retire, die and pass to the heir.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { ageStaff } from '../src/engine/staffAssign';
import { applyEffectString } from '../src/engine/resourceEngine';
import type { Staff } from '../src/models/staff';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();
const never = () => 0.999;
const pater = () => store().family.find(c => c.isPlayer)!;

function member(over: Partial<Staff> = {}): Staff {
  return {
    id: 'staff-guard', name: 'Ursus', age: 30, role: 'bodyguard', origin: 'A freedman',
    skills: { rhetoric: 2, martial: 9, intrigus: 2 }, traits: [], loyalty: 75, wage: 8, ...over,
  };
}

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
});

describe('the yearly rollover', () => {
  it('ages everyone a year', () => {
    const { staff, notices } = ageStaff([member()], never);
    expect(staff[0].age).toBe(31);
    expect(notices).toEqual([]);
  });

  it('takes one who dies, and says so', () => {
    const { staff, notices } = ageStaff([member()], () => 0);
    expect(staff).toEqual([]);
    expect(notices.join()).toContain('Ursus, your bodyguard, has died');
  });

  it('lets the old retire', () => {
    const rolls = [0.999, 0];
    const { staff, notices } = ageStaff([member({ age: 65 })], () => rolls.shift()!);
    expect(staff).toEqual([]);
    expect(notices.join()).toContain('Ursus, your bodyguard, has retired');
  });

  it('does not retire the young', () => {
    const rolls = [0.999, 0];
    expect(ageStaff([member({ age: 40 })], () => rolls.shift()!).staff).toHaveLength(1);
  });

  const endYears = (seasons: number) => {
    for (let i = 0; i < seasons; i++) {
      useGameStore.setState({ pendingEvents: [], summonses: [] });
      store().endSeason();
    }
  };

  it('happens once a year, and one who goes takes the bonus and the wage', () => {
    // Past the last retirement age, so that going is certain.
    useGameStore.setState({ staff: [member({ age: 90, assignedTo: pater().id })] });
    expect(pater().attendants).toHaveLength(1);
    const reports: string[] = [];
    for (let i = 0; i < 4 && store().staff.length; i++) {
      endYears(1);
      reports.push(...(store().lastSeasonLedger?.headlines ?? []));
    }
    expect(store().staff).toEqual([]);
    expect(pater().attendants).toBeUndefined();
    expect(reports.join()).toMatch(/Ursus, your bodyguard, has (retired|died)/);
  });

  it('says nothing of unpaid wages for one who goes the same season', () => {
    useGameStore.setState({ staff: [member({ age: 90, wage: 100_000 })] });
    for (let i = 0; i < 4 && store().staff.length; i++) {
      useGameStore.setState({ staff: store().staff.map(s => ({ ...s, wageState: undefined })) });
      endYears(1);
    }
    expect(store().staff).toEqual([]);
    const report = store().lastSeasonLedger!.headlines.join();
    expect(report).toMatch(/Ursus, your bodyguard, has (retired|died)/);
    expect(report).not.toContain('unpaid');
    expect(report).not.toContain('will go unless paid');
  });

  it('ages the hired by one in four seasons', () => {
    useGameStore.setState({ staff: [member()] });
    endYears(4);
    expect(store().staff[0]?.age).toBe(31);
  });
});

describe('succession', () => {
  const S = BALANCE.succession;

  function loseThePater() {
    const dead = pater();
    const family = store().family.filter(c => c.id !== dead.id);
    const heir = family.find(c => c.role === 'son')!;
    useGameStore.setState({
      family,
      staff: [
        member({ assignedTo: dead.id }),
        member({ id: 'staff-steward', name: 'Felix', role: 'steward' }),
      ],
      pendingSuccession: {
        deceasedId: dead.id, deceasedName: dead.name, deceasedAge: dead.age,
        rememberedDetail: '', eligibleHeirIds: [heir.id],
      },
    });
    return heir;
  }

  const summary = () => store().pendingEvents.find(e => e.defId === 'evt-succession-inheritance')!.bodyText!;

  function check() {
    const [guard, steward] = store().staff;
    expect(guard.loyalty).toBe(75 - S.staffLoyaltyLoss);
    expect(steward.loyalty).toBe(75 - S.staffLoyaltyLoss);
    expect(guard.loyaltyCauses?.[0].text).toBe('A new head of your house');
    expect(guard.assignedTo).toBeUndefined();
    expect(summary()).toContain('Ursus (bodyguard)');
    expect(summary()).toContain('Felix (steward)');
    expect(summary()).toContain('Ursus has nobody to guard');
    expect(summary()).not.toContain('Felix has nobody');
  }

  it('keeps the staff, a little less loyal, and lists them', () => {
    loseThePater();
    useGameStore.setState(applyEffectString('succeedPaterfamilias:default', store(), { rng: () => 0.5 }));
    check();
  });

  it('does the same when a cadet branch takes over', () => {
    loseThePater();
    useGameStore.setState(applyEffectString('continueAsCadet', store(), { rng: () => 0.5 }));
    check();
  });

  it('is still so after a save and reload', async () => {
    loseThePater();
    useGameStore.setState(applyEffectString('succeedPaterfamilias:default', store(), { rng: () => 0.5 }));
    const before = store().staff;
    await saveProvider.save(store());
    useGameStore.setState({ staff: [] });
    store().loadGame((await saveProvider.load())!);
    expect(store().staff.map(s => [s.id, s.loyalty, s.assignedTo]))
      .toEqual(before.map(s => [s.id, s.loyalty, s.assignedTo]));
  });
});

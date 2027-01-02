// Household staff ticket 02 — searching for and hiring a steward, through the
// store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { searchBarrier, searchBlock, wageShortfall } from '../src/engine/staffEngine';
import { generateAgenda } from '../src/engine/agendaEngine';
import type { Staff } from '../src/models/staff';
import { describeDomus } from '../src/engine/domusSummaryEngine';
import { listBlockOptions, senateClosed, plannedAsses, strainForecast } from '../src/engine/dayEngine';
import { calcHouseholdIncome } from '../src/engine/resourceEngine';
import { effectiveSkill } from '../src/engine/skillEngine';
import { loyaltyStage } from '../src/engine/loyaltyEngine';
import { getTrait, traitsExclude } from '../src/engine/traitEngine';
import { SENATE_CLOSED } from '../src/data/dayBlocks';
import { BALANCE } from '../src/data/balance';

const store = () => useGameStore.getState();
const S = BALANCE.staff;

function newGame() {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
}

beforeEach(newGame);

const candidates = () => store().staffSearches.find(x => x.role === 'steward')?.candidates ?? [];
const search = (block: 'morning' | 'midday' | 'afternoon' = 'afternoon') => store().searchStaff('steward', block);

describe('searching', () => {
  it('costs the block and the money and gives a few candidates', () => {
    const family = store().family.length;
    search();
    expect(store().denarii).toBe(500 - S.searchCost);
    expect(store().caseWork).toEqual([expect.objectContaining({ block: 'afternoon', search: 'steward' })]);
    expect(candidates()).toHaveLength(S.candidates);
    expect(new Set(candidates().map(c => c.name)).size).toBe(S.candidates);
    expect(store().staff).toEqual([]);
    expect(store().family).toHaveLength(family);
  });

  it('gives the same candidates from the same seed', () => {
    search();
    const first = candidates();
    newGame();
    search();
    expect(candidates()).toEqual(first);
  });

  it('gives candidates who can be compared: skills, wage and traits', () => {
    search();
    for (const c of candidates()) {
      expect(c.wage).toBeGreaterThan(0);
      expect(c.traits.length).toBeGreaterThan(0);
      for (const t of c.traits) expect(getTrait(t.id)).toBeDefined();
      if (c.traits.length === 2) expect(traitsExclude(c.traits[0].id, c.traits[1].id)).toBe(false);
      expect(loyaltyStage(c.loyalty)).toBe('loyal');
      expect(effectiveSkill(c, 'intrigus')).toBeGreaterThan(0);
    }
  });

  it('is refused without the money or a free block, and spends nothing', () => {
    useGameStore.setState({ denarii: S.searchCost - 1 });
    expect(searchBarrier(store())).not.toBeNull();
    search();
    expect(store().caseWork).toEqual([]);
    expect(store().denarii).toBe(S.searchCost - 1);

    useGameStore.setState({ denarii: 500 });
    search();
    search();
    expect(store().denarii).toBe(500 - S.searchCost);
  });

  it('can be made away from Rome, but not by a captive', () => {
    const paterId = store().family.find(c => c.isPlayer)!.id;
    const [first, ...rest] = store().cities;
    useGameStore.setState({
      cities: [{ ...first, playerGovernor: { characterId: paterId } } as typeof first, ...rest],
    });
    expect(searchBarrier(store())).toBeNull();
    search();
    expect(candidates()).toHaveLength(S.candidates);
    expect(store().caseWork).toEqual([expect.objectContaining({ block: 'afternoon', search: 'steward' })]);

    newGame();
    useGameStore.setState({
      family: store().family.map(c => (c.isPlayer
        ? { ...c, captivity: { status: 'imprisoned' as const, demandDenarii: 1, capturedTurn: 1 } } : c)),
    });
    expect(searchBarrier(store())).not.toBeNull();
    search();
    expect(store().caseWork).toEqual([]);
    expect(store().denarii).toBe(500);
  });

  it('has no limit beyond blocks and money', () => {
    search('afternoon');
    search('morning');
    search('midday');
    expect(store().denarii).toBe(500 - 3 * S.searchCost);
    expect(searchBlock(store())).toBeNull();
  });

  it('takes an unplanned block first, and leaves the habit beneath', () => {
    useGameStore.setState({ seasonPlan: { morning: null, midday: null, afternoon: { option: 'rest' }, evening: null } });
    expect(searchBlock(store())).toBe('morning');
    search('afternoon');
    expect(store().seasonPlan.afternoon).toEqual({ option: 'rest' });
  });

  it('counts towards strain, and holds the midday from the Senate', () => {
    useGameStore.setState({
      senate: { ...store().senate, status: 'member' },
      // Enough strain that the forecast is not held at nought.
      family: store().family.map(c => (c.isPlayer ? { ...c, strain: 40 } : c)),
    });
    const before = strainForecast(store())!.after;
    search('midday');
    expect(strainForecast(store())!.after).toBe(before + S.searchStrain - BALANCE.strain.emptyBlock);
    expect(senateClosed(store())).toBe(SENATE_CLOSED.search);
  });

  it('loses the candidates at the season\'s end', () => {
    search();
    store().endSeason();
    expect(store().staffSearches).toEqual([]);
    expect(store().caseWork).toEqual([]);
  });

  it('marks the Household row gold while candidates wait', () => {
    expect(describeDomus(store()).household.hot).toBe(false);
    search();
    const view = describeDomus(store());
    expect(view.household.hot).toBe(true);
    expect(view.hot.family).toBe(true);
    store().turnDownStaff('steward');
    expect(candidates()).toEqual([]);
    expect(describeDomus(store()).household.hot).toBe(false);
  });
});

describe('hiring', () => {
  const hire = () => {
    search();
    const pick = candidates()[0];
    expect(store().hireStaff(pick.id)).toBe(true);
    // A newcomer brings an ambition of their own.
    return { ...pick, personalAmbition: expect.anything() };
  };

  it('puts one in the household and sends the others away', () => {
    const clients = store().clients.length;
    const family = store().family;
    const pick = hire();
    expect(store().staff).toEqual([pick]);
    expect(store().staffSearches).toEqual([]);
    expect(store().clients).toHaveLength(clients);
    expect(store().family).toBe(family);
    expect(describeDomus(store()).household.summary).toContain(`wages ${pick.wage}`);
  });

  it('asks before replacing the present holder', () => {
    const old = hire();
    search('morning');
    const next = candidates()[1];
    expect(store().hireStaff(next.id)).toBe(false);
    expect(store().staff).toEqual([old]);
    expect(candidates()).toHaveLength(S.candidates);
    expect(store().hireStaff(next.id, true)).toBe(true);
    expect(store().staff).toEqual([{ ...next, personalAmbition: expect.anything() }]);
  });

  it('dismisses', () => {
    const pick = hire();
    store().dismissStaff(pick.id);
    expect(store().staff).toEqual([]);
  });

  it('keeps the steward and waiting candidates through a save and reload', async () => {
    const pick = hire();
    search('morning');
    const waiting = candidates();
    await saveProvider.save(store());
    useGameStore.setState({ staff: [], staffSearches: [], caseWork: [] });
    store().loadGame((await saveProvider.load())!);
    expect(store().staff).toEqual([pick]);
    expect(candidates()).toEqual(waiting);
    expect(store().caseWork).toHaveLength(2);
  });

  it('loads a save made before staff with none', async () => {
    const { staff: _s, staffSearches: _ss, ...old } = store();
    await saveProvider.save(old as ReturnType<typeof store>);
    hire();
    store().loadGame((await saveProvider.load())!);
    expect(store().staff).toEqual([]);
    expect(store().staffSearches).toEqual([]);
  });
});

// Ticket 03 — the steward earns, and wages are paid.
describe('the steward\'s gain and the wages', () => {
  const hire = () => {
    search();
    store().hireStaff(candidates()[0].id);
    return store().staff[0];
  };
  const forecast = () => calcHouseholdIncome(store());

  it('adds the gain to the forecast and takes the wage, and reports what was received', () => {
    const bare = forecast().denarii;
    const person = hire();
    const gain = effectiveSkill(person, 'intrigus') * S.stewardGainPerIntrigus;
    expect(forecast()).toMatchObject({
      denarii: bare + gain, steward: { name: person.name, gain }, wages: person.wage,
    });

    store().endSeason();
    const pay = store().lastSeasonLedger!.staffPay!;
    expect(pay).toEqual({ income: bare, steward: { name: person.name, gain }, wagesPaid: person.wage });
  });

  it('moves the purse by the gain less the wage', () => {
    newGame();
    store().endSeason();
    const without = store().denarii;
    newGame();
    const person = hire();
    useGameStore.setState({ denarii: 500, caseWork: [] });
    store().endSeason();
    expect(store().denarii - without).toBe(forecast().steward!.gain - person.wage);
  });

  it('brings less from a Wavering steward than a Loyal one', () => {
    hire();
    const loyal = forecast().steward!.gain;
    useGameStore.setState({
      staff: store().staff.map(x => ({ ...x, loyalty: BALANCE.loyalty.waveringAt })),
    });
    expect(loyaltyStage(store().staff[0].loyalty)).toBe('wavering');
    expect(forecast().steward!.gain).toBeLessThan(loyal);
  });

  it('changes the forecast at once on dismissal or replacement', () => {
    const bare = forecast().denarii;
    const old = hire();
    search('morning');
    const next = { ...candidates()[0], skills: { ...old.skills, intrigus: 0 }, traits: [], wage: old.wage + 1 };
    useGameStore.setState({ staffSearches: [{ role: 'steward', candidates: [next] }] });
    store().hireStaff(next.id, true);
    expect(forecast()).toMatchObject({ denarii: bare, wages: next.wage });
    store().dismissStaff(next.id);
    expect(forecast()).toMatchObject({ denarii: bare, wages: 0, steward: undefined });
  });

  it('names the steward in the letter home', () => {
    const paterId = store().family.find(c => c.isPlayer)!.id;
    const [first, ...rest] = store().cities;
    useGameStore.setState({
      cities: [{
        ...first,
        playerGovernor: {
          characterId: paterId,
          policy: { taxation: 'standard', development: 'maintain', security: 'standard_garrison' },
        },
      } as typeof first, ...rest],
    });
    const title = () => listBlockOptions(store(), 'evening').find(o => o.choice.option === 'letter-accounts')!.title;
    expect(title()).toBe('Instruct your steward');
    const person = hire();
    expect(title()).toBe(`Instruct ${person.name}`);
  });
});

// Ticket 04 — unpaid staff leave.
describe('when not everyone can be paid', () => {
  const member = (id: string, wage: number): Staff => ({
    id, name: id, age: 30, role: 'tutor', origin: 'Tarentum',
    skills: { rhetoric: 5, martial: 5, intrigus: 5 }, traits: [], loyalty: S.startLoyalty, wage,
  });
  const seat = (...staff: Staff[]) => useGameStore.setState({ staff });
  /** Ends the season with this much in the purse once income is in. */
  const endWith = (purse: number) => {
    useGameStore.setState({ denarii: purse - calcHouseholdIncome(store()).denarii });
    store().endSeason();
  };
  const notices = () => store().seasonOverlayEvents.join('\n');

  it('pays longest in service first and stops at the first who cannot be paid', () => {
    seat(member('Ajax', 5), member('Brutus', 20), member('Cato', 1));
    useGameStore.setState({ denarii: 10 - calcHouseholdIncome(store()).denarii });
    const short = wageShortfall(store())!;
    expect(short.paid.map(p => p.name)).toEqual(['Ajax']);
    expect(short.unpaid.map(p => p.name)).toEqual(['Brutus', 'Cato']);
    expect(short.due).toBe(26);

    store().endSeason();
    expect(store().lastSeasonLedger!.staffPay!.wagesPaid).toBe(5);
    const [ajax, brutus, cato] = store().staff;
    expect(ajax.loyalty).toBe(S.startLoyalty + S.paidLoyalty);
    expect(ajax.loyaltyCauses![0].text).toBe('Wages paid');
    expect(ajax.wageState).toBeUndefined();
    for (const p of [brutus, cato]) {
      expect(p.loyalty).toBe(S.startLoyalty - S.unpaidLoyalty);
      expect(p.loyaltyCauses![0].text).toBe('Wages unpaid');
      expect(p.wageState).toBe('unpaid');
    }
    expect(notices()).toContain('Brutus and Cato went unpaid');
    expect(describeDomus(store()).household).toMatchObject({ hot: true, summary: '2 unpaid' });
  });

  it('warns of nothing when all can be paid', () => {
    seat(member('Ajax', 5));
    useGameStore.setState({ denarii: 500 });
    expect(wageShortfall(store())).toBeNull();
  });

  it('counts the Asses the season\'s plan will bring', () => {
    // A steward, so that there is income for the accounts to add to.
    seat({ ...member('Ajax', 5), role: 'steward' });
    useGameStore.setState({
      denarii: 4 - calcHouseholdIncome(store()).denarii,
      seasonPlan: { morning: null, midday: null, afternoon: { option: 'accounts' }, evening: null },
    });
    expect(plannedAsses(store())).toBeGreaterThan(0);
    expect(wageShortfall(store())).toBeNull();
    store().endSeason();
    expect(store().staff[0].wageState).toBeUndefined();
  });

  it('builds loyalty each paid season, no higher than full', () => {
    seat({ ...member('Ajax', 5), loyalty: 100 - S.paidLoyalty - 1 });
    endWith(100);
    expect(store().staff[0].loyalty).toBe(99);
    endWith(100);
    expect(store().staff[0].loyalty).toBe(100);
  });

  /** One unpaid season short of warning. */
  const onTheBrink = () => {
    seat({ ...member('Ajax', 10_000), loyalty: BALANCE.loyalty.defiantAt });
    endWith(0);
  };

  it('warns before anyone goes, in the report, the agenda and the Household row', () => {
    onTheBrink();
    expect(store().staff[0].wageState).toBe('leaving');
    expect(notices()).toContain('Ajax says they will go');
    expect(generateAgenda(store()).map(i => i.title)).toContain('Ajax is about to leave');
    const view = describeDomus(store());
    expect(view.household).toMatchObject({ hot: true, summary: 'Ajax is about to leave' });
    expect(view.hot.family).toBe(true);
  });

  it('keeps one who is paid in time', () => {
    onTheBrink();
    useGameStore.setState({ staff: [{ ...store().staff[0], wage: 5 }] });
    endWith(100);
    expect(store().staff).toHaveLength(1);
    expect(store().staff[0].wageState).toBeUndefined();
    expect(generateAgenda(store()).map(i => i.title)).not.toContain('Ajax is about to leave');
  });

  it('loses one who is not, and says so', () => {
    onTheBrink();
    endWith(0);
    expect(store().staff).toEqual([]);
    expect(notices()).toContain('Ajax has gone');
  });

  it('keeps the warning through a save and reload', async () => {
    onTheBrink();
    const staff = store().staff;
    await saveProvider.save(store());
    seat();
    store().loadGame((await saveProvider.load())!);
    expect(store().staff).toEqual(staff);
  });
});

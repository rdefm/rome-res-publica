// Household staff ticket 15 — what Estranged staff do against the house, and
// what the player can do about it, through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { EVENT_PACKAGES } from '../src/data/packages';
import { castFor, fillCast } from '../src/engine/castEngine';
import { BALANCE } from '../src/data/balance';
import type { HouseholdRoleId, Staff } from '../src/models/staff';

const store = () => useGameStore.getState();
const { stewardTake, chargeLoyalty } = BALANCE.staff.trouble;

const ESTRANGED = 5;
const LOYAL = 90;

const ROLES: HouseholdRoleId[] = ['tutor', 'bodyguard', 'steward', 'adviser', 'spymaster'];

function member(role: HouseholdRoleId, loyalty: number, over: Partial<Staff> = {}): Staff {
  return {
    id: `staff-${role}`, name: `Test ${role}`, age: 30, role, origin: 'A freedman',
    skills: { rhetoric: 6, martial: 6, intrigus: 6 }, traits: [], loyalty, wage: 5, ...over,
  };
}

const son = () => store().family.find(c => c.role === 'son')!;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500, pendingEvents: [], activeEvent: null,
    flags: { messanaResolved: true },
    // Nobody else holds anything, and one leader is hostile enough to buy.
    secrets: [],
    clans: store().clans.map((c, i) => ({
      ...c,
      leaders: c.leaders.map((l, j) => (i === 0 && j === 0 ? { ...l, relationship: -60 } : l)),
    })),
  });
});

/** Ends a season with these staff and gives back the ledger. */
function season(staff: Staff[]) {
  useGameStore.setState({ staff, pendingEvents: [], activeEvent: null });
  store().endSeason();
  return store().lastSeasonLedger!;
}

const queued = (defId: string) =>
  store().activeEvent?.defId === defId ? store().activeEvent! : store().pendingEvents.find(e => e.defId === defId);

/** Makes the queued card the one being read, by a pater who will not fail. */
function read(defId: string) {
  const instance = queued(defId)!;
  useGameStore.setState({
    activeEvent: instance, pendingEvents: [],
    family: store().family.map(c => (c.isPlayer
      ? { ...c, skills: { rhetoric: 10, martial: 10, intrigus: 10 } } : c)),
  });
}

describe('a steward who is Estranged', () => {
  const ACCOUNTS = 'evt-staff-accounts';

  it('takes money, which the report hints at without naming the sum', () => {
    const loyal = season([member('steward', LOYAL)]);
    const loyalLeft = store().denarii;
    expect(loyal.headlines.join(' ')).not.toMatch(/add up/);
    expect(queued(ACCOUNTS)).toBeUndefined();

    store().startGame('standard');
    useGameStore.setState({ rngSeed: 1, summonses: [], denarii: 500, flags: { messanaResolved: true } });
    const ledger = season([member('steward', ESTRANGED)]);
    expect(ledger.headlines.join(' ')).toMatch(/accounts do not add up/);
    // What the ledger lists comes to more than what is there.
    const pay = ledger.staffPay!;
    const listed = pay.income + (pay.steward?.gain ?? 0) - pay.wagesPaid;
    expect(listed - ledger.resourceDeltas.denarii).toBe(stewardTake);
    expect(store().denarii).toBeLessThan(loyalLeft);
    expect(queued(ACCOUNTS)?.cast?.man.id).toBe('staff-steward');
  });

  it('can be confronted and won back, or dismissed', () => {
    season([member('steward', ESTRANGED)]);
    const before = store().staff[0].loyalty;
    read(ACCOUNTS);
    store().resolveEvent('confront');
    expect(store().staff[0].loyalty).toBeGreaterThan(before);

    season([member('steward', ESTRANGED)]);
    read(ACCOUNTS);
    store().resolveEvent('dismiss');
    expect(store().staff).toEqual([]);
  });
});

describe('a spymaster who is Estranged', () => {
  const LEAK = 'evt-staff-leak';

  /** Seasons until he sells something. */
  function untilLeak() {
    for (let i = 0; i < 12; i++) {
      season([member('spymaster', ESTRANGED)]);
      if (queued(LEAK)) return;
    }
    throw new Error('no leak in twelve seasons');
  }
  const sold = () => store().secrets.filter(s => s.leakedBy === 'staff-spymaster');

  it('gives a rival a real secret about the house', () => {
    untilLeak();
    const pater = store().family.find(c => c.isPlayer)!;
    expect(sold()[0]).toMatchObject({
      subject: { kind: 'family', characterId: pater.id }, status: 'held', discovered: false,
    });
    expect(sold()[0].holder).not.toBe('player');
  });

  it('can be asked after again when nothing new is sold', () => {
    untilLeak();
    const trouble = BALANCE.staff.trouble as { leakChance: number };
    const chance = trouble.leakChance;
    trouble.leakChance = 0;
    season([member('spymaster', ESTRANGED)]);
    trouble.leakChance = chance;
    expect(queued(LEAK)).toBeTruthy();
  });

  it('can be won back before he is found', () => {
    untilLeak();
    read(LEAK);
    store().resolveEvent('presents');
    expect(store().staff[0].loyalty).toBeGreaterThan(ESTRANGED);
  });

  it('can be found out, and then dealt with', () => {
    untilLeak();
    read(LEAK);
    store().resolveEvent('trace');
    expect(sold()[0].discovered).toBe(true);
    expect(store().activeEvent?.cardId).toBe('found');
    store().resolveEvent('dismiss');
    expect(store().staff).toEqual([]);
  });
});

describe('staff who are Estranged and serve a relative', () => {
  it.each(['tutor', 'bodyguard', 'adviser'] as const)('a %s turns them from the house', role => {
    const id = son().id;
    useGameStore.setState({
      family: store().family.map(c => (c.id === id ? { ...c, loyalty: 90, age: 12 } : c)),
    });
    season([member(role, ESTRANGED, { assignedTo: id })]);
    expect(son().loyaltyCauses).toContainEqual(
      expect.objectContaining({ text: `Talk from Test ${role}`, amount: -chargeLoyalty }),
    );
  });

  it('does not when Loyal, Defiant or on leave', () => {
    const id = son().id;
    for (const person of [
      member('bodyguard', LOYAL, { assignedTo: id }),
      member('bodyguard', 30, { assignedTo: id }),
      member('bodyguard', ESTRANGED, { assignedTo: id, onLeave: true }),
    ]) {
      season([person]);
      expect(son().loyaltyCauses?.some(c => c.text.startsWith('Talk from'))).toBeFalsy();
    }
  });
});

describe('trouble events', () => {
  const EVENTS = ROLES.flatMap(role => EVENT_PACKAGES
    .filter(p => p.cast?.some(r => r.from === 'staff' && r.staffRole === role && r.loyalty === 'estranged'))
    .map(p => [role, p.id] as const));

  it('there is one at least for a tutor, a bodyguard and an adviser', () => {
    for (const role of ['tutor', 'bodyguard', 'adviser']) {
      expect(EVENTS.some(([r]) => r === role)).toBe(true);
    }
  });

  it('leave alone one who is on leave', () => {
    useGameStore.setState({ staff: [member('bodyguard', ESTRANGED, { onLeave: true })] });
    expect(castFor('evt-staff-bodyguard', store(), () => 0)).toBeNull();
  });

  it.each(EVENTS)('%s: %s happens only to an Estranged one, who can be won back or dismissed', (role, defId) => {
    const pkg = EVENT_PACKAGES.find(p => p.id === defId)!;
    useGameStore.setState({ staff: [member(role, LOYAL)] });
    expect(fillCast(pkg.cast!, store(), () => 0)).toBeNull();
    useGameStore.setState({ staff: [member(role, ESTRANGED)] });
    expect(castFor(defId, store(), () => 0)).toBeTruthy();

    const effects = pkg.cards.flatMap(c => c.choices)
      .map(c => `${c.success.effects ?? ''}|${c.failure?.effects ?? ''}`).join('|');
    expect(effects).toMatch(/loyalty:\{man\}:\+/);
    expect(effects).toMatch(/dismissStaff:\{man\}/);
  });

  it('Loyal staff of every role do nothing against the house', () => {
    const before = store().secrets.length;
    for (let i = 0; i < 4; i++) season(ROLES.map(role => member(role, LOYAL, { assignedTo: son().id })));
    expect(store().secrets.filter(s => s.leakedBy)).toHaveLength(0);
    expect(store().secrets.length).toBeGreaterThanOrEqual(before);
    expect(store().pendingEvents.some(e => e.defId.startsWith('evt-staff-'))).toBe(false);
  });
});

describe('saving', () => {
  it('keeps who sold a secret', async () => {
    useGameStore.setState({
      secrets: [{
        id: 's1', type: 'affair', subject: { kind: 'family', characterId: 'pc-1' }, holder: 'x',
        potency: 1, status: 'held', acquiredSeason: 1, flavorText: 'f', leakedBy: 'staff-spymaster',
      }],
    });
    await saveProvider.save(store());
    useGameStore.setState({ secrets: [] });
    expect((await saveProvider.load())?.secrets?.[0].leakedBy).toBe('staff-spymaster');
  });
});

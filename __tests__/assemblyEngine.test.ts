// v2 ticket 43 — law and war votes, played through the store.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { adviceOn, assemblyOf, carryOdds } from '../src/engine/assemblyEngine';
import { describeBill } from '../src/engine/actionImpactText';
import { favourCallOptions, speechOptions } from '../src/engine/campaignMovesEngine';
import { processSeason } from '../src/engine/turnSequencer';
import { getEventPackage } from '../src/engine/eventEngine';
import { applyEffectString } from '../src/engine/resourceEngine';
import { BALANCE } from '../src/data/balance';
import type { Bill } from '../src/models/bill';

const store = () => useGameStore.getState();

const question = (overrides: Partial<Bill> = {}): Bill => ({
  id: 'q-1', name: 'Lex Testis', desc: '', support: 0, turnsLeft: 1,
  passEffect: 'lifetimeDignitas+7', failEffect: 'lifetimeDignitas-2', ...overrides,
});

function start(bills: Bill[], extra: Partial<ReturnType<typeof store>> = {}) {
  store().startGame('standard', 'senator');
  useGameStore.setState({
    rngSeed: 7, bills, pendingEvents: [], summonses: [], npcTribuneActive: false,
    flags: { messanaResolved: true }, fides: 200,
    seasonPlan: { ...store().seasonPlan, midday: { option: 'attend-senate' } },
    senate: { ...store().senate, status: 'member' }, ...extra,
  });
}

/** Support this lopsided settles a count whatever the draw. */
const SURE = 200;

describe('who decides', () => {
  test('war goes to the centuries, laws to the tribes, plebiscites to the plebs', () => {
    expect(assemblyOf({ vote: 'war' })).toBe('centuries');
    expect(assemblyOf({})).toBe('tribes');
    expect(assemblyOf({ vote: 'plebiscite' })).toBe('plebs');
    expect(assemblyOf({ vote: 'senate' })).toBeNull();
  });
});

describe('the count', () => {
  test('a question is counted in the season raised, with the Senate’s advice beside it', () => {
    start([question({ support: SURE })]);
    store().endSeason();

    const result = store().voteResults[0];
    expect(result).toMatchObject({ name: 'Lex Testis', assembly: 'tribes', advice: 'for', outcome: 'carried' });
    expect(result.count!.steps.length).toBeGreaterThan(0);
    expect(store().bills.some(b => b.id === 'q-1')).toBe(false);
    expect(store().passedBills.map(b => b.id)).toContain('q-1');
  });

  test('a passed law applies its effect', () => {
    start([question({ support: SURE })]);
    const before = store().lifetimeDignitas;
    const { nextState } = processSeason({ ...store(), activeLaws: [] });
    expect(nextState.lifetimeDignitas).toBeGreaterThanOrEqual(before + 7);
  });

  test('a failed one cannot be raised again until the next year', () => {
    start([question({ support: -SURE })]);
    store().endSeason();
    expect(store().voteResults[0].outcome).toBe('rejected');

    store().submitBill(question({ support: 0 }));
    expect(store().bills.some(b => b.name === 'Lex Testis')).toBe(false);

    useGameStore.setState({ year: store().year + 1 });
    store().submitBill(question({ support: 0 }));
    expect(store().bills.some(b => b.name === 'Lex Testis')).toBe(true);
  });

  test('one lost in Winter can be raised again in Spring', () => {
    start([question({ support: -SURE })], { seasonIndex: 3 });
    const year = store().year;
    store().endSeason();
    expect(store().year).not.toBe(year);
    store().submitBill(question());
    expect(store().bills.some(b => b.name === 'Lex Testis')).toBe(true);
  });

  test('a law carried against the Senate’s advice costs its backer regard', () => {
    const regard = () => store().clans.flatMap(c => c.leaders).map(l => l.relationship);
    const after = (playerSide: 'yes' | 'no') => {
      // Support of 0 is advice against; heavy sway toward yes carries it anyway.
      start([question({ playerSide, support: -2 })], {
        campaignEfforts: { 'bill:q-1': {
          blockSway: playerSide === 'yes' ? { city: 200, country: 200 } : { city: -200, country: -200 },
          pledges: [], spoke: false, favoursCalled: [], bribed: [], omen: false, countOwed: false,
        } },
      });
      const before = regard();
      const { nextState } = processSeason(store());
      expect(nextState.voteResults[0]).toMatchObject({ advice: 'against', outcome: 'carried' });
      return nextState.clans.flatMap(c => c.leaders).map((l, i) => l.relationship - before[i]);
    };
    const backed = after('yes');
    const opposed = after('no');
    // Only those already ill disposed mind.
    start([question()]);
    const disliked = regard().map(r => r < 0);
    expect(disliked).toContain(true);
    expect(disliked).toContain(false);
    expect(backed.map((d, i) => d - opposed[i]))
      .toEqual(disliked.map(ill => (ill ? -BALANCE.assembly.regardAgainstAdvice : 0)));
  });

  test('a Senate matter still waits on its support and is not counted', () => {
    start([question({ vote: 'senate', support: -5, turnsLeft: 3 })]);
    store().endSeason();
    expect(store().voteResults).toEqual([]);
    expect(store().bills.find(b => b.id === 'q-1')?.turnsLeft).toBe(2);
  });
});

describe('moves before the count', () => {
  test('wait for a side, then move the odds toward it', () => {
    start([question()]);
    expect(speechOptions(store(), 'bill:q-1')[0].locked).toBe('Choose yes or no first.');

    store().setQuestionSide('q-1', 'no');
    const before = carryOdds(store(), store().bills[0]);
    store().bribeBlock('bill:q-1', 'country');
    const effort = store().campaignEfforts['bill:q-1']!;
    const moved = carryOdds(store(), store().bills[0]);
    // A bribe for "no" lowers the chance of a yes, unless it was exposed.
    expect(Math.sign(moved - before)).toBe(-Math.sign(effort.blockSway.country!));
    expect(favourCallOptions(store(), 'bill:q-1')).toBeDefined();
  });

  test('hold the house to its side once spent, filibuster or not', () => {
    start([question({ playerVote: 'vote_against' })]);
    store().bribeBlock('bill:q-1', 'country');
    store().filibusterBill('q-1');
    store().setQuestionSide('q-1', 'yes');
    expect(store().bills[0].playerSide).toBe('no');
  });

  test('an omen puts the count off one season', () => {
    start([question({ playerSide: 'yes' })], { tribuneHolder: 'pc-1' });
    store().nameOmen('bill:q-1');
    store().endSeason();
    expect(store().voteResults.some(r => r.billId === 'q-1')).toBe(false);
    store().endSeason();
    expect(store().voteResults[0].name).toBe('Lex Testis');
  });

  test('a filibuster puts the count off one season', () => {
    start([question()]);
    store().filibusterBill('q-1');
    store().endSeason();
    expect(store().voteResults.some(r => r.billId === 'q-1')).toBe(false);
    store().endSeason();
    expect(store().voteResults.some(r => r.billId === 'q-1')).toBe(true);
  });
});

describe('the Tribune', () => {
  test('vetoes before the count, and the question waits for next year', () => {
    start([question({ support: SURE })], { tribuneHolder: 'pc-1' });
    store().vetoBill('q-1');
    expect(store().bills).toEqual([]);
    expect(store().voteResults[0].outcome).toBe('vetoed');
    store().submitBill(question());
    expect(store().bills).toEqual([]);
  });

  test('no one else can veto', () => {
    start([question()]);
    store().vetoBill('q-1');
    expect(store().bills).toHaveLength(1);
  });

  test('takes a proposal to the plebs', () => {
    start([], { tribuneHolder: 'pc-1' });
    store().submitBill(question(), { toPlebs: true });
    expect(store().bills[0]).toMatchObject({ vote: 'plebiscite', playerSubmitted: true });
  });
});

describe('what a veto costs', () => {
  const regardOf = (id: string) => store().clans.flatMap(c => c.leaders).find(l => l.id === id)!.relationship;

  test('the player’s veto angers those for the measure and pleases those against', () => {
    start([question({ type: 'populist' })], { tribuneHolder: 'pc-1' });
    const popular = regardOf('valerius-flaccus');
    const optimate = regardOf('cornelius-scipio');
    const soldier = regardOf('cornelius-rufus');
    store().vetoBill('q-1');
    expect(regardOf('valerius-flaccus')).toBe(popular + BALANCE.assembly.veto.supporterRegard);
    expect(regardOf('cornelius-scipio')).toBe(optimate + BALANCE.assembly.veto.opponentRegard);
    expect(regardOf('cornelius-rufus')).toBe(soldier);
  });
});

describe('an enemy’s veto', () => {
  const soured = () => useGameStore.setState({
    clans: store().clans.map(c => ({
      ...c,
      leaders: c.leaders.map(l => (l.id === 'claudius-pulcher' || l.id === 'fabius-maximus'
        ? { ...l, relationship: -60 } : l)),
    })),
  });
  const backed = (id: string) => question({ id, name: id, playerSide: 'yes', type: 'populist' });
  const vetoes = () => store().voteResults.filter(r => r.outcome === 'vetoed');
  const raise = (id: string) => useGameStore.setState({ bills: [backed(id)], npcTribuneActive: true });

  test('strikes what the house backs, one a year, and no one two years running', () => {
    start([backed('first'), backed('second')], { npcTribuneActive: true });
    soured();
    store().endSeason();
    // Claudius has 16 votes to Fabius's 14.
    expect(vetoes()).toMatchObject([{ name: 'first', vetoedBy: 'Ap. Claudius Pulcher' }]);
    expect(store().voteResults.find(r => r.name === 'second')?.outcome).not.toBe('vetoed');

    raise('third');
    store().endSeason();
    expect(vetoes()).toEqual([]);

    useGameStore.setState({ year: store().year + 1 });
    raise('fourth');
    store().endSeason();
    expect(vetoes()).toMatchObject([{ vetoedBy: 'Q. Fabius Maximus' }]);
  });

  test('leaves alone a measure the enemy has no view on', () => {
    start([question({ playerSide: 'yes' })], { npcTribuneActive: true });
    store().endSeason();
    expect(vetoes()).toEqual([]);
  });

  test('leaves alone what the house does not back', () => {
    start([question()], { npcTribuneActive: true });
    store().endSeason();
    expect(vetoes()).toEqual([]);
  });

  test('no one is enemy enough at the start', () => {
    start([backed('first')], { npcTribuneActive: true });
    store().endSeason();
    expect(vetoes()).toEqual([]);
  });

  test('needs an enemy with the votes', () => {
    start([backed('first')], { npcTribuneActive: true });
    useGameStore.setState({
      clans: store().clans.map(c => ({ ...c, leaders: c.leaders.map(l => ({ ...l, relationship: 0 })) })),
    });
    store().endSeason();
    expect(vetoes()).toEqual([]);
  });
});

describe('the Mamertine question', () => {
  const choose = (start_: 'standard' | 'sergii', side: 'yes' | 'no') => {
    store().startGame(start_, 'senator');
    useGameStore.setState({ rngSeed: 7, bills: [], pendingEvents: [], summonses: [], flags: {}, npcTribuneActive: false });
    const patch = applyEffectString(`raiseMamertineQuestion:${side}`, store(), { rng: () => 0 });
    useGameStore.setState(patch);
  };
  const war = () => store().wars.some(w => w.enemyId === 'carthage');

  test.each(['standard', 'sergii'] as const)('both houses take part: %s', startId => {
    choose(startId, 'yes');
    expect(store().bills[0]).toMatchObject({ vote: 'war', playerSide: 'yes' });
    store().endSeason();
    expect(store().voteResults[0].assembly).toBe('centuries');
    expect(war()).toBe(store().voteResults[0].outcome === 'carried');
  });

  test.each(['standard', 'sergii'] as const)('with nothing done, a divided Senate sends it to the people: %s', startId => {
    store().startGame(startId, 'senator');
    useGameStore.setState({ rngSeed: 7 });
    store().endSeason();
    const raised = store().bills.find(b => b.name === 'Aid to the Mamertines')!;
    expect(raised.playerSide).toBeUndefined();
    expect(adviceOn(store(), raised)).toBe('divided');

    store().endSeason();
    const result = store().voteResults.find(r => r.name === 'Aid to the Mamertines')!;
    expect(result).toMatchObject({ assembly: 'centuries', advice: 'divided' });
    expect(result.outcome).not.toBe('vetoed');
    expect(war()).toBe(result.outcome === 'carried');
    expect(store().pendingEvents.some(e => e.defId === 'evt-messana-appeal')).toBe(false);
  });

  test('a No leaves the peace, and Messana asks again the next year', () => {
    choose('sergii', 'no');
    useGameStore.setState({ bills: store().bills.map(b => ({ ...b, support: -SURE })) });
    store().endSeason();
    expect(war()).toBe(false);
    expect(store().flags.messanaResolved).toBeFalsy();

    const year = store().year;
    let asked = false;
    for (let i = 0; i < 5 && !asked; i++) {
      useGameStore.setState({ pendingEvents: [], activeEvent: null });
      store().endSeason();
      asked = store().pendingEvents.some(e => e.defId === 'evt-messana-appeal');
      if (asked) expect(store().year).not.toBe(year);
    }
    expect(asked).toBe(true);
    expect(getEventPackage('evt-messana-appeal')).toBeDefined();
  });
});

describe('what the count screen is given', () => {
  test('a counted question records what its outcome changes', () => {
    start([question({ support: SURE })]);
    store().endSeason();
    expect(store().voteResults[0].changes).toEqual(describeBill(question()).pass);
    expect(store().voteCountPending).toBe(true);
    store().finishVoteCount();
    expect(store().voteCountPending).toBe(false);
  });

  test('a rejected question also says it cannot come back this year', () => {
    start([question({ support: -SURE })]);
    store().endSeason();
    expect(store().voteResults[0].changes).toEqual(
      [...describeBill(question()).fail, 'It may not be raised again this year']);
  });

  test('a Senate-only bill records its support against the bar, with no head count', () => {
    start([question({ vote: 'senate', support: -5, turnsLeft: 1 })]);
    store().endSeason();
    const [result] = store().voteResults;
    expect(result).toMatchObject({ assembly: null, outcome: 'rejected', senate: { support: -5 } });
    expect(result.count).toBeUndefined();
    expect(result.changes).toEqual(describeBill(question()).fail);
    expect(store().voteCountPending).toBe(true);
  });

  test('a season with no vote has nothing to count', () => {
    start([]);
    store().endSeason();
    expect(store().voteCountPending).toBe(false);
  });
});

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { BALANCE } from '../src/data/balance';
import { dealSummonses, summonsFor } from '../src/engine/dayEngine';
import { inheritTies } from '../src/engine/inheritanceEngine';
import { buildTrialState, resolveTrialOutcome } from '../src/engine/trialEngine';
import { noteScandal, speakingPlace, tickCensors } from '../src/engine/censorEngine';
import { INITIAL_STATE, useGameStore, type GameState } from '../src/state/gameStore';
import type { SenateSeat } from '../src/models/senate';

const R = BALANCE.censors;
const PATER = INITIAL_STATE.family.find(c => c.isPlayer)!;

function state(seat: Partial<SenateSeat> = {}, extra: Partial<GameState> = {}): GameState {
  return {
    ...INITIAL_STATE,
    turnNumber: 5,
    lifetimeDignitas: 100,
    family: [{ ...PATER, heldOffices: [] }],
    senate: {
      status: 'member', rank: 'junior', holderId: PATER.id,
      nextReviewTurn: 21, scandal: null, warning: null,
      ...seat,
    },
    ...extra,
  };
}

const withOffices = (s: GameState, heldOffices: GameState['heldOffices']): GameState =>
  ({ ...s, family: s.family.map(c => ({ ...c, heldOffices })) });

describe('speakingPlace', () => {
  it('leaves the junior place at 41 and every higher rank ahead of it', () => {
    expect(R.places).toEqual({
      junior: 41, quaestorian: 30, aedilician: 20, praetorian: 12, consular: 6, censorian: 2,
    });
  });

  it('numbers a member by rank and nobody else', () => {
    expect(speakingPlace(state().senate)).toBe(R.places.junior);
    expect(speakingPlace(state({ status: 'struck' }).senate)).toBeNull();
    expect(speakingPlace(state({ status: 'outside' }).senate)).toBeNull();
  });
});

describe('the review', () => {
  it('does nothing before it is due', () => {
    const s = withOffices(state(), ['praetor']);
    const out = tickCensors(s);
    expect(out.state.senate).toEqual(s.senate);
    expect(out.reports).toEqual([]);
  });

  it('moves a member up to the rank his offices warrant and sets the next', () => {
    const s = withOffices(state({}, { turnNumber: 21 }), ['quaestor', 'praetor']);
    const out = tickCensors(s);
    expect(out.state.senate.rank).toBe('praetorian');
    expect(out.state.senate.nextReviewTurn).toBe(21 + R.intervalSeasons);
    expect(out.reports.join(' ')).toContain(String(R.places.praetorian));
  });

  it('never lowers a rank', () => {
    const out = tickCensors(state({ rank: 'consular' }, { turnNumber: 21 }));
    expect(out.state.senate.rank).toBe('consular');
  });

  it('leaves a house outside the Senate outside', () => {
    const s = withOffices(state({ status: 'outside' }, { turnNumber: 21 }), ['consul']);
    const out = tickCensors(s);
    expect(out.state.senate.status).toBe('outside');
    expect(out.state.senate.nextReviewTurn).toBe(21 + R.intervalSeasons);
    expect(out.reports).toEqual([]);
  });
});

describe('scandal', () => {
  it('is only the paterfamilias\'s', () => {
    const s = state();
    expect(noteScandal(s, 'someone-else', 'a conviction')).toBe(s);
    expect(noteScandal(s, PATER.id, 'a conviction').senate.scandal).toBe('a conviction');
  });

  it('is warned of once, the season it is heard', () => {
    const first = tickCensors(noteScandal(state(), PATER.id, 'a conviction'));
    expect(first.reports).toHaveLength(1);
    expect(first.reports[0]).toContain('a conviction');
    expect(first.state.senate.warning).toEqual({ turn: 4, dignitas: 100 });
    expect(tickCensors({ ...first.state, turnNumber: 6 }).reports).toEqual([]);
  });

  const warned = (turn: number, dignitas: number) =>
    state({ scandal: 'a conviction', warning: { turn, dignitas } }, { turnNumber: 21 });

  it('strikes off a warned member who has not recovered', () => {
    const out = tickCensors(warned(5, 100));
    expect(out.state.senate).toMatchObject({ status: 'struck', rank: 'junior', scandal: null, warning: null });
  });

  it('spares one who has since won back enough Dignitas', () => {
    const out = tickCensors(warned(5, 100 - R.recoveryDignitas));
    expect(out.state.senate).toMatchObject({ status: 'member', scandal: null, warning: null });
  });

  it('spares, for now, one warned too late to answer it', () => {
    const out = tickCensors(warned(21 - R.noticeSeasons + 1, 100));
    expect(out.state.senate).toMatchObject({ status: 'member', scandal: 'a conviction' });
  });

  it('never strikes without a warning first', () => {
    const out = tickCensors(state({ scandal: 'a conviction' }, { turnNumber: 21 }));
    expect(out.state.senate.status).toBe('member');
    expect(out.state.senate.warning).not.toBeNull();
  });

  it('lets a struck man back in at the next review, at the junior end', () => {
    const out = tickCensors(withOffices(state({ status: 'struck' }, { turnNumber: 21 }), ['praetor']));
    expect(out.state.senate).toMatchObject({ status: 'member', rank: 'junior' });
  });
});

describe('wired into the game', () => {
  const trial = (performance: number) => resolveTrialOutcome(
    state(), buildTrialState({
      id: 't', seat: 'defense', charge: 'repetundae', chargeSource: 'corruption',
      prosecutor: { kind: 'leader', leaderId: 'fabius-maximus' },
      defendant: { kind: 'family', characterId: PATER.id },
      filedSeason: 1, startsSeason: 5, initialNpcStrength: 20, speakerId: PATER.id,
    }),
    null, performance, -performance, () => 0.5,
  );

  it('hears of the pater\'s conviction, and not of his acquittal', () => {
    // A fine leaves him alive to hear of it; exile and death do not.
    const fined = Array.from({ length: 401 }, (_, i) => trial(i - 200)).find(r => r.trial.outcome === 'fined')!;
    expect(fined.state.senate.scandal).toBe('your conviction');
    expect(trial(1000).state.senate.scandal).toBeNull();
  });

  it('warns from the season tick, in the ledger and not the headlines', () => {
    const store = () => useGameStore.getState();
    store().startGame('sergii');
    useGameStore.setState({ senate: { ...store().senate, scandal: 'a conviction' } });
    store().endSeason();
    const { censors, headlines } = store().lastSeasonLedger!;
    expect(censors).toHaveLength(1);
    expect(censors[0]).toContain('a conviction');
    expect(headlines).not.toContain(censors[0]);
  });

  it('warns nobody while the succession is open', () => {
    const s = state({ scandal: 'a conviction' }, { family: [] });
    expect(tickCensors(s).reports).toEqual([]);
  });

  it('keeps a new pater\'s own scandal when he has not yet taken the seat', () => {
    const s = noteScandal(state({ holderId: 'dead-pater', rank: 'consular' }), PATER.id, 'a conviction');
    expect(tickCensors(s).state.senate).toMatchObject({ rank: 'junior', scandal: 'a conviction' });
  });
});

describe('succession', () => {
  it('passes the seat to the heir, without the old man\'s scandal', () => {
    const s = state({
      holderId: 'dead-pater', rank: 'consular',
      scandal: 'a conviction', warning: { turn: 4, dignitas: 100 },
    });
    const out = tickCensors(s);
    expect(out.state.senate).toMatchObject({
      status: 'member', rank: 'junior', holderId: PATER.id, scandal: null, warning: null,
    });
  });
});

describe('a missing seat', () => {
  it('is tolerated', () => {
    const s = { ...state(), senate: undefined } as unknown as GameState;
    expect(tickCensors(s)).toEqual({ state: s, reports: [] });
    expect(noteScandal(s, PATER.id, 'a conviction')).toBe(s);
    expect(speakingPlace(s.senate)).toBeNull();
  });
});

describe('the summons to the Senate', () => {
  const dealtTo = (status: SenateSeat['status']) =>
    dealSummonses(state({ status }), () => 0).map(d => d.defId);

  it('goes to a member only', () => {
    expect(dealtTo('member')).toContain('senate-session');
    expect(dealtTo('outside')).not.toContain('senate-session');
    expect(dealtTo('struck')).not.toContain('senate-session');
  });

  it('is not counted for a seat that is not a member', () => {
    const summonses = [{ defId: 'senate-session', block: 'midday' as const, declined: false }];
    expect(summonsFor(state({}, { summonses }), 'midday')).not.toBeNull();
    expect(summonsFor(state({ status: 'struck' }, { summonses }), 'midday')).toBeNull();
  });
});

describe('an heir', () => {
  it('takes the seat at the junior end at once', () => {
    const s = state({ rank: 'consular', scandal: 'a conviction', warning: { turn: 4, dignitas: 100 } });
    expect(inheritTies(s, () => 1).patch.senate).toMatchObject({
      status: 'member', rank: 'junior', holderId: null, scandal: null, warning: null,
    });
  });

  it('does not get a struck house back in', () => {
    expect(inheritTies(state({ status: 'struck' }), () => 1).patch.senate).toBeUndefined();
  });
});

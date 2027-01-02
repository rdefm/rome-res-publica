// Canvassing blocks and the moves before the count (v2 ticket 42).
jest.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));

import { useGameStore, type GameState } from '../src/state/gameStore';
import {
  bribe, bribeOptions, callFavour, canvass, canvassTargetId, canvassTargets, effortOf, favourCallOptions,
  nameOmen, omenOption, speak, speechOptions, takeCount,
} from '../src/engine/campaignMovesEngine';
import { buildElection } from '../src/engine/electionEngine';
import { listBlockOptions } from '../src/engine/dayEngine';
import { favourOptions } from '../src/engine/dinnerEngine';
import { addObligation, openObligation } from '../src/engine/relationshipEngine';
import { applySuccession } from '../src/engine/inheritanceEngine';
import { BALANCE } from '../src/data/balance';

// Omens would put candidacies off; omenEngine.test.ts covers them.
beforeAll(() => { BALANCE.omens.chance = 0; });

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
/** No man stands in both races, so the Tribune candidate is a son. */
const son = () => store().family.find(c => c.role === 'son')!;
const cfg = BALANCE.canvassing;
const lands = () => 0;
const fails = () => 0.999;
const sonTakesOffice = () => useGameStore.setState({
  family: store().family.map(c => (c.id === son().id ? { ...c, officeId: 'aedile', officeSeasons: 4 } : c)),
});

/** The player's pull with the country tribes in the quaestor race. */
const pull = (state: GameState = store(), officeId: 'quaestor' | 'tribune' = 'quaestor') =>
  buildElection(state, { officeId, characterId: pater().id }).leans.country!.player;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, denarii: 500, obligations: [],
    family: store().family.map(c => (c.isPlayer ? { ...c, age: 40 } : c)),
  });
  store().declareCampaign('quaestor');
});

describe('canvassing a block', () => {
  test('is offered at midday, for the blocks of each race', () => {
    expect(listBlockOptions(store(), 'midday').filter(o => o.choice.option === 'canvass').map(o => o.choice.targetId))
      .toEqual(['magistracy:city', 'magistracy:country']);
    store().declareTribuneCandidate(son().id);
    expect(canvassTargets(store())).toHaveLength(4);
  });

  test('is not offered with no candidate', () => {
    useGameStore.setState({ campaigning: null });
    expect(listBlockOptions(store(), 'midday').map(o => o.choice.option).filter(id => id !== 'study-ambition'))
      .toEqual(['attend-assembly']);
  });

  test('is a roll, better for a good orator', () => {
    const target = () => canvassTargets(store())[0];
    const sway = (roll: number) =>
      effortOf(canvass(store(), canvassTargetId('magistracy', 'city'), () => roll).state, 'magistracy').blockSway.city;
    const rhetoric = (value: number) => useGameStore.setState({
      family: store().family.map(c => (c.isPlayer ? { ...c, traits: [], skills: { ...c.skills, rhetoric: value } } : c)),
    });
    const { min, max } = cfg.canvass;

    rhetoric(4);
    expect(target()).toMatchObject({ min, max, factors: [] });
    expect([sway(0), sway(0.999)]).toEqual([min, max]);

    rhetoric(8);
    expect(target()).toMatchObject({ min: min + 2, max: max + 2, factors: [{ label: 'Rhetoric 8', bonus: 2 }] });
    expect([sway(0), sway(0.999)]).toEqual([min + 2, max + 2]);
  });

  test('raises the pull in that block only', () => {
    const { min } = canvassTargets(store())[0];
    const before = buildElection(store(), { officeId: 'quaestor', characterId: pater().id }).leans;
    const after = buildElection(
      canvass(store(), canvassTargetId('magistracy', 'country'), lands).state,
      { officeId: 'quaestor', characterId: pater().id },
    ).leans;
    expect(after.country!.player - before.country!.player).toBeCloseTo(min);
    expect(after.city!.player).toBe(before.city!.player);
  });

  test('is carried out from the season plan', () => {
    store().setBlockChoice('midday', { option: 'canvass', targetId: 'magistracy:city' });
    useGameStore.setState({ seasonIndex: 0 });
    const { min, max } = canvassTargets(store())[0];
    store().endSeason();
    const won = effortOf(store(), 'magistracy').blockSway.city!;
    expect(won).toBeGreaterThanOrEqual(min);
    expect(won).toBeLessThanOrEqual(max);
  });
});

describe('speaking', () => {
  test('to everyone is harder than to one block', () => {
    const options = speechOptions(store(), 'magistracy');
    const odds = (id: string) => options.find(o => o.id === id)!.odds;
    expect(odds('all')).toBeLessThan(odds('country'));
  });

  test('raises sway if it lands, lowers it if not, once a race', () => {
    const won = speak(store(), 'magistracy', 'country', lands)!;
    expect(pull(won.state)).toBeGreaterThan(pull());
    expect(speak(won.state, 'magistracy', 'city', lands)).toBeNull();
    expect(pull(speak(store(), 'magistracy', 'country', fails)!.state)).toBeLessThan(pull());
  });

  test('a leader who thinks well of the house speaks for it', () => {
    const odds = () => speechOptions(store(), 'magistracy')[0].odds;
    const before = odds();
    useGameStore.setState({
      clans: store().clans.map(c => ({ ...c, leaders: c.leaders.map(l => ({ ...l, relationship: 80 })) })),
    });
    expect(odds()).toBeGreaterThan(before);
  });
});

describe('calling in a favour', () => {
  const owe = () => {
    const leader = store().clans[0].leaders[0];
    useGameStore.setState({ obligations: addObligation([], store(), leader.id, 'theyOwe', 'test') });
    return leader;
  };

  test('spends the debt for a stronger pull in place of the passive sway', () => {
    const leader = owe();
    const passive = pull();
    const called = callFavour(store(), 'magistracy', leader.id)!.state;
    expect(openObligation(called.obligations, leader.id, 'theyOwe')).toBeUndefined();
    expect(pull(called) - passive).toBeCloseTo(
      leader.votes * (cfg.calledFavourPointsPerVote - BALANCE.standing.favourPointsPerVote));
  });

  test('is offered only for an open debt', () => {
    expect(favourCallOptions(store(), 'magistracy')).toEqual([]);
  });
});

describe('a bribe', () => {
  test('costs money and raises sway, once a block', () => {
    const paid = bribe(store(), 'magistracy', 'country', fails)!.state;
    expect(paid.denarii).toBe(500 - cfg.bribe.asses);
    expect(pull(paid)).toBeGreaterThan(pull());
    expect(bribeOptions(paid, 'magistracy').find(o => o.id === 'country')!.locked).toBeDefined();
  });

  test('if exposed costs Dignitas and sway', () => {
    useGameStore.setState({ lifetimeDignitas: 50 });
    const paid = bribe(store(), 'magistracy', 'country', lands)!.state;
    expect(paid.lifetimeDignitas).toBe(50 - cfg.bribe.exposedDignitas);
    expect(pull(paid)).toBeLessThan(pull());
  });
});

describe('omens', () => {
  test('are only for a house with an office-holder', () => {
    expect(omenOption(store(), 'magistracy')).toBeNull();
    sonTakesOffice();
    expect(omenOption(store(), 'magistracy')).not.toBeNull();
  });

  test('put the count off to the season after Winter', () => {
    sonTakesOffice();
    const named = nameOmen(store(), 'magistracy')!.state;
    const atWinter = takeCount(named, 'magistracy', 3);
    expect(atWinter).toMatchObject({ due: false, putOff: true });
    expect(takeCount(atWinter.state, 'magistracy', 0).due).toBe(true);
  });
});

describe('the Tribune race', () => {
  test('is counted in Winter, not at the next season end', () => {
    store().declareTribuneCandidate(son().id);
    useGameStore.setState({ seasonIndex: 0 });
    store().endSeason();
    expect(store().tribuneCandidateId).toBe(son().id);
    store().endSeason();
    store().endSeason();
    expect(store().tribuneCandidateId).toBeNull();
    expect(store().campaignEfforts.tribune).toBeUndefined();
  });

  test('takes its own dinner pledges', () => {
    store().declareTribuneCandidate(son().id);
    const id = store().clans[0].leaders[0].id;
    expect(favourOptions(store(), id).map(f => f.id)).toEqual(expect.arrayContaining(['votes', 'tribune-votes']));
  });
});

describe('the two races', () => {
  test('are not open to one man', () => {
    store().declareTribuneCandidate(pater().id);
    expect(store().tribuneCandidateId).toBeNull();
  });

  test('a kinsman\'s Tribune race runs on through a succession', () => {
    store().declareTribuneCandidate(son().id);
    useGameStore.setState({ campaignEfforts: { tribune: { ...effortOf(store(), 'tribune'), spoke: true } } });
    const heir = store().family.find(c => !c.isPlayer && c.id !== son().id)!;
    const patch = applySuccession(store(), heir.id, false);
    expect(patch.campaignEfforts?.tribune?.spoke).toBe(true);
  });
});

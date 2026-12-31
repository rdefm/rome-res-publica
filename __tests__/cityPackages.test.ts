// City events as packages (v2 revisions 10): the same events, costs and effects
// as the definitions they replaced, and the city fields of the format.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { EVENT_PACKAGES } from '../src/data/packages';
import { EVENT_IMAGES } from '../src/data/eventImages';
import { getEventsForContext, pickCityEvent } from '../src/engine/cityEngine';
import { isCityEvent } from '../src/engine/cityEventTokens';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { viewCard } from '../src/engine/cardRunner';
import { INITIAL_STATE, useGameStore } from '../src/state/gameStore';
import type { CityState } from '../src/models/city';
import type { EventPackage } from '../src/models/eventPackage';
import { sampleState } from '../tools/event-tool/sample';
import { choose, startPlay } from '../tools/event-tool/play';

const CITY_PACKAGES = EVENT_PACKAGES.filter(isCityEvent);
const refs = { effects: gameEffectRefs(EVENT_PACKAGES.map(p => p.id)), images: new Set(Object.keys(EVENT_IMAGES)) };

/** choice: cost | check | success effects | failure effects, as before conversion. */
const BEFORE: Record<string, Record<string, string>> = {
  corrupt_quartermaster: {
    punish: '||rel:+8,corruption:-5|',
    cover_up: '||corruption:+10,gold:+15|',
    investigate: '|intrigus 5|corruption:-8,rel:+3|corruption:+6',
  },
  infrastructure_petition: {
    fund_fully: 'denarii 40||rel:+10,infra:+8|',
    fund_partially: 'denarii 15||rel:+4,infra:+3|',
    refuse: '||rel:-4|',
  },
  bandit_raids: {
    dispatch_troops: 'imperium 5||rel:+8,gold:+5|',
    offer_bounty: 'denarii 30||rel:+5|',
    ignore: '||rel:-6|',
  },
  wealthy_local_feast: {
    attend_charm: 'fides 10||localSupport:+8,rel:+3|',
    attend_observe: '||localSupport:+4|',
    decline: '||rel:-2|',
  },
  grain_surplus: {
    report_fully: '||lifetimeDignitas:+8,fides:+5|',
    skim_surplus: '||gold:+40,corruption:+6|',
    redirect_allies: '||fides:+20|',
  },
  soldiers_unrest: {
    pay_them: 'denarii 30||imperium:+3,rel:+4|',
    rally_rhetoric: 'fides 10|rhetoric 6|rel:+5,imperium:+2|corruption:+5,rel:-4',
    let_them_loot: '||imperium:+2,rel:-8,localSupport:-5|',
  },
  rival_envoy_arrives: {
    outmanoeuvre: 'fides 15|intrigus 5|localSupport:+10,rel:+5|localSupport:-8,rel:-5',
    accommodate: '||rel:+3,fides:-5|',
    report_to_senate: '||fides:+5|',
  },
  local_festival: {
    sponsor_games: 'denarii 40||rel:+8,localSupport:+10|',
    enter_competition: '|martial 5|lifetimeDignitas:+10,localSupport:+8|lifetimeDignitas:-3,localSupport:+2',
    attend_only: '||rel:+2|',
  },
};

const summary = (pkg: EventPackage) => Object.fromEntries(pkg.cards[0].choices.map(c => [c.id, [
  Object.entries(c.cost ?? {}).map(([k, v]) => `${k} ${v}`).join(),
  c.check && 'atLeast' in c.check ? `${c.check.skill} ${c.check.atLeast}` : '',
  c.success.effects ?? '',
  c.failure?.effects ?? '',
].join('|')]));

const city = (over: Partial<CityState> = {}) =>
  ({ id: 'etruria', relationshipScore: 50, localSupport: 50, ...over }) as CityState;

describe('converted city events', () => {
  test('the same events in the same order, with the same costs, checks and effects', () => {
    expect(CITY_PACKAGES.map(p => p.id)).toEqual(Object.keys(BEFORE));
    expect(Object.fromEntries(CITY_PACKAGES.map(p => [p.id, summary(p)]))).toEqual(BEFORE);
  });

  test('each post draws its own events', () => {
    expect(getEventsForContext('governor', city())).toHaveLength(6);
    expect(getEventsForContext('ambassador', city()).map(p => p.id)).toEqual(['rival_envoy_arrives', 'local_festival']);
  });

  test('equal weights pick as an even roll over the pool did', () => {
    const pool = getEventsForContext('governor', city());
    for (const roll of [0, 0.17, 0.5, 0.999]) {
      expect(pickCityEvent(pool, roll)).toBe(pool[Math.floor(roll * pool.length)]);
    }
    expect(pickCityEvent([], 0)).toBeNull();
  });

  test('every choice can be played in the tool', () => {
    for (const pkg of CITY_PACKAGES) {
      for (const choice of pkg.cards[0].choices) {
        const play = startPlay(pkg, { denarii: 100, fides: 100, imperium: 10 }, 1);
        if (typeof play === 'string') throw new Error(play);
        expect(choose(pkg, play, choice.id).log).toContain('The event ends.');
      }
    }
  });

  test('a cost in Imperium locks its choice and is named', () => {
    const pkg = CITY_PACKAGES.find(p => p.id === 'bandit_raids')!;
    const dispatch = (imperium: number) =>
      viewCard(pkg, undefined, sampleState({ imperium }))!.choices.find(c => c.id === 'dispatch_troops')!;
    expect(dispatch(4).locked).toBe('You do not have 5 Imperium.');
    expect(dispatch(5)).toMatchObject({ costText: '5 Imperium', locked: undefined });
  });
});

describe('resolving a pending city event', () => {
  const pend = (defId: string, imperium: number) => useGameStore.setState({
    ...INITIAL_STATE,
    imperium,
    activeCityEvent: { defId, cityId: INITIAL_STATE.cities[0].id },
  });

  test('a saved id still resolves: cost paid, city changed, result logged', () => {
    pend('bandit_raids', 8);
    const before = useGameStore.getState().cities[0].relationshipScore;
    useGameStore.getState().resolveCityEventChoice('dispatch_troops');
    const after = useGameStore.getState();
    expect(after.imperium).toBe(3);
    expect(after.cities[0].relationshipScore).toBe(Math.min(100, before + 8));
    expect(after.activeCityEvent).toBeNull();
    expect(after.log[after.log.length - 1].text).toBe('Your soldiers root out the bandits. The merchants are grateful.');
  });

  test('a locked choice leaves the event waiting', () => {
    pend('bandit_raids', 0);
    useGameStore.getState().resolveCityEventChoice('dispatch_troops');
    expect(useGameStore.getState().activeCityEvent).not.toBeNull();
  });
});

describe('city event lint', () => {
  const pkg = (over: object = {}, choice: object = {}) => ({
    id: 'city_x', trigger: 'governor', conditions: [], weight: 1, start: 'a',
    cards: [{
      id: 'a', title: 't', body: 'b', image: 'portrait-paterfamilias',
      // A second, free choice, as the lint wants one sure to be open.
      choices: [{ id: 'go', label: 'Go', success: {}, ...choice }, { id: 'pass', label: 'Pass', success: {} }],
    }],
    ...over,
  });

  test('accepts city limits, an Imperium cost and city effects', () => {
    const content = pkg(
      { city: { region: 'etruria', minRelationship: 40, minLocalSupport: 10 } },
      { cost: { imperium: 2 }, success: { effects: 'rel:+8,corruption:-5' } },
    );
    expect(lintPackage(content, refs)).toEqual([]);
  });

  test('limits pick which cities an event arises in', () => {
    const limited = pkg({ city: { region: 'etruria', minRelationship: 40, minLocalSupport: 30 } }) as EventPackage;
    EVENT_PACKAGES.push(limited);
    const found = (c: CityState) => getEventsForContext('governor', c).includes(limited);
    try {
      expect(found(city({ relationshipScore: 40, localSupport: 30 }))).toBe(true);
      expect(found(city({ id: 'campania' }))).toBe(false);
      expect(found(city({ relationshipScore: 39 }))).toBe(false);
      expect(found(city({ localSupport: 29 }))).toBe(false);
    } finally {
      EVENT_PACKAGES.pop();
    }
  });

  test.each([
    ['the game\'s effect grammar', pkg({}, { success: { effects: 'fides+1' } }),
      "city_x › a › go.success: unknown city effect 'fides+1'"],
    ['a percentage check', pkg({}, { check: { base: 50, modifiers: [] }, failure: {} }),
      "city_x › a › go: a city event's check must be a skill meeting a number"],
    ['an unknown city', pkg({ city: { region: 'atlantis' } }), "city_x: no such city 'atlantis'"],
    ['city limits on another event', pkg({ trigger: 'queued', city: {} }),
      'city_x: city limits need a governor or ambassador trigger'],
    ['conditions', pkg({ conditions: [{ type: 'campaigning' }] }), 'city_x: a city event is limited by city, not by conditions'],
    ['a favour cost', pkg({}, { cost: { favour: 'cornelius-rufus' } }),
      'city_x › a › go: a city event cannot cost a favour'],
  ])('reports %s', (_name, content, problem) => {
    expect(lintPackage(content, refs)).toEqual([problem]);
  });

  test('no effect can call a city event by id', () => {
    expect(refs.effects.event.has('bandit_raids')).toBe(false);
  });
});

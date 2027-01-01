jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import {
  answerOmen, candidacyParties, candidacyPutOff, judgements, omenChoices, omenFor, omenParties, receiveOmen,
} from '../src/engine/omenEngine';
import { getOfficeStatus } from '../src/engine/officeStatus';
import { OFFICES } from '../src/data/offices';
import { traitsExclude } from '../src/engine/traitEngine';
import { saveProvider } from '../src/state/saveLoad';
import { BALANCE } from '../src/data/balance';
import type { Army } from '../src/models/army';
import type { HeldTrait } from '../src/models/character';
import type { Omen } from '../src/models/omen';

const store = () => useGameStore.getState();
const pater = () => store().family.find(c => c.isPlayer)!;
const son = () => store().family.find(c => !c.isPlayer && c.role === 'son')!;
const daughter = () => store().family.find(c => c.role === 'daughter')!;
const leaders = () => store().clans.flatMap(c => c.leaders);
const appius = () => leaders().find(l => l.id === 'claudius-pulcher')!;
const neutral = () => leaders().find(l => l.id === 'claudius-marcellus')!;

const pious: HeldTrait[] = [{ id: 'pious', source: 'event' }];

/** The first season whose omen for this man is of `kind` (null: none). */
const turnWith = (characterId: string, kind: 'ill' | 'good' | null) => {
  for (let turn = 1; turn < 500; turn++) {
    if ((omenFor(store().rngSeed, turn, `candidacy:${characterId}`)?.kind ?? null) === kind) return turn;
  }
  throw new Error('no such season');
};

const quaestor = OFFICES.find(o => o.id === 'quaestor')!;

const give = (id: string, traits: HeldTrait[]) => useGameStore.setState({
  family: store().family.map(c => (c.id === id ? { ...c, traits } : c)),
});

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1,
    family: store().family.map(c => (c.isPlayer ? { ...c, age: 40 } : { ...c, loyalty: 80 })),
  });
});

test('Appius starts Impious, and the two traits exclude each other', () => {
  expect(appius().traits?.map(t => t.id)).toContain('impious');
  expect(traitsExclude('pious', 'impious')).toBe(true);
});

test('a season without an omen declares at once', () => {
  useGameStore.setState({ turnNumber: turnWith(pater().id, null) });
  store().declareCampaign('quaestor');
  expect(store()).toMatchObject({ pendingOmen: null, campaigning: 'quaestor' });
});

describe('an ill omen', () => {
  beforeEach(() => {
    useGameStore.setState({ turnNumber: turnWith(pater().id, 'ill') });
    give(son().id, pious);
  });

  test('heeding it puts the candidacy off with nothing spent', () => {
    const { denarii, fides } = store();
    const [before, loyalty] = [appius().relationship, son().loyalty];
    store().declareCampaign('quaestor');
    expect(store().campaigning).toBeNull();
    store().answerOmen('heed');
    expect(store()).toMatchObject({ campaigning: null, pendingOmen: null, denarii, fides });
    expect(appius().relationship).toBe(before + BALANCE.omens.impious.heeded);
    expect(son().loyalty).toBe(loyalty);
  });

  test('ignoring it goes ahead and moves the Pious and Impious, not the rest', () => {
    const [scorner, other, loyalty] = [appius().relationship, neutral().relationship, son().loyalty];
    store().declareCampaign('quaestor');
    store().answerOmen('ignore');
    expect(store().campaigning).toBe('quaestor');
    expect(son().loyalty).toBe(loyalty + BALANCE.omens.pious.ignored);
    expect(appius().relationship).toBe(scorner + BALANCE.omens.impious.ignored);
    expect(neutral().relationship).toBe(other);
  });

  test('heeding it bars that man, and only him, until next season', () => {
    store().declareCampaign('quaestor');
    store().answerOmen('heed');
    const regard = appius().relationship;
    store().declareCampaign('aedile');
    expect(store()).toMatchObject({ pendingOmen: null, campaigning: null });
    expect(appius().relationship).toBe(regard);
    expect(getOfficeStatus(pater(), quaestor, store())).toMatchObject({ status: 'locked', reason: /omen/ });
    expect(candidacyPutOff(store(), son().id)).toBe(false);
    store().endSeason();
    expect(candidacyPutOff(store(), pater().id)).toBe(false);
  });

  test('once gone against, it is not asked about again', () => {
    store().declareCampaign('quaestor');
    store().answerOmen('ignore');
    store().declareCampaign('aedile');
    expect(store()).toMatchObject({ pendingOmen: null, campaigning: 'aedile' });
  });

  test('a Pious candidate gains strain, less with a finer shrine', () => {
    give(pater().id, pious);
    const { received, against } = BALANCE.omens.strain;
    const before = pater().strain ?? 0;
    store().declareCampaign('quaestor');
    expect(pater().strain).toBe(before + received);
    store().answerOmen('ignore');
    expect(pater().strain).toBe(before + received + against);

    const house = { ...store().house!, furnishings: ['household-shrine'] };
    const omen: Omen = { key: 'test', kind: 'ill', text: '' };
    const patch = receiveOmen({ ...store(), house, omensAnswered: [] }, omen, candidacyParties(store(), pater().id));
    expect(patch.family!.find(c => c.isPlayer)!.strain).toBe(before + received + against + received / 2);
  });

  test('a relative draws one too, and the choice says what it costs and who minds', () => {
    useGameStore.setState({ turnNumber: turnWith(son().id, 'ill'), familyRank: 'plebeian' });
    expect(store().declareTribuneCandidate(son().id)).toBeNull();
    const [heed, ignore] = omenChoices(store(), store().pendingOmen!);
    expect(heed.lines[0]).toMatch(/Nothing is spent/);
    expect(heed.lines.join(' ')).toContain(appius().name);
    expect(ignore.lines.join(' ')).toContain(appius().name);
    store().answerOmen('ignore');
    expect(store().tribuneCandidateId).toBe(son().id);
  });

  test('the bar and the omen survive a reload', async () => {
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    store().declareCampaign('quaestor');
    const first = store().pendingOmen!.omen;
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    store().declareCampaign('quaestor');
    expect(store().pendingOmen!.omen).toEqual(first);
    store().answerOmen('heed');
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(candidacyPutOff(store(), pater().id)).toBe(true);
  });
});

test('a good omen pleases the Pious and the candidacy goes ahead', () => {
  useGameStore.setState({ turnNumber: turnWith(pater().id, 'good') });
  give(son().id, pious);
  const loyalty = son().loyalty;
  store().declareCampaign('quaestor');
  store().answerOmen('accept');
  expect(son().loyalty).toBe(loyalty + BALANCE.omens.pious.good);
  expect(store().campaigning).toBe('quaestor');
});

test('an omen leaves the odds of winning alone', () => {
  const patch = answerOmen(store(), { key: 'test', kind: 'ill', text: '' }, candidacyParties(store(), pater().id), 'ignore');
  expect(patch).not.toHaveProperty('campaignEfforts');
});

// ─── Battle, campaign and marriage (ticket 18) ───────────────────────────────

/** The first season whose omen under `key` is of `kind`. */
const seasonWith = (key: string, kind: 'ill' | 'good') => {
  for (let turn = 1; turn < 500; turn++) {
    if (omenFor(store().rngSeed, turn, key)?.kind === kind) return turn;
  }
  throw new Error('no such season');
};

const army = (id: string, owner: Army['owner'], location: Army['location'], commanderId: string | null): Army => ({
  id, name: id, owner, commanderId, location, stationedCityId: null, stance: 'give_battle',
  ordersThisSeason: null, fatigued: false, unpaidSeasons: 0,
  units: [{
    id: `${id}-u`, unitClass: 'legionary', strength: 100, veterancy: 'trained', loyalty: 60, elephantSteady: false,
    homeRegion: 'latium', raisedBy: 'state', raisedSeason: 1, campaignsSurvived: 0, wonCrushingVictory: false,
  }],
});

describe('before a battle', () => {
  const engage = (romeAttacks: boolean) => {
    const rome = army('rome', 'player', 'latium', pater().id);
    useGameStore.setState({
      turnNumber: seasonWith('battle:e1', 'ill'),
      armies: [
        romeAttacks
          ? { ...rome, ordersThisSeason: { path: ['latium', 'campania'], forcedMarch: false, intent: 'attack' } }
          : rome,
        army('foe', 'carthage', 'campania', null),
      ],
      pendingEngagements: [{
        id: 'e1', regionId: 'campania',
        attackerArmyId: romeAttacks ? 'rome' : 'foe', defenderArmyId: romeAttacks ? 'foe' : 'rome',
      }],
    });
    give(son().id, pious);
  };

  test.each([
    ['Trust the Legate', () => store().resolveEngagementAbstract('e1')],
    ['Take the Field', () => store().takeTheFieldForEngagement('e1')],
  ])('%s waits on the omen', (_, fight) => {
    engage(true);
    fight();
    expect(store().pendingOmen).toMatchObject({ omen: { kind: 'ill' } });
    expect(store().pendingEngagements).toHaveLength(1);
    expect(store().activeBattleSetup).toBeNull();
  });

  test.each([true, false])('heeding puts it off and leaves both armies be, also after a reload', async romeAttacks => {
    engage(romeAttacks);
    store().resolveEngagementAbstract('e1');
    const armies = store().armies.map(a => ({ ...a, ordersThisSeason: null }));
    const heed = omenChoices(store(), store().pendingOmen!)[0];
    expect(heed.lines[0]).toMatch(/Nothing is spent/);
    store().answerOmen('heed');
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    expect(store().pendingEngagements).toEqual([]);
    expect(store().armies).toEqual(armies);
  });

  test('ignoring fights it, and only those in the field judge', () => {
    engage(true);
    give(daughter().id, pious);
    useGameStore.setState({
      commands: [{
        id: 'cmd', holderId: pater().id, holderOwner: 'player', grantedSeason: 1, expiresSeason: 999,
        battlesWon: 0, battlesLost: 0, warChest: 0, petitions: [], refused: [],
        posts: [{ kind: 'legate', personId: son().id, name: son().name, side: 'family' }],
      }],
    });
    store().resolveEngagementAbstract('e1');
    const before = { son: son().loyalty!, daughter: daughter().loyalty, regard: appius().relationship };
    const parties = omenParties(store(), store().pendingOmen!.action);
    expect(judgements(store(), 'ill', parties, 'ignore').map(j => j.id)).toEqual([son().id]);
    store().answerOmen('ignore');
    expect(store().pendingEngagements).toEqual([]);
    expect(daughter().loyalty).toBe(before.daughter);
    expect(appius().relationship).toBe(before.regard);
    expect(son().loyalty).toBeLessThan(before.son);
  });
});

describe('before setting out', () => {
  const consulArmy = () => {
    useGameStore.setState({
      turnNumber: seasonWith(`setout:${pater().id}`, 'ill'),
      armies: [army('rome', 'player', 'latium', pater().id)],
      commands: [{
        id: 'cmd', holderId: pater().id, holderOwner: 'player', grantedSeason: 1, expiresSeason: 999,
        battlesWon: 0, battlesLost: 0, warChest: 0, posts: [], petitions: [], refused: [],
      }],
    });
  };
  const march = () => store().issueMovementOrder('rome', 'campania', false);

  test('a consul leaving for the first time draws one; heeding keeps the army back', () => {
    consulArmy();
    march();
    expect(store().pendingOmen).not.toBeNull();
    store().answerOmen('heed');
    march();
    expect(store().pendingOmen).toBeNull();
    expect(store().armies[0].ordersThisSeason).toBeNull();
  });

  test('ignoring it gives the order', () => {
    consulArmy();
    march();
    store().answerOmen('ignore');
    expect(store().armies[0].ordersThisSeason).not.toBeNull();
  });

  test.each([
    ['has marched before', { setOut: true }],
    ['is already in the field', { location: 'campania' as const }],
  ])('an army that %s draws none', (_, patch) => {
    consulArmy();
    useGameStore.setState({ armies: [{ ...store().armies[0], ...patch }] });
    store().issueMovementOrder('rome', patch.hasOwnProperty('location') ? 'latium' : 'campania', false);
    expect(store().pendingOmen).toBeNull();
    expect(store().armies[0].ordersThisSeason).not.toBeNull();
  });

  test('a governor’s campaign waits on the omen, and heeding spends nothing', () => {
    const province = store().cities.find(c => c.id !== 'latium')!.id;
    useGameStore.setState({
      turnNumber: seasonWith(`setout:${province}`, 'ill'),
      cities: store().cities.map(c => (c.id === province
        ? { ...c, playerGovernor: { ...c.playerGovernor!, characterId: pater().id } } : c)),
    });
    const city = () => store().cities.find(c => c.id === province)!;
    const actions = store().actionsThisSeason;
    expect(store().startCampaign(province, 'suppression')).toBeNull();
    expect(city().activeCampaign).toBeFalsy();
    store().answerOmen('heed');
    expect(store().startCampaign(province, 'suppression')).toMatch(/omen/);
    expect(city().activeCampaign).toBeFalsy();
    expect(store().actionsThisSeason).toBe(actions);

    // Nor can he go by joining after someone else starts it.
    useGameStore.setState({
      cities: store().cities.map(c => (c.id === province
        ? { ...c, activeCampaign: { id: 'x', provinceId: province, type: 'suppression', commanderCharacterId: null,
          campaignProgress: 0, enemyStrength: 50, turnsElapsed: 0, localSupportBonus: false, resolved: false, outcome: null } }
        : c)),
    });
    expect(store().volunteerOfficer(province, son().id)).toMatch(/omen/);
    useGameStore.setState({
      omensAnswered: [],
      cities: store().cities.map(c => (c.id === province ? { ...c, activeCampaign: null } : c)),
    });
    store().startCampaign(province, 'suppression');
    store().answerOmen('ignore');
    expect(city().activeCampaign).toMatchObject({ commanderCharacterId: pater().id });
  });
});

describe('before a marriage', () => {
  const leader = () => neutral();
  // A season with an ill omen for the match, and a relative willing to make it.
  const match = (relativeId: string) => {
    for (let turn = 1; turn < 500; turn++) {
      if (omenFor(store().rngSeed, turn, `marriage:${relativeId}`)?.kind !== 'ill') continue;
      useGameStore.setState({ turnNumber: turn, fides: 100 });
      if (!store().arrangeMarriageForum(leader().id, relativeId)) return null;
    }
    throw new Error('no such season');
  };
  beforeEach(() => {
    useGameStore.setState({
      family: store().family.map(c => (c.role === 'son' || c.role === 'daughter' ? { ...c, age: 20 } : c)),
    });
  });

  test('heeding puts the match off and spends nothing', () => {
    const family = store().family.length;
    expect(match(son().id)).toBeNull();
    store().answerOmen('heed');
    expect(store().arrangeMarriageForum(leader().id, son().id)).toMatch(/omen/);
    expect(store().fides).toBe(100);
    expect(store().family).toHaveLength(family);
    expect(leader().married).toBeFalsy();
  });

  test('ignoring it makes the match, and only the two houses judge', () => {
    give(daughter().id, pious);
    const loyalty = daughter().loyalty!;
    const outsider = () => store().clans.find(c => !c.leaders.some(l => l.id === leader().id))!.leaders[0];
    const regard = outsider().relationship;
    match(son().id);
    store().answerOmen('ignore');
    expect(son().marriage).toBeDefined();
    expect(store().family.filter(c => c.id === son().marriage!.partnerId)).toHaveLength(1);
    expect(daughter().loyalty).toBeLessThan(loyalty);
    expect(outsider().relationship).toBe(regard);
  });

  test('a daughter leaves for the other house once it is gone past', () => {
    const id = daughter().id;
    match(id);
    expect(store().family.some(c => c.id === id)).toBe(true);
    store().answerOmen('ignore');
    expect(store().family.some(c => c.id === id)).toBe(false);
  });
});

// v2 revisions 06 — what the package format needs to express the old events,
// proven on the two secret demands.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { resolveChoice, runContext, viewCard } from '../src/engine/cardRunner';
import { injectNoticeEvent, getEventPackage } from '../src/engine/eventEngine';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { EVENT_IMAGES } from '../src/data/eventImages';
import { INITIAL_STATE, useGameStore } from '../src/state/gameStore';
import type { GameState } from '../src/state/gameStore';
import type { EventPackage, PackageChoice } from '../src/models/eventPackage';

const rng = () => 0.5;
const player = INITIAL_STATE.family.find(c => c.isPlayer)!;
const rhetoric = player.skills.rhetoric;
const refs = { effects: gameEffectRefs([]), images: new Set(Object.keys(EVENT_IMAGES)) };

const withChoice = (choice: Partial<PackageChoice>): EventPackage => ({
  id: 'pkg-x', trigger: 'queued', conditions: [], weight: 1, start: 'a',
  cards: [{
    id: 'a', title: 't', body: 'b', image: 'marius-plumber',
    choices: [{ id: 'go', label: 'Go', success: {}, ...choice }],
  }],
});

describe('fixed skill checks', () => {
  const fixed = (atLeast: number) =>
    withChoice({ check: { skill: 'rhetoric', atLeast }, success: { text: 'Won.' }, failure: { text: 'Lost.' } });

  test.each([[0, true], [1, false]])('needing %i more than the skill succeeds: %s', (over, wins) => {
    const pkg = fixed(rhetoric + over);
    const view = viewCard(pkg, 'a', INITIAL_STATE)!.choices[0];
    expect(view.odds).toBe(wins ? 100 : 0);
    expect(view.threshold).toBe(`Rhetoric ${rhetoric}, needs ${rhetoric + over}`);
    const result = resolveChoice(pkg, 'a', 'go', INITIAL_STATE, rng)!;
    expect(result.succeeded).toBe(wins);
    expect(result.text).toBe(wins ? 'Won.' : 'Lost.');
  });

  test('tests the man named, not the paterfamilias', () => {
    const kinsman = { ...player, id: 'kin', isPlayer: false, skills: { ...player.skills, rhetoric: rhetoric + 2 } };
    const state = { ...INITIAL_STATE, family: [...INITIAL_STATE.family, kinsman] } as GameState;
    const view = viewCard(fixed(rhetoric + 2), 'a', state, undefined, {}, { rollerId: 'kin' })!;
    expect(view.choices[0].odds).toBe(100);
  });

  test('pass the content lint', () => {
    expect(lintPackage(fixed(3), refs)).toEqual([]);
  });
});

describe('the secret demands', () => {
  const leverage = getEventPackage('evt-secret-demand-leverage')!;
  const extortion = getEventPackage('evt-secret-demand-extortion')!;

  test.each([
    ['bill', 'your voice on "the grain law"'],
    ['election', 'support in your campaign has a price'],
  ])('a %s demand names the leader', (demand, words) => {
    const instance = injectNoticeEvent(leverage.id, 1, player.id, {
      values: { leader: 'Cn. Cornelius', bill: 'the grain law' }, caseState: { demand },
    });
    const view = viewCard(leverage, undefined, INITIAL_STATE, undefined, instance.caseState,
      runContext(leverage, instance, INITIAL_STATE.family))!;
    expect(view.card.body).toContain('Cn. Cornelius');
    expect(view.card.body).toContain(words);
  });

  test('an unfilled card still reads', () => {
    expect(viewCard(extortion, undefined, INITIAL_STATE)!.card.body).toMatch(/^A clan leader's man arrives/);
  });

  test('the choices the code answers cannot be removed or added to', () => {
    const changed = structuredClone(extortion);
    changed.cards[0].choices[1].id = 'bargain';
    expect(lintPackage(changed, refs)).toEqual([
      "evt-secret-demand-extortion › demand: the game's code answers the choice 'defy', so it must stay",
      "evt-secret-demand-extortion › demand: the game's code does not know the choice 'bargain'",
    ]);
  });

  test('only the wording of those choices can change', () => {
    const changed = structuredClone(extortion);
    changed.cards[0].choices[1].requires = [{ condition: { type: 'campaigning' }, reason: 'Not yet.' }];
    expect(lintPackage(changed, refs)).toEqual([
      "evt-secret-demand-extortion › demand › defy: the game's code decides what this does, so only its wording can change",
    ]);
  });

  test('the variable the code sets cannot be removed', () => {
    const changed = structuredClone(leverage);
    delete changed.state;
    delete changed.cards[0].variants;
    expect(lintPackage(changed, refs))
      .toEqual(["evt-secret-demand-leverage: the game's code sets 'demand' to one of: bill, election"]);
  });

  test('complying starts the extortion, as before', () => {
    const leader = useGameStore.getState().clans[0].leaders[0];
    useGameStore.setState({
      secrets: [{
        id: 's1', type: 'affair', subject: { kind: 'family', characterId: player.id }, holder: leader.id,
        potency: 1, status: 'held', acquiredSeason: 0, flavorText: 'x', discovered: true,
      }],
      pendingSecretDemand: { secretId: 's1', leaderId: leader.id, clanId: 'x', kind: 'extort' },
      activeEvent: injectNoticeEvent(extortion.id, 1, player.id),
      pendingEvents: [],
    });
    useGameStore.getState().resolveEvent('comply');
    const after = useGameStore.getState();
    expect(after.secrets[0].status).toBe('extorting');
    expect(after.pendingSecretDemand).toBeNull();
    expect(after.activeEvent).toBeNull();
  });
});

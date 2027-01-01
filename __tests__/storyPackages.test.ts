// v2 ticket 07 — the war, succession, cadet, Claudius and compromising events
// as packages: the two things that changed shape in the move.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { processSeason } from '../src/engine/turnSequencer';
import type { TrialState } from '../src/models/trial';
import { getEventPackage } from '../src/engine/eventEngine';
import { viewCard } from '../src/engine/cardRunner';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { EVENT_PACKAGES } from '../src/data/packages';
import { EVENT_IMAGES } from '../src/data/eventImages';
import { CLAUDIUS_ARC_SECRET_ID, CLAUDIUS_CLAN_ID, CLAUDIUS_LEADER_ID } from '../src/data/claudiusArc';
import type { EventInstance } from '../src/models/event';

const store = () => useGameStore.getState();
const claudius = getEventPackage('evt-claud-01')!;

const demand: EventInstance = {
  defId: 'evt-claud-01', firedAtTurn: 1, targetCharacterId: 'pc-1',
  values: { leader: 'Ap. Claudius Pulcher', bill: 'Grain Dole' },
};
const pendingDemand = {
  secretId: CLAUDIUS_ARC_SECRET_ID, leaderId: CLAUDIUS_LEADER_ID, clanId: CLAUDIUS_CLAN_ID,
  kind: 'leverage_bill' as const,
};

beforeEach(() => { store().startGame('standard'); });

describe('the Claudius arc', () => {
  test('the demand names the bill', () => {
    expect(viewCard(claudius, undefined, store(), undefined, undefined, { values: demand.values })!.card.body)
      .toContain('when ‘Grain Dole’ is called');
  });

  test('defiance turns to the charge, and answering it opens the trial', () => {
    useGameStore.setState({ activeEvent: demand, pendingSecretDemand: pendingDemand });
    store().resolveEvent('defy');
    expect(store().activeEvent).toMatchObject({ defId: 'evt-claud-01', cardId: 'charge' });
    expect(store().pendingSecretDemand).toEqual(pendingDemand);

    store().resolveEvent('so-be-it');
    expect(store().pendingSecretDemand).toBeNull();
    expect(store().trials.some(t => t.consumedSecretIds?.includes(CLAUDIUS_ARC_SECRET_ID))).toBe(true);
  });

  test('a charge defied while the courts are busy survives a save and is filed at season end', async () => {
    const busy = { id: 't1', status: 'preparing', startsSeason: 99, defendant: { kind: 'family', characterId: 'pc-1' } } as unknown as TrialState;
    useGameStore.setState({ activeEvent: demand, pendingSecretDemand: pendingDemand, trials: [busy] });
    store().resolveEvent('defy');
    store().resolveEvent('so-be-it');
    expect(store().trials).toEqual([busy]);

    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    useGameStore.setState({ trials: [] });

    const { nextState, events } = processSeason(store());
    expect(nextState.trials.filter(t => t.consumedSecretIds?.includes(CLAUDIUS_ARC_SECRET_ID))).toHaveLength(1);
    expect(events.some(e => e.includes('The courts are free'))).toBe(true);
  });

  test('patience running out while the courts are busy leaves the charge waiting', () => {
    const busy = { id: 't1', status: 'preparing', startsSeason: 99, defendant: { kind: 'family', characterId: 'pc-1' } } as unknown as TrialState;
    useGameStore.setState({ claudiusPatience: 1, trials: [busy] });
    const waiting = processSeason(store()).nextState;
    expect(waiting.claudiusPatience).toBeNull();

    const { nextState } = processSeason({ ...waiting, trials: [] });
    expect(nextState.trials.filter(t => t.consumedSecretIds?.includes(CLAUDIUS_ARC_SECRET_ID))).toHaveLength(1);
  });

  test('a save holding the old defiance event opens on the charge card', () => {
    const old = { defId: 'evt-claud-02', firedAtTurn: 1, targetCharacterId: 'pc-1' };
    store().loadGame({ ...store(), activeEvent: old, pendingEvents: [old] });
    const now = { ...old, defId: 'evt-claud-01', cardId: 'charge' };
    expect(store().activeEvent).toEqual(now);
    expect(store().pendingEvents).toEqual([now]);
  });
});

describe('who speaks for Messana', () => {
  const appeal = getEventPackage('evt-messana-appeal')!;
  const body = (envoy: string) => viewCard(appeal, undefined, store(), undefined, { envoy })!.card.body;

  test('each envoy has his own wording', () => {
    expect(body('stranger')).toMatch(/^A delegation from Messana/);
    expect(body('vibius')).toMatch(/^Vibius stands before the Senate/);
    expect(body('afterDebate')).toMatch(/^The Senate could not agree/);
  });
});

describe('lint on code-answered cards', () => {
  const refs = {
    effects: gameEffectRefs(EVENT_PACKAGES.map(p => p.id)),
    images: new Set(Object.keys(EVENT_IMAGES)),
  };
  const edited = (change: (pkg: typeof claudius) => void) => {
    const copy = JSON.parse(JSON.stringify(claudius)) as typeof claudius;
    change(copy);
    return lintPackage(copy, refs);
  };

  test('a later card keeps its choices and their wording only', () => {
    expect(edited(p => { p.cards[1].choices[0].success.effects = 'fides+1'; })).toEqual([
      "evt-claud-01 › charge › so-be-it: the game's code decides what this does, so only its wording can change",
    ]);
  });

  test('the choice that leads to it cannot be turned elsewhere', () => {
    expect(edited(p => { p.cards[0].choices[0].success.next = 'charge'; })).toEqual([
      "evt-claud-01 › demand › comply: the game's code decides what this does, so only its wording can change",
    ]);
  });
});

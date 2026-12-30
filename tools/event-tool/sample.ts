// A new family to preview cards against. It holds only what a card can read.

import { STARTING_FAMILY } from '../../src/data/startingFamily';
import { STARTING_CLANS } from '../../src/data/startingClans';
import { fillCast } from '../../src/engine/castEngine';
import type { GameState } from '../../src/state/gameStore';
import type { EventPackage } from '../../src/models/eventPackage';
import type { EventCast } from '../../src/models/event';

export interface SampleOptions {
  denarii?: number;
  fides?: number;
  season?: number;
  /** Leader ids who owe the sample family a favour. */
  owed: string[];
}

const CLIENTS = (['muscle', 'publicSupport', 'votingSway'] as const).map((type, i) =>
  ({ id: `sample-client-${i}`, name: ['Titus', 'Gaius', 'Lucius'][i], type, bonus: {}, acquiredTurn: 0 }));

export function sampleState({ denarii = 200, fides = 20, season = 0, owed }: SampleOptions): GameState {
  const quiet = { level: 0 };
  return {
    family: STARTING_FAMILY, clans: STARTING_CLANS, clients: CLIENTS, ownedAssets: [], flags: {},
    denarii, fides, lifetimeDignitas: 0, crisisLevel: 0,
    rome: { stability: 60, plebs: 60, treasury: 60 },
    crisis: { war: quiet, unrest: quiet, constitution: quiet, economy: quiet },
    seasonIndex: season, seasonPlan: {}, currentOffice: null, campaigning: null, cities: [],
    obligations: owed.map((personId, i) =>
      ({ id: `sample-${i}`, personId, direction: 'theyOwe', reason: 'Sample', settled: undefined })),
  } as unknown as GameState;
}

/** The same people every time, so the preview does not jump about. */
export function sampleCast(pkg: EventPackage): EventCast {
  return fillCast(pkg.cast ?? [], sampleState({ owed: [] }), () => 0) ?? {};
}

// What event content may refer to. The content lint test and the event tool
// both build their references here, so they run the same checks.

import { ALL_EVENT_POOLS } from '../data/eventPools';
import { ALL_CITIES } from '../data/cityDefinitions';
import { STARTING_CLANS } from '../data/startingClans';
import { getForeignWarTargetEnemyId } from './cityEngine';
import { isCityEvent } from './cityEventTokens';
import { EVENT_PACKAGES } from '../data/packages';
import type { LintRefs } from './packageLint';

/** Ids of the events written as EventDefs; a package may not reuse one. */
export const EVENT_DEF_IDS = ALL_EVENT_POOLS.flatMap(p => p.defs.map(d => d.id));

/** City events are raised for a city, so no effect can call one by id. */
const CITY_EVENT_IDS = new Set(EVENT_PACKAGES.filter(isCityEvent).map(p => p.id));

/** `packageIds` are the packages in the game; `images` the keys it can show. */
export function gameEffectRefs(packageIds: string[]): LintRefs['effects'] {
  return {
    event: new Set([...EVENT_DEF_IDS, ...packageIds.filter(id => !CITY_EVENT_IDS.has(id))]),
    // Ids made during play: content can only name these through a cast role.
    client: new Set(),
    character: new Set(),
    leader: new Set(STARTING_CLANS.flatMap(c => c.leaders.map(l => l.id))),
    city: new Set(ALL_CITIES.map(c => c.id)),
    enemy: new Set(['carthage', ...ALL_CITIES.map(getForeignWarTargetEnemyId)]),
  };
}

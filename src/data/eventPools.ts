// Every EventDef pool in the game, with the file it lives in. Shared by
// scripts/eventAudit.ts and the content lint so the two can't disagree.

import { EVENT_DEFS } from './events';
import { WAR_EVENT_DEFS } from './warEvents';
import { CADET_EVENT_DEFS } from './cadetEvents';
import { COMPROMISING_EVENT_DEFS } from './compromisingEvents';
import { SUCCESSION_EVENT_DEFS } from './successionEvents';
import { SECRET_EVENT_DEFS } from './secretEvents';
import { CLAUDIUS_ARC_EVENT_DEFS } from './claudiusArc';
import type { EventDef } from '../models/event';

export interface EventPool {
  name: string;
  file: string;
  defs: EventDef[];
}

/** Pools turnSequencer spreads into eventEngine.pickRandomEvent. */
export const RANDOM_EVENT_POOLS: EventPool[] = [
  { name: 'EVENT_DEFS', file: 'src/data/events.ts', defs: EVENT_DEFS },
  { name: 'WAR_EVENT_DEFS', file: 'src/data/warEvents.ts', defs: WAR_EVENT_DEFS },
  { name: 'CADET_EVENT_DEFS', file: 'src/data/cadetEvents.ts', defs: CADET_EVENT_DEFS },
  { name: 'COMPROMISING_EVENT_DEFS', file: 'src/data/compromisingEvents.ts', defs: COMPROMISING_EVENT_DEFS },
];

/** Pools reached only by queueing or force-injection. */
export const SCRIPTED_EVENT_POOLS: EventPool[] = [
  { name: 'SUCCESSION_EVENT_DEFS', file: 'src/data/successionEvents.ts', defs: SUCCESSION_EVENT_DEFS },
  { name: 'SECRET_EVENT_DEFS', file: 'src/data/secretEvents.ts', defs: SECRET_EVENT_DEFS },
  { name: 'CLAUDIUS_ARC_EVENT_DEFS', file: 'src/data/claudiusArc.ts', defs: CLAUDIUS_ARC_EVENT_DEFS },
];

export const ALL_EVENT_POOLS: EventPool[] = [...RANDOM_EVENT_POOLS, ...SCRIPTED_EVENT_POOLS];

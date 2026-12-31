// Every EventDef pool in the game, with the file it lives in. Shared by
// scripts/eventAudit.ts and the content lint so the two can't disagree.

import { EVENT_DEFS } from './events';
import type { EventDef } from '../models/event';

export interface EventPool {
  name: string;
  file: string;
  defs: EventDef[];
}

/** Pools turnSequencer spreads into eventEngine.pickRandomEvent. */
export const RANDOM_EVENT_POOLS: EventPool[] = [
  { name: 'EVENT_DEFS', file: 'src/data/events.ts', defs: EVENT_DEFS },
];

/** Pools reached only by queueing or force-injection. */
export const SCRIPTED_EVENT_POOLS: EventPool[] = [];

export const ALL_EVENT_POOLS: EventPool[] = [...RANDOM_EVENT_POOLS, ...SCRIPTED_EVENT_POOLS];

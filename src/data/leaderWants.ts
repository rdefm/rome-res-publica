// What a leader wants when nothing has been written for them (generated
// successors). Starting leaders carry their own in startingClans.ts.

import type { LeaderBias } from '../models/clan';

export const LEADER_WANTS_BY_BIAS: Record<LeaderBias, string> = {
  optimates: 'to keep the old families first in the Senate',
  populares: 'a name among the plebs as their friend',
  military: 'a command and the glory of it',
  tradition: 'the rites and customs of the ancestors kept',
  commerce: 'safe seas and roads for trade',
};

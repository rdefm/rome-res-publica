// Which way a clan leader's bias takes him on a kind of bill. A kind not listed
// for a bias leaves him without a view. PLACEHOLDERS: the game's own reading.

import type { BillType } from '../models/bill';
import type { LeaderBias } from '../models/clan';

export type Stance = 'for' | 'against';

export const BIAS_STANCES: Record<LeaderBias, Partial<Record<BillType, Stance>>> = {
  populares: { populist: 'for', optimates: 'against' },
  optimates: { optimates: 'for', populist: 'against' },
  military:  { military: 'for' },
  tradition: { constitutional: 'against', emergency: 'against' },
  commerce:  { economic: 'for' },
};

/** Motions that end a war: a man who is for war is against them. */
export const PEACE_MOTION_PREFIXES = ['sue-for-peace-', 'treaty-'];

// ─── Bill types ───────────────────────────────────────────────────────────────

export type BillType =
  | 'populist'
  | 'optimates'
  | 'constitutional'
  | 'emergency'
  | 'military'
  | 'economic'
  | 'neutral'
  | 'repeal';

export type BillVote = 'law' | 'war' | 'plebiscite' | 'senate';

// ─── Bill interface ───────────────────────────────────────────────────────────

export interface Bill {
  id: string;
  name: string;
  desc: string;
  support: number;              // −100 to +100. Positive = passes at season end.
  turnsLeft: number;            // seasons until the bill expires
  passEffect: string;           // pipe-separated effect string e.g. 'lifetimeDignitas+8|crisis-5'
  failEffect: string;
  playerVote?: 'vote_for' | 'vote_against' | 'filibuster';
  playerSubmitted?: boolean;
  // Bill type — used for vote modifiers from Rome stats
  type?: BillType;
  // Vote action costs/effects — fall back to defaults in gameStore if absent
  voteGravitasCost?: number;      // default 4
  voteForSupport?: number;        // default 15
  voteAgainstSupport?: number;    // default −15
  speechGravitasCost?: number;    // default 6
  speechForSupport?: number;      // default 20
  speechAgainstSupport?: number;  // default −20
  /** Who decides it: an assembly ('war' the centuries, 'law' the tribes,
   *  'plebiscite' the plebs) or the Senate alone. Absent means 'law'. */
  vote?: BillVote;
  /** The side the player backs before an assembly counts it. */
  playerSide?: 'yes' | 'no';
  /** Seasons the count is still put off by a filibuster. */
  heldSeasons?: number;
  // Active Law fields
  ongoingEffect?: string;         // effect string applied each season while law is active
  duration?: number;              // seasons the law stays active (undefined = permanent)
  renewable?: boolean;            // if true, re-injects template into bill queue on expiry
  renewalFlavour?: string;        // log message shown on expiry
  repealable?: boolean;           // if false, cannot be proposed for repeal
  repeals?: string;               // id of the active law this bill would strike down
  submissionCondition?: string;   // e.g. 'crisisLevel >= 45' — hidden until met
}

// ─── Active Law ───────────────────────────────────────────────────────────────
// Stored in gameStore.activeLaws when a bill passes.

export interface ActiveLaw {
  billId: string;              // references the bill template id
  name: string;
  passedOnTurn: number;
  expiresOnTurn?: number;      // set when bill had a duration
  ongoingEffect?: string;      // effect string applied each season
  repealable: boolean;
  renewable: boolean;
  renewalFlavour?: string;
}

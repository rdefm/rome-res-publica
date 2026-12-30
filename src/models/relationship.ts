// ─── Favours (v2 ticket 14) ──────────────────────────────────────────────────
// A favour owed between the household and a named person. Records are never
// removed: a settled one stays as what is remembered between the two.

export type ObligationDirection = 'theyOwe' | 'youOwe';

export interface Obligation {
  id: string;
  personId: string;
  /** Kept so the record still reads after the person has gone. */
  personName: string;
  clanId: string;
  direction: ObligationDirection;
  reason: string;
  madeTurn: number;
  madeYear: number;
  madeSeasonIndex: number;
  /** Made with an earlier head of the house; shows as fading from then on. */
  inherited?: boolean;
  /** Absent while the favour is still open. */
  settled?: { how: 'spent' | 'cancelled'; turn: number };
}

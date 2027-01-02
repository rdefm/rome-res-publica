import type { VoteBlockId } from './vote';

export type ClientType = 'muscle' | 'publicSupport' | 'votingSway';

/** The property class a client votes with in the centuries. */
export type ClientWealthClass = Extract<VoteBlockId, 'first' | 'second' | 'third' | 'fourth' | 'fifth' | 'unarmed'>;

/** Which tribes a client votes in. */
export type VoterTribe = Extract<VoteBlockId, 'city' | 'country'>;

export interface ClientBonus {
  gold?: number;
  fides?: number;
  lifetimeDignitas?: number;
  trialDefenseBonus?: number;
  corruptionShield?: number;
  rhetoricalBonus?: number;
  martialBonus?: number;
  /** July 2026 fixes, Chunk D — parity with rhetoricalBonus/martialBonus so
   *  CityClientDefinition.skillBonus.intrigus has somewhere real to go. */
  intrigusBonus?: number;
  /** Votes added directly to the player's election score. Defaults to 1 if unset. */
  votingSwayBonus?: number;
}

export interface Client {
  id: string;
  name: string;
  type: ClientType;
  flavourTitle: string;
  flavourText: string;
  bonus: ClientBonus;
  acquiredTurn: number;
  /** Seasons of neglect the client will still bear. Absent = fully attended. */
  attention?: number;
  /** Recruited from a province. Too far off to call at the door, so never drifts. */
  isProvincialClient?: boolean;
  provincialClientDefId?: string;
  /** Season ends in a row fully attended; one fully looked after long enough can
   *  be taken into the household. Absent = none. */
  attendedSeasons?: number;
  /** The turn a gift was last made them, which counts as attending that season. */
  giftedOnTurn?: number;
  /** Where they vote. Absent for a provincial client, who votes nowhere. */
  wealthClass?: ClientWealthClass;
  tribe?: VoterTribe;
}

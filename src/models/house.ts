// ─── Family House ─────────────────────────────────────────────────────────────
// Types only, no logic. The house has a fixed floor plan (data/houseRooms.ts);
// occupants and attention marks are derived by engine/floorplanEngine.ts.
// Location and shopfront bonuses are summed by engine/houseEngine.ts.

import type { LeaderBias } from './clan';

export type RoomId =
  | 'door'
  | 'cubiculum-master'
  | 'atrium'
  | 'cubiculum-daughters'
  | 'cubiculum-sons'
  | 'cubiculum-spare'
  | 'ala-left'
  | 'ala-right'
  | 'stores'
  | 'tablinum'
  | 'triclinium'
  | 'kitchen'
  | 'hortus';

/** One room of the plan, placed on a four-column grid. */
export interface RoomPlan {
  id: RoomId;
  name: string;
  /** Grid column (0–3) and row, and how far the room spans from there. */
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
  /** What the room is, shown when it is opened. */
  description: string;
  /** The line under the room's name, where it does not depend on game state. */
  caption?: string;
  glossaryTermId?: string;
}

/** A member of the family who held a curule office and has died — one
 *  ancestor mask. */
export interface HonouredDead {
  id: string;
  name: string;
  /** Unknown for forebears who died before the game begins. */
  age?: number;
  turnNumber: number;
  rememberedDetail: string;
}

export type BusinessType = 'tavern' | 'bakery' | 'fullers_shop' | 'moneylender';

export interface BusinessBonus {
  gold?: number;
  fides?: number;
  corruptionShield?: number;
}

export interface BusinessDefinition {
  type: BusinessType;
  name: string;
  cost: number;
  flavorText: string;
  bonus: BusinessBonus;
}

/** One neighborhood the family's house can be located in. Palatine is the
 *  only location with shopSlots: 0 — "all except Palatine have storefronts." */
export interface HouseLocationDefinition {
  id: string;
  name: string;
  latinName: string;
  prestige: 'low' | 'mid' | 'high';
  shopSlots: number;
  /** Which faction this neighborhood leans toward, if any. */
  biasAlignment: LeaderBias | null;
  locationBonus: {
    /** Palatine — flat Dignitas every season. */
    dignitasPerSeason?: number;
    /** Less-prestigious neighborhoods — a small per-season relationship
     *  drift toward leaders sharing biasAlignment (mirrors the sign/shape
     *  of reputationEngine's existing per-leader relationship drift). */
    factionRelPerSeason?: number;
  };
  flavorText: string;
}

/** The player's single house. It is never absent (a starter house is granted
 *  free at game start) and the player cannot move it: a move is a story event. */
export interface OwnedHouse {
  locationId: string;
  /** Fixed-length, sized to the location's shopSlots at purchase time — each
   *  slot independently empty (null) or rented to one BusinessType. */
  shops: (BusinessType | null)[];
  turnAcquired: number;
  /** Ids of the furnishings bought for the house (data/houseFurnishings.ts). */
  furnishings: string[];
  /** Owned furnishings put away out of use: no effect and no show. */
  storedFurnishings: string[];
  /** Furnishings put away or dismissed since the last new year. Their show
   *  still counts when censure is next judged. */
  recentlyShown: string[];
  /** Shop slots whose rented taberna has been improved. */
  improvedShops: number[];
  /** The roof over the rain basin has failed and is not yet mended. */
  roofLeaking: boolean;
  /** Measures of grain in the stores' jars. */
  grain: number;
  /** War spoils fixed up in the house, oldest first. Won, never bought, and
   *  never taken down. */
  spoils: WarSpoils[];
}

/** The arms brought home from one victory a family member led. */
export interface WarSpoils {
  id: string;
  /** The place the battle is named for. */
  battleName: string;
  /** Who led the army. */
  wonBy: string;
  /** The season it was won; its bonuses fade from here. */
  turnNumber: number;
}

/** What a furnishing changes while the house has it. */
export interface FurnishingEffect {
  /** Extra clients the house can hold. */
  clientSlots?: number;
  /** Share (0–1) of money taken from the house by others that is kept back:
   *  extortion now, debt and fraud as events introduce them. */
  lossReduction?: number;
  /** Fides added to each season's income. */
  fidesPerSeason?: number;
  /** Fides added to each season's income while a woman of the house is at home
   *  to do the work. */
  weavingFides?: number;
  /** Share (0–1) of the Fides lost to misfortune (an ill omen, a death) that
   *  is kept back. */
  misfortuneReduction?: number;
  /** Extra regard each guest gains from a dinner held to build a tie. */
  dinnerRegard?: number;
  /** Points added to a favour's odds when it is asked over dinner. */
  dinnerOdds?: number;
  /** Strain a rest block removes beyond the usual. */
  restRelief?: number;
  /** Share (0–1) taken off the chance that strain brings illness. */
  illnessReduction?: number;
  /** Added (0–1) to the chance that a son's lesson takes. */
  lessonBonus?: number;
  /** Measures of grain it lets the house lay by. */
  grainStore?: number;
  /** Share (0–1) of the price of dear grain the house is spared while it has
   *  grain laid by. */
  shortageRelief?: number;
  /** How much of a show it makes. Enough of it risks censure. */
  display?: number;
  /** Votes added to the player's total at every election. */
  ancestryVotes?: number;
  /** Added to an appeal to the ancestors in preparing a trial. */
  ancestorArgument?: number;
}

export interface FurnishingDefinition {
  id: string;
  roomId: RoomId;
  name: string;
  /** Short name shown on the floorplan once bought. */
  planLabel: string;
  cost: number;
  /** Can only be bought once the house has an ancestor mask. */
  needsMask?: boolean;
  /** Paid at each new year; what it buys is lost if the house cannot pay. */
  yearlyCost?: number;
  /** How the house can cut back on it: put it away and keep it ('store'), or
   *  let it go for good with nothing back ('dismiss'). */
  removal?: 'store' | 'dismiss';
  description: string;
  /** The effect in words, shown in the room sheet. */
  effectText: string;
  effect: FurnishingEffect;
  glossaryTermId?: string;
}

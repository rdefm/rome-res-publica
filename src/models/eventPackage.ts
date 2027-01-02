// ─── Event package format (v2 ticket 06) ─────────────────────────────────────
// One event is one data-only JSON file in src/data/packages/, read by the game,
// the content lint and (later) the event tool. No functions in content.
// engine/packageLint.ts holds the matching runtime schema.

import type { CaseValue, ConditionOperator, EventCondition, SkillName } from './event';
import type { Character, LoyaltyStage } from './character';
import type { BlockId } from './day';
import type { ClientType } from './client';
import type { HouseholdRoleId } from './staff';

/** A part someone real must fill. `role` is used as {role} in text and effects. */
export type CastRole = { role: string } & (
  | ({
      from: 'family'; relation?: Character['role'][]; minAge?: number; maxAge?: number;
      /** At this loyalty stage or a worse one. */
      loyalty?: LoyaltyStage;
    } & CastTraits)
  | { from: 'client'; clientType?: ClientType }
  | ({ from: 'leader'; minRelationship?: number; maxRelationship?: number } & CastTraits)
  /** One of the household staff. `staffRole` asks for the holder of that role;
   *  hidden traits do not count. */
  | ({ from: 'staff'; staffRole?: HouseholdRoleId; loyalty?: LoyaltyStage } & CastTraits)
);

/** Traits a person must hold, or must not, to take a role. */
export interface CastTraits {
  trait?: string;
  withoutTrait?: string;
}

/** A variable the event holds while it runs. A flag or choice with no `start`
 *  is rolled when the event starts: the run's truth. */
export type StateVar = { name: string } & (
  | { type: 'flag'; start?: boolean }
  /** Kept between `min` (0 if absent) and `max`. */
  | { type: 'number'; start: number; min?: number; max: number }
  | { type: 'choice'; options: string[]; start?: string }
);

export interface StateCondition {
  type: 'state';
  name: string;
  /** Only numbers can be ordered. */
  op: ConditionOperator | 'ne';
  value: CaseValue;
}

/** What a card may ask: about the game, or about the event's own state. */
export type PackageCondition = EventCondition | StateCondition;

export type StateChange = { name: string } & ({ to: CaseValue } | { add: number });

/** Something that moves a check's odds. */
export type CheckModifier =
  | { type: 'skill'; skill: SkillName; perPoint: number }
  | { type: 'condition'; condition: PackageCondition; label: string; bonus: number };

/** A roll against a chance. */
export interface ChanceCheck {
  /** Chance of success in percent before modifiers. */
  base: number;
  modifiers: CheckModifier[];
}

/** No roll: succeeds if the skill, bonuses included, meets the number. The man
 *  of an office event is tested, else the paterfamilias. */
export interface ThresholdCheck {
  skill: SkillName;
  atLeast: number;
}

export type PackageCheck = ChanceCheck | ThresholdCheck;

export interface Requirement {
  condition: PackageCondition;
  /** Shown on the locked choice. */
  reason: string;
}

export interface Outcome {
  /** What the player reads after choosing, before moving on. */
  text?: string;
  /** Effect string; see engine/effectRegistry.ts. City events use their own
   *  grammar instead ('rel:+8,corruption:-5'; engine/cityEventTokens.ts). */
  effects?: string;
  /** Changes to the event's state, made before the next card. */
  changes?: StateChange[];
  /** Id of the card that follows. Absent ends the event. */
  next?: string;
  /** A card of this package that arrives later with the same cast. */
  followUp?: FollowUp;
}

export interface FollowUp {
  card: string;
  /** Seasons until it arrives; 1 is the next one. */
  after: number;
  /** Card to show instead if anyone in the cast has gone. Absent drops it. */
  fallback?: string;
}

export interface PackageChoice {
  id: string;
  label: string;
  /** What the player is told the choice does. */
  detail?: string;
  /** Paid on choosing, whatever the result. */
  /** `favour` spends one favour owed to you by that person: a leader id, or
   *  {role} for a leader role. */
  cost?: { denarii?: number; fides?: number; imperium?: number; favour?: string };
  /** The choice is left off the card unless all of these hold. */
  shownIf?: PackageCondition[];
  /** The choice is shown locked, with the reason, unless all of these hold. */
  requires?: Requirement[];
  /** With no check the choice always takes `success`. */
  check?: PackageCheck;
  success: Outcome;
  failure?: Outcome;
  /** A lead of a law case: taking it spends one of the pater's blocks. Only
   *  on the case file card. */
  lead?: boolean;
  /** Writer's plain-language note beside the numbers. The game ignores it. */
  checkNotes?: string;
  /** For Claude: what the writer wants changed. The game ignores it. */
  comments?: string;
  privateNotes?: string;
}

export interface PackageCard {
  id: string;
  title: string;
  body: string;
  /** Other bodies for other case states; the first whose `when` all hold is
   *  shown instead of `body`. */
  variants?: { when: StateCondition[]; body: string }[];
  /** Key into data/eventImages.ts. */
  image: string;
  choices: PackageChoice[];
  /** A number variable shown on the card, so the player sees it shift. */
  meter?: Meter;
  /** Glossary term the card offers to explain. */
  term?: string;
  /** A card the player returns to. Loops are allowed only through hubs. */
  hub?: boolean;
  comments?: string;
  privateNotes?: string;
}

export interface Meter {
  state: string;
  label: string;
  /** Glossary term that explains the number. */
  term?: string;
  /** What a value reads as: the last band it has reached, lowest first. */
  bands: { from: number; label: string }[];
}

/** How a written favour is listed at dinner. */
export interface FavourOffer {
  /** May use {guest}. */
  label: string;
  /** What the player is told they stand to get. */
  gains: string;
  /** Chance of agreement in percent before regard; absent uses the usual one. */
  base?: number;
}

/** Makes the event a law case (v2 ticket 22). A choice leading to `card` files
 *  the case: the player returns to it when they like, spending a block on each
 *  lead, until it comes to `hearing`. */
export interface CaseFileDef {
  /** A hub holding the leads and the ways out. */
  card: string;
  hearing: string;
  /** Seasons of investigation, counting the one the case is taken in. */
  seasons: number;
  /** The blocks of the day a lead can take. */
  blocks: BlockId[];
  /** Seasons added when a choice on the hearing card leads back to `card`. */
  adjournment?: number;
  /** The client the case is for. It lapses if they stop being one. */
  client?: { name: string; type: ClientType };
}

/** Which cities a city event can arise in; every part given must hold. */
export interface CityLimits {
  /** A city id. */
  region?: string;
  minRelationship?: number;
  minLocalSupport?: number;
}

export interface EventPackage {
  id: string;
  /** 'season': enters the season-end draw. 'queued': only reached by a
   *  nextEvent: effect or code (turnSequencer step 5a raises one with a
   *  multiCrisis condition by itself). 'favour': offered as a favour to ask a dinner
   *  guest, and shown if he agrees. 'governor' and 'ambassador': a city event,
   *  drawn by weight for a city where the family holds that post. It is one
   *  card, and its effects act on the city (see Outcome.effects). */
  trigger: 'season' | 'queued' | 'favour' | 'governor' | 'ambassador';
  /** City events only. */
  city?: CityLimits;
  /** Present exactly when trigger is 'favour'. The cast must hold a leader
   *  role called 'guest', filled with the man asked. */
  favour?: FavourOffer;
  /** Marks the event as an attack on a person: 'pater' or a family role of the
   *  cast. Their bodyguard raises the odds of every check. */
  attackOn?: string;
  conditions: EventCondition[];
  weight: number;
  /** 0=Spring 1=Summer 2=Autumn 3=Winter; absent = season-neutral. */
  seasons?: number[];
  /** Roles to fill; the event is not eligible unless all of them can be. */
  cast?: CastRole[];
  state?: StateVar[];
  caseFile?: CaseFileDef;
  /** Id of the first card. */
  start: string;
  cards: PackageCard[];
  comments?: string;
  privateNotes?: string;
}

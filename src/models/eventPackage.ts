// ─── Event package format (v2 ticket 06) ─────────────────────────────────────
// One event is one data-only JSON file in src/data/packages/, read by the game,
// the content lint and (later) the event tool. No functions in content.
// engine/packageLint.ts holds the matching runtime schema.

import type { EventCondition, SkillName } from './event';
import type { Character } from './character';
import type { ClientType } from './client';

/** A part someone real must fill. `role` is used as {role} in text and effects. */
export type CastRole = { role: string } & (
  | { from: 'family'; relation?: Character['role'][]; minAge?: number; maxAge?: number }
  | { from: 'client'; clientType?: ClientType }
  | { from: 'leader'; minRelationship?: number; maxRelationship?: number }
);

/** Something that moves a check's odds. */
export type CheckModifier =
  | { type: 'skill'; skill: SkillName; perPoint: number }
  | { type: 'condition'; condition: EventCondition; label: string; bonus: number };

export interface PackageCheck {
  /** Chance of success in percent before modifiers. */
  base: number;
  modifiers: CheckModifier[];
}

export interface Requirement {
  condition: EventCondition;
  /** Shown on the locked choice. */
  reason: string;
}

export interface Outcome {
  /** Effect string; see engine/effectRegistry.ts. */
  effects?: string;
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
  cost?: { denarii?: number; fides?: number; favour?: string };
  requires?: Requirement[];
  /** With no check the choice always takes `success`. */
  check?: PackageCheck;
  success: Outcome;
  failure?: Outcome;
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
  /** Key into data/eventImages.ts. */
  image: string;
  choices: PackageChoice[];
  comments?: string;
  privateNotes?: string;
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

export interface EventPackage {
  id: string;
  /** 'season': enters the season-end draw. 'queued': only reached by a
   *  nextEvent: effect or code. 'favour': offered as a favour to ask a dinner
   *  guest, and shown if he agrees. */
  trigger: 'season' | 'queued' | 'favour';
  /** Present exactly when trigger is 'favour'. The cast must hold a leader
   *  role called 'guest', filled with the man asked. */
  favour?: FavourOffer;
  conditions: EventCondition[];
  weight: number;
  /** 0=Spring 1=Summer 2=Autumn 3=Winter; absent = season-neutral. */
  seasons?: number[];
  /** Roles to fill; the event is not eligible unless all of them can be. */
  cast?: CastRole[];
  /** Id of the first card. */
  start: string;
  cards: PackageCard[];
  comments?: string;
  privateNotes?: string;
}

// ─── Event package format (v2 ticket 06) ─────────────────────────────────────
// One event is one data-only JSON file in src/data/packages/, read by the game,
// the content lint and (later) the event tool. No functions in content.
// engine/packageLint.ts holds the matching runtime schema.

import type { EventCondition, SkillName } from './event';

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
}

export interface PackageChoice {
  id: string;
  label: string;
  /** What the player is told the choice does. */
  detail?: string;
  /** Paid on choosing, whatever the result. */
  cost?: { denarii?: number; fides?: number };
  requires?: Requirement[];
  /** With no check the choice always takes `success`. */
  check?: PackageCheck;
  success: Outcome;
  failure?: Outcome;
  /** Writer's plain-language note beside the numbers. The game ignores it. */
  checkNotes?: string;
  privateNotes?: string;
}

export interface PackageCard {
  id: string;
  title: string;
  body: string;
  /** Key into data/eventImages.ts. */
  image: string;
  choices: PackageChoice[];
  privateNotes?: string;
}

export interface EventPackage {
  id: string;
  /** 'season': enters the season-end draw. 'queued': only reached by a
   *  nextEvent: effect or code. */
  trigger: 'season' | 'queued';
  conditions: EventCondition[];
  weight: number;
  /** 0=Spring 1=Summer 2=Autumn 3=Winter; absent = season-neutral. */
  seasons?: number[];
  /** Id of the first card. */
  start: string;
  cards: PackageCard[];
  privateNotes?: string;
}

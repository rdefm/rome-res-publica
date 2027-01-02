// Household staff: named people who serve the house for a wage. They are neither
// family nor clients: they take no client place and cannot inherit.

import type { CharacterSkills, HeldTrait, StandingCause } from './character';

export type HouseholdRoleId = 'tutor' | 'bodyguard' | 'steward' | 'adviser' | 'spymaster';

export interface Staff {
  id: string;
  name: string;
  age: number;
  role: HouseholdRoleId;
  /** The one relative a tutor, bodyguard or adviser serves; none when absent. */
  assignedTo?: string;
  /** Where they came from. */
  origin: string;
  /** The base, before traits and loyalty, as a relative's. */
  skills: CharacterSkills;
  traits: HeldTrait[];
  /** 0–100, to the house. */
  loyalty: number;
  loyaltyCauses?: StandingCause[];
  /** Asses a season. */
  wage: number;
  /** Set when the last wage was not paid. `leaving`: they have said they will
   *  go unless paid at this season's end. */
  wageState?: 'unpaid' | 'leaving';
}

/** The candidates a search turned up. They leave at the season's end. */
export interface StaffSearch {
  role: HouseholdRoleId;
  candidates: Staff[];
  /** What brought better ones, as it is told above them. */
  helped?: string[];
}

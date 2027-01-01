// Household staff: named people who serve the house for a wage. They are neither
// family nor clients: they take no client place and cannot inherit.

import type { CharacterSkills, HeldTrait, StandingCause } from './character';

export type HouseholdRoleId = 'tutor' | 'bodyguard' | 'steward' | 'adviser' | 'spymaster';

export interface Staff {
  id: string;
  name: string;
  age: number;
  role: HouseholdRoleId;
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
}

/** The candidates a search turned up. They leave at the season's end. */
export interface StaffSearch {
  role: HouseholdRoleId;
  candidates: Staff[];
}

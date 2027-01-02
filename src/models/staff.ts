// Household staff: named people who serve the house for a wage. They are neither
// family nor clients: they take no client place and cannot inherit.

import type { BehaviourCounts, CharacterSkills, HeldTrait, StandingCause, StrainCause } from './character';
import type { LapsedAmbition, PersonalAmbition } from './ambition';
import type { CaptivityState } from './character';

/** `lieutenant` holds no household role: any number may be kept, to fill the
 *  army's officer posts. */
export type HouseholdRoleId = 'tutor' | 'bodyguard' | 'steward' | 'adviser' | 'spymaster' | 'lieutenant';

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
  /** Seasons' wages paid in a row. */
  paidRun?: number;
  /** As a relative's (strainEngine); staff fall neither ill nor die of it. */
  strain?: number;
  strainCauses?: StrainCause[];
  behaviour?: BehaviourCounts;
  personalAmbition?: PersonalAmbition | null;
  ambitionLapsed?: LapsedAmbition;
  /** On time off this season: they bring nothing until its end. */
  onLeave?: boolean;
  /** Given time off, which they take the season after this one. */
  leaveBooked?: boolean;
  /** Years in which they held an officer post. */
  warService?: number[];
  captivity?: CaptivityState | null;
  /** Holding an officer post, so absent from the house. Worked out from the
   *  commands on every write to the store (officerEngine.syncStaffPosts). */
  away?: boolean;
}

/** The candidates a search turned up. They leave at the season's end. */
export interface StaffSearch {
  role: HouseholdRoleId;
  candidates: Staff[];
  /** What brought better ones, as it is told above them. */
  helped?: string[];
}

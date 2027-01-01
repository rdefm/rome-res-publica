// The household roles that can be searched for. A new role is a new entry.

import type { CharacterSkills } from '../models/character';
import type { HouseholdRoleId } from '../models/staff';

export interface StaffRoleDef {
  id: HouseholdRoleId;
  name: string;
  icon: string;
  /** What the role does, on its empty place. */
  does: string;
  /** Above the search's cost. */
  intro: string;
  /** Under the name of whoever holds it. */
  serves: string;
  /** The lowest and highest base skill a candidate can have. */
  skills: Record<keyof CharacterSkills, [number, number]>;
  names: string[];
  origins: string[];
}

export const STAFF_ROLES: StaffRoleDef[] = [
  {
    id: 'steward',
    name: 'Steward',
    icon: '🔑',
    // The income itself comes with ticket 03; say nothing it does not yet do.
    does: 'Looks after the accounts of the house.',
    intro: 'A man who can keep accounts, manage tenants and be trusted with the keys.',
    serves: 'Serves the house',
    skills: { rhetoric: [2, 6], martial: [0, 3], intrigus: [4, 8] },
    names: ['Sosias', 'Dama', 'Nicias', 'Strato', 'Menander', 'Dion', 'Damon', 'Lysis', 'Eutychus', 'Philo'],
    origins: ['A freedman', 'A Greek from Tarentum', 'A Greek from Rhegion', 'A Greek from Thurii'],
  },
];

/** The traits a candidate can arrive with. */
export const STAFF_TRAITS = [
  'sharp_mind', 'silver_tongue', 'iron_will', 'aggressive', 'content', 'ambitious', 'cautious',
  'heavy_drinker', 'pious', 'impious',
];

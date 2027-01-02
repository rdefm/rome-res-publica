// The unusual people an event can offer (`hireStaff:role:name`). Their skills are
// rolled as their role's candidates are; what is written here is fixed. No name
// may be one a search draws. Anyone not listed here joins with no traits.

import type { HeldTrait } from '../models/character';
import type { HouseholdRoleId } from '../models/staff';

export interface StaffOffer {
  name: string;
  role: HouseholdRoleId;
  origin: string;
  age: number;
  /** A hidden one is not shown until it comes out. */
  traits: HeldTrait[];
}

const known = (id: string): HeldTrait => ({ id, source: 'birth' });
const hidden = (id: string): HeldTrait => ({ id, source: 'birth', hidden: true });

export const STAFF_OFFERS: StaffOffer[] = [
  { name: 'Menekrates', role: 'tutor', origin: 'A Greek from Tarentum', age: 58, traits: [known('great_orator')] },
  { name: 'Lykos', role: 'bodyguard', origin: 'A freedman from Epirus', age: 34, traits: [known('soldier_born'), hidden('heavy_drinker')] },
  { name: 'Abibaal', role: 'steward', origin: 'A freedman born at Carthage', age: 44, traits: [known('sharp_mind'), hidden('ambitious')] },
  { name: 'Dexikrates', role: 'adviser', origin: 'A Greek from Epirus', age: 61, traits: [known('silver_tongue'), known('cautious')] },
  { name: 'Minatus', role: 'spymaster', origin: 'A Campanian', age: 41, traits: [known('ruthless'), hidden('heavy_drinker')] },
];

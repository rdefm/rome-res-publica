// A household role by its id. Imports only data, so that any engine can use it.

import type { HouseholdRoleId } from '../models/staff';
import { STAFF_ROLES, type StaffRoleDef } from '../data/staffRoles';

export const staffRole = (id: HouseholdRoleId): StaffRoleDef | undefined => STAFF_ROLES.find(r => r.id === id);

/** A role as it reads mid-sentence. */
export const roleNoun = (id: HouseholdRoleId) => staffRole(id)!.name.toLowerCase();

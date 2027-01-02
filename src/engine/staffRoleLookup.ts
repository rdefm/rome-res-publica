// A household role by its id. Imports only data, so that any engine can use it.

import type { HouseholdRoleId, Staff } from '../models/staff';
import { STAFF_ROLES, type StaffRoleDef } from '../data/staffRoles';

export const staffRole = (id: HouseholdRoleId): StaffRoleDef | undefined => STAFF_ROLES.find(r => r.id === id);

/** Gone from the house: on an officer post, or held captive. */
export const isAbsent = (s: Staff): boolean => !!s.away || !!s.captivity;

/** Bringing nothing just now: absent, or on time off. */
export const isIdle = (s: Staff): boolean => !!s.onLeave || isAbsent(s);

/** A role as it reads mid-sentence. */
export const roleNoun = (id: HouseholdRoleId) => staffRole(id)!.name.toLowerCase();

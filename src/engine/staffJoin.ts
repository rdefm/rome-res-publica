// ─── Taking up a household role ──────────────────────────────────────────────
// How anyone comes to hold a role, whether searched for, promoted or brought by
// an event. Kept apart from staffEngine so that effects can use it. Pure.

import type { GameState } from '../state/gameStore';
import type { HouseholdRoleId, Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import { deriveRng, rngInt } from '../utils/seededRng';
import { staffRole } from './staffRoleLookup';
import { assignStaffAmbitions } from './personalAmbitionEngine';
import { STAFF_OFFERS } from '../data/staffOffers';

/** Who fills a household role; never anyone for one that takes no place. */
export const roleHolder = (staff: Staff[], role: HouseholdRoleId) =>
  (staffRole(role)?.many ? undefined : staff.find(s => s.role === role));

/** A season's wage, by how able they are. */
export function wageFor({ rhetoric, martial, intrigus }: Staff['skills']): number {
  const { min, offset } = BALANCE.staff.wage;
  return Math.max(min, rhetoric + martial + intrigus + offset);
}

/** Puts a newcomer in their role. A filled one is only taken over when `replace`
 *  says the player has agreed. */
export function takeRole(
  state: GameState, newcomer: Staff, replace: boolean,
): { staff: Staff[]; hired: Staff; replaced?: Staff } | null {
  const replaced = roleHolder(state.staff, newcomer.role);
  if (replaced && !replace) return null;
  // A newcomer takes over whom the last one served.
  const taken: Staff = replaced?.assignedTo ? { ...newcomer, assignedTo: replaced.assignedTo } : newcomer;
  const [hired] = assignStaffAmbitions([taken], state.rngSeed, state);
  return { hired, replaced, staff: [...state.staff.filter(s => s !== replaced), hired] };
}

/** The person an event offers by name. Who they are is fixed by the game's seed,
 *  so that what the card says is what the player gets. */
export function offeredStaff(
  state: Pick<GameState, 'rngSeed' | 'turnNumber'>, roleId: HouseholdRoleId, name: string,
): Staff {
  const b = BALANCE.staff;
  const role = staffRole(roleId)!;
  const rng = deriveRng(state.rngSeed, 0, `action:offer:${roleId}:${name}`);
  const roll = ([lo, hi]: [number, number]) => rngInt(rng, lo, hi);
  const skills = {
    rhetoric: roll(role.skills.rhetoric),
    martial: roll(role.skills.martial),
    intrigus: roll(role.skills.intrigus),
  };
  const written = STAFF_OFFERS.find(o => o.role === roleId && o.name === name);
  const age = rngInt(rng, b.age.min, b.age.max);
  const origin = role.origins[rngInt(rng, 0, role.origins.length - 1)];
  return {
    id: `staff-event-${roleId}-${state.turnNumber}-${name}`,
    name,
    age: written?.age ?? age,
    role: roleId,
    origin: written?.origin ?? origin,
    skills,
    // A copy, so that one who joins never shares the written list.
    traits: written?.traits.map(t => ({ ...t })) ?? [],
    loyalty: b.startLoyalty,
    wage: wageFor(skills),
  };
}

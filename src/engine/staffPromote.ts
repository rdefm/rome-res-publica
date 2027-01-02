// ─── Promoting a client ──────────────────────────────────────────────────────
// A client in Rome who has been well looked after can be taken on as household
// staff. Who they would be is fixed by the game's seed, so that what the player
// is shown is what they get. Pure.

import type { GameState } from '../state/gameStore';
import type { Client } from '../models/client';
import type { HouseholdRoleId, Staff } from '../models/staff';
import { BALANCE } from '../data/balance';
import { deriveRng, rngInt } from '../utils/seededRng';
import { takeRole, wageFor } from './staffEngine';
import { caseLapsed } from './caseEngine';
import { getEventPackage } from './eventEngine';

/** Provincial clients are too far off; the rest must have been looked after
 *  long enough. */
export function mayPromote(client: Client): boolean {
  return !client.isProvincialClient && (client.attendedSeasons ?? 0) >= BALANCE.clients.promoteSeasons;
}

/** Whether promoting them would drop an open law case of theirs. */
export function dropsCase(state: Pick<GameState, 'cases' | 'clients'>, clientId: string): boolean {
  const without = { ...state, clients: state.clients.filter(c => c.id !== clientId) } as GameState;
  return state.cases.some(open => {
    const pkg = getEventPackage(open.defId);
    return !!pkg && caseLapsed(without, pkg) && !caseLapsed(state as GameState, pkg);
  });
}

/** The member of staff this client would be in that role. */
export function promotedStaff(
  state: Pick<GameState, 'clients' | 'rngSeed'>, clientId: string, role: HouseholdRoleId,
): Staff | null {
  const client = state.clients.find(c => c.id === clientId);
  if (!client) return null;
  const b = BALANCE.staff;
  const rng = deriveRng(state.rngSeed, 0, `action:promote:${client.id}`);
  const roll = ([lo, hi]: number[]) => rngInt(rng, lo, hi);
  const ranges = b.promotedSkills[client.type];
  const age = rngInt(rng, b.age.min, b.age.max);
  const skills = {
    rhetoric: roll(ranges.rhetoric),
    martial: roll(ranges.martial),
    intrigus: roll(ranges.intrigus),
  };
  return {
    id: `staff-client-${client.id}`,
    name: client.name,
    age,
    role,
    origin: 'Once your client',
    skills,
    traits: [],
    loyalty: b.promotedLoyalty,
    wage: wageFor(skills),
  };
}

/** Takes the client off the list and into the household. */
export function promoteClient(
  state: GameState, clientId: string, role: HouseholdRoleId, replace: boolean,
): { patch: Partial<GameState>; hired: Staff; replaced?: Staff } | null {
  const client = state.clients.find(c => c.id === clientId);
  if (!client || !mayPromote(client)) return null;
  const taken = takeRole(state, promotedStaff(state, clientId, role)!, replace);
  if (!taken) return null;
  const { staff, hired, replaced } = taken;
  return { hired, replaced, patch: { staff, clients: state.clients.filter(c => c !== client) } };
}

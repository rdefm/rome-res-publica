// ─── Cast and follow-ups (v2 ticket 07) ──────────────────────────────────────
// Fills a package's roles with real people, and hands back the follow-up cards
// that have come due. Pure, like the card runner.

import type { GameState } from '../state/gameStore';
import { isAbsent } from './staffRoleLookup';
import type { CastMember, EventCast, EventInstance, ScheduledFollowUp } from '../models/event';
import type { LoyaltyStage } from '../models/character';
import type { CastRole, CastTraits } from '../models/eventPackage';
import type { RngFn } from '../utils/seededRng';
import { knownTraits, traitIds } from './traitEngine';
import { LOYALTY_STAGES, loyaltyStage } from './loyaltyEngine';
import { EVENT_PACKAGES } from '../data/packages';

function traitsFit(role: CastTraits, person: Parameters<typeof traitIds>[0]) {
  const held = traitIds(person);
  return (!role.trait || held.includes(role.trait)) && !(role.withoutTrait && held.includes(role.withoutTrait));
}

/** At this stage or a worse one; any, when none is asked for. */
const loyaltyFits = (wanted: LoyaltyStage | undefined, loyalty: number) =>
  !wanted || LOYALTY_STAGES.indexOf(loyaltyStage(loyalty)) >= LOYALTY_STAGES.indexOf(wanted);

/** Everyone who could take the role. The player is never cast: they are "you". */
function candidates(role: CastRole, state: GameState): CastMember[] {
  switch (role.from) {
    case 'family':
      return state.family
        .filter(c => !c.isPlayer
          && (!role.relation || role.relation.includes(c.role))
          && c.age >= (role.minAge ?? 0)
          && c.age <= (role.maxAge ?? Infinity)
          && loyaltyFits(role.loyalty, c.loyalty)
          && traitsFit(role, c))
        .map(c => ({ source: 'family', id: c.id, name: c.name }));
    case 'client':
      return state.clients
        .filter(c => !role.clientType || c.type === role.clientType)
        .map(c => ({ source: 'client', id: c.id, name: c.name }));
    case 'leader':
      return state.clans
        .flatMap(c => c.leaders)
        .filter(l => !l.proscribed
          && l.relationship >= (role.minRelationship ?? -100)
          && l.relationship <= (role.maxRelationship ?? 100)
          && traitsFit(role, l))
        .map(l => ({ source: 'leader', id: l.id, name: l.name }));
    case 'staff':
      return (state.staff ?? [])
        .filter(s => (!role.staffRole || s.role === role.staffRole)
          // One who is on leave is not there to make trouble.
          && !(role.loyalty === 'estranged' && s.onLeave)
          // One away at war or held captive is not there at all.
          && !isAbsent(s)
          && loyaltyFits(role.loyalty, s.loyalty)
          && traitsFit(role, { traits: knownTraits(s.traits) }))
        .map(s => ({ source: 'staff', id: s.id, name: s.name }));
  }
}

function shuffled<T>(items: T[], rng: RngFn): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** One person per role, nobody twice; null when that cannot be done.
 *  `pinned` names who must take a role, by id. */
export function fillCast(
  roles: CastRole[], state: GameState, rng: RngFn, pinned: Record<string, string> = {},
): EventCast | null {
  const pools = roles.map(role => {
    const all = candidates(role, state);
    const id = pinned[role.role];
    return shuffled(id ? all.filter(p => p.id === id) : all, rng);
  });
  const taken = new Set<string>();
  const cast: EventCast = {};

  // Backtracks, so a narrow role is not starved by a wide one listed first.
  function fill(i: number): boolean {
    if (i === roles.length) return true;
    for (const person of pools[i]) {
      if (taken.has(person.id)) continue;
      taken.add(person.id);
      cast[roles[i].role] = person;
      if (fill(i + 1)) return true;
      taken.delete(person.id);
    }
    return false;
  }

  return fill(0) ? cast : null;
}

/** The cast for an event about to be queued: undefined if it has no roles,
 *  null if they cannot be filled. */
export function castFor(defId: string, state: GameState, rng: RngFn): EventCast | null | undefined {
  const roles = EVENT_PACKAGES.find(p => p.id === defId)?.cast;
  return roles && fillCast(roles, state, rng);
}

/** Replaces each {role} with what `pick` returns for its member. Other
 *  placeholders are left for utils/eventText. */
export function fillRoles(text: string, cast: EventCast | undefined, pick: 'id' | 'name'): string {
  return text.replace(/\{(\w+)\}/g, (whole, role) => cast?.[role]?.[pick] ?? whole);
}

/** Dead, dismissed, proscribed, or now the player themselves. */
function isGone(member: CastMember, state: GameState): boolean {
  switch (member.source) {
    // An heir who has since taken over is "you", and is never cast.
    case 'family': return !state.family.some(c => c.id === member.id && !c.isPlayer);
    case 'client': return !state.clients.some(c => c.id === member.id);
    case 'leader': return !state.clans.some(c => c.leaders.some(l => l.id === member.id && !l.proscribed));
    case 'staff': return !state.staff.some(s => s.id === member.id);
  }
}

/** Whether everyone in a cast is still there to be shown. */
export function castIntact(cast: EventCast | undefined, state: GameState): boolean {
  return !Object.values(cast ?? {}).some(m => isGone(m, state));
}

/** Whether a member of staff in a cast has since left the house or died. */
export function staffGone(cast: EventCast | undefined, state: GameState): boolean {
  return Object.values(cast ?? {}).some(m => m.source === 'staff' && isGone(m, state));
}

/** Splits the schedule into the cards due now and those still waiting. A due
 *  card with a gone cast member shows its fallback, or is dropped. */
export function dueFollowUps(state: GameState): { due: EventInstance[]; waiting: ScheduledFollowUp[] } {
  const due: EventInstance[] = [];
  const waiting: ScheduledFollowUp[] = [];
  for (const f of state.scheduledFollowUps ?? []) {
    if (f.dueTurn > state.turnNumber) {
      waiting.push(f);
      continue;
    }
    const broken = !castIntact(f.cast, state);
    const cardId = broken ? f.fallbackCardId : f.cardId;
    if (!cardId) continue;
    due.push({
      defId: f.defId,
      cardId,
      cast: f.cast,
      caseState: f.caseState,
      firedAtTurn: state.turnNumber,
      targetCharacterId: f.targetCharacterId,
    });
  }
  return { due, waiting };
}

// ─── When an ambition is done with (characters ticket 12) ────────────────────
// At each season's end an ambition may be fulfilled or put out of reach. What
// it has watched since it began (the kin, the wars, the commands held) is kept
// on the ambition itself. Pure.

import type { AmbitionMilestone, PersonalAmbition, PersonalAmbitionDefinition } from '../models/ambition';
import type { Character } from '../models/character';
import type { ClanLeader } from '../models/clan';
import type { GameState } from '../state/gameStore';
import type { Staff } from '../models/staff';
import { templateOf } from './lawEngine';

export type AmbitionWorld = Pick<GameState,
  'turnNumber' | 'family' | 'familyRank' | 'commands' | 'armies' | 'cities' | 'wars' | 'passedBills'
  | 'lifetimeDignitas'> & Partial<Pick<GameState, 'staff'>>;

export type Holder = { relative: Character } | { leader: ClanLeader } | { staff: Staff };

export const personOf = (holder: Holder) =>
  ('relative' in holder ? holder.relative : 'leader' in holder ? holder.leader : holder.staff);

/** The commands they hold now. */
function heldNow(holder: Holder, world: AmbitionWorld): string[] {
  const { id } = personOf(holder);
  const commands = (world.commands ?? []).filter(c => c.holderId === id).map(c => c.id);
  if (commands.length > 0 || !('relative' in holder)) return commands;
  const armies = (world.armies ?? []).filter(a => a.commanderId === id).map(a => a.id);
  const campaigns = (world.cities ?? []).map(c => c.activeCampaign)
    .filter(c => c && !c.resolved && c.commanderCharacterId === id).map(c => c!.id);
  return [...armies, ...campaigns];
}

const activeWars = (world: AmbitionWorld) => (world.wars ?? []).filter(w => w.active).map(w => w.id);

/** Whether a war watched since the ambition began has ended, and so. */
function warEnded(history: PersonalAmbition, won: boolean, world: AmbitionWorld): boolean {
  return (world.wars ?? []).some(w => {
    if (w.active || !history.wars?.includes(w.id)) return false;
    // A war fought to exhaustion is neither.
    if (w.terminalOutcome) return w.terminalOutcome === (won ? 'victory' : 'humbled');
    return won ? w.warScore > 0 : w.warScore < 0;
  });
}

function reached(
  milestone: AmbitionMilestone, holder: Holder, history: PersonalAmbition, world: AmbitionWorld,
): boolean {
  switch (milestone.type) {
    case 'holds-office': {
      if ('staff' in holder) return false;
      const held: string[] = 'relative' in holder
        ? [...(holder.relative.heldOffices ?? []), holder.relative.officeId ?? '']
        : [...holder.leader.heldOffices, holder.leader.currentOffice ?? ''];
      return milestone.officeId ? held.includes(milestone.officeId) : held.some(Boolean);
    }
    case 'holds-command':
      return new Set([...(history.commands ?? []), ...heldNow(holder, world)]).size >= (milestone.times ?? 1);
    case 'law-passed':
      return history.since !== undefined && (world.passedBills ?? []).some(b =>
        b.passedOnTurn >= history.since! && templateOf(b.name)?.type === milestone.billType);
    case 'war-ended':
      return warEnded(history, milestone.won, world);
    case 'bound-to-house':
      return 'leader' in holder && !!(holder.leader.married || holder.leader.alliance);
    case 'new-man-consul':
      // A patrician house is no new family, whichever of its men is consul.
      return world.familyRank === 'plebeian' && world.family.some(c => c.officeId === 'consul');
    case 'house-dignitas':
      return world.lifetimeDignitas >= milestone.atLeast;
    case 'seasons-held':
      return history.since !== undefined && world.turnNumber - history.since >= milestone.seasons;
    case 'death-in-house':
      return (history.kin ?? []).some(id => !world.family.some(c => c.id === id));
    case 'age-over':
      return personOf(holder).age >= milestone.age;
    case 'charge-holds-office':
      return 'staff' in holder && world.family.some(c => c.id === holder.staff.assignedTo && !!c.officeId);
    case 'paid-seasons':
      return 'staff' in holder && (holder.staff.paidRun ?? 0) >= milestone.seasons;
  }
}

/** How the ambition has ended, or null while it still stands. */
export function ambitionEnd(
  def: PersonalAmbitionDefinition, holder: Holder, history: PersonalAmbition, world: AmbitionWorld,
): 'fulfilled' | 'impossible' | null {
  const any = (list: AmbitionMilestone[]) => list.some(m => reached(m, holder, history, world));
  if (any(def.completes)) return 'fulfilled';
  return any(def.impossible) ? 'impossible' : null;
}

/** The ambition with this season added to what it has watched. Returns the same
 *  one when there is nothing new. */
export function watched(holder: Holder, held: PersonalAmbition, world: AmbitionWorld): PersonalAmbition {
  const merged = (old: string[] | undefined, now: string[]) => [...new Set([...(old ?? []), ...now])];
  const next: PersonalAmbition = {
    ...held,
    since: held.since ?? world.turnNumber,
    kin: world.family.map(c => c.id),
    wars: merged(held.wars, activeWars(world)),
    commands: merged(held.commands, heldNow(holder, world)),
  };
  return JSON.stringify(next) === JSON.stringify(held) ? held : next;
}

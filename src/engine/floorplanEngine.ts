/**
 * floorplanEngine.ts — who is in each room of the house, and what needs
 * attention there. Pure: derives everything from game state.
 */

import type { GameState } from '../state/gameStore';
import type { Character } from '../models/character';
import type { AgendaItem } from '../models/agenda';
import type { RoomId, RoomPlan } from '../models/house';
import { HOUSE_PLAN } from '../data/houseRooms';
import { generateAgenda } from './agendaEngine';

export interface FloorplanRoom extends RoomPlan {
  /** One short line under the room's name. */
  caption: string;
  occupants: Character[];
  /** Agenda items that belong to this room. */
  alerts: AgendaItem[];
}

const HOME_REGION = 'latium';

/** Captives, posted family members and commanders in the field are away. */
function isAtHome(state: GameState, c: Character): boolean {
  if (c.captivity) return false;
  const posted = state.cities.some(city =>
    city.playerGovernor?.characterId === c.id || city.playerAmbassador?.characterId === c.id);
  return !posted && !state.armies.some(a => a.commanderId === c.id && a.location !== HOME_REGION);
}

function homeRoom(c: Character): RoomId {
  if (c.isPlayer) return 'tablinum';
  switch (c.role) {
    case 'spouse':
    case 'daughter': return 'atrium';
    case 'son': return 'cubiculum-sons';
    case 'paterfamilias': return 'cubiculum-master';
    default: return 'cubiculum-spare';
  }
}

/** The room an agenda item is about, or null if it is not a house matter. */
function alertRoom(item: AgendaItem, roomOf: Map<string, RoomId>): RoomId | null {
  if (item.id === 'agenda-housekeeping-birth') return 'cubiculum-master';
  if (item.category === 'trial') return 'tablinum';
  // A clan leader's hold on the family is a house matter, though it is
  // answered in Roma. A stalemate ('info') asks nothing of the player.
  if (item.id.startsWith('agenda-secret-') && item.severity !== 'info') return 'tablinum';
  const target = item.target;
  if (target?.tab !== 'Familia') return null;
  if (target.section === 'clients') return 'door';
  const subject = target.selectedCharacterId;
  if (subject) return roomOf.get(subject) ?? 'atrium';
  return item.id === 'agenda-warning-regency' ? 'atrium' : 'tablinum';
}

function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

/** Captions that depend on the game; the rest come from the plan. */
function caption(room: RoomPlan, state: GameState): string {
  const masks = state.honouredDead.length;
  if (room.id === 'door') return state.clients.length ? plural(state.clients.length, 'client') : 'no clients';
  if (room.id === 'ala-left') return masks ? plural(masks, 'ancestor mask') : 'no masks yet';
  return room.caption ?? '';
}

export function describeHouse(state: GameState): FloorplanRoom[] {
  const home = state.family.filter(c => isAtHome(state, c));
  const roomOf = new Map(home.map(c => [c.id, homeRoom(c)]));
  const alerts = generateAgenda(state).map(item => ({ item, room: alertRoom(item, roomOf) }));

  return HOUSE_PLAN.map(plan => ({
    ...plan,
    caption: caption(plan, state),
    occupants: home.filter(c => roomOf.get(c.id) === plan.id),
    alerts: alerts.filter(a => a.room === plan.id).map(a => a.item),
  }));
}

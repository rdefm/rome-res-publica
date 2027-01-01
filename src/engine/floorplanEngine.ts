/**
 * floorplanEngine.ts — who is in each room of the house, and what needs
 * attention there. Pure: derives everything from game state.
 */

import type { GameState } from '../state/gameStore';
import type { Character } from '../models/character';
import type { AgendaItem } from '../models/agenda';
import type { FurnishingDefinition, RoomId, RoomPlan } from '../models/house';
import { HOUSE_PLAN } from '../data/houseRooms';
import { HOUSE_FURNISHINGS } from '../data/houseFurnishings';
import { generateAgenda } from './agendaEngine';
import { isAtHome } from './dayEngine';
import { furnishingsInUse, getGrainCapacity } from './houseEngine';
import { BALANCE } from '../data/balance';

export interface FloorplanRoom extends RoomPlan {
  /** One short line under the room's name. */
  caption: string;
  occupants: Character[];
  /** Agenda items that belong to this room. */
  alerts: AgendaItem[];
  /** The furnishings the room has been fitted with. */
  furnishings: FurnishingDefinition[];
}

function homeRoom(c: Character): RoomId {
  if (c.isPlayer) return 'tablinum';
  switch (c.role) {
    case 'spouse':
    case 'wife':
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
  if (item.id === 'agenda-warning-roof') return 'atrium';
  // A clan leader's hold on the family is a house matter, though it is
  // answered in Roma. A stalemate ('info') asks nothing of the player.
  if (item.id.startsWith('agenda-secret-') && item.severity !== 'info') return 'tablinum';
  const target = item.target;
  if (target?.tab !== 'Domus') return null;
  if (target.section === 'clients') return 'door';
  if (target.section !== 'family') return null;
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
  const spoils = state.house.spoils.length;
  if (room.id === 'door') {
    const clients = state.clients.length ? plural(state.clients.length, 'client') : 'no clients';
    return spoils ? `${clients} · spoils` : clients;
  }
  if (room.id === 'ala-right' && spoils) return plural(spoils, 'set') + ' of spoils';
  if (room.id === 'ala-left') return masks ? plural(masks, 'ancestor mask') : 'no masks yet';
  if (room.id === 'stores' && getGrainCapacity(state.house) > 0) {
    const { grain } = state.house;
    if (grain === 0) return 'grain gone';
    return grain <= BALANCE.house.grain.lowAt ? 'grain low' : `${grain} measures of grain`;
  }
  return room.caption ?? '';
}

export function describeHouse(state: GameState): FloorplanRoom[] {
  const home = state.family.filter(c => isAtHome(state, c));
  const roomOf = new Map(home.map(c => [c.id, homeRoom(c)]));
  const alerts = generateAgenda(state).map(item => ({ item, room: alertRoom(item, roomOf) }));

  const inUse = furnishingsInUse(state.house);

  return HOUSE_PLAN.map(plan => ({
    ...plan,
    caption: caption(plan, state),
    occupants: home.filter(c => roomOf.get(c.id) === plan.id),
    alerts: alerts.filter(a => a.room === plan.id).map(a => a.item),
    furnishings: HOUSE_FURNISHINGS.filter(x => x.roomId === plan.id && inUse.includes(x.id)),
  }));
}

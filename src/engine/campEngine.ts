/**
 * campEngine.ts — what the camp blocks of the pater's day do to the armies he
 * commands away from Rome. Pure.
 */

import type { GameState } from '../state/gameStore';
import type { Army, ArmyUnit } from '../models/army';
import type { Character } from '../models/character';
import { BALANCE } from '../data/balance';
import { REGIONS } from '../data/theatreMap';
import { armyPowerOf, armyStrength } from './armyEngine';
import { getAdjacent } from './theatreEngine';

/** Rome's own region: an army here has not left home. */
export const HOME_REGION = 'latium';

/** Captives, posted family members and commanders in the field are away. */
export function isAtHome(state: Pick<GameState, 'cities' | 'armies'>, c: Character): boolean {
  if (c.captivity) return false;
  const posted = state.cities?.some(city =>
    city.playerGovernor?.characterId === c.id || city.playerAmbassador?.characterId === c.id);
  return !posted && !state.armies?.some(a => a.commanderId === c.id && a.location !== HOME_REGION);
}

/** The armies the pater has with him in the field. */
export function campArmies(state: GameState, paterId: string): Army[] {
  return (state.armies ?? []).filter(a => a.commanderId === paterId && a.location !== HOME_REGION);
}

function withCampArmies(state: GameState, paterId: string, change: (army: Army) => Army): GameState {
  const mine = new Set(campArmies(state, paterId).map(a => a.id));
  return { ...state, armies: state.armies.map(a => (mine.has(a.id) ? change(a) : a)) };
}

function raiseUnits(army: Army, stat: 'loyalty' | 'strength', by: number): Army {
  const raise = (u: ArmyUnit) => ({ ...u, [stat]: Math.min(100, u[stat] + by) });
  return { ...army, units: army.units.map(raise) };
}

export function inspectTroops(state: GameState, paterId: string): GameState {
  return withCampArmies(state, paterId, a => raiseUnits(a, 'loyalty', BALANCE.day.camp.inspectLoyalty));
}

export function drillMen(state: GameState, paterId: string): GameState {
  return withCampArmies(state, paterId, a => raiseUnits(a, 'strength', BALANCE.day.camp.drillStrength));
}

export function planStrategy(state: GameState, paterId: string): GameState {
  return withCampArmies(state, paterId, a => ({ ...a, planned: true }));
}

export function sendScouts(state: GameState, paterId: string): GameState {
  return withCampArmies(state, paterId, a => ({ ...a, scouted: true }));
}

/** A plan and a scouting last one season. */
export function standDownPreparations(state: GameState): GameState {
  if (!state.armies?.some(a => a.planned || a.scouted)) return state;
  return { ...state, armies: state.armies.map(({ planned, scouted, ...army }) => army) };
}

/** The martial a laid plan lends an army's commander in battle. */
export function planBonus(army: Army): number {
  return army.planned ? BALANCE.day.camp.planMartialBonus : 0;
}

/** Enemy armies in, or one march from, the regions the pater's armies hold. */
export function scoutReport(state: GameState, paterId: string): string {
  const near = new Set(campArmies(state, paterId).flatMap(a => [a.location, ...getAdjacent(a.location)]));
  const found = state.armies
    .filter(a => armyPowerOf(a.owner) === 'carthage' && near.has(a.location))
    .map(a => {
      const region = REGIONS.find(r => r.id === a.location)?.name ?? a.location;
      return `${a.name} at ${region}, strength ${Math.round(armyStrength(a))}`;
    });
  return found.length ? `Your scouts report: ${found.join('; ')}.` : 'Your scouts find no enemy near.';
}

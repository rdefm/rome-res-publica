/**
 * houseEngine.ts — Family House.
 *
 * Pure functions: the location and shopfront bonuses, what the furnishings
 * change, and the training roll.
 * No store access, no React/UI imports.
 */

import type { OwnedHouse } from '../models/house';
import type { LeaderBias } from '../models/clan';
import { getHouseLocationDefinition } from '../data/houseLocations';
import { getHouseBusinessDefinition } from '../data/houseBusinesses';
import { getFurnishingDefinition } from '../data/houseFurnishings';
import { BALANCE } from '../data/balance';

// ─── Furnishings ──────────────────────────────────────────────────────────────

/** How many clients the house can hold: the base plus what its furnishings add. */
export function getClientLimit(house: OwnedHouse): number {
  return house.furnishings.reduce(
    (total, id) => total + (getFurnishingDefinition(id)?.effect.clientSlots ?? 0),
    BALANCE.clients.baseSlots,
  );
}

// ─── Passive bonus aggregation ────────────────────────────────────────────────

export interface HouseBonuses {
  fides: number;
  gold: number;
  dignitas: number;
  corruptionShield: number;
  /** Signed per-season relationship drift toward every leader whose bias
   *  matches the house's location (0 if the location has no alignment or
   *  no per-season bonus, e.g. Caelian). Applied by turnSequencer, same
   *  shape as reputationEngine's existing per-leader drift. */
  factionRelPerSeason: number;
  /** Which LeaderBias factionRelPerSeason applies to — null if the location
   *  has no alignment (e.g. Caelian) or no house is owned. */
  factionBias: LeaderBias | null;
}

/** Aggregates the house's location bonus and every rented business's bonus. */
export function computeHouseBonuses(house: OwnedHouse | null | undefined): HouseBonuses {
  const total: HouseBonuses = {
    fides: 0, gold: 0, dignitas: 0, corruptionShield: 0,
    factionRelPerSeason: 0, factionBias: null,
  };
  if (!house) return total;

  const location = getHouseLocationDefinition(house.locationId);
  if (location) {
    total.dignitas += location.locationBonus.dignitasPerSeason ?? 0;
    total.factionRelPerSeason += location.locationBonus.factionRelPerSeason ?? 0;
    total.factionBias = location.biasAlignment;
  }

  for (const businessType of house.shops) {
    if (!businessType) continue;
    const business = getHouseBusinessDefinition(businessType);
    if (!business) continue;
    total.gold += business.bonus.gold ?? 0;
    total.fides += business.bonus.fides ?? 0;
    total.corruptionShield += business.bonus.corruptionShield ?? 0;
  }

  return total;
}

// ─── Training roll ───────────────────────────────────────────────────────────

export interface TrainingRollResult {
  success: boolean;
  chance: number;
}

/** Success chance drops as the character's current skill rises (harder to
 *  improve an already-strong skill). roll is externalized (0–1) for
 *  testability, same convention as every other roll-based system in this
 *  codebase (e.g. secretEngine.attemptGather). */
export function rollTraining(currentSkillLevel: number, roll: number): TrainingRollResult {
  const raw =
    BALANCE.house.trainingRollBaseChance
    - currentSkillLevel * BALANCE.house.trainingRollDifficultyPerPoint;
  const chance = Math.min(BALANCE.house.trainingRollCeiling, Math.max(BALANCE.house.trainingRollFloor, raw));
  return { success: roll < chance, chance };
}

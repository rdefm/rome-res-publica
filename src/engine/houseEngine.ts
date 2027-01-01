/**
 * houseEngine.ts — Family House.
 *
 * Pure functions: the location and shopfront bonuses, what the furnishings
 * change, the state of the roof, fire in the tabernae, and the training roll.
 * No store access, no React/UI imports.
 */

import type { FurnishingDefinition, FurnishingEffect, HonouredDead, OwnedHouse, WarSpoils } from '../models/house';
import type { GameState } from '../state/gameStore';
import type { LeaderBias } from '../models/clan';
import { getHouseLocationDefinition } from '../data/houseLocations';
import { getHouseBusinessDefinition } from '../data/houseBusinesses';
import { getFurnishingDefinition } from '../data/houseFurnishings';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { isAtHome } from './dayEngine';

// ─── Furnishings ──────────────────────────────────────────────────────────────

/** The furnishings the house owns and has not put away. */
export function furnishingsInUse(house: OwnedHouse | null | undefined): string[] {
  return (house?.furnishings ?? []).filter(id => !house!.storedFurnishings.includes(id));
}

/** One effect summed over every furnishing in use. */
function furnishingTotal(house: OwnedHouse | null | undefined, effect: keyof FurnishingEffect): number {
  return furnishingsInUse(house).reduce(
    (total, id) => total + (getFurnishingDefinition(id)?.effect[effect] ?? 0),
    0,
  );
}

/** How many clients the house can hold: the base plus what its furnishings add. */
export function getClientLimit(house: OwnedHouse): number {
  return BALANCE.clients.baseSlots + furnishingTotal(house, 'clientSlots');
}

/** What is actually taken when others help themselves to the house's money.
 *  Not for money the player chooses to spend. */
export function reduceHouseLoss(house: OwnedHouse | null | undefined, amount: number): number {
  return Math.round(amount * Math.max(0, 1 - furnishingTotal(house, 'lossReduction')));
}

/** The Fides lost to an ill omen or a death in the family, or the strain gained
 *  from an ill omen, once the shrine has softened it. Rounds in
 *  the player's favour, so a halved odd loss is never more than half. */
export function reduceMisfortune(house: OwnedHouse | null | undefined, amount: number): number {
  return Math.floor(amount * Math.max(0, 1 - furnishingTotal(house, 'misfortuneReduction')));
}

/** Strain a rest block removes beyond the usual. */
export function getRestRelief(house: OwnedHouse | null | undefined): number {
  return furnishingTotal(house, 'restRelief');
}

/** Share (0–1) taken off the chance that strain brings illness. */
export function getIllnessReduction(house: OwnedHouse | null | undefined): number {
  return Math.min(1, furnishingTotal(house, 'illnessReduction'));
}

/** Added to the chance that a son's lesson takes. */
export function getLessonBonus(house: OwnedHouse | null | undefined): number {
  return furnishingTotal(house, 'lessonBonus');
}

/** Whether a furnishing is waiting on the house's first ancestor mask. */
export function lacksMask(furnishing: FurnishingDefinition, honouredDead: HonouredDead[]): boolean {
  return !!furnishing.needsMask && honouredDead.length === 0;
}

/** Votes the house's ancestry brings at an election. */
export function getAncestryVotes(house: OwnedHouse | null | undefined): number {
  return furnishingTotal(house, 'ancestryVotes');
}

/** Added to an appeal to the ancestors in preparing a trial. */
export function getAncestorArgumentBonus(house: OwnedHouse | null | undefined): number {
  return furnishingTotal(house, 'ancestorArgument');
}

/** Whether there is a loom, and a wife or grown daughter at home to work it. */
export function hasWeaver(state: GameState): boolean {
  return furnishingTotal(state.house, 'weavingFides') > 0 && state.family.some(c =>
    (c.role === 'spouse' || c.role === 'wife' || (c.role === 'daughter' && c.age >= BALANCE.house.weaverMinAge)) && isAtHome(state, c));
}

// ─── The table ────────────────────────────────────────────────────────────────

export interface TableBonus {
  label: string;
  regard: number;
  odds: number;
}

/** What each furnishing the house owns adds to a dinner. */
export function getTableBonuses(house: OwnedHouse | null | undefined): TableBonus[] {
  return furnishingsInUse(house).flatMap(id => {
    const f = getFurnishingDefinition(id);
    const { dinnerRegard: regard = 0, dinnerOdds: odds = 0 } = f?.effect ?? {};
    return f && (regard || odds) ? [{ label: f.name, regard, odds }] : [];
  });
}

/** Whether the house, with one more furnishing in use if given, makes so much
 *  of a show that it risks censure. What was put away or dismissed since the
 *  last new year still counts: talk lingers. */
export function isHeavyDisplay(house: OwnedHouse | null | undefined, adding?: string): boolean {
  const shown = new Set([...furnishingsInUse(house), ...(house?.recentlyShown ?? [])]);
  if (adding) shown.add(adding);
  const display = [...shown].reduce((sum, id) => sum + (getFurnishingDefinition(id)?.effect.display ?? 0), 0);
  return display >= BALANCE.house.display.censureThreshold;
}

/** Puts a furnishing away, where it can be; otherwise the house is unchanged. */
export function putAway(house: OwnedHouse, id: string): OwnedHouse {
  if (getFurnishingDefinition(id)?.removal !== 'store' || !furnishingsInUse(house).includes(id)) return house;
  return {
    ...house,
    storedFurnishings: [...house.storedFurnishings, id],
    recentlyShown: [...house.recentlyShown, id],
  };
}

export function bringOut(house: OwnedHouse, id: string): OwnedHouse {
  if (!house.storedFurnishings.includes(id)) return house;
  return { ...house, storedFurnishings: house.storedFurnishings.filter(x => x !== id) };
}

/** Lets a furnishing go for good, where it can be. */
export function dismiss(house: OwnedHouse, id: string): OwnedHouse {
  if (getFurnishingDefinition(id)?.removal !== 'dismiss' || !house.furnishings.includes(id)) return house;
  return {
    ...house,
    furnishings: house.furnishings.filter(x => x !== id),
    recentlyShown: [...house.recentlyShown, id],
  };
}

export interface HouseholdTick {
  house: OwnedHouse;
  denarii: number;
  dignitasLost: number;
  reports: string[];
}

/** The new year's reckoning: censure for heavy display (roll, 0–1), then the
 *  yearly costs. What cannot be paid for is lost. */
export function tickHousehold(house: OwnedHouse, denarii: number, roll: number): HouseholdTick {
  const reports: string[] = [];
  let dignitasLost = 0;
  const { censureChancePerYear, censureDignitas } = BALANCE.house.display;
  if (isHeavyDisplay(house) && roll < censureChancePerYear) {
    dignitasLost = censureDignitas;
    reports.push(`Your show at table is called extravagance, and you are censured for it: -${censureDignitas} Dignitas.`);
  }

  let left = denarii;
  const furnishings = house.furnishings.filter(id => {
    const f = getFurnishingDefinition(id);
    if (!f?.yearlyCost) return true;
    if (left >= f.yearlyCost) {
      left -= f.yearlyCost;
      reports.push(`${f.name}: -${f.yearlyCost} ${MONEY.many} for the year.`);
      return true;
    }
    reports.push(`${f.name}: you cannot pay the year's ${f.yearlyCost} ${MONEY.many}, and he is sold.`);
    return false;
  });

  const changed = furnishings.length !== house.furnishings.length || house.recentlyShown.length > 0;
  return {
    // The year has been judged, so what was shown in it is forgotten.
    house: changed ? { ...house, furnishings, recentlyShown: [] } : house,
    denarii: left,
    dignitasLost,
    reports,
  };
}

// ─── War spoils ───────────────────────────────────────────────────────────────
// The custom: enemy arms fixed up at the victor's house were a lasting honour
// (Livy 10.7.9), counted even for men who had held no office when the senate
// was filled up (Livy 23.23.6).

/** Which victories are great enough to bring spoils home. */
export function earnsSpoils(tier: 'crushing' | 'clear' | 'marginal'): boolean {
  return tier !== 'marginal';
}

/** What one set of spoils still gives, by its age. */
export function getSpoilsValue(spoils: WarSpoils, turnNumber: number): { fides: number; votes: number } {
  const cfg = BALANCE.house.spoils;
  const faded = Math.min(1, Math.max(0, turnNumber - spoils.turnNumber) / cfg.fadeSeasons);
  const value = (start: number, floor: number) => Math.ceil(start - (start - floor) * faded);
  return { fides: value(cfg.fidesStart, cfg.fidesFloor), votes: value(cfg.votesStart, cfg.votesFloor) };
}

/** All the house's spoils together. */
export function getSpoilsBonus(house: OwnedHouse | null | undefined, turnNumber: number): { fides: number; votes: number } {
  return (house?.spoils ?? []).reduce(
    (total, s) => {
      const v = getSpoilsValue(s, turnNumber);
      return { fides: total.fides + v.fides, votes: total.votes + v.votes };
    },
    { fides: 0, votes: 0 },
  );
}

export interface SpoilsAward {
  house: OwnedHouse;
  dignitasGained: number;
  report: string;
}

/** Fixes up the spoils of one great victory. The caller has already checked
 *  earnsSpoils and that a family member led the army. */
export function awardSpoils(house: OwnedHouse, battleName: string, wonBy: string, turnNumber: number): SpoilsAward {
  const gained = BALANCE.house.spoils.dignitasOnVictory;
  const spoils: WarSpoils = { id: `spoils-${turnNumber}-${house.spoils.length}`, battleName, wonBy, turnNumber };
  return {
    house: { ...house, spoils: [...house.spoils, spoils] },
    dignitasGained: gained,
    report: `${wonBy} brings home the spoils of ${battleName}: +${gained} Dignitas.`,
  };
}

// ─── The stores ───────────────────────────────────────────────────────────────

/** Measures of grain the house can lay by; 0 without the jars for it. */
export function getGrainCapacity(house: OwnedHouse | null | undefined): number {
  return furnishingTotal(house, 'grainStore');
}

export interface StoresTick {
  house: OwnedHouse;
  denarii: number;
  /** The season summary's lines, if the stores have anything to report. */
  report: string[];
}

/** One season for the stores. The harvest fills the jars, and grain is never
 *  dear in that season. Otherwise it may be (roll, 0–1): the house pays to
 *  feed itself, much less if it can draw a measure from its jars. */
export function tickStores(house: OwnedHouse, denarii: number, roll: number, harvest: boolean): StoresTick {
  const capacity = getGrainCapacity(house);
  if (harvest) {
    return house.grain < capacity
      ? { house: { ...house, grain: capacity }, denarii, report: ['The harvest is in, and the grain jars are filled.'] }
      : { house, denarii, report: [] };
  }
  const { shortageChancePerSeason, shortageCost } = BALANCE.house.grain;
  if (roll >= shortageChancePerSeason) return { house, denarii, report: [] };

  const fromJars = house.grain > 0 && capacity > 0;
  const relief = fromJars ? Math.min(1, furnishingTotal(house, 'shortageRelief')) : 0;
  // An empty or overdrawn purse pays nothing and is left as it stands.
  const paid = Math.max(0, Math.min(denarii, Math.round(shortageCost * (1 - relief))));
  let line: string;
  if (fromJars) {
    line = `The house draws on its jars${paid ? ` and pays only ${paid} ${MONEY.many}` : ''}.`;
  } else {
    line = paid ? `-${paid} ${MONEY.many} to feed the house.` : 'The house has no coin to lay in more.';
  }
  return {
    house: fromJars ? { ...house, grain: house.grain - 1 } : house,
    denarii: denarii - paid,
    report: [`Grain is dear this season. ${line}`],
  };
}

// ─── The roof ─────────────────────────────────────────────────────────────────

export interface RoofTick {
  house: OwnedHouse;
  dignitasLost: number;
  /** The season summary's line, if the roof has anything to report. */
  report: string | null;
}

/** One season for the roof. A leak already there costs Dignitas; a sound roof
 *  may fail (roll, 0–1), and costs nothing until a season has been left to
 *  mend it. */
export function tickRoof(house: OwnedHouse, roll: number): RoofTick {
  if (house.roofLeaking) {
    const lost = BALANCE.house.roofDignitasPerSeason;
    return { house, dignitasLost: lost, report: `The roof over the rain basin is still unmended: -${lost} Dignitas.` };
  }
  if (roll >= BALANCE.house.roofLeakChancePerSeason) return { house, dignitasLost: 0, report: null };
  return {
    house: { ...house, roofLeaking: true },
    dignitasLost: 0,
    report: 'The roof over the rain basin has failed. Mend it from the atrium before the season ends, or your Dignitas will suffer.',
  };
}

// ─── The tabernae ─────────────────────────────────────────────────────────────

export interface TabernaFireTick {
  house: OwnedHouse;
  /** One line for each fire, for the season summary. */
  reports: string[];
}

/** One season's fire risk, rolled once for each improved taberna. A fire
 *  destroys the improvement and leaves the tenant. */
export function tickTabernaFires(house: OwnedHouse, rng: () => number): TabernaFireTick {
  const reports: string[] = [];
  const improvedShops = house.improvedShops.filter(slot => {
    if (rng() >= BALANCE.house.tabernaImprovement.fireChancePerSeason) return true;
    const name = getHouseBusinessDefinition(house.shops[slot] ?? '')?.name ?? 'taberna';
    reports.push(`Fire in your ${name.toLowerCase()}: the improvements to the taberna are lost.`);
    return false;
  });
  return { house: reports.length ? { ...house, improvedShops } : house, reports };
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

/** Aggregates the house's location bonus, every rented business's bonus, its
 *  furnishings' Fides and that of its war spoils (which needs the season, as
 *  they fade). weaving: a woman of the house is at home (hasWeaver). */
export function computeHouseBonuses(
  house: OwnedHouse | null | undefined, turnNumber: number, weaving = false,
): HouseBonuses {
  const total: HouseBonuses = {
    fides: 0, gold: 0, dignitas: 0, corruptionShield: 0,
    factionRelPerSeason: 0, factionBias: null,
  };
  if (!house) return total;

  total.fides += getSpoilsBonus(house, turnNumber).fides;
  total.fides += furnishingTotal(house, 'fidesPerSeason');
  if (weaving) total.fides += furnishingTotal(house, 'weavingFides');
  total.gold += house.improvedShops.length * BALANCE.house.tabernaImprovement.goldPerSeason;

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

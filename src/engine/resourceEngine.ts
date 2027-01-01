import { effectiveSkill } from './skillEngine';
import { stewardGain, wagesDue } from './staffPay';
import { traitBonusTotals, type TraitBonuses } from './traitEngine';
import type { GameState } from '../state/gameStore';
import { computeTotalAssetBonuses } from './assetEngine';
import { computeLegacyBonuses } from './legacyEngine';
import { computeHouseBonuses, hasWeaver } from './houseEngine';
import { calcCityAssetBonuses } from './cityEngine';
import { computeTotalClientBonuses } from './clientEngine';
import { PATRON_TIER_DEFINITIONS } from '../models/patronLadder';
import { getCrisisStatusEffects } from './crisisEngine';
import { getTierFromLevel } from '../models/crisis';
import { BALANCE } from '../data/balance';
import { splitEffect } from './effectTokens';
import { parseSegment } from './effectRegistry';
import type { ApplyEffectOptions, EffectPatch } from './effectRegistry';

export type { ApplyEffectOptions } from './effectRegistry';

// ─── Rome stat modifiers ──────────────────────────────────────────────────────

export interface RomeStatModifiers {
  fidesDelta: number;
  denariDelta: number;
  crisisEscalationMultiplier: number;
  crisisAbsorption: number;
  plebsCrisisBonus: number;
  patronFavourWaived: boolean;
  stabilityLabel: string;
  plebsLabel: string;
  treasuryLabel: string;
}

/**
 * Compute all passive modifiers from the three Rome stats.
 * Called once per season in calcResourceIncome and turnSequencer.
 */
export function calcRomeStatModifiers(rome: GameState['rome']): RomeStatModifiers {
  const { stability, plebs, treasury } = rome;

  // ── Stability → Fides contribution ────────────────────────────────────────
  let fidesFromStability = 0;
  let crisisMultiplier = 1.0;
  let stabilityLabel = 'Stable';
  if (stability < 20) {
    fidesFromStability = -2;
    crisisMultiplier = 1.5;
    stabilityLabel = 'Instability';
  } else if (stability < 40) {
    fidesFromStability = -1;
    crisisMultiplier = 1.25;
    stabilityLabel = 'Fragile';
  } else if (stability < 70) {
    stabilityLabel = 'Stable';
  } else if (stability < 85) {
    fidesFromStability = +1;
    stabilityLabel = 'Cohesive';
  } else {
    fidesFromStability = +2;
    crisisMultiplier = 0.85;
    stabilityLabel = 'Pax Interna';
  }

  // ── Plebs → Fides contribution ─────────────────────────────────────────────
  let fidesFromPlebs = 0;
  let plebsCrisisBonus = 0;
  let plebsLabel = 'Content';
  if (plebs < 20) {
    fidesFromPlebs = -3;
    plebsCrisisBonus = 3;
    plebsLabel = 'Rioting';
  } else if (plebs < 40) {
    fidesFromPlebs = -1;
    plebsLabel = 'Restless';
  } else if (plebs < 70) {
    plebsLabel = 'Content';
  } else if (plebs < 85) {
    fidesFromPlebs = +1;
    plebsLabel = 'Supportive';
  } else {
    fidesFromPlebs = +2;
    plebsLabel = 'Euphoric';
  }

  // ── Treasury ───────────────────────────────────────────────────────────────
  let denariFromTreasury = 0;
  let crisisAbsorption = 0;
  let treasuryLabel = 'Adequate';
  if (treasury < 10) {
    denariFromTreasury = -3;
    treasuryLabel = 'Bankrupt';
  } else if (treasury < 25) {
    denariFromTreasury = -1;
    treasuryLabel = 'Depleted';
  } else if (treasury < 65) {
    treasuryLabel = 'Adequate';
  } else if (treasury < 85) {
    crisisAbsorption = 1;
    treasuryLabel = 'Flush';
  } else {
    crisisAbsorption = 2;
    treasuryLabel = 'Overflowing';
  }

  return {
    fidesDelta: fidesFromStability + fidesFromPlebs,
    denariDelta: denariFromTreasury,
    crisisEscalationMultiplier: crisisMultiplier,
    crisisAbsorption,
    plebsCrisisBonus,
    patronFavourWaived: plebs >= 85,
    stabilityLabel,
    plebsLabel,
    treasuryLabel,
  };
}

// ─── Resource income ──────────────────────────────────────────────────────────

/**
 * Returns per-season resource income.
 * plebsDelta: additional Plebs change from active unrest status effects.
 *   Wired into state in turnSequencer Chunk 2C. Declared here so the return
 *   type is stable; adding it now doesn't break existing destructuring callers.
 */
export function calcResourceIncome(state: GameState): {
  fidesIncome: number;
  denariiIncome: number;
  plebsDelta: number;
} {
  const paterfamilias = state.family.find((c) => c.isPlayer);

  // Step 1: Base skill income — paterfamilias rhetoric, plus a "household
  // voices" term (P2-C): the highest rhetoric among other family members age
  // ≥ bestOtherRhetoricMinAge. Makes training an heir's rhetoric economically
  // meaningful, not just paterfamilias's.
  const bestOtherRhetoric = state.family
    .filter(c => !c.isPlayer && c.age >= BALANCE.income.bestOtherRhetoricMinAge)
    .reduce((best, c) => Math.max(best, effectiveSkill(c, 'rhetoric')), 0);
  const baseIncome =
    effectiveSkill(paterfamilias, 'rhetoric') * BALANCE.income.paterfamiliasRhetoricMultiplier
    + bestOtherRhetoric * BALANCE.income.bestOtherRhetoricMultiplier;

  // Step 2: Patron tier multiplier
  const patronMultiplier =
    PATRON_TIER_DEFINITIONS[state.patronTier]?.passiveBonus.fidesMultiplier ?? 1.0;

  // Step 3: Office income — the paterfamilias's own office in full, and a
  // share of what his kinsmen's offices would bring.
  const officeBonus = (own: boolean) => state.family
    .filter(c => !!c.isPlayer === own && c.officeId)
    .reduce((sum, c) => sum + (BALANCE.income.officeFidesBonus[c.officeId!] ?? 0), 0);
  const officeIncome = officeBonus(true)
    + Math.floor(officeBonus(false) * BALANCE.income.officeFidesKinShare);

  // Step 4: Clan leader relationship income
  let clanFidesIncome = 0;
  for (const clan of state.clans) {
    for (const leader of clan.leaders) {
      if (leader.relationship >= 60)      clanFidesIncome += 2;
      else if (leader.relationship >= 30) clanFidesIncome += 1;
      else if (leader.relationship < 0)   clanFidesIncome -= 1;
    }
  }

  // Step 5: Client bonuses
  const clientBonuses = computeTotalClientBonuses(state.clients);
  const clientFides = clientBonuses.fides ?? 0;

  // Step 6: Asset bonuses
  const assetBonuses = computeTotalAssetBonuses(state.ownedAssets);
  const assetFides = assetBonuses.fides ?? 0;

  // Step 6a: Family House bonuses (Library's recurring Fides, rented businesses'
  // Fides/gold — dignitas/season and faction relationship drift are NOT part of
  // this Fides/Denarii income calc; turnSequencer applies those directly).
  const houseBonuses = computeHouseBonuses(state.house, state.turnNumber, hasWeaver(state));

  // Step 6b: City asset Fides bonus (former Gratia/Dignitas asset bonuses, now Fides)
  const provinceFidesBonus = state.cities.reduce(
    (sum, p) => sum + (calcCityAssetBonuses(p).fides ?? 0), 0
  );

  // Step 6c: Munificence endowments (P2-F) — permanent Fides/season per built endowment
  const endowmentFides = (state.endowments?.length ?? 0) * BALANCE.munificence.publicEndowment.endowmentFidesPerSeason;

  // Step 7: Rome stat modifier
  const romeMods = calcRomeStatModifiers(state.rome);
  const romeStatFides = romeMods.fidesDelta;

  // Step 8: Four-track crisis status effects (replaces old single crisisLevel penalty)
  const statusEffects = getCrisisStatusEffects(state.crisis);
  let crisisFidesDelta = 0;
  let crisisDenariiDelta = 0;
  for (const effect of statusEffects) {
    crisisFidesDelta += effect.fidesDelta;
    crisisDenariiDelta += effect.denariDelta;
  }

  // Step 9: Unrest tier ≥ 2 causes passive Plebs decay (design doc section 2.3)
  // plebsDelta is applied by turnSequencer in Chunk 2C once it reads this field.
  const unrestTier = getTierFromLevel(state.crisis.unrest.level);
  // July 2026 fixes, Chunk E — assets' plebsPerTurn (e.g. Provincial Ludus)
  // is the "reduce unrest" ask's real hook: calcUnrestEscalation reads
  // state.rome.plebs, not a dedicated unrest token, so raising Plebs mood is
  // how an asset actually lowers Unrest escalation. Summed across Latium's
  // own assets plus every city's, same convention as fides/gold above.
  const assetPlebsBonus = (assetBonuses.plebsPerTurn ?? 0)
    + state.cities.reduce((sum, p) => sum + (calcCityAssetBonuses(p).plebsPerTurn ?? 0), 0);
  const plebsDelta = (unrestTier >= 2 ? -3 : 0) + assetPlebsBonus;

  // Phase 3, Chunk P3-C — a regent governing in a minor heir's name is
  // less effective than the true paterfamilias would be. Applied to the
  // WHOLE total (not just baseIncome) — the plan's "×0.75 Fides" framing.
  const regencyMult = state.regency ? BALANCE.succession.regencyIncomeMult : 1;

  // Final Fides income
  const fidesIncome = Math.max(0, Math.round(
    (
      Math.round(baseIncome * patronMultiplier)
      + officeIncome
      + clanFidesIncome
      + clientFides
      + assetFides
      + houseBonuses.fides
      + provinceFidesBonus
      + endowmentFides
      + romeStatFides
      + crisisFidesDelta   // negative at higher crisis tiers
    ) * regencyMult
  ));

  // Denarii income — assets + house + city gold output + client gold + treasury mod + crisis penalty
  const provinceDenariiBonus = state.cities.reduce(
    (sum, p) => sum + (calcCityAssetBonuses(p).gold ?? 0), 0
  );
  const denariiIncome =
    (assetBonuses.gold ?? 0)
    + houseBonuses.gold
    + provinceDenariiBonus
    + (clientBonuses.gold ?? 0)
    + romeMods.denariDelta
    + crisisDenariiDelta;  // negative at higher War/Economy tiers

  // Phase 5, Chunk P5-G — the income seam (design invariant 4). Applied to
  // the fully-computed season totals, not to any individual term above —
  // margins, not prices (action costs/event effects/one-off grants are
  // untouched, computed elsewhere). `?? 'aequus'` covers any fixture/legacy
  // state without a difficulty field — Aequus's incomeMult is 1.0, so this
  // is a no-op for every state that predates this chunk.
  const incomeMult = BALANCE.difficulty[state.difficulty ?? 'aequus'].incomeMult;

  return {
    fidesIncome: Math.max(0, Math.round(fidesIncome * incomeMult)),
    denariiIncome: Math.round(denariiIncome * incomeMult),
    plebsDelta,
  };
}

/** What the house is paid at season's end: `calcResourceIncome` with the legacy
 *  and trait bonuses on top. Provincial income is paid apart from it
 *  (cityEngine). Trait bonuses and the steward's gain are flat: no multiplier
 *  touches them. */
export function calcHouseholdIncome(state: GameState): {
  fides: number;
  /** All that comes in, the steward's gain with it. Wages are not taken off. */
  denarii: number;
  plebsDelta: number;
  /** What traits pay. Their Fides is already in `fides`. */
  traits: TraitBonuses;
  /** The steward and what they add; their gain is already in `denarii`. */
  steward?: { name: string; gain: number };
  /** Owed to the household staff at season's end. */
  wages: number;
} {
  const traits = traitBonusTotals(state.family);
  const { fidesIncome, denariiIncome, plebsDelta } = calcResourceIncome(state);
  const { flatBonus = {}, resourceMultiplier = {} } = computeLegacyBonuses(state.legacyObjectives);
  const staff = state.staff ?? [];
  const holder = staff.find(x => x.role === 'steward');
  const steward = holder && { name: holder.name, gain: stewardGain(holder) };
  return {
    fides:   Math.round((fidesIncome   + (flatBonus.fides ?? 0)) * (resourceMultiplier.fides ?? 1)) + traits.fides,
    denarii: Math.round((denariiIncome + (flatBonus.gold  ?? 0)) * (resourceMultiplier.gold  ?? 1))
      + (steward?.gain ?? 0),
    plebsDelta,
    traits,
    steward,
    wages: wagesDue(staff),
  };
}

// ─── Training cost (P2-C) ─────────────────────────────────────────────────────
// Shared by gameStore.trainCharacter (validation + apply) and
// characterViewEngine (cost/disabled-reason display) so the two never drift.

/** Fides cost to train a skill from currentLevel to currentLevel + 1. */
export function calcTrainingCost(currentLevel: number): number {
  return BALANCE.training.fidesCostPerTargetLevel * (currentLevel + 1);
}

// ─── Effect string ────────────────────────────────────────────────────────────
// Token grammar: effectTokens.ts. What each token does: effectRegistry.ts.

/** An unknown or malformed segment throws in dev and tests so it can't ship;
 *  in production it is logged and skipped so it can't cost a player their run. */
export function applyEffectString(
  effectStr: string,
  state: GameState,
  options: ApplyEffectOptions
): EffectPatch {
  const patch: EffectPatch = {};

  for (const segment of splitEffect(effectStr)) {
    const parsed = parseSegment(segment);
    if (!parsed.ok) {
      // __DEV__ is undefined under tsx scripts, which should fail loudly too.
      if (typeof __DEV__ === 'undefined' || __DEV__) {
        throw new Error(`[effects] ${parsed.reason} in '${effectStr}'`);
      }
      console.warn(`[effects] skipped ${parsed.reason} in '${effectStr}'`);
      continue;
    }
    parsed.spec.apply({ ...options, state, patch }, parsed.token.args);
  }
  return patch;
}

// ─── Faction drift ────────────────────────────────────────────────────────────

export function applyFactionDrift(state: GameState): { popularesRel: number; optimatesRel: number } {
  // July 2026 fixes, Chunk E — the Campania Holiday Estate's Optimates-
  // relation ask, via the unified AssetBonus's optimatesRelPerTurn. Summed
  // across Latium's own assets plus every city's, same convention as
  // calcResourceIncome's plebsPerTurn/fides/gold sums.
  const assetOptimatesBonus = (computeTotalAssetBonuses(state.ownedAssets).optimatesRelPerTurn ?? 0)
    + state.cities.reduce((sum, p) => sum + (calcCityAssetBonuses(p).optimatesRelPerTurn ?? 0), 0);
  return {
    popularesRel: Math.min(100, Math.max(-100, state.popularesRel - 1)),
    optimatesRel: Math.min(100, Math.max(-100, state.optimatesRel - 1 + assetOptimatesBonus)),
  };
}

// ─── Rome stats ───────────────────────────────────────────────────────────────

export function calcRomeStats(
  state: GameState,
  passedBillCount: number
): Partial<GameState['rome']> {
  const { stability, plebs, treasury } = state.rome;
  const stabilityDelta = passedBillCount > 0 ? 3 : -5;
  const plebsDelta = passedBillCount > 0 ? 2 : -3;
  const crisisDrain = Math.floor(state.crisisLevel / 15) - passedBillCount * 3;
  return {
    stability: Math.min(100, Math.max(0, stability + stabilityDelta - Math.floor(state.crisisLevel / 20))),
    plebs:     Math.min(100, Math.max(0, plebs + plebsDelta)),
    treasury:  Math.min(100, Math.max(0, treasury - crisisDrain)),
  };
}

// ─── Relationship drift ───────────────────────────────────────────────────────
// P2-D: relocated to reputationEngine.applyYearlyRelationshipDecay (anchor-based,
// yearly only — replaces the old per-season decay-toward-zero here).

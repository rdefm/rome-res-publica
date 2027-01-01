// ─── Campaign Engine ──────────────────────────────────────────────────────────
// A campaign led by a man of the house (the War Room: one commit a season until
// progress reaches 100 or the seasons run out), the officer volunteer's three
// decisions, and the governors' lot.

import { rngInt, type RngFn } from '../utils/seededRng';
import type { CampaignState, CityState } from '../models/city';
import type { Character } from '../models/character';
import type { GameState } from '../state/gameStore';
import { calcEffectiveForce, promoteVeterans } from './troopEngine';
import { MONEY } from '../data/terms';
import { BALANCE } from '../data/balance';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ManpowerChoice = 'press' | 'standard' | 'elite' | 'numidian';
export type StrategyChoice = 'advance' | 'probe' | 'fortify';
export type MoraleChoice   = 'pay' | 'rally' | 'loot';

export interface CampaignAllocation {
  manpower: ManpowerChoice;
  strategy: StrategyChoice;
  morale: MoraleChoice;
}

export interface CampaignSeasonResult {
  progressDelta: number;
  enemyDelta: number;
  goldCost: number;
  fidesCost: number;
  logMsg: string;
}

export type WarRoomOutcome = 'victory' | 'strategic_win' | 'pyrrhic' | 'defeat';

export interface OfficerRollResult {
  decisionIndex: number; // 0, 1, or 2
  success: boolean;
  martialXpGain: number;
  traitUnlocked: string | null;
  imperiumGained: number;
  logMsg: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function clamp(min: number, max: number, val: number): number {
  return Math.min(max, Math.max(min, val));
}

/** A campaign the house commands that is still being fought. */
export function houseCampaignOpen(campaign: CampaignState | null | undefined): campaign is CampaignState {
  return !!campaign && !campaign.resolved && campaign.commanderCharacterId !== null;
}

// ─── Officers ────────────────────────────────────────────────────────────────

/** Who of the house may serve as officer; a commander cannot serve under himself. */
export function officerCandidates(family: Character[], commanderCharacterId: string | null): Character[] {
  return family.filter(c => c.age >= 18 && c.officeId !== 'tribune' && c.id !== commanderCharacterId);
}

// ─── War Room: Season Allocation ─────────────────────────────────────────────

export const MANPOWER: Record<ManpowerChoice, { gold: number; progress: number }> = {
  press:    { gold: 0,  progress: 10 },
  standard: { gold: 20, progress: 10 },
  elite:    { gold: 50, progress: 23 },
  numidian: { gold: 60, progress: 28 },
};

const STRATEGY: Record<StrategyChoice, { progress: number; enemy: number; risk: number }> = {
  advance: { progress: 20, enemy: 0,   risk: 10 },
  probe:   { progress: 10, enemy: 0,   risk: 0 },
  fortify: { progress: 5,  enemy: -15, risk: 0 },
};

export const MORALE: Record<MoraleChoice, { gold: number; fides: number; progress: number }> = {
  pay:   { gold: 30, fides: 0,  progress: 15 },
  rally: { gold: 0,  fides: 10, progress: 10 },
  loot:  { gold: 0,  fides: 0,  progress: 8 },
};

export function campaignSeasonCost(a: CampaignAllocation): { denarii: number; fides: number } {
  return { denarii: MANPOWER[a.manpower].gold + MORALE[a.morale].gold, fides: MORALE[a.morale].fides };
}

/**
 * Resolves one season of the house's campaign from the allocation.
 * Returns deltas to apply to CampaignState and GameState.
 */
export function resolveCampaignSeason(
  allocation: CampaignAllocation,
  commanderMartial: number,  // 0–10
  commanderTroops: { strength: number }[],
  localSupportForPlayer: number,
  rng: RngFn,
): CampaignSeasonResult {
  const { denarii: goldCost, fides: fidesCost } = campaignSeasonCost(allocation);
  const strategy = STRATEGY[allocation.strategy];
  const force = calcEffectiveForce(
    commanderTroops, commanderMartial, localSupportForPlayer, BALANCE.warRoom.baseLevyStrength,
  );
  const progressDelta = Math.round(
    (MANPOWER[allocation.manpower].progress + strategy.progress + MORALE[allocation.morale].progress)
    * (force / 10),
  );

  // Risk roll: chance of an enemy counter-push
  let enemyDelta = strategy.enemy;
  if (strategy.risk > 0 && rng() * 100 < strategy.risk) enemyDelta += rngInt(rng, 5, 15);

  const logParts: string[] = [];
  if (goldCost > 0) logParts.push(`−${goldCost} ${MONEY.title}`);
  if (fidesCost > 0) logParts.push(`−${fidesCost} Fides`);
  logParts.push(`Progress +${progressDelta}`);
  if (enemyDelta < 0) logParts.push(`Enemy −${Math.abs(enemyDelta)}`);
  if (enemyDelta > 0) logParts.push(`Enemy +${enemyDelta}`);

  return { progressDelta, enemyDelta, goldCost, fidesCost, logMsg: logParts.join(', ') };
}

// ─── War Room: Final Resolution ──────────────────────────────────────────────

/** The grade of a campaign won, by what is left of the enemy. */
export function victoryGrade(enemyStrength: number): WarRoomOutcome {
  if (enemyStrength <= BALANCE.warRoom.decisiveEnemyMax) return 'victory';
  return enemyStrength <= BALANCE.warRoom.victoryEnemyMax ? 'strategic_win' : 'pyrrhic';
}

const AFTERMATH: Record<WarRoomOutcome, {
  headline: string;
  dignitas: number;
  corruption: number;
  relationship: number;
  veterans: Parameters<typeof promoteVeterans>[1];
}> = {
  victory:       { headline: '⚔ DECISIVE VICTORY',    dignitas: 20,  corruption: 0,  relationship: 15,  veterans: 'decisive_victory' },
  strategic_win: { headline: '⚔ Victory',             dignitas: 10,  corruption: 0,  relationship: 8,   veterans: 'victory' },
  pyrrhic:       { headline: '⚔ Pyrrhic Victory',     dignitas: 2,   corruption: 0,  relationship: 3,   veterans: 'pyrrhic' },
  defeat:        { headline: '⚔ DEFEAT',              dignitas: -15, corruption: 10, relationship: -10, veterans: 'defeat' },
};

const clamp100 = (n: number) => clamp(0, 100, n);

/**
 * Closes the house's campaign in a city: its outcome, the revolt, the
 * commander's name and cohorts there, and any officer's place.
 */
export function concludeCampaign(
  state: Pick<GameState, 'cities' | 'family' | 'lifetimeDignitas'>,
  cityId: string,
  outcome: WarRoomOutcome,
): { patch: Pick<GameState, 'cities' | 'family' | 'lifetimeDignitas'>; logMsg: string } {
  const city = state.cities.find(c => c.id === cityId) as CityState;
  const campaign = city.activeCampaign as CampaignState;
  const aftermath = AFTERMATH[outcome];
  const won = outcome !== 'defeat';

  const family = state.family.map(character => {
    if (character.id !== campaign.commanderCharacterId) return character;
    const here = [...character.raisedLegions, ...character.veterans].filter(t => t.musterProvinceId === cityId);
    const after = new Map(promoteVeterans(here, aftermath.veterans).map(t => [t.id, t]));
    // A cohort absent from `after` deserted.
    const apply = (troops: typeof here) => troops.flatMap(t =>
      t.musterProvinceId !== cityId ? [t] : after.has(t.id) ? [after.get(t.id)!] : []);
    return {
      ...character,
      corruptionScore: clamp100(character.corruptionScore + aftermath.corruption),
      raisedLegions: apply(character.raisedLegions),
      veterans: apply(character.veterans),
    };
  });

  const cities = state.cities.map(c => c.id !== cityId ? c : {
    ...c,
    revoltActive: won ? false : c.revoltActive,
    relationshipScore: clamp100(c.relationshipScore + aftermath.relationship),
    activeCampaign: {
      ...campaign,
      campaignProgress: won ? 100 : campaign.campaignProgress,
      resolved: true,
      outcome,
    },
    officerVolunteer: null,
  });

  const dignitas = aftermath.dignitas > 0 ? `+${aftermath.dignitas}` : `${aftermath.dignitas}`;
  const where = cityId.replace(/_/g, ' ');
  return {
    patch: { cities, family, lifetimeDignitas: Math.max(0, state.lifetimeDignitas + aftermath.dignitas) },
    logMsg: `${aftermath.headline} in ${where} — ${dignitas} Dignitas`
      + (aftermath.corruption ? `, +${aftermath.corruption} Corruption` : ''),
  };
}

// ─── Light Campaign: Officer Decision Points ──────────────────────────────────

const OFFICER_DECISIONS = [
  {
    id: 'vanguard',
    prompt: 'The commander calls for volunteers for the vanguard.',
    riskOption: 'Volunteer (Martial check)',
    safeOption: 'Hold back',
  },
  {
    id: 'supply',
    prompt: 'Supply lines are stretched. The commander asks your assessment.',
    riskOption: 'Recommend aggressive resupply (Intrigus check)',
    safeOption: 'Advise caution',
  },
  {
    id: 'final_assault',
    prompt: 'The final assault is ordered. How do you position your cohort?',
    riskOption: 'Lead the charge (Martial check)',
    safeOption: 'Secure the flanks',
  },
] as const;

export type OfficerDecisionId = typeof OFFICER_DECISIONS[number]['id'];

export function getOfficerDecisions() {
  return OFFICER_DECISIONS;
}

/**
 * Resolves a single officer decision point.
 * @param decisionIndex 0, 1, or 2
 * @param tookRisk whether the player chose the risky option
 * @param relevantSkill the officer's martial (0–10) or intrigus (0–10)
 */
export function resolveOfficerDecision(
  decisionIndex: number,
  tookRisk: boolean,
  relevantSkill: number,
  rng: RngFn,
): { success: boolean; logMsg: string } {
  if (!tookRisk) {
    return { success: false, logMsg: 'You chose the cautious path.' };
  }
  // Skill 0–10 → 30–80% success chance
  const chance = clamp(0.30, 0.80, 0.30 + relevantSkill * 0.05);
  const success = rng() < chance;
  return {
    success,
    logMsg: success
      ? 'Your gamble paid off — the cohort distinguished itself.'
      : 'The risk failed. Your cohort took heavy casualties.',
  };
}

/**
 * Resolves the final outcome for an officer volunteer.
 * Called when the NPC-led campaign concludes.
 * @param successCount number of decision points where the officer succeeded (0–3)
 * @param martialSkill officer's martial skill 0–10
 */
export function resolveOfficerOutcome(
  successCount: number,
  martialSkill: number,
  rng: RngFn,
): OfficerRollResult & { campaignOutcome: 'won' | 'lost' | 'drawn' } {
  // NPC campaign outcome is separate from personal performance
  const npcRoll = rng();
  const campaignOutcome: 'won' | 'lost' | 'drawn' =
    npcRoll > 0.55 ? 'won' : npcRoll > 0.25 ? 'drawn' : 'lost';

  // Personal performance
  const baseXp = successCount * 2;
  const martialXpGain = clamp(0, 8, baseXp + Math.round(martialSkill * 0.2));
  const imperiumGained = successCount > 1 ? 5 : successCount === 1 ? 2 : 0;

  // Trait unlock: 'Veteran' if 3 successes, 'Seasoned' if 2
  const traitUnlocked =
    successCount === 3 ? 'veteran'
    : successCount === 2 ? 'seasoned'
    : null;

  const logParts = [
    `Officer term complete (${successCount}/3 decisions succeeded).`,
    `+${martialXpGain} Martial XP`,
    imperiumGained > 0 ? `+${imperiumGained} Imperium` : null,
    traitUnlocked ? `Trait unlocked: ${traitUnlocked}` : null,
    `NPC campaign: ${campaignOutcome}`,
  ].filter(Boolean).join(' · ');

  return {
    decisionIndex: 2,
    success: successCount > 1,
    martialXpGain,
    traitUnlocked,
    imperiumGained,
    logMsg: logParts,
    campaignOutcome,
  };
}

// ─── Governor Lot Draw ────────────────────────────────────────────────────────

/**
 * Draws a province at random for a character completing their consular/praetor term.
 * Returns the assigned province ID.
 */
export function drawGovernorLot(
  eligibleProvinceIds: string[],
  rng: RngFn,
): string {
  return eligibleProvinceIds[Math.floor(rng() * eligibleProvinceIds.length)];
}

/**
 * Attempts to rig the lot. Success depends on character's intrigus skill.
 * @returns true if the rig succeeds (player can then choose province)
 */
export function attemptRigLot(intrigusSkill: number, rng: RngFn): boolean {
  // intrigus 0–10 → 15–75% success
  const chance = clamp(0.15, 0.75, 0.15 + intrigusSkill * 0.06);
  return rng() < chance;
}

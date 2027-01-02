import { LOYALTY_STAGES, loyaltyStage } from './loyaltyEngine';
import type { RngFn } from '../utils/seededRng';
import { effectiveSkill, type SkillHolder, type SkillName } from './skillEngine';
import type { GameState } from '../state/gameStore';
import type { EventCondition, ConditionOperator, EventInstance } from '../models/event';
import type { ClientType } from '../models/client';
import type { Character } from '../models/character';
import type { EventPackage } from '../models/eventPackage';
import { computeTotalClientBonuses } from './clientEngine';
import { computeTotalAssetBonuses } from './assetEngine';
import { fillCast } from './castEngine';
import { furnishingsInUse } from './houseEngine';
import { BALANCE } from '../data/balance';
import { familyHolds } from './officeTerms';
import { findPerson, knownTraits, traitIds } from './traitEngine';
import type { EventCast } from '../models/event';

// ─── Event check skill (July 2026 fixes, Chunk D) ────────────────────────────
// The effective skill (skillEngine) plus what clients and assets add, which
// counts in event checks only.
// clientEngine's rolled rhetoricalBonus/martialBonus and assetEngine's
// rhetoricalBonus/martialBonus/intrigusBonus were computed and aggregated but
// never actually added to any skill check anywhere in the engine — this was
// the single choke point every skillCheck resolves through, so it's the one
// place that needed fixing to make both systems' skill bonuses real.
const SKILL_BONUS_KEY: Record<'rhetoric' | 'martial' | 'intrigus', 'rhetoricalBonus' | 'martialBonus' | 'intrigusBonus'> = {
  rhetoric: 'rhetoricalBonus',
  martial: 'martialBonus',
  intrigus: 'intrigusBonus',
};

export function getEventCheckSkill(
  person: SkillHolder | undefined,
  skill: SkillName,
  state: GameState
): number {
  const bonusKey = SKILL_BONUS_KEY[skill];
  const clientBonus = computeTotalClientBonuses(state.clients)[bonusKey] ?? 0;
  const assetBonus = computeTotalAssetBonuses(state.ownedAssets)[bonusKey] ?? 0;
  return effectiveSkill(person, skill) + clientBonus + assetBonus;
}

// ─── Notice event injection (P2-B) ───────────────────────────────────────────
// Shared builder for weight-0, single-choice, Philon-voiced interstitials —
// used by P2-B (patron tier-up), P2-D (leader death), and P2-F (grand
// munificence acts). Push the returned instance onto state.pendingEvents;
// the package (weight 0, in data/packages) supplies the fallback title/body
// and the "Continue" choice — title/bodyText here override it dynamically.
export function injectNoticeEvent(
  defId: string,
  turnNumber: number,
  targetCharacterId: string,
  opts: Pick<EventInstance, 'title' | 'bodyText' | 'values' | 'caseState'> = {},
): EventInstance {
  return {
    defId,
    firedAtTurn: turnNumber,
    targetCharacterId,
    ...opts,
  };
}

// ─── Operator evaluator ──────────────────────────────────────────────────────

function evalOp(value: number, op: ConditionOperator, target: number): boolean {
  switch (op) {
    case 'gt':  return value > target;
    case 'lt':  return value < target;
    case 'gte': return value >= target;
    case 'lte': return value <= target;
    case 'eq':  return value === target;
  }
}

// ─── Single condition evaluator ──────────────────────────────────────────────

/** Whom a condition asks about: anyone in the house, or the one it names. */
function askedPeople(who: string | undefined, state: GameState, cast?: EventCast) {
  if (who === undefined) return state.family;
  const named = findPerson(state, cast?.[who]?.id ?? who);
  return named ? [named] : [];
}

/** `cast` is the running event's, for conditions that ask about a role. */
export function evalCondition(cond: EventCondition, state: GameState, cast?: EventCast): boolean {
  switch (cond.type) {
    case 'clientCount': {
      const count = state.clients.filter(c => c.type === cond.clientType).length;
      return evalOp(count, cond.op, cond.value);
    }
    case 'hasClient': {
      return state.clients.some(c => c.type === cond.clientType);
    }
    case 'resource': {
      const val = (state as any)[cond.key] ?? 0;
      return evalOp(val, cond.op, cond.value);
    }
    case 'rome': {
      const val = (state.rome as any)[cond.key] ?? 0;
      return evalOp(val, cond.op, cond.value);
    }
    case 'season': {
      return state.seasonIndex === cond.index;
    }
    case 'office': {
      // Any man of the house: the player runs the whole house.
      return familyHolds(state.family, cond.held);
    }
    // ── Chunk 2B: four-track crisis conditions ────────────────────────────
    case 'crisisTrack': {
      const level = state.crisis[cond.track].level;
      return evalOp(level, cond.op, cond.value);
    }
    case 'multiCrisis': {
      return cond.conditions.every(c =>
        evalOp(state.crisis[c.track].level, c.op, c.value)
      );
    }
    // ── P1-E: new condition types ─────────────────────────────────────────
    case 'flag': {
      // Truthy check: undefined/false/0 → false, true/1/positive → true
      const val = state.flags[cond.key];
      return cond.equals ? !!val : !val;
    }
    case 'asset': {
      return state.ownedAssets.some(
        (a: { definitionId: string }) => a.definitionId === cond.definitionId
      );
    }
    case 'furnishing': {
      return furnishingsInUse(state.house).includes(cond.id) === cond.equals;
    }
    case 'campaigning': {
      return state.campaigning !== null;
    }
    case 'governing': {
      return state.cities.some(p => p.playerGovernor !== null);
    }
    case 'dayChoice': {
      return state.seasonPlan?.[cond.block]?.option === cond.option;
    }
    case 'trait':
      return askedPeople(cond.who, state, cast)
        .some(p => traitIds({ traits: knownTraits(p.traits) }).includes(cond.id)) === cond.equals;
    case 'strain':
      return askedPeople(cond.who, state, cast).some(p => evalOp(p.strain ?? 0, cond.op, cond.value));
    case 'loyalty':
      return askedPeople(cond.who, state, cast).some(p => {
        // Clan leaders keep regard, and the pater has no loyalty.
        if (!('loyalty' in p) || ('isPlayer' in p && p.isPlayer)) return false;
        const at = LOYALTY_STAGES.indexOf(loyaltyStage(p.loyalty));
        const wanted = LOYALTY_STAGES.indexOf(cond.stage);
        return cond.orWorse ? at >= wanted : at === wanted;
      });
    case 'staff':
      return (state.staff ?? []).some(s => s.role === cond.role) === cond.filled;
    case 'until':
      return -state.year >= cond.yearBC;
  }
}

// ─── Full event eligibility check ────────────────────────────────────────────

/** What the season draw needs to know. */
export type Schedulable = Pick<EventPackage, 'id' | 'conditions' | 'weight' | 'seasons' | 'cast'>;

export function isEventEligible(def: Schedulable, state: GameState): boolean {
  // weight: 0 events fire only via injection — never through random selection.
  if (def.weight === 0) return false;
  if (!def.conditions.every(cond => evalCondition(cond, state))) return false;
  // Whether the roles can be filled does not depend on the roll.
  return !def.cast || fillCast(def.cast, state, () => 0) !== null;
}

// ─── Seasonal weighting ───────────────────────────────────────────────────────
// Applied inside pickRandomEvent. Constants named for future tuning.

const SEASONAL_BOOST      = 2.5;  // event tagged for the current season
const SEASONAL_SUPPRESSED = 0.4;  // event tagged for a different season
// No seasons field → weight × 1.0 (neutral)

function effectiveWeight(def: Schedulable, seasonIndex: number): number {
  if (!def.seasons || def.seasons.length === 0) return def.weight;
  if (def.seasons.includes(seasonIndex)) return def.weight * SEASONAL_BOOST;
  return def.weight * SEASONAL_SUPPRESSED;
}

// ─── Weighted random selection ────────────────────────────────────────────────

export function pickRandomEvent<T extends Schedulable>(
  defs: T[],
  state: GameState,
  rng: RngFn,
): T | undefined {
  const eligible = defs.filter(def => isEventEligible(def, state));
  if (eligible.length === 0) return undefined;

  const totalWeight = eligible.reduce(
    (sum, def) => sum + effectiveWeight(def, state.seasonIndex), 0
  );
  let roll = rng() * totalWeight;

  for (const def of eligible) {
    roll -= effectiveWeight(def, state.seasonIndex);
    if (roll <= 0) return def;
  }

  return eligible[eligible.length - 1];
}

// ─── The season's events ──────────────────────────────────────────────────────

/** Opened by what the pater did with his day. These are dealt only through
 *  their own slot, so the size of the general pool does not bury them. */
const isDayEvent = (def: Schedulable) => def.conditions.some(c => c.type === 'dayChoice');

/**
 * The new events to deal this season, aiming for one or two in all. `forced`
 * is dealt whatever the count; `due` is how many follow-up cards arrive anyway.
 * `state.seasonPlan` must hold only what the pater actually did.
 */
export function scheduleSeasonEvents<T extends Schedulable>(
  defs: T[],
  state: GameState,
  rng: RngFn,
  { forced, due }: { forced?: T; due: number },
): T[] {
  const chosen: T[] = forced ? [forced] : [];
  const target = rng() < BALANCE.events.secondEventChance ? 2 : 1;
  const room = () => chosen.length + due < target;
  const pick = (pool: T[]) => {
    const def = pickRandomEvent(pool.filter(d => !chosen.includes(d)), state, rng);
    if (def) chosen.push(def);
    return def;
  };

  const opened = defs.filter(d => isDayEvent(d) && isEventEligible(d, state));
  if (room() && opened.length > 0 && rng() < BALANCE.events.dayEventChance) pick(opened);

  const general = defs.filter(d => !isDayEvent(d));
  while (room() && pick(general)) { /* until full or nothing is eligible */ }

  return chosen;
}

// ─── Office events ───────────────────────────────────────────────────────────

type Conditioned = Pick<EventPackage, 'conditions'>;

const officeOf = (def: Conditioned): string | undefined =>
  def.conditions.flatMap(c => (c.type === 'office' ? [c.held] : []))[0];

/** The man an office event is raised for: the paterfamilias if he holds the
 *  office, else whichever kinsman does. Undefined for any other event. */
export function officeHolderFor(def: Conditioned, family: Character[]): Character | undefined {
  const officeId = officeOf(def);
  if (!officeId) return undefined;
  const holders = family.filter(c => c.officeId === officeId);
  return holders.find(c => c.isPlayer) ?? holders[0];
}

/** The man a raised office event is about, even if his term has since ended. */
export function officeEventMan(
  def: Conditioned,
  instance: Pick<EventInstance, 'targetCharacterId'>,
  family: Character[],
): Character | undefined {
  return officeOf(def) ? family.find(c => c.id === instance.targetCharacterId) : undefined;
}

export function getEventPackage(id: string): EventPackage | undefined {
  const { EVENT_PACKAGES } = require('../data/packages');
  return (EVENT_PACKAGES as EventPackage[]).find(p => p.id === id);
}

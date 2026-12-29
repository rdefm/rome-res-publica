// ─── Card runner (v2 ticket 06) ──────────────────────────────────────────────
// Turns an event package and the game state into the card to show, and a
// chosen option into effects and the next card. Pure: no React or React Native
// imports, so the event tool can bundle and run the same code.

import type { GameState } from '../state/gameStore';
import type {
  CheckModifier, EventPackage, FollowUp, PackageCard, PackageCheck, PackageChoice,
} from '../models/eventPackage';
import type { EventCast } from '../models/event';
import type { RngFn } from '../utils/seededRng';
import { evalCondition, getEffectiveSkill } from './eventEngine';
import { fillRoles } from './castEngine';
import { judgementPenalties } from './strainEngine';
import { openObligation } from './relationshipEngine';
import { splitEffect } from './effectTokens';
import { MONEY } from '../data/terms';

export interface OddsFactor {
  label: string;
  bonus: number;
}

export interface ChoiceView {
  id: string;
  label: string;
  detail?: string;
  costText?: string;
  /** Why the choice cannot be taken; absent when it can. */
  locked?: string;
  /** Chance of success in percent; absent when there is no check. */
  odds?: number;
  factors: OddsFactor[];
}

export interface CardView {
  card: PackageCard;
  choices: ChoiceView[];
}

export interface CardResult {
  succeeded: boolean;
  /** The cost and the outcome's effects, as one effect string. */
  effects: string;
  nextCardId?: string;
  followUp?: FollowUp;
}

const SKILL_LABELS = { rhetoric: 'Rhetoric', martial: 'Martial', intrigus: 'Intrigus' };

function findCard(pkg: EventPackage, cardId: string | undefined): PackageCard | undefined {
  const id = cardId ?? pkg.start;
  return pkg.cards.find(c => c.id === id);
}

function factor(mod: CheckModifier, state: GameState): OddsFactor | null {
  if (mod.type === 'condition') {
    return evalCondition(mod.condition, state) ? { label: mod.label, bonus: mod.bonus } : null;
  }
  const player = state.family.find(c => c.isPlayer);
  const value = getEffectiveSkill(player?.skills[mod.skill] ?? 0, mod.skill, state);
  return { label: `${SKILL_LABELS[mod.skill]} ${value}`, bonus: value * mod.perPoint };
}

function assess(check: PackageCheck, state: GameState): { odds: number; factors: OddsFactor[] } {
  const factors = [
    ...check.modifiers.map(m => factor(m, state)).filter((f): f is OddsFactor => f !== null),
    ...judgementPenalties(state.family.find(c => c.isPlayer)),
  ];
  const total = factors.reduce((sum, f) => sum + f.bonus, check.base);
  return { odds: Math.round(Math.min(100, Math.max(0, total))), factors };
}

/** Effects name their cast by id, except a favour's reason, which the player reads. */
function fillEffects(effects: string, cast: EventCast | undefined): string {
  return splitEffect(effects).map(segment => {
    const parts = segment.split(':');
    const readFrom = parts[0] === 'createObligation' ? 3 : parts.length;
    return parts.map((part, i) => fillRoles(part, cast, i < readFrom ? 'id' : 'name')).join(':');
  }).join('|');
}

/** The person whose favour a cost spends, with {role} filled. */
function favourFrom(cost: PackageChoice['cost'], state: GameState, cast?: EventCast) {
  if (!cost?.favour) return undefined;
  const id = fillRoles(cost.favour, cast, 'id');
  const leader = state.clans.flatMap(c => c.leaders).find(l => l.id === id);
  return { id, name: leader?.name ?? fillRoles(cost.favour, cast, 'name') };
}

function costText(cost: PackageChoice['cost'], state: GameState, cast?: EventCast): string | undefined {
  const parts: string[] = [];
  const favour = favourFrom(cost, state, cast);
  if (favour) parts.push(`A favour from ${favour.name}`);
  if (cost?.denarii) parts.push(`${cost.denarii} ${MONEY.many}`);
  if (cost?.fides) parts.push(`${cost.fides} Fides`);
  return parts.length ? parts.join(', ') : undefined;
}

function lockReason(choice: PackageChoice, state: GameState, cast?: EventCast): string | undefined {
  const unmet = choice.requires?.find(r => !evalCondition(r.condition, state));
  if (unmet) return unmet.reason;
  const favour = favourFrom(choice.cost, state, cast);
  if (favour && !openObligation(state.obligations, favour.id, 'theyOwe')) return `${favour.name} owes you no favour.`;
  if ((choice.cost?.denarii ?? 0) > state.denarii) return `You do not have ${choice.cost!.denarii} ${MONEY.many}.`;
  if ((choice.cost?.fides ?? 0) > state.fides) return `You do not have ${choice.cost!.fides} Fides.`;
  return undefined;
}

export function viewCard(
  pkg: EventPackage, cardId: string | undefined, state: GameState, cast?: EventCast,
): CardView | null {
  const card = findCard(pkg, cardId);
  if (!card) return null;
  const named = (text: string) => fillRoles(text, cast, 'name');
  const optional = (text: string | undefined) => (text === undefined ? undefined : named(text));
  return {
    card: { ...card, title: named(card.title), body: named(card.body) },
    choices: card.choices.map(choice => {
      const assessed = choice.check ? assess(choice.check, state) : undefined;
      return {
        id: choice.id,
        label: named(choice.label),
        detail: optional(choice.detail),
        costText: costText(choice.cost, state, cast),
        locked: optional(lockReason(choice, state, cast)),
        odds: assessed?.odds,
        factors: (assessed?.factors ?? []).map(f => ({ ...f, label: named(f.label) })),
      };
    }),
  };
}

/** Null when there is no such card or choice, or the choice is locked. `rng` is
 *  drawn from only when the choice has a check. */
export function resolveChoice(
  pkg: EventPackage,
  cardId: string | undefined,
  choiceId: string,
  state: GameState,
  rng: RngFn,
  cast?: EventCast,
): CardResult | null {
  const choice = findCard(pkg, cardId)?.choices.find(c => c.id === choiceId);
  if (!choice || lockReason(choice, state, cast)) return null;

  const succeeded = !choice.check || rng() * 100 < assess(choice.check, state).odds;
  const outcome = succeeded ? choice.success : choice.failure ?? {};
  // The other cost keys are effect token names, so a cost is just a negative amount.
  const { favour, ...amounts } = choice.cost ?? {};
  const paid = Object.entries(amounts).map(([token, amount]) => `${token}-${amount}`);
  if (favour) paid.push(`spendObligation:${fillRoles(favour, cast, 'id')}:theyOwe`);
  const effects = [...paid, fillEffects(outcome.effects ?? '', cast)].filter(Boolean).join('|');

  return { succeeded, effects, nextCardId: outcome.next, followUp: outcome.followUp };
}

// ─── Card runner (v2 ticket 06) ──────────────────────────────────────────────
// Turns an event package and the game state into the card to show, and a
// chosen option into effects and the next card. Pure: no React or React Native
// imports, so the event tool can bundle and run the same code.

import type { GameState } from '../state/gameStore';
import type {
  ChanceCheck, CheckModifier, EventPackage, FollowUp, PackageCard, PackageCheck, PackageChoice, PackageCondition,
  ThresholdCheck,
} from '../models/eventPackage';
import type { CaseState, EventCast, EventInstance } from '../models/event';
import type { Character } from '../models/character';
import type { RngFn } from '../utils/seededRng';
import { evalCondition, getEventCheckSkill, officeEventMan } from './eventEngine';
import { staffSkillBonus } from './skillEngine';
import { BALANCE } from '../data/balance';
import { CODE_EVENTS } from '../data/codeEvents';
import { applyChanges, isStateCondition, startState, stateHolds } from './caseState';
import { fillRoles } from './castEngine';
import { judgementPenalties } from './strainEngine';
import { openObligation } from './relationshipEngine';
import { splitEffect } from './effectTokens';
import { freeCaseBlocks } from './dayEngine';
import { MONEY } from '../data/terms';
import { choiceLines, fillEffects, impliedPayment } from './cardImpact';
import type { Payment } from './cardImpact';
import type { EffectLine } from './actionImpactText';

export interface OddsFactor {
  label: string;
  bonus: number;
}

export interface ChoiceView {
  id: string;
  label: string;
  detail?: string;
  costText?: string;
  /** What success and failure do, in the player's words. `failure` is present
   *  only when there is a check. */
  success: EffectLine[];
  failure?: EffectLine[];
  /** A chance check's odds before its factors. */
  base?: number;
  /** Why the choice cannot be taken; absent when it can. */
  locked?: string;
  /** Chance of success in percent; absent when there is no check. */
  odds?: number;
  /** A fixed skill check: what is needed and what is had. `odds` is then 100
   *  or 0 and the result is already known. */
  threshold?: string;
  factors: OddsFactor[];
}

export interface MeterView {
  label: string;
  /** What the value reads as. */
  band: string;
  term?: string;
  value: number;
  max: number;
}

export interface CardView {
  meter?: MeterView;
  card: PackageCard;
  choices: ChoiceView[];
}

export interface CardResult {
  succeeded: boolean;
  /** The cost and the outcome's effects, as one effect string. */
  effects: string;
  nextCardId?: string;
  followUp?: FollowUp;
  /** The event's state after the outcome. */
  caseState: CaseState;
  /** The outcome's result text, filled. */
  text?: string;
  /** The card's title, filled. */
  title: string;
}

/** What a running event adds to a card, beyond its cast and state. */
export interface RunContext {
  /** Whose skill a fixed check tests; the paterfamilias otherwise. */
  rollerId?: string;
  /** What code fills {placeholders} with. */
  values?: Record<string, string>;
}

export const runContext = (pkg: EventPackage, instance: EventInstance, family: Character[]): RunContext => ({
  rollerId: officeEventMan(pkg, instance, family)?.id,
  values: instance.values,
});

/** Code's placeholders, with their stand-ins where nothing was supplied, then
 *  the cast by name. */
function namer(pkg: EventPackage, cast: EventCast | undefined, values: RunContext['values']) {
  const filled: Record<string, string> = { ...CODE_EVENTS[pkg.id]?.fills, ...values };
  return (text: string) =>
    fillRoles(text.replace(/\{(\w+)\}/g, (whole, key) => filled[key] ?? whole), cast, 'name');
}

const SKILL_LABELS = { rhetoric: 'Rhetoric', martial: 'Martial', intrigus: 'Intrigus' };

function findCard(pkg: EventPackage, cardId: string | undefined): PackageCard | undefined {
  const id = cardId ?? pkg.start;
  return pkg.cards.find(c => c.id === id);
}

function holds(condition: PackageCondition, state: GameState, caseState: CaseState, cast?: EventCast): boolean {
  return isStateCondition(condition) ? stateHolds(condition, caseState) : evalCondition(condition, state, cast);
}

const shown = (choice: PackageChoice, state: GameState, caseState: CaseState, cast?: EventCast) =>
  (choice.shownIf ?? []).every(c => holds(c, state, caseState, cast));

function factor(mod: CheckModifier, state: GameState, caseState: CaseState, cast?: EventCast): OddsFactor | null {
  if (mod.type === 'condition') {
    return holds(mod.condition, state, caseState, cast) ? { label: mod.label, bonus: mod.bonus } : null;
  }
  const player = state.family.find(c => c.isPlayer);
  const value = getEventCheckSkill(player, mod.skill, state);
  return { label: `${SKILL_LABELS[mod.skill]} ${value}`, bonus: value * mod.perPoint };
}

interface Assessment {
  odds: number;
  factors: OddsFactor[];
  threshold?: string;
}

function assessThreshold(check: ThresholdCheck, state: GameState, rollerId?: string): Assessment {
  const roller = state.family.find(c => c.id === rollerId) ?? state.family.find(c => c.isPlayer);
  const value = getEventCheckSkill(roller, check.skill, state);
  return {
    odds: value >= check.atLeast ? 100 : 0,
    factors: [],
    threshold: `${SKILL_LABELS[check.skill]} ${value}, needs ${check.atLeast}`,
  };
}

const assess = (
  check: PackageCheck, state: GameState, caseState: CaseState, rollerId?: string, cast?: EventCast,
  attacked?: string,
): Assessment =>
  ('atLeast' in check ? assessThreshold(check, state, rollerId) : assessChance(check, state, caseState, cast, attacked));

/** The bodyguard of the one an attack falls on, if they have one worth noting. */
function guardFactor(attacked: string | undefined, state: GameState, cast?: EventCast): OddsFactor | null {
  if (!attacked) return null;
  const target = state.family.find(c => (attacked === 'pater' ? c.isPlayer : c.id === cast?.[attacked]?.id));
  const guard = target?.attendants?.find(s => s.role === 'bodyguard');
  if (!target || !guard) return null;
  const bonus = staffSkillBonus(guard, 'martial') * BALANCE.staff.bodyguardOddsPerMartial;
  return bonus ? { label: `${guard.name} guards ${target.isPlayer ? 'you' : target.name}`, bonus } : null;
}

function assessChance(
  check: ChanceCheck, state: GameState, caseState: CaseState, cast?: EventCast, attacked?: string,
): Assessment {
  const factors = [
    ...[...check.modifiers.map(m => factor(m, state, caseState, cast)), guardFactor(attacked, state, cast)]
      .filter((f): f is OddsFactor => f !== null),
    ...judgementPenalties(state.family.find(c => c.isPlayer)),
  ];
  const total = factors.reduce((sum, f) => sum + f.bonus, check.base);
  return { odds: Math.round(Math.min(100, Math.max(0, total))), factors };
}

/** The person whose favour a cost spends, with {role} filled. */
function favourFrom(cost: PackageChoice['cost'], state: GameState, cast?: EventCast) {
  if (!cost?.favour) return undefined;
  const id = fillRoles(cost.favour, cast, 'id');
  const leader = state.clans.flatMap(c => c.leaders).find(l => l.id === id);
  return { id, name: leader?.name ?? fillRoles(cost.favour, cast, 'name') };
}

function costText(
  cost: PackageChoice['cost'], paid: Payment, state: GameState, cast?: EventCast,
): string | undefined {
  const favour = favourFrom(cost, state, cast);
  const denarii = (cost?.denarii ?? 0) + paid.denarii;
  const fides = (cost?.fides ?? 0) + paid.fides;
  const amounts: string[] = [];
  if (denarii) amounts.push(`${denarii} ${MONEY.many}`);
  if (fides) amounts.push(`${fides} Fides`);
  if (cost?.imperium) amounts.push(`${cost.imperium} Imperium`);
  const parts = [
    favour && `Spends a favour ${favour.name} owes you`,
    amounts.length && `Costs ${amounts.join(', ')}`,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}

/** `paid` is what the choice pays through its effects (cardImpact). */
function lockReason(
  pkg: EventPackage, choice: PackageChoice, paid: Payment, state: GameState, caseState: CaseState,
  cast?: EventCast,
): string | undefined {
  if (choice.lead && pkg.caseFile && !freeCaseBlocks(state, pkg.caseFile.blocks).length) {
    return 'No time is left for it this season.';
  }
  const unmet = choice.requires?.find(r => !holds(r.condition, state, caseState, cast));
  if (unmet) return unmet.reason;
  const favour = favourFrom(choice.cost, state, cast);
  if (favour && !openObligation(state.obligations, favour.id, 'theyOwe')) return `${favour.name} owes you no favour.`;
  if ((choice.cost?.denarii ?? 0) + paid.denarii > state.denarii) return `You have ${state.denarii} ${MONEY.many}.`;
  if ((choice.cost?.fides ?? 0) + paid.fides > state.fides) return `You have ${state.fides} Fides.`;
  if ((choice.cost?.imperium ?? 0) > state.imperium) return `You have ${state.imperium} Imperium.`;
  return undefined;
}

/** What each shown choice of a card pays, and why it is locked. A payment made
 *  through effects never locks every choice: the card must keep a way out. */
function choiceTerms(
  pkg: EventPackage, card: PackageCard, state: GameState, caseState: CaseState, cast?: EventCast,
) {
  const terms = card.choices.filter(c => shown(c, state, caseState, cast)).map(choice => {
    const paid = impliedPayment(pkg, card, choice);
    return { choice, paid, locked: lockReason(pkg, choice, paid, state, caseState, cast) };
  });
  if (terms.every(t => t.locked)) {
    for (const t of terms) {
      t.locked = lockReason(pkg, t.choice, { denarii: 0, fides: 0 }, state, caseState, cast);
    }
  }
  return terms;
}

function meterView(pkg: EventPackage, card: PackageCard, caseState: CaseState): MeterView | undefined {
  const variable = pkg.state?.find(v => v.name === card.meter?.state);
  if (variable?.type !== 'number') return undefined;
  const value = Number(caseState[variable.name]);
  const band = [...card.meter!.bands].reverse().find(b => value >= b.from) ?? card.meter!.bands[0];
  return { label: card.meter!.label, term: card.meter!.term, band: band.label, value, max: variable.max };
}

/** `caseState` is the running event's (engine/caseState); left out, the first
 *  option of everything rolled. */
export function viewCard(
  pkg: EventPackage, cardId: string | undefined, state: GameState, cast?: EventCast,
  caseState: CaseState = startState(pkg),
  { rollerId, values }: RunContext = {},
): CardView | null {
  const card = findCard(pkg, cardId);
  if (!card) return null;
  const named = namer(pkg, cast, values);
  const optional = (text: string | undefined) => (text === undefined ? undefined : named(text));
  const body = card.variants?.find(v => v.when.every(c => stateHolds(c, caseState)))?.body ?? card.body;
  return {
    meter: meterView(pkg, card, caseState),
    card: { ...card, title: named(card.title), body: named(body) },
    choices: choiceTerms(pkg, card, state, caseState, cast).map(({ choice, paid, locked }) => {
      const assessed = choice.check ? assess(choice.check, state, caseState, rollerId, cast, pkg.attackOn) : undefined;
      return {
        id: choice.id,
        label: named(choice.label),
        detail: optional(choice.detail),
        costText: costText(choice.cost, paid, state, cast),
        locked: optional(locked),
        ...choiceLines(pkg, card, choice, state, cast),
        base: choice.check && 'base' in choice.check ? choice.check.base : undefined,
        odds: assessed?.odds,
        threshold: assessed?.threshold,
        factors: (assessed?.factors ?? []).map(f => ({ ...f, label: named(f.label) })),
      };
    }),
  };
}

/** Null when there is no such card or choice, or the choice is hidden or locked. `rng` is
 *  drawn from only when the choice has a check. */
export function resolveChoice(
  pkg: EventPackage,
  cardId: string | undefined,
  choiceId: string,
  state: GameState,
  rng: RngFn,
  cast?: EventCast,
  caseState: CaseState = startState(pkg),
  { rollerId, values }: RunContext = {},
): CardResult | null {
  const card = findCard(pkg, cardId);
  const terms = card && choiceTerms(pkg, card, state, caseState, cast).find(t => t.choice.id === choiceId);
  if (!terms || terms.locked) return null;
  const { choice } = terms;

  const succeeded = !choice.check || rng() * 100 < assess(choice.check, state, caseState, rollerId, cast, pkg.attackOn).odds;
  const outcome = succeeded ? choice.success : choice.failure ?? {};
  // The other cost keys are effect token names, so a cost is just a negative amount.
  const { favour, ...amounts } = choice.cost ?? {};
  const paid = Object.entries(amounts).map(([token, amount]) => `${token}-${amount}`);
  if (favour) paid.push(`spendObligation:${fillRoles(favour, cast, 'id')}:theyOwe`);
  const effects = [...paid, fillEffects(outcome.effects ?? '', cast)].filter(Boolean).join('|');

  return {
    succeeded, effects, nextCardId: outcome.next, followUp: outcome.followUp,
    caseState: applyChanges(pkg, caseState, outcome.changes),
    text: outcome.text === undefined ? undefined : namer(pkg, cast, values)(outcome.text),
    title: namer(pkg, cast, values)(card!.title),
  };
}

// ─── Card impact (v2 revisions 13) ───────────────────────────────────────────
// What a choice on an event card costs and does, in the player's words, before
// it is taken. Pure.

import type { GameState } from '../state/gameStore';
import type { EventPackage, Outcome, PackageCard, PackageChoice } from '../models/eventPackage';
import type { EventCast } from '../models/event';
import { describeEffectLines, toneOf } from './actionImpactText';
import type { EffectLine } from './actionImpactText';
import { splitEffect, tokenizeSegment } from './effectTokens';
import { CITY_EVENT_TOKEN, isCityEvent, splitCityEffect } from './cityEventTokens';
import { computeExtortionDrain, computeLeverageBillSupportDelta } from './secretEngine';
import { CLAUDIUS_ARC_SECRET_ID } from '../data/claudiusArc';
import { fillRoles } from './castEngine';
import { failedThisYear, sideFixed } from './assemblyEngine';
import { MAMERTINE_QUESTION_ID, MAMERTINE_QUESTION_NAME } from '../data/senateDebate';
import { reduceHouseLoss, reduceMisfortune } from './houseEngine';
import { getCityDefinition } from '../data/cityDefinitions';
import { SECRET_CLASS_BY_TYPE } from '../data/secretDefinitions';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';

/** Asses and Fides a choice hands over through its effects, whatever the result. */
export interface Payment {
  denarii: number;
  fides: number;
}

export const FOLLOW_UP_HINT = 'Something may follow from this';

const nothing = (): Payment => ({ denarii: 0, fides: 0 });
const PAID_AS: Record<string, keyof Payment> = { denarii: 'denarii', gold: 'denarii', fides: 'fides' };

/** Effects name their cast by id, except a favour's reason, which the player reads. */
export function fillEffects(effects: string, cast: EventCast | undefined): string {
  return splitEffect(effects).map(segment => {
    const parts = segment.split(':');
    const readFrom = parts[0] === 'createObligation' ? 3 : parts.length;
    return parts.map((part, i) => fillRoles(part, cast, i < readFrom ? 'id' : 'name')).join(':');
  }).join('|');
}

/** The resource and amount of one segment of an effect string. */
function amountOf(pkg: EventPackage, segment: string): [string, number] | undefined {
  if (isCityEvent(pkg)) {
    const match = segment.match(CITY_EVENT_TOKEN);
    return match ? [match[1], parseInt(match[2], 10)] : undefined;
  }
  const { form, name, args } = tokenizeSegment(segment);
  return form === 'delta' ? [name, parseInt(args[0], 10)] : undefined;
}

const segmentsOf = (pkg: EventPackage, effects: string | undefined) =>
  (isCityEvent(pkg) ? splitCityEffect : splitEffect)(effects ?? '');

function paidBy(pkg: EventPackage, outcome: Outcome | undefined): Payment {
  const paid = nothing();
  for (const segment of segmentsOf(pkg, outcome?.effects)) {
    const [name, amount] = amountOf(pkg, segment) ?? ['', 0];
    if (PAID_AS[name] && amount < 0) paid[PAID_AS[name]] -= amount;
  }
  return paid;
}

/** A card with one choice asks for nothing: what it takes is what happened. */
export function impliedPayment(pkg: EventPackage, card: PackageCard, choice: PackageChoice): Payment {
  if (card.choices.length < 2) return nothing();
  const win = paidBy(pkg, choice.success);
  if (!choice.check) return win;
  const loss = paidBy(pkg, choice.failure);
  return { denarii: Math.min(win.denarii, loss.denarii), fides: Math.min(win.fides, loss.fides) };
}

/** An outcome's segments with what was already shown as the cost taken out. */
function beyondCost(pkg: EventPackage, effects: string | undefined, paid: Payment): string[] {
  const left = { ...paid };
  return segmentsOf(pkg, effects).flatMap(segment => {
    const [name, amount] = amountOf(pkg, segment) ?? ['', 0];
    const key = PAID_AS[name];
    if (!key || amount >= 0 || !left[key]) return [segment];
    const covered = Math.min(left[key], -amount);
    left[key] -= covered;
    const rest = amount + covered;
    if (!rest) return [];
    return [isCityEvent(pkg) ? `${name}:${rest}` : `${name}${rest}`];
  });
}

const CITY_LABELS: Record<string, (city: string) => string> = {
  rel: city => `relations with ${city}`,
  corruption: () => 'Corruption',
  gold: () => MONEY.title,
  infra: city => `Infrastructure in ${city}`,
  localSupport: city => `Local Support in ${city}`,
  lifetimeDignitas: () => 'Dignitas',
  fides: () => 'Fides',
  imperium: () => 'Imperium',
};

function cityLines(segments: string[], state: GameState): EffectLine[] {
  const city = getCityDefinition(state.activeCityEvent?.cityId ?? '')?.name ?? 'the city';
  return segments.flatMap(segment => {
    const match = segment.match(CITY_EVENT_TOKEN);
    if (!match) return [];
    const amount = parseInt(match[2], 10);
    return [{
      text: `${amount > 0 ? '+' : ''}${amount} ${CITY_LABELS[match[1]](city)}`,
      tone: toneOf(amount, match[1] === 'corruption'),
    }];
  });
}

/** Flags that some package waits for: setting one can bring a later event. */
let awaited: Set<string> | undefined;
function setsAwaitedFlag(effects: string | undefined): boolean {
  awaited ??= new Set((require('../data/packages').EVENT_PACKAGES as EventPackage[]).flatMap(p => p.conditions)
    .flatMap(c => (c.type === 'flag' && c.equals ? [c.key] : [])));
  return splitEffect(effects ?? '').some(segment => {
    const [name, key, value] = segment.split(':');
    return name === 'setFlag' && value !== 'false' && awaited!.has(key);
  });
}

/** A hint that more may come, never what. */
export function followUpLines(outcome: Outcome, shown: EffectLine[]): EffectLine[] {
  if (shown.some(l => l.text === FOLLOW_UP_HINT)) return [];
  return outcome.followUp || setsAwaitedFlag(outcome.effects) ? [{ text: FOLLOW_UP_HINT, tone: 'neutral' }] : [];
}

/** The number on the card's meter moving. */
export function meterLines(pkg: EventPackage, outcome: Outcome): EffectLine[] {
  return (outcome.changes ?? []).flatMap(change => {
    const meter = pkg.cards.find(c => c.meter?.state === change.name)?.meter;
    if (!meter || !('add' in change) || !change.add) return [];
    return [{ text: `${meter.label} ${change.add > 0 ? '+' : ''}${change.add}`, tone: 'neutral' as const }];
  });
}

const seasons = (n: number) => `${n} season${n === 1 ? '' : 's'}`;

/** Leading back to the file from the hearing puts it off (packageStep). */
export function adjournmentLines(pkg: EventPackage, cardId: string, outcome: Outcome): EffectLine[] {
  const file = pkg.caseFile;
  if (!file || cardId !== file.hearing || outcome.next !== file.card) return [];
  return [{ text: `The hearing is put off ${seasons(file.adjournment ?? 1)}`, tone: 'neutral' }];
}

/** What the code does with a choice of data/codeEvents, mirroring
 *  secretEngine.resolveSecretDemand and resolveClaudiusDefiance. */
export function codeLines(pkgId: string, choiceId: string, state: GameState): EffectLine[] {
  const demandEvent = pkgId === 'evt-secret-demand-leverage' || pkgId === 'evt-secret-demand-extortion';
  const claudius = pkgId === 'evt-claud-01';
  if (!demandEvent && !claudius) return [];
  const bad = (text: string): EffectLine => ({ text, tone: 'bad' });
  const good = (text: string): EffectLine => ({ text, tone: 'good' });
  const neutral = (text: string): EffectLine => ({ text, tone: 'neutral' });
  const onTrial = (state.trials ?? []).some(t => t.status !== 'resolved');
  const nothingLeft = [neutral('The matter is closed: nothing changes')];

  if (claudius && choiceId === 'wait') {
    return [neutral(`You buy ${seasons(BALANCE.secrets.claudius.patienceSeasons)} of silence`), bad('He will not wait for ever')];
  }
  if (claudius && choiceId === 'defy') return [bad('He lays a charge against your house')];
  if (claudius && choiceId === 'so-be-it') {
    const held = state.secrets?.find(s => s.id === CLAUDIUS_ARC_SECRET_ID && s.status === 'held');
    if (held?.subject.kind !== 'family') return nothingLeft;
    // With the courts busy the engine exposes the secret and files no trial.
    return [bad(onTrial ? 'The charge is made public, but no trial follows' : 'You must answer the charge in court')];
  }

  const demand = state.pendingSecretDemand;
  const secret = (state.secrets ?? []).find(s => s.id === demand?.secretId);
  const leader = state.clans.flatMap(c => c.leaders).find(l => l.id === demand?.leaderId);
  if (!demand || !secret || !leader || (choiceId !== 'comply' && choiceId !== 'defy')) return [];

  if (choiceId === 'comply') {
    const after = neutral((secret.useCount ?? 0) + 1 >= BALANCE.secrets.npcAi.leverageReuseLimit
      ? `${leader.name} can use the secret no more`
      : `${leader.name} keeps the secret and may ask again`);
    if (demand.kind === 'leverage_bill' && demand.billId) {
      const delta = computeLeverageBillSupportDelta(leader.votes, demand.direction ?? 'for');
      const bill = state.bills.find(b => b.id === demand.billId)?.name ?? 'the bill';
      return [bad(`${bill}: ${delta > 0 ? '+' : ''}${delta} Senate support, as he demands`), after];
    }
    if (demand.kind === 'leverage_election' && state.campaigning) {
      return [good(`${leader.name} pledges their votes to your campaign`), after];
    }
    if (demand.kind === 'extort') {
      const drain = reduceHouseLoss(state.house, computeExtortionDrain(secret));
      return [bad(`You pay ${leader.name} ${drain} ${MONEY.many} every season from now on`)];
    }
    return [neutral('The moment has passed: nothing changes')];
  }

  if (SECRET_CLASS_BY_TYPE[secret.type] === 'social') {
    return [
      bad('The scandal breaks'),
      bad(`${BALANCE.secrets.npcAi.socialExposureDignitas} Dignitas`),
      bad(`${BALANCE.secrets.npcAi.socialExposureRelationship} regard with ${leader.name}`),
    ];
  }
  const accused = secret.subject.kind === 'family'
    ? state.family.find(c => c.id === (secret.subject as { characterId: string }).characterId) : undefined;
  return [bad(!onTrial && accused
    ? `${accused.name} is charged and must stand trial`
    : 'The evidence is loose in Rome and may be used later')];
}

/** The house's side on Messana can no longer be set (effectRegistry ignores it). */
function messanaSettled(state: GameState): boolean {
  const raised = state.bills.find(b => b.id.startsWith(MAMERTINE_QUESTION_ID));
  return raised ? sideFixed(state, raised.id) : failedThisYear(state, MAMERTINE_QUESTION_NAME);
}

function outcomeLines(
  pkg: EventPackage, card: PackageCard, choice: PackageChoice, outcome: Outcome, paid: Payment,
  state: GameState, cast?: EventCast,
): EffectLine[] {
  const rest = beyondCost(pkg, outcome.effects, paid);
  const live = messanaSettled(state) ? rest.filter(s => !s.startsWith('raiseMamertineQuestion:')) : rest;
  const effects = isCityEvent(pkg) ? live : live.map(segment => {
    const amount = amountOf(pkg, segment);
    // The shrine softens what an omen or a death takes.
    return amount?.[0] === 'misfortuneFides' && amount[1] < 0
      ? `misfortuneFides-${reduceMisfortune(state.house, -amount[1])}` : segment;
  });
  const lines = isCityEvent(pkg)
    ? cityLines(effects, state)
    : describeEffectLines(fillEffects(effects.join('|'), cast), state);
  lines.push(
    ...meterLines(pkg, outcome), ...adjournmentLines(pkg, card.id, outcome),
    ...followUpLines(outcome, lines), ...codeLines(pkg.id, choice.id, state),
  );
  if (lines.length) return lines;

  if (outcome.next && outcome.next === pkg.caseFile?.card && card.id !== outcome.next) {
    return [{ text: 'You take the case', tone: 'neutral' }];
  }
  if (outcome.next) return [{ text: 'The matter goes on', tone: 'neutral' }];
  // A lone "Continue" needs no account of itself.
  if (card.choices.length < 2 && !choice.check) return [];
  return [{ text: paid.denarii || paid.fides ? 'Nothing else changes' : 'Nothing changes', tone: 'neutral' }];
}

export function choiceLines(
  pkg: EventPackage, card: PackageCard, choice: PackageChoice, state: GameState, cast?: EventCast,
): { success: EffectLine[]; failure?: EffectLine[] } {
  const paid = impliedPayment(pkg, card, choice);
  const lines = (outcome: Outcome) => outcomeLines(pkg, card, choice, outcome, paid, state, cast);
  const success = lines(choice.success);
  if (choice.lead) success.push({ text: 'Takes a block of your day', tone: 'neutral' });
  return { success, failure: choice.check ? lines(choice.failure ?? {}) : undefined };
}

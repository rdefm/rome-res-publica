// What taking a choice on a package card does to the game. The store and the
// event tool's play-through both go through this, so they cannot disagree.
// Pure, like the card runner.

import type { GameState } from '../state/gameStore';
import type { EventPackage } from '../models/eventPackage';
import type { EventInstance } from '../models/event';
import type { Client } from '../models/client';
import { deriveRng } from '../utils/seededRng';
import type { RngFn } from '../utils/seededRng';
import { resolveChoice, runContext } from './cardRunner';
import { staffGone } from './castEngine';
import { caseStateOf } from './caseState';
import type { CardResult } from './cardRunner';
import { applyEffectString } from './resourceEngine';
import type { EffectPatch } from './effectRegistry';
import type { CityState } from '../models/city';
import { describeEffectLines, toneOf } from './actionImpactText';
import type { EffectLine } from './actionImpactText';
import { adjournmentLines, codeLines, followUpLines, meterLines } from './cardImpact';
import { resolveCityEventEffect } from './cityEngine';
import { tokenizeSegment, splitEffect } from './effectTokens';
import { getCityDefinition } from '../data/cityDefinitions';
import { MONEY } from '../data/terms';
import { fillEventText } from '../utils/eventText';

export interface PackageStep {
  result: CardResult;
  /** Effects, the card now showing, the queue and the follow-up schedule. */
  patch: Partial<GameState>;
  addClient?: Client;
  removeClient?: string;
}

/** The result of a choice, without applying it. The check's roll comes from
 *  what is being decided and nothing else, so a reload, or doing something else
 *  first, cannot reroll it, and it can be told to the player beforehand. */
export function outcomeOf(
  pkg: EventPackage, instance: EventInstance, choiceId: string, state: GameState,
): CardResult | null {
  const cardId = instance.cardId ?? pkg.start;
  return resolveChoice(pkg, cardId, choiceId, state,
    deriveRng(state.rngSeed, instance.firedAtTurn, `action:check:${pkg.id}:${cardId}:${choiceId}`),
    instance.cast, caseStateOf(pkg, instance, state.rngSeed), runContext(pkg, instance, state.family));
}

/** Null when the choice is locked or does not exist. `effectRng` is asked for
 *  only when the choice has effects. */
export function stepPackage(
  pkg: EventPackage,
  instance: EventInstance,
  choiceId: string,
  state: GameState,
  effectRng: () => RngFn,
  previewClientName?: string,
): PackageStep | null {
  const cardId = instance.cardId ?? pkg.start;
  const result = outcomeOf(pkg, instance, choiceId, state);
  if (!result) return null;
  const carried = pkg.state ? { caseState: result.caseState } : {};

  const { _addClient, _removeClient, ...effects } = result.effects
    ? applyEffectString(result.effects, state, {
        rng: effectRng(), previewClientName, instance,
        actorId: runContext(pkg, instance, state.family).rollerId,
        reason: fillEventText(result.title, state),
      })
    : {} as EffectPatch;
  // A nextEvent: patch already holds the whole queue. None goes on with staff
  // this choice has sent away.
  const after = { ...state, ...effects };
  const queue = (effects.pendingEvents ?? state.pendingEvents).filter(e => !staffGone(e.cast, after));
  const later = result.followUp;

  // A choice leading to the case file puts the case away for the player to
  // work on, in place of showing the next card.
  const files = pkg.caseFile !== undefined && result.nextCardId === pkg.caseFile.card
    && cardId !== pkg.caseFile.card;
  const showNext = result.nextCardId !== undefined && !files;

  // Leading back to it from the hearing is an adjournment: less time, and what
  // was found is still in the file.
  const fromHearing = cardId === pkg.caseFile?.hearing;
  const seasons = fromHearing ? pkg.caseFile!.adjournment ?? 1 : pkg.caseFile?.seasons ?? 0;

  return {
    result,
    addClient: _addClient,
    removeClient: _removeClient,
    patch: {
      ...effects,
      ...(files ? { cases: [...(state.cases ?? []), {
        defId: pkg.id,
        firedAtTurn: instance.firedAtTurn,
        hearingTurn: state.turnNumber + seasons,
        cast: instance.cast,
        ...carried,
        reports: instance.caseReports ?? [],
        targetCharacterId: instance.targetCharacterId,
      }] } : {}),
      activeEvent: showNext ? { ...instance, ...carried, cardId: result.nextCardId } : queue[0] ?? null,
      pendingEvents: showNext ? queue : queue.slice(1),
      scheduledFollowUps: later
        ? [...state.scheduledFollowUps, {
            defId: pkg.id,
            cardId: later.card,
            fallbackCardId: later.fallback,
            dueTurn: state.turnNumber + later.after,
            cast: instance.cast,
            ...carried,
            targetCharacterId: instance.targetCharacterId,
          }]
        : state.scheduledFollowUps,
    },
  };
}

// ─── What changed ────────────────────────────────────────────────────────────

/** Resources the result screen lists as before → after. */
const TOTALS = [
  ['fides', 'Fides'], ['denarii', MONEY.title], ['lifetimeDignitas', 'Dignitas'], ['imperium', 'Imperium'],
] as const;
/** Effect tokens those totals already account for. */
const TOTALLED = new Set(['fides', 'misfortuneFides', 'denarii', 'gold', 'lifetimeDignitas', 'imperium']);

function totalLines(state: GameState, patch: Partial<GameState>): EffectLine[] {
  return TOTALS.flatMap(([key, label]) => {
    const after = patch[key];
    if (after === undefined || after === state[key]) return [];
    return [{ text: `${label} ${state[key]} → ${after}`, tone: toneOf(after - state[key]) }];
  });
}

/** What a choice is about to change, for the result screen. Nothing is applied:
 *  the effects run on the side. */
export function changesOf(
  pkg: EventPackage, instance: EventInstance, choiceId: string, state: GameState,
  previewClientName?: string,
): EffectLine[] {
  const result = outcomeOf(pkg, instance, choiceId, state);
  const cardId = instance.cardId ?? pkg.start;
  const choice = pkg.cards.find(c => c.id === cardId)?.choices.find(c => c.id === choiceId);
  if (!result || !choice) return [];
  const { _addClient, _removeClient, ...patch } = result.effects
    ? applyEffectString(result.effects, state, {
        // Only rolls nothing here shows, such as a new client's id.
        rng: deriveRng(state.rngSeed, state.turnNumber, `action:preview:${pkg.id}`), previewClientName, instance,
        actorId: runContext(pkg, instance, state.family).rollerId,
      })
    : {} as EffectPatch;

  const rest = splitEffect(result.effects).filter(segment => {
    const { name } = tokenizeSegment(segment);
    return !TOTALLED.has(name) && !(name === 'addClient' && _addClient);
  });
  const outcome = result.succeeded ? choice.success : choice.failure ?? {};
  const lines = [...totalLines(state, patch), ...describeEffectLines(rest.join('|'), state)];
  if (_addClient) lines.push({ text: `New client: ${_addClient.name}`, tone: 'good' });
  lines.push(
    ...meterLines(pkg, outcome), ...adjournmentLines(pkg, cardId, outcome),
    ...followUpLines(outcome, lines), ...codeLines(pkg.id, choiceId, state),
  );
  return lines;
}

// ─── City events ─────────────────────────────────────────────────────────────

/** The governor or ambassador a city event falls to. */
export const cityRollerId = (pkg: EventPackage, city: CityState) =>
  (pkg.trigger === 'governor' ? city.playerGovernor : city.playerAmbassador)?.characterId;

export interface CityStep {
  result: CardResult;
  patch: Partial<GameState>;
  changes: EffectLine[];
}

/** A choice on the active city event, without applying it. The store and the
 *  result screen both go through this. Null when the choice is locked. */
export function stepCity(pkg: EventPackage, choiceId: string, state: GameState): CityStep | null {
  const active = state.activeCityEvent;
  const city = state.cities.find(c => c.id === active?.cityId);
  const choice = pkg.cards[0].choices.find(c => c.id === choiceId);
  if (!city || !choice) return null;
  const rollerId = cityRollerId(pkg, city);
  const result = resolveChoice(pkg, undefined, choiceId, state,
    deriveRng(state.rngSeed, state.turnNumber, `action:check:${pkg.id}:${city.id}:${choiceId}`),
    undefined, undefined, { rollerId });
  if (!result) return null;

  // The effects as paid: the cost tokens resolveChoice writes use the plain
  // grammar, so the amounts are read off the choice itself.
  const { denarii: costDenarii = 0, fides: costFides = 0, imperium: costImperium = 0 } = choice.cost ?? {};
  const outcome = result.succeeded ? choice.success : choice.failure;
  const { cityPatch, corruptionDelta, resourcePatch } = resolveCityEventEffect(outcome?.effects ?? '', city);
  const roller = state.family.find(c => c.id === rollerId);
  const corruption = roller && corruptionDelta
    ? Math.max(0, Math.min(100, roller.corruptionScore + corruptionDelta)) : undefined;

  const patch: Partial<GameState> = {
    fides: Math.max(0, state.fides - costFides + (resourcePatch.fides ?? 0)),
    denarii: Math.max(0, state.denarii - costDenarii + (resourcePatch.denarii ?? 0)),
    imperium: state.imperium - costImperium + (resourcePatch.imperium ?? 0),
    lifetimeDignitas: state.lifetimeDignitas + (resourcePatch.lifetimeDignitas ?? 0),
    family: corruption === undefined ? state.family
      : state.family.map(c => (c.id === rollerId ? { ...c, corruptionScore: corruption } : c)),
    cities: state.cities.map(c => (c.id === city.id ? { ...c, ...cityPatch } : c)),
  };

  const cityName = getCityDefinition(city.id)?.name ?? 'the city';
  const changes = totalLines(state, patch);
  const stats = [
    ['relationshipScore', `Relations with ${cityName}`],
    ['localSupport', `Local Support in ${cityName}`],
    ['infrastructureRating', `Infrastructure in ${cityName}`],
  ] as const;
  for (const [key, label] of stats) {
    const after = cityPatch[key];
    if (after === undefined || after === city[key]) continue;
    changes.push({ text: `${label} ${city[key]} → ${after}`, tone: toneOf(after - city[key]) });
  }
  if (corruption !== undefined && corruption !== roller!.corruptionScore) {
    changes.push({
      text: `${roller!.name}: Corruption ${roller!.corruptionScore} → ${corruption}`,
      tone: toneOf(corruption - roller!.corruptionScore, true),
    });
  }
  return { result, patch, changes };
}

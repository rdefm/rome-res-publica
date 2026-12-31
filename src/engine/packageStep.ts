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
import { caseStateOf } from './caseState';
import type { CardResult } from './cardRunner';
import { applyEffectString } from './resourceEngine';
import type { EffectPatch } from './effectRegistry';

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
      })
    : {} as EffectPatch;
  // A nextEvent: patch already holds the whole queue.
  const queue = effects.pendingEvents ?? state.pendingEvents;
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

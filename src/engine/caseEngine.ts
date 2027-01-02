// ─── Law cases (v2 ticket 22) ────────────────────────────────────────────────
// A case taken is kept open between seasons. Its file is a package card: each
// lead on it spends a block of the pater's day, and its other choices end the
// case. Pure, like the card runner.

import type { GameState } from '../state/gameStore';
import type { EventPackage } from '../models/eventPackage';
import type { EventCast, EventInstance, OpenCase } from '../models/event';
import { staffGone } from './castEngine';
import { freeCaseBlocks } from './dayEngine';
import { getEventPackage } from './eventEngine';
import { stepPackage } from './packageStep';
import type { PackageStep } from './packageStep';
import type { RngFn } from '../utils/seededRng';

/** Whether the client a case is for has stopped being one. */
export function caseLapsed(state: GameState, pkg: EventPackage, cast?: EventCast): boolean {
  const client = pkg.caseFile?.client;
  return staffGone(cast, state)
    || (!!client && !state.clients.some(c => c.name === client.name && c.type === client.type));
}

/** A card of an open case, as the card runner reads it. */
export function caseInstance(pkg: EventPackage, open: OpenCase, cardId = pkg.caseFile!.card): EventInstance {
  const client = pkg.caseFile!.client;
  return {
    defId: open.defId,
    cardId,
    cast: open.cast,
    caseState: open.caseState,
    caseReports: open.reports,
    firedAtTurn: open.firedAtTurn,
    targetCharacterId: open.targetCharacterId,
    // removeClient: goes to this client rather than the oldest of the type.
    clientName: client?.name,
    clientType: client?.type,
  };
}

export interface CaseTime {
  /** Leads that can still be followed this season. */
  now: number;
  /** Counting the seasons to come, if nothing else takes those blocks. */
  total: number;
  /** Season ends before the hearing. */
  seasons: number;
}

export function caseTimeLeft(state: GameState, open: OpenCase): CaseTime {
  const blocks = getEventPackage(open.defId)!.caseFile!.blocks;
  const seasons = Math.max(0, open.hearingTurn - state.turnNumber);
  const now = freeCaseBlocks(state, blocks).length;
  return { now, total: now + blocks.length * Math.max(0, seasons - 1), seasons };
}

/** Takes a lead or a way out on a case file. Null when the case is not open, the
 *  choice is locked, or a card is still waiting to be answered. */
export function stepCase(
  pkg: EventPackage, choiceId: string, state: GameState, effectRng: () => RngFn,
): PackageStep | null {
  const open = state.cases.find(c => c.defId === pkg.id);
  const file = pkg.caseFile;
  if (!open || !file || state.activeEvent || caseLapsed(state, pkg, open.cast)) return null;
  const choice = pkg.cards.find(c => c.id === file.card)?.choices.find(c => c.id === choiceId);
  if (!choice) return null;
  const step = stepPackage(pkg, caseInstance(pkg, open), choiceId, state, effectRng);
  if (!step) return null;

  if (!choice.lead) {
    return { ...step, patch: { ...step.patch, cases: state.cases.filter(c => c !== open) } };
  }
  // An empty block goes first, then the latest in the day.
  const free = freeCaseBlocks(state, file.blocks);
  const block = free.find(b => !state.seasonPlan?.[b]) ?? free[free.length - 1];
  const worked: OpenCase = {
    ...open,
    caseState: step.result.caseState,
    reports: [...open.reports, step.result.nextCardId!],
  };
  return {
    ...step,
    patch: {
      ...step.patch,
      cases: state.cases.map(c => (c === open ? worked : c)),
      caseWork: [...state.caseWork, { block, defId: pkg.id, lead: choice.label }],
    },
  };
}

/** At a season's end: the cases still open, the hearings that have arrived, and
 *  what the player is told of cases that lapsed. */
export function closeCaseSeason(
  state: GameState,
): { waiting: OpenCase[]; hearings: EventInstance[]; notices: string[] } {
  const waiting: OpenCase[] = [];
  const hearings: EventInstance[] = [];
  const notices: string[] = [];
  for (const open of state.cases ?? []) {
    const pkg = getEventPackage(open.defId);
    if (!pkg?.caseFile) continue;
    if (caseLapsed(state, pkg, open.cast)) {
      notices.push(staffGone(open.cast, state)
        ? 'One it turned on has left your household, so the case is dropped.'
        : `${pkg.caseFile.client!.name} is no longer your client, so the case is no longer yours.`);
    } else if (state.turnNumber >= open.hearingTurn) {
      hearings.push(caseInstance(pkg, open, pkg.caseFile.hearing));
    } else {
      waiting.push(open);
    }
  }
  return { waiting, hearings, notices };
}

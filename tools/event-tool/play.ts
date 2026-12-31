// Playing an event through from a chosen starting state and seed. Everything
// that decides something is the game's own code; this only holds the state
// between cards and moves time on to a follow-up.

import { fillCast, dueFollowUps, fillRoles } from '../../src/engine/castEngine';
import { stepPackage } from '../../src/engine/packageStep';
import { caseInstance, stepCase } from '../../src/engine/caseEngine';
import { caseStateOf } from '../../src/engine/caseState';
import { resolveChoice, runContext } from '../../src/engine/cardRunner';
import { isCityEvent } from '../../src/engine/cityEventTokens';
import { resolveCityEventEffect } from '../../src/engine/cityEngine';
import type { CityState } from '../../src/models/city';
import { deriveRng } from '../../src/utils/seededRng';
import type { GameState } from '../../src/state/gameStore';
import type { EventPackage } from '../../src/models/eventPackage';
import type { EventInstance } from '../../src/models/event';
import { sampleState } from './sample';
import type { SampleOptions } from './sample';

export interface Play {
  state: GameState;
  /** The card showing; absent once the event has ended or is waiting. */
  instance?: EventInstance;
  /** What happened, oldest first. */
  log: string[];
  /** Times each effect stream has been drawn from, as the game counts them. */
  draws: Record<string, number>;
}

const stateLines = (caseState: EventInstance['caseState'], before: EventInstance['caseState'] = {}) =>
  Object.entries(caseState ?? {}).filter(([k, v]) => before[k] !== v).map(([k, v]) => `${k} is ${v}`);

/** A string is why it cannot be played. */
export function startPlay(pkg: EventPackage, options: SampleOptions, seed: number): Play | string {
  const state = { ...sampleState(options), rngSeed: seed };
  const cast = pkg.cast
    ? fillCast(pkg.cast, state, deriveRng(seed, state.turnNumber, 'events'))
    : undefined;
  if (cast === null) return 'There is no one in this starting state to fill the cast.';
  const arriving: EventInstance = {
    defId: pkg.id, cardId: pkg.start, cast, firedAtTurn: state.turnNumber,
    targetCharacterId: state.family.find(c => c.isPlayer)!.id,
  };
  const instance = pkg.state ? { ...arriving, caseState: caseStateOf(pkg, arriving, seed) } : arriving;
  const names = Object.entries(cast ?? {}).map(([role, m]) => `{${role}} is ${m.name}`);
  return { state, instance, log: [...names, ...stateLines(instance.caseState)], draws: {} };
}

/** Whether the card showing is the file of an open case. */
export function atFile(pkg: EventPackage, play: Play): boolean {
  return !!play.state.cases.length && play.instance?.cardId === pkg.caseFile?.card;
}

/** Brings the open case to its hearing. */
export function awaitHearing(pkg: EventPackage, play: Play): Play {
  const open = play.state.cases[0];
  if (!open) return play;
  return {
    ...play,
    draws: {},
    state: { ...play.state, turnNumber: open.hearingTurn, cases: [] },
    instance: caseInstance(pkg, open, pkg.caseFile!.hearing),
    log: [...play.log, `Season ${open.hearingTurn}: the hearing arrives.`],
  };
}

/** A city event ends on its one card. There is no city here, so only what its
 *  effects do to the house is kept; the paterfamilias stands for the post. */
function chooseCity(pkg: EventPackage, play: Play, choiceId: string): Play {
  const { state, instance } = play;
  const result = resolveChoice(
    pkg, pkg.start, choiceId, state, deriveRng(state.rngSeed, state.turnNumber, `action:cityEvent:${pkg.id}:0`),
    undefined, undefined, runContext(pkg, instance!, state.family),
  );
  if (!result) return play;
  const choice = pkg.cards[0].choices.find(c => c.id === choiceId)!;
  const effects = (result.succeeded ? choice.success : choice.failure)?.effects ?? '';
  const nowhere = { relationshipScore: 50, localSupport: 50, infrastructureRating: 50 } as CityState;
  const { resourcePatch } = resolveCityEventEffect(effects, nowhere);
  const after = (key: 'denarii' | 'fides' | 'imperium' | 'lifetimeDignitas') =>
    state[key] - (key === 'lifetimeDignitas' ? 0 : choice.cost?.[key] ?? 0) + (resourcePatch[key] ?? 0);
  const paid = Object.entries(choice.cost ?? {}).map(([what, amount]) => `${amount} ${what}`);
  return {
    ...play,
    instance: undefined,
    state: {
      ...state,
      denarii: Math.max(0, after('denarii')), fides: Math.max(0, after('fides')),
      imperium: after('imperium'), lifetimeDignitas: after('lifetimeDignitas'),
    },
    log: [
      ...play.log,
      `${choice.label}${choice.check ? (result.succeeded ? ': success' : ': failure') : ''}`,
      ...(result.text ? [result.text] : []),
      ...(paid.length ? [`Paid: ${paid.join(', ')}`] : []),
      ...(effects ? [`Effects: ${effects}`] : []),
      'The event ends.',
    ],
  };
}

/** The play after taking a choice; unchanged if it is locked. */
export function choose(pkg: EventPackage, play: Play, choiceId: string): Play {
  if (!play.instance) return play;
  if (isCityEvent(pkg)) return chooseCity(pkg, play, choiceId);
  const draws = { ...play.draws };
  const key = `event:${pkg.id}`;
  const effectRng = () => {
    const draw = draws[key] ?? 0;
    draws[key] = draw + 1;
    return deriveRng(play.state.rngSeed, play.state.turnNumber, `action:${key}:${draw}`);
  };
  const before = { ...play.state, pendingEvents: [] };
  const onFile = atFile(pkg, play);
  const step = onFile
    ? stepCase(pkg, choiceId, { ...before, activeEvent: null }, effectRng)
    : stepPackage(pkg, play.instance, choiceId, before, effectRng);
  if (!step) return play;

  // Nothing but the case moves on time here, so a lead spends no block.
  const { activeEvent, caseWork: _spent, ...patch } = step.patch;
  let clients = before.clients;
  if (step.addClient) clients = [...clients, step.addClient];
  if (step.removeClient) clients = clients.filter(c => c.id !== step.removeClient);

  const card = pkg.cards.find(c => c.id === play.instance!.cardId)!;
  const choice = card.choices.find(c => c.id === choiceId)!;
  const { result } = step;
  // Once the card ends, the store would show the first event called next.
  const called = [...(!result.nextCardId && activeEvent ? [activeEvent] : []), ...(patch.pendingEvents ?? [])];
  const how = choice.check ? (result.succeeded ? ': success' : ': failure') : '';
  const log = [
    ...play.log,
    `${fillRoles(choice.label, play.instance.cast, 'name')}${how}`,
    ...(result.text ? [result.text] : []),
    ...(result.effects ? [`Effects: ${result.effects}`] : []),
    ...(pkg.state ? stateLines(result.caseState, play.instance.caseState) : []),
    ...called.map(e => `Calls the event ${e.defId}`),
    ...(result.followUp ? [`A card follows in ${result.followUp.after} season(s)`] : []),
    ...(result.nextCardId || patch.cases?.length ? [] : ['The event ends.']),
  ];
  const state = { ...before, ...patch, clients, pendingEvents: [] };
  // With no card to show, an open case goes back to its file.
  const open = state.cases[0];
  const showing = result.nextCardId && activeEvent ? activeEvent : undefined;
  return {
    state,
    instance: showing ?? (open ? caseInstance(pkg, open) : undefined),
    log,
    draws,
  };
}

/** Moves to the season the next follow-up is due and shows it. Nothing else a
 *  season does is run. */
export function awaitFollowUp(play: Play): Play {
  const waiting = play.state.scheduledFollowUps;
  if (play.instance || !waiting.length) return play;
  const turnNumber = Math.min(...waiting.map(f => f.dueTurn));
  const seasonIndex = (play.state.seasonIndex + turnNumber - play.state.turnNumber) % 4;
  const state: GameState = { ...play.state, turnNumber, seasonIndex: seasonIndex as GameState['seasonIndex'] };
  // Cards due together are shown one after the other.
  const next = waiting.find(f => f.dueTurn === turnNumber)!;
  const [instance] = dueFollowUps({ ...state, scheduledFollowUps: [next] }).due;
  const still = waiting.filter(f => f !== next);
  return {
    ...play,
    // A new season starts the effect streams again, as in the game.
    draws: {},
    state: { ...state, scheduledFollowUps: still },
    instance,
    log: [...play.log, instance
      ? `Season ${turnNumber}: the follow-up arrives.`
      : `Season ${turnNumber}: the follow-up is dropped, as someone in the cast has gone.`],
  };
}

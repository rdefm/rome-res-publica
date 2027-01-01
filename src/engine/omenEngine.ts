// ─── Omens ───────────────────────────────────────────────────────────────────
// A sign before a big decision, good or ill. It never changes the odds of what
// follows: it works on people, through the Pious and the Impious who would know
// of it. Any decision can use this: give it a key of its own and say who the
// omen touches. Naming an ill omen to put off a count is a different thing
// (campaignMovesEngine.nameOmen). Pure.

import type { GameState } from '../state/gameStore';
import type { Omen, OmenAnswer, OmenKind, OmenParties, PendingOmen } from '../models/omen';
import { BALANCE } from '../data/balance';
import { OMEN_SIGNS } from '../data/omens';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { deriveRng } from '../utils/seededRng';
import { reduceMisfortune } from './houseEngine';
import { changeLoyalty, changeRegard } from './loyaltyEngine';
import { changeStrain } from './strainEngine';
import { findPerson, traitIds } from './traitEngine';

/** The omen this decision brings this season, if any. The same seed, season and
 *  key always give the same answer. */
export function omenFor(runSeed: number, turnNumber: number, key: string): Omen | null {
  const rng = deriveRng(runSeed, turnNumber, `omen:${key}`);
  if (rng() >= BALANCE.omens.chance) return null;
  const kind: OmenKind = rng() < BALANCE.omens.illShare ? 'ill' : 'good';
  const signs = OMEN_SIGNS[kind];
  return { key, kind, text: signs[Math.floor(rng() * signs.length)] };
}

/** A candidacy is public: the house's grown members and every clan leader hear
 *  of its omen. */
export function candidacyParties(state: Pick<GameState, 'family' | 'clans'>, characterId: string): OmenParties {
  return {
    subjects: [characterId],
    deciders: state.family.filter(c => c.isPlayer).map(c => c.id),
    relatives: state.family
      .filter(c => !c.isPlayer && !c.captivity && c.age >= BALANCE.behaviour.adultAge)
      .map(c => c.id),
    leaders: state.clans.flatMap(c => c.leaders).map(l => l.id),
  };
}

// ─── What it does ────────────────────────────────────────────────────────────

/** `received` happens when the omen appears; the rest are the answers to it. */
type OmenStep = 'received' | OmenAnswer;

/** How far a witness's loyalty or regard moves. */
function feeling(traits: string[], kind: OmenKind, step: OmenStep): number {
  const { pious, impious } = BALANCE.omens;
  if (traits.includes('pious')) {
    if (kind === 'ill') return step === 'ignore' ? pious.ignored : 0;
    return step === 'accept' ? pious.good : 0;
  }
  if (traits.includes('impious') && kind === 'ill') {
    if (step === 'ignore') return impious.ignored;
    if (step === 'heed') return impious.heeded;
  }
  return 0;
}

type State = Pick<GameState, 'family' | 'clans' | 'house' | 'turnNumber' | 'omensAnswered'>;

export interface Judgement {
  id: string;
  name: string;
  delta: number;
}

/** The witnesses this step would move, and by how much. */
export function judgements(
  state: Pick<State, 'family' | 'clans'>, kind: OmenKind, parties: OmenParties, step: OmenStep,
): Judgement[] {
  return [...parties.relatives, ...parties.leaders].flatMap(id => {
    const person = findPerson(state, id);
    const delta = person ? feeling(traitIds(person), kind, step) : 0;
    return delta ? [{ id, name: person!.name, delta }] : [];
  });
}

/** The strain this step puts on the Pious among those it touches. */
export function omenStrain(
  state: Pick<State, 'family' | 'clans' | 'house'>, kind: OmenKind, parties: OmenParties, step: OmenStep,
): { id: string; name: string; amount: number }[] {
  if (kind !== 'ill' || (step !== 'received' && step !== 'ignore')) return [];
  const { strain } = BALANCE.omens;
  const amount = reduceMisfortune(state.house, step === 'received' ? strain.received : strain.against);
  const ids = step === 'received' ? parties.subjects : [...new Set([...parties.subjects, ...parties.deciders])];
  return ids.flatMap(id => {
    const person = findPerson(state, id);
    return person && amount && traitIds(person).includes('pious') ? [{ id, name: person.name, amount }] : [];
  });
}

const CAUSES: Record<OmenStep, string> = {
  received: 'An ill omen',
  heed: 'You heeded an ill omen',
  ignore: 'You went against an ill omen',
  accept: 'A good omen',
};

const done = (state: Pick<State, 'omensAnswered'>, key: string, step: OmenStep) =>
  state.omensAnswered.includes(`${key}:${step}`);

/** The key of the omen before this man's candidacy, whichever the office. */
export const candidacyKey = (characterId: string) => `candidacy:${characterId}`;

/** An omen heeded puts him off standing for anything until next season. */
export const candidacyPutOff = (
  state: { omensAnswered?: string[] }, characterId: string,
): boolean => !!state.omensAnswered?.includes(`${candidacyKey(characterId)}:heed`);

/** True once this season's omen for `key` has been gone past, so that the
 *  decision goes ahead without asking again. */
export const omenAnswered = (state: Pick<State, 'omensAnswered'>, key: string): boolean =>
  done(state, key, 'ignore') || done(state, key, 'accept');

/** Applies one step, once a season for each omen. */
function apply(state: State, omen: Omen, parties: OmenParties, step: OmenStep): Partial<GameState> {
  if (done(state, omen.key, step)) return {};
  const turn = state.turnNumber;
  const moved = new Map(judgements(state, omen.kind, parties, step).map(j => [j.id, j.delta]));
  const strained = new Map(omenStrain(state, omen.kind, parties, step).map(s => [s.id, s.amount]));
  const strain = <T extends { id: string; strain?: number }>(person: T): T => (strained.has(person.id)
    ? changeStrain(person, [{ text: CAUSES[step], amount: strained.get(person.id)! }], turn)
    : person);
  return {
    family: state.family.map(c => strain(moved.has(c.id)
      ? changeLoyalty(c, moved.get(c.id)!, CAUSES[step], turn) : c)),
    clans: state.clans.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => strain(moved.has(l.id)
        ? changeRegard(l, moved.get(l.id)!, CAUSES[step], turn) : l)),
    })),
    omensAnswered: [...state.omensAnswered, `${omen.key}:${step}`],
  };
}

export const receiveOmen = (state: State, omen: Omen, parties: OmenParties): Partial<GameState> =>
  apply(state, omen, parties, 'received');

export const answerOmen = (
  state: State, omen: Omen, parties: OmenParties, answer: OmenAnswer,
): Partial<GameState> => apply(state, omen, parties, answer);

// ─── What the player is told ─────────────────────────────────────────────────

export interface OmenChoice {
  answer: OmenAnswer;
  label: string;
  /** What it costs and who will mind. */
  lines: string[];
}

const AUTUMN = 2;

/** The choices before a candidacy that has drawn an omen. */
export function omenChoices(
  state: State & Pick<GameState, 'seasonIndex'>, { omen, action }: PendingOmen,
): OmenChoice[] {
  const parties = candidacyParties(state, action.characterId);
  const name = findPerson(state, action.characterId)?.name ?? 'The candidate';
  const office = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === action.officeId)?.name ?? action.officeId;

  const effects = (answer: OmenAnswer): string[] => {
    const witnesses = judgements(state, omen.kind, parties, answer);
    const names = (better: boolean) =>
      witnesses.filter(j => j.delta > 0 === better).map(j => j.name).join(', ');
    // Loading the dice is not on offer: only people move.
    return [
      ...(names(false) ? [`Will think worse of you: ${names(false)}`] : []),
      ...(names(true) ? [`Will think better of you: ${names(true)}`] : []),
      ...omenStrain(state, omen.kind, parties, answer).map(s => `${s.name} gains ${s.amount} strain`),
      ...(witnesses.length ? [] : ['No one who would know of it minds']),
    ];
  };

  if (omen.kind === 'good') {
    return [{ answer: 'accept', label: 'Go on', lines: [`${name} stands for ${office}.`, ...effects('accept')] }];
  }
  return [
    {
      answer: 'heed',
      label: 'Heed the omen',
      lines: [
        `${name} does not stand for ${office}, or any office, until next season. Nothing is spent.`,
        ...(state.seasonIndex === AUTUMN ? ['The count comes at the end of this season.'] : []),
        ...effects('heed'),
      ],
    },
    {
      answer: 'ignore',
      label: 'Ignore it',
      lines: [`${name} stands for ${office}. The odds are no worse.`, ...effects('ignore')],
    },
  ];
}

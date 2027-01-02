/**
 * campaignMovesEngine.ts — what the house can do for a race before it is
 * counted: canvass a block, speak, call in a favour, bribe, or name an omen.
 * Each move comes with what it changes and what it risks. Pure.
 */

import { adviserOdds, adviserSway } from './adviserEngine';
import { effectiveSkill } from './skillEngine';
import type { GameState } from '../state/gameStore';
import type { OfficeId } from '../models/office';
import type { ClanLeader } from '../models/clan';
import type { AssemblyId, CampaignEffort, ContestId, RaceId, SpeechTarget, VoteBlock, VoteBlockId } from '../models/vote';
import { rngInt, type RngFn } from '../utils/seededRng';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { VOTE_ASSEMBLIES } from '../data/voteBlocks';
import { isAtHome } from './campEngine';
import { openObligation, settleObligation } from './relationshipEngine';
import { outsiderWeight } from './standingEngine';
import { assemblyOf, billOfContest, sideOf } from './assemblyEngine';
import { familyHolds } from './officeTerms';

export const EMPTY_EFFORT: CampaignEffort = {
  blockSway: {}, pledges: [], spoke: false, favoursCalled: [], bribed: [], omen: false, countOwed: false,
};

export const RACE_IDS: RaceId[] = ['magistracy', 'tribune'];

export const raceOf = (officeId: OfficeId): RaceId => (officeId === 'tribune' ? 'tribune' : 'magistracy');

export interface Race {
  race: ContestId;
  /** Absent for a question before an assembly. */
  officeId?: OfficeId;
  characterId: string | null;
  assembly: AssemblyId;
  officeName: string;
}

export type ElectionRace = Race & { race: RaceId; officeId: OfficeId };

/** What the move lists are read from. */
export type CampaignState = Pick<GameState,
  | 'campaigning' | 'campaigningCharacterId' | 'tribuneCandidateId' | 'campaignEfforts' | 'campaignVotes'
  | 'family' | 'clans' | 'obligations' | 'familyRank' | 'denarii' | 'tribuneHolder'
  | 'cities' | 'armies' | 'bills'>;

type RaceState = Pick<GameState, 'campaigning' | 'campaigningCharacterId' | 'tribuneCandidateId'>;

/** A question before an assembly takes moves once the house has picked a side. */
function question(state: CampaignState, contest: ContestId): Race | null {
  const bill = billOfContest(state.bills, contest);
  const assembly = bill && assemblyOf(bill);
  if (!bill || !assembly) return null;
  return {
    race: contest, assembly, officeName: bill.name,
    characterId: state.family.find(c => c.isPlayer)?.id ?? null,
  };
}

/** The race or question a move is made in. */
export function runningContest(state: CampaignState, contest: ContestId): Race | null {
  return contest === 'magistracy' || contest === 'tribune'
    ? runningRace(state, contest) : question(state, contest);
}

export function runningRace(state: RaceState, race: RaceId): ElectionRace | null {
  const officeId = race === 'tribune'
    ? (state.tribuneCandidateId ? 'tribune' as const : null)
    : state.campaigning;
  const office = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === officeId);
  if (!office?.assembly) return null;
  return {
    race,
    officeId: office.id,
    characterId: race === 'tribune' ? state.tribuneCandidateId : state.campaigningCharacterId,
    assembly: office.assembly,
    officeName: office.name,
  };
}

export const runningRaces = (state: RaceState): ElectionRace[] =>
  RACE_IDS.flatMap(race => runningRace(state, race) ?? []);

export const effortOf = (state: Pick<GameState, 'campaignEfforts'>, race: ContestId): CampaignEffort =>
  state.campaignEfforts?.[race] ?? EMPTY_EFFORT;

/** The state with one race's effort changed. */
export function withEffort<S extends Pick<GameState, 'campaignEfforts'>>(
  state: S, race: ContestId, patch: Partial<CampaignEffort>,
): S {
  return { ...state, campaignEfforts: { ...state.campaignEfforts, [race]: { ...effortOf(state, race), ...patch } } };
}

/** A race that is declared, or over, starts from nothing. */
export function clearEffort<S extends Pick<GameState, 'campaignEfforts'>>(state: S, race: ContestId): S {
  const efforts = { ...state.campaignEfforts };
  delete efforts[race];
  return { ...state, campaignEfforts: efforts };
}

/** Sway as this house feels it: a patrician counts for less in the plebs. */
const weighted = (state: Pick<GameState, 'familyRank'>, assembly: AssemblyId, points: number) =>
  Math.round(points * outsiderWeight(state, assembly) * 10) / 10;

function addSway(
  effort: CampaignEffort, blocks: VoteBlockId[], points: number,
): CampaignEffort['blockSway'] {
  const next = { ...effort.blockSway };
  for (const id of blocks) next[id] = (next[id] ?? 0) + points;
  return next;
}

const signed = (points: number) => `${points < 0 ? '−' : '+'}${Math.abs(points)}`;

const leaders = (state: Pick<GameState, 'clans'>): ClanLeader[] =>
  state.clans.flatMap(c => c.leaders).filter(l => !l.proscribed);

// ─── Pledges ─────────────────────────────────────────────────────────────────
// A magistracy's pledges are campaignVotes (events and secrets write it too);
// the Tribune race keeps its own.

export function pledgedIds(
  state: Pick<GameState, 'campaignVotes' | 'campaignEfforts'>, race: RaceId,
): string[] {
  return race === 'tribune'
    ? effortOf(state, race).pledges
    : Object.keys(state.campaignVotes).filter(id => state.campaignVotes[id] === 'for');
}

export function addPledge(state: GameState, race: RaceId, leaderId: string): GameState {
  return race === 'tribune'
    ? withEffort(state, race, { pledges: [...effortOf(state, race).pledges, leaderId] })
    : { ...state, campaignVotes: { ...state.campaignVotes, [leaderId]: 'for' } };
}

// ─── Canvassing ──────────────────────────────────────────────────────────────

export interface CanvassTarget {
  race: ElectionRace;
  block: VoteBlock;
  /** The least and most sway the work can bring. */
  min: number;
  max: number;
  /** What is added to the roll, as this house feels it. */
  factors: { label: string; bonus: number }[];
}

export const canvassTargetId = (race: RaceId, blockId: VoteBlockId) => `${race}:${blockId}`;

/** What the pater, who does the canvassing, adds to the roll. */
function canvassFactors(state: Pick<GameState, 'family'>) {
  const pater = state.family.find(c => c.isPlayer);
  const rhetoric = effectiveSkill(pater, 'rhetoric');
  const { above, per } = BALANCE.canvassing.canvass.rhetoric;
  const own = Math.floor(Math.max(0, rhetoric - above) / per);
  return [...(own ? [{ label: `Rhetoric ${rhetoric}`, bonus: own }] : []), ...adviserSway(pater)];
}

const added = (factors: { bonus: number }[]) => factors.reduce((sum, f) => sum + f.bonus, 0);

export function canvassTargets(state: CampaignState): CanvassTarget[] {
  const factors = canvassFactors(state);
  const { min, max } = BALANCE.canvassing.canvass;
  return runningRaces(state).flatMap(race => VOTE_ASSEMBLIES[race.assembly].blocks.map(block => ({
    race, block,
    factors: factors.map(f => ({ ...f, bonus: weighted(state, race.assembly, f.bonus) })),
    min: weighted(state, race.assembly, min + added(factors)),
    max: weighted(state, race.assembly, max + added(factors)),
  })));
}

/** A midday's work among one block. */
export function canvass(state: GameState, targetId: string, rng: RngFn): { state: GameState; outcome: string } {
  const target = canvassTargets(state).find(t => canvassTargetId(t.race.race, t.block.id) === targetId);
  if (!target) return { state, outcome: 'There was no one to canvass.' };
  const { race, block } = target;
  const { min, max } = BALANCE.canvassing.canvass;
  const gain = weighted(state, race.assembly, rngInt(rng, min, max) + added(canvassFactors(state)));
  return {
    state: withEffort(state, race.race, { blockSway: addSway(effortOf(state, race.race), [block.id], gain) }),
    outcome: `Sway with the ${block.name.toLowerCase()} ${signed(gain)} (${race.officeName}).`,
  };
}

/** Why a question takes no move yet. */
function noSide(state: CampaignState, contest: ContestId): string | undefined {
  const bill = billOfContest(state.bills, contest);
  return bill && !sideOf(bill) ? 'Choose yes or no first.' : undefined;
}

// ─── Speaking ────────────────────────────────────────────────────────────────

export interface MoveOption {
  id: string;
  label: string;
  changes: string;
  risks: string;
  /** Why it cannot be done; absent when it can. */
  locked?: string;
}

export interface SpeechOption extends MoveOption {
  id: SpeechTarget;
  /** Chance of carrying the crowd, in percent. */
  odds: number;
  factors: { label: string; bonus: number }[];
}

/** One speech a race, to a single block or, harder, to everyone. */
export function speechOptions(state: CampaignState, raceId: ContestId): SpeechOption[] {
  const race = runningContest(state, raceId);
  const speaker = race && state.family.find(c => c.id === race.characterId);
  if (!race || !speaker) return [];
  const cfg = BALANCE.canvassing.speech;
  const effort = effortOf(state, raceId);
  const locked = noSide(state, raceId) ?? (effort.spoke ? 'The speech has been made.'
    : !isAtHome(state, speaker) ? `${speaker.name} is away from Rome.`
    : undefined);

  // A leader who thinks well of the house speaks up for its candidate.
  const friends = leaders(state)
    .filter(l => l.relationship >= cfg.friendRegard)
    .sort((a, b) => b.relationship - a.relationship)
    .slice(0, cfg.maxFriends);
  const factors = [
    { label: `Rhetoric ${effectiveSkill(speaker, 'rhetoric')}`, bonus: effectiveSkill(speaker, 'rhetoric') * cfg.oddsPerRhetoric },
    ...friends.map(f => ({ label: `${f.name} speaks for you`, bonus: cfg.oddsPerFriend })),
    ...adviserOdds(speaker),
  ];
  const bonus = factors.reduce((sum, f) => sum + f.bonus, 0);
  const option = (id: SpeechTarget, label: string, base: number, gain: number): SpeechOption => ({
    id, label, factors, locked,
    odds: Math.min(cfg.maxOdds, Math.max(cfg.minOdds, base + bonus)),
    changes: `Sway ${signed(weighted(state, race.assembly, gain))} with ${id === 'all' ? 'every block' : 'this block'}`,
    risks: `If it falls flat, ${signed(weighted(state, race.assembly, -cfg.failSway))} there`,
  });

  return [
    ...VOTE_ASSEMBLIES[race.assembly].blocks.map(b => option(b.id, b.name, cfg.blockBase, cfg.blockSway)),
    option('all', 'Everyone', cfg.allBase, cfg.allSway),
  ];
}

export function speak(
  state: GameState, raceId: ContestId, target: SpeechTarget, rng: RngFn,
): { state: GameState; outcome: string; success: boolean } | null {
  const race = runningContest(state, raceId);
  const option = speechOptions(state, raceId).find(o => o.id === target);
  if (!race || !option || option.locked) return null;
  const cfg = BALANCE.canvassing.speech;
  const success = rng() * 100 < option.odds;
  const points = weighted(state, race.assembly,
    success ? (target === 'all' ? cfg.allSway : cfg.blockSway) : -cfg.failSway);
  const blocks = target === 'all' ? VOTE_ASSEMBLIES[race.assembly].blocks.map(b => b.id) : [target];
  return {
    state: withEffort(state, raceId, {
      spoke: true, blockSway: addSway(effortOf(state, raceId), blocks, points),
    }),
    success,
    outcome: success
      ? `The speech to ${option.label.toLowerCase()} carried the crowd: sway ${signed(points)}.`
      : `The speech to ${option.label.toLowerCase()} fell flat: sway ${signed(points)}.`,
  };
}

// ─── Favours ─────────────────────────────────────────────────────────────────

/** The pull a called favour adds in every block. */
export const calledFavourPull = (leader: ClanLeader) => leader.votes * BALANCE.canvassing.calledFavourPointsPerVote;

/** The leaders whose debt to the house can be called in for this race. */
export function favourCallOptions(state: CampaignState, raceId: ContestId): MoveOption[] {
  const race = runningContest(state, raceId);
  if (!race) return [];
  // A patrician's debtors can only help in the plebs if they are plebeians.
  const plebeiansOnly = outsiderWeight(state, race.assembly) < 1;
  const called = effortOf(state, raceId).favoursCalled;
  const locked = noSide(state, raceId);
  return leaders(state)
    .filter(l => !called.includes(l.id) && openObligation(state.obligations, l.id, 'theyOwe')
      && !(plebeiansOnly && l.rank !== 'plebeian'))
    .map(l => ({
      id: l.id,
      label: l.name,
      changes: `Sway ${signed(weighted(state, race.assembly, calledFavourPull(l)))} with every block, in place of `
        + signed(weighted(state, race.assembly, l.votes * BALANCE.standing.favourPointsPerVote)),
      risks: 'The favour is spent, win or lose',
      locked,
    }));
}

export function callFavour(
  state: GameState, raceId: ContestId, leaderId: string,
): { state: GameState; outcome: string } | null {
  const option = favourCallOptions(state, raceId).find(o => o.id === leaderId);
  if (!option) return null;
  return {
    state: {
      ...withEffort(state, raceId, { favoursCalled: [...effortOf(state, raceId).favoursCalled, leaderId] }),
      obligations: settleObligation(state.obligations, leaderId, 'theyOwe', 'spent', state.turnNumber),
    },
    outcome: `${option.label} brings his followers to your side.`,
  };
}

// ─── Bribes ──────────────────────────────────────────────────────────────────

export function bribeOptions(state: CampaignState, raceId: ContestId): (MoveOption & { id: VoteBlockId })[] {
  const race = runningContest(state, raceId);
  if (!race) return [];
  const cfg = BALANCE.canvassing.bribe;
  const bribed = effortOf(state, raceId).bribed;
  return VOTE_ASSEMBLIES[race.assembly].blocks.map(block => ({
    id: block.id,
    label: block.name,
    changes: `Sway ${signed(weighted(state, race.assembly, cfg.sway))} for ${cfg.asses} ${MONEY.many}`,
    risks: `${Math.round(cfg.exposureChance * 100)}% chance of exposure: Dignitas −${cfg.exposedDignitas}, `
      + `sway ${signed(weighted(state, race.assembly, -cfg.exposedSway))} there`,
    locked: noSide(state, raceId)
      ?? (bribed.includes(block.id) ? 'Money has already gone round this block.'
        : state.denarii < cfg.asses ? `You need ${cfg.asses} ${MONEY.many}.`
        : undefined),
  }));
}

export function bribe(
  state: GameState, raceId: ContestId, blockId: VoteBlockId, rng: RngFn,
): { state: GameState; outcome: string; success: boolean } | null {
  const race = runningContest(state, raceId);
  const option = bribeOptions(state, raceId).find(o => o.id === blockId);
  if (!race || !option || option.locked) return null;
  const cfg = BALANCE.canvassing.bribe;
  const exposed = rng() < cfg.exposureChance;
  const points = weighted(state, race.assembly, exposed ? -cfg.exposedSway : cfg.sway);
  const effort = effortOf(state, raceId);
  const next = withEffort(state, raceId, {
    bribed: [...effort.bribed, blockId], blockSway: addSway(effort, [blockId], points),
  });
  return {
    state: {
      ...next,
      denarii: state.denarii - cfg.asses,
      lifetimeDignitas: exposed
        ? Math.max(0, state.lifetimeDignitas - cfg.exposedDignitas)
        : state.lifetimeDignitas,
    },
    success: !exposed,
    outcome: exposed
      ? `Your agents were seen paying the ${option.label.toLowerCase()}. Dignitas −${cfg.exposedDignitas}, sway ${signed(points)}.`
      : `The money found its way round the ${option.label.toLowerCase()}: sway ${signed(points)}.`,
  };
}

// ─── Omens ───────────────────────────────────────────────────────────────────

/** Only a house with a man in office can have the omens read. */
export const holdsOffice = (state: Pick<GameState, 'family' | 'tribuneHolder'>) =>
  familyHolds(state.family) || state.tribuneHolder !== null;

/** Null for a house with no office-holder: the move is not offered at all. */
export function omenOption(state: CampaignState, raceId: ContestId): MoveOption | null {
  const race = runningContest(state, raceId);
  if (!race || !holdsOffice(state)) return null;
  const effort = effortOf(state, raceId);
  return {
    id: 'omen',
    label: 'Name an ill omen',
    changes: 'The count is put off by one season',
    risks: raceId.startsWith('bill:')
      ? 'It can be done once on this question'
      : 'It can be done once in this race; rivals are not weakened',
    locked: effort.omen ? 'The count has already been put off.' : undefined,
  };
}

export function nameOmen(state: GameState, raceId: ContestId): { state: GameState; outcome: string } | null {
  const option = omenOption(state, raceId);
  if (!option || option.locked) return null;
  return {
    state: withEffort(state, raceId, { omen: true }),
    outcome: 'The omens are ill. The assembly will not meet for another season.',
  };
}

// ─── When the count comes ────────────────────────────────────────────────────

const WINTER = 3;

/** Seasons from `seasonIndex` to the count. */
export function seasonsToCount(effort: CampaignEffort, seasonIndex: number): number {
  if (effort.countOwed) return 1;
  const toWinter = ((WINTER - seasonIndex + 4) % 4) || 4;
  return toWinter + (effort.omen ? 1 : 0);
}

/** At the season end that arrives in `newSeasonIndex`: is this race counted
 *  now? Winter's counts are, unless an omen put it off to the season after. */
export function takeCount(
  state: GameState, raceId: RaceId, newSeasonIndex: number,
): { state: GameState; due: boolean; putOff: boolean } {
  const effort = effortOf(state, raceId);
  if (effort.countOwed) return { state, due: true, putOff: false };
  if (newSeasonIndex !== WINTER) return { state, due: false, putOff: false };
  if (effort.omen) return { state: withEffort(state, raceId, { countOwed: true }), due: false, putOff: true };
  return { state, due: true, putOff: false };
}

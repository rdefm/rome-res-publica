import { effectiveSkill } from './skillEngine';
import type { RngFn } from '../utils/seededRng';
import { getBlockStandings, outsiderWeight, type StandingState } from './standingEngine';
import { EMPTY_EFFORT, calledFavourPull, effortOf, pledgedIds, raceOf, runningRace } from './campaignMovesEngine';
import { countElection, expectedUnits, winningLine } from './voteEngine';
import type { ElectionRival, OfficeId } from '../models/office';
import type { Clan, ClanLeader } from '../models/clan';
import type { GameState } from '../state/gameStore';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { OTHER_CANDIDATES } from '../data/electionCandidates';
import { BALANCE } from '../data/balance';
import { CITY_BLOCKS } from '../data/voteStanding';
import type { AssemblyId, Election, ElectionLeans, VoteBlockId } from '../models/vote';
import { getTierFromLevel } from '../models/crisis';
import {
  PLAYER_BASE_SCORE,
  OFFICE_PRESTIGE,
  RIVAL_STRENGTH_BY_OFFICE_RANK,
} from '../data/electionConstants';

export {
  PLAYER_BASE_SCORE,
  OFFICE_PRESTIGE,
  RIVAL_STRENGTH_BY_OFFICE_RANK,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function clamp(min: number, max: number, val: number): number {
  return Math.min(max, Math.max(min, val));
}

// Exported for inheritanceEngine.ts's P3-C death-card "remembered detail" line.
export function getHighestOffice(heldOffices: string[]): string | null {
  if (heldOffices.length === 0) return null;
  let highest: string | null = null;
  let highestPrestige = -1;
  for (const id of heldOffices) {
    const p = OFFICE_PRESTIGE[id] ?? 0;
    if (p > highestPrestige) { highest = id; highestPrestige = p; }
  }
  return highest;
}

// ─── NPC eligibility ──────────────────────────────────────────────────────────

export function isNpcEligibleForOffice(npc: ClanLeader, officeId: string): boolean {
  const office = findOffice(officeId as OfficeId);
  if (!office?.assembly) return false; // named, not elected
  if (officeId === 'tribune' && npc.rank !== 'plebeian') return false;
  if (office.prerequisite && !npc.heldOffices.includes(office.prerequisite)) return false;
  if (npc.currentOffice !== null) return false;
  if (npc.heldOffices.includes(officeId)) return false;
  return true;
}

// ─── NPC election score ───────────────────────────────────────────────────────

/**
 * officeId is optional so existing display/legacy call sites keep working
 * unscaled; buildElection and generateRivals pass it to apply the P2-E
 * rank multiplier (RIVAL_STRENGTH_BY_OFFICE_RANK) for the office being contested.
 */
export function calcNpcElectionScore(npc: ClanLeader, clanInfluence: number, officeId?: OfficeId): number {
  const highest   = getHighestOffice(npc.heldOffices);
  const prestige  = highest ? (OFFICE_PRESTIGE[highest] ?? 0) : 0;
  const clanBonus = Math.round(clanInfluence * 0.2);
  const rankMultiplier = officeId ? (RIVAL_STRENGTH_BY_OFFICE_RANK[officeId] ?? 1.0) : 1.0;
  return Math.round((20 + effectiveSkill(npc, 'rhetoric') * 3 + prestige + clanBonus) * rankMultiplier);
}

// ─── Generate rivals (display) ────────────────────────────────────────────────

export function generateRivals(officeId: OfficeId, state: GameState): ElectionRival[] {
  const officeIdx    = OFFICES.findIndex(o => o.id === officeId);
  const displayCount = officeIdx >= 3 ? 3 : 2;

  const candidates = state.clans.flatMap(clan =>
    clan.leaders
      .filter(l => !l.proscribed && isNpcEligibleForOffice(l, officeId))
      .map(l => ({ leader: l, clanId: clan.id, clanName: clan.name, clanInfluence: clan.influence }))
  );

  return candidates
    .map(({ leader, clanId, clanName, clanInfluence }) => ({
      id:            leader.id,
      name:          leader.name,
      emoji:         leader.emoji,
      clanName,
      clanId,
      title:         leader.title,
      bias:          leader.bias as string,
      baseVotes:     leader.votes,
      clanInfluence,
      strength:      calcNpcElectionScore(leader, clanInfluence, officeId),
      highestOffice: getHighestOffice(leader.heldOffices),
    }))
    .sort((a, b) => b.strength - a.strength)
    .slice(0, displayCount);
}

// ─── NPC career tick ──────────────────────────────────────────────────────────

function getNextEligibleOffice(npc: ClanLeader): typeof OFFICES[0] | null {
  for (const office of OFFICES) {
    // NPC careers keep to the usual ages; only candidacy itself is open to the young.
    // The two consuls are seated by commandEngine.seatConsuls.
    if (office.id !== 'consul' && npc.age >= office.usualAge && isNpcEligibleForOffice(npc, office.id)) return office;
  }
  return null;
}

export function tickNpcCareers(
  clans: Clan[], seasonIndex: number, rng: RngFn,
  /** Asked of a man about to take up an office: whether something puts him off
   *  standing this year, and how it leaves him. */
  beforeStanding?: (leader: ClanLeader, officeName: string) => { leader: ClanLeader; putOff: boolean },
): Clan[] {
  let updated = clans.map(clan => ({
    ...clan,
    leaders: clan.leaders.map(leader => {
      if (leader.currentOffice === null || leader.turnsLeftInOffice === null) return leader;
      const remaining = leader.turnsLeftInOffice - 1;
      if (remaining <= 0) {
        return {
          ...leader,
          heldOffices:       [...leader.heldOffices, leader.currentOffice],
          currentOffice:     null,
          turnsLeftInOffice: null,
        };
      }
      return { ...leader, turnsLeftInOffice: remaining };
    }),
  }));

  if (seasonIndex !== 3) return updated;

  updated = updated.map(clan => ({
    ...clan,
    leaders: clan.leaders.map(leader => {
      if (leader.currentOffice !== null) return leader;
      const nextOffice = getNextEligibleOffice(leader);
      if (!nextOffice) return leader;

      const advanceChance = clamp(
        0.05, 0.75,
        0.30 + effectiveSkill(leader, 'rhetoric') * 0.025 + (clan.influence / 100) * 0.20
      );

      if (rng() < advanceChance) {
        const met = beforeStanding?.(leader, nextOffice.name) ?? { leader, putOff: false };
        if (met.putOff) return met.leader;
        return {
          ...met.leader,
          currentOffice:     nextOffice.id,
          turnsLeftInOffice: nextOffice.termSeasons,
        };
      }
      return leader;
    }),
  }));

  return updated;
}

// ─── Elections ───────────────────────────────────────────────────────────────
// Every office is filled by its assembly's count (voteEngine). A candidate's
// pull in a block is a relative weight: the player's from his standing with
// that block, everyone else's from their election score.

/** Everything an election reads from the game. */
export type ElectionState = StandingState & Pick<GameState,
  | 'family' | 'year' | 'campaigning' | 'campaigningCharacterId' | 'campaignVotes' | 'campaignEfforts'
  | 'tribuneCandidateId' | 'flags'
  | 'grandGamesVoteBonus' | 'crisis'>;

/** The player's candidate in a count. */
export const PLAYER_CANDIDATE_ID = 'player';

export interface Candidacy {
  officeId: OfficeId;
  characterId: string | null;
}

export interface ElectionFieldEntry {
  id: string;
  name: string;
  isPlayer: boolean;
  /** Named leaders only. */
  leader?: ClanLeader;
  clanId?: string;
  clanName?: string;
}

export interface BuiltElection {
  assembly: AssemblyId;
  election: Election;
  leans: ElectionLeans;
  /** In the order of election.candidates. */
  field: ElectionFieldEntry[];
}

const findOffice = (officeId: OfficeId) =>
  [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === officeId);

export function getOfficeSeats(officeId: OfficeId, year: number): number {
  const office = findOffice(officeId);
  if (!office) return 0;
  const later = office.laterSeats;
  return later && year >= later.fromYear ? later.seats : office.seats;
}

/** How much of their sway a candidate of this age keeps, 0–1. */
export function getYouthFactor(age: number, officeId: OfficeId): number {
  const short = (findOffice(officeId)?.usualAge ?? 0) - age;
  const { youthPenaltyPerYear, youthFloor } = BALANCE.elections;
  return Math.max(youthFloor, 1 - Math.max(0, short) * youthPenaltyPerYear);
}

/** What the player has won for this contest beyond standing, in one block.
 *  Clients are not here: standing already counts each in their own blocks. */
function campaignPull(
  state: ElectionState, officeId: OfficeId, assembly: AssemblyId, blockId: VoteBlockId,
): number {
  const leaders = state.clans.flatMap(c => c.leaders);
  // What was won belongs to the race it was won in.
  const running = runningRace(state, raceOf(officeId))?.officeId === officeId;
  const effort = running ? effortOf(state, raceOf(officeId)) : EMPTY_EFFORT;
  const ids = running ? pledgedIds(state, raceOf(officeId)) : [];
  const pledged = leaders
    .filter(l => ids.includes(l.id))
    .reduce((sum, l) => sum + l.votes, 0);
  const favours = leaders
    .filter(l => effort.favoursCalled.includes(l.id))
    .reduce((sum, l) => sum + calledFavourPull(l), 0) * outsiderWeight(state, assembly);
  // Games and popular favour sway the city, as money spent in public does.
  const city = (state.grandGamesVoteBonus ?? 0)
    + (state.flags['peoples-champion'] ? BALANCE.elections.peoplesChampionPull : 0);
  return BALANCE.elections.playerBaseScore + pledged + favours + (effort.blockSway[blockId] ?? 0)
    + city * (CITY_BLOCKS[blockId] ?? 0);
}

export function buildElection(state: ElectionState, { officeId, characterId }: Candidacy): BuiltElection {
  const office = findOffice(officeId)!;
  const assembly = office.assembly!; // only elected offices reach a count
  const seats = getOfficeSeats(officeId, state.year);
  const character = state.family.find(c => c.id === characterId);

  // The player, then named leaders, then others: a stable order for the lots.
  const field: ElectionFieldEntry[] = [{
    id: PLAYER_CANDIDATE_ID, name: character?.name ?? 'Your candidate', isPlayer: true,
  }];
  const pulls: number[] = [];
  for (const clan of state.clans) {
    for (const leader of clan.leaders) {
      // Proscribed leaders (Nota Censoria) do not stand.
      if (leader.proscribed || !isNpcEligibleForOffice(leader, officeId)) continue;
      field.push({
        id: leader.id, name: leader.name, isPlayer: false, leader, clanId: clan.id, clanName: clan.name,
      });
      pulls.push(calcNpcElectionScore(leader, clan.influence, officeId) * getYouthFactor(leader.age, officeId));
    }
  }
  const wanted = seats + BALANCE.elections.minLosers + 1;
  const rankMultiplier = RIVAL_STRENGTH_BY_OFFICE_RANK[officeId] ?? 1;
  for (const other of OTHER_CANDIDATES.slice(0, Math.max(0, wanted - field.length))) {
    field.push({ id: other.id, name: other.name, isPlayer: false });
    pulls.push(other.strength * rankMultiplier);
  }

  const youth = character ? getYouthFactor(character.age, officeId) : 1;
  const leans: ElectionLeans = Object.fromEntries(
    getBlockStandings(state, assembly).map(({ block, sway }) => [block.id, Object.fromEntries([
      [PLAYER_CANDIDATE_ID, Math.max(0, campaignPull(state, officeId, assembly, block.id) + sway) * youth],
      ...field.slice(1).map((entry, i) => [entry.id, pulls[i]]),
    ])]),
  );

  return {
    assembly,
    election: { candidates: field.map(f => f.id), seats },
    leans,
    field,
  };
}

export interface ElectionResult {
  won: boolean;
  /** Voting units (centuries or tribes) naming the player when the count ended. */
  playerVotes: number;
  playerRank: number;
  seats: number;
  /** Units held by the last candidate elected. */
  cutOff: number;
  topRivalName: string;
  topRivalVotes: number;
  /** A crowded board: report the player's place and the cut-off only. */
  large: boolean;
  /**
   * True if the Constitution crisis tier is high enough to make the election
   * disputed. turnSequencer injects evt-election-contested into pendingEvents
   * when this is true and the player won.
   *
   * Tier 4 (≥75): always contested.
   * Tier 3 (50–74): 30% chance.
   */
  contested: boolean;
}

const isLargeBoard = (field: ElectionFieldEntry[]) => field.length > BALANCE.elections.largeBoardSize;

export function resolveElection(state: ElectionState, rng: RngFn, candidacy?: Candidacy): ElectionResult {
  const standing = candidacy ?? (state.campaigning
    ? { officeId: state.campaigning, characterId: state.campaigningCharacterId }
    : null);
  if (!standing || !findOffice(standing.officeId)) {
    return {
      won: false, playerVotes: 0, playerRank: 999, seats: 0, cutOff: 0,
      topRivalName: '', topRivalVotes: 0, large: false, contested: false,
    };
  }

  const { assembly, election, leans, field } = buildElection(state, standing);
  const count = countElection(assembly, election, leans, rng);
  const totals = count.steps[count.steps.length - 1].totals;
  // Winners first, then the rest by their totals.
  const ranking = [
    ...count.elected,
    ...election.candidates.filter(id => !count.elected.includes(id)).sort((a, b) => totals[b] - totals[a]),
  ];
  const topRivalId = ranking.find(id => id !== PLAYER_CANDIDATE_ID);

  // High Constitution crisis makes elections unstable — rivals challenge results.
  const constitutionTier = getTierFromLevel(state.crisis.constitution.level);
  const contested = constitutionTier >= 4 || (constitutionTier >= 3 && rng() < 0.30);

  return {
    won:           count.elected.includes(PLAYER_CANDIDATE_ID),
    playerVotes:   totals[PLAYER_CANDIDATE_ID],
    playerRank:    ranking.indexOf(PLAYER_CANDIDATE_ID) + 1,
    seats:         election.seats,
    cutOff:        Math.min(...count.elected.map(id => totals[id])),
    topRivalName:  field.find(f => f.id === topRivalId)?.name ?? '',
    topRivalVotes: topRivalId ? totals[topRivalId] : 0,
    large:         isLargeBoard(field),
    contested,
  };
}

/** What was spent is already gone; a defeat costs some standing on top. */
export function dignitasAfterDefeat(dignitas: number): number {
  return Math.max(0, dignitas - BALANCE.elections.defeatDignitasLoss);
}

export function describeDefeat(result: ElectionResult): string {
  const seats = `${result.seats} seat${result.seats !== 1 ? 's' : ''}`;
  const rival = result.large
    ? `The last seat went with ${result.cutOff} voting units; you had ${result.playerVotes}.`
    : `${result.topRivalName} led with ${result.topRivalVotes} voting units to your ${result.playerVotes}.`;
  return `Defeated. Placed #${result.playerRank} for ${seats}. ${rival} Your Dignitas suffers.`;
}

export interface ElectionProjection {
  seats: number;
  /** Units that elect a candidate outright. */
  line: number;
  /** Expected units of the last seat. */
  cutOff: number;
  playerRank: number;
  large: boolean;
  /** Strongest first. */
  rows: (ElectionFieldEntry & { units: number })[];
}

/** How a campaign stands now. Pass a stream other than the real count's. */
export function projectElection(state: ElectionState, candidacy: Candidacy, rng: RngFn): ElectionProjection {
  const { assembly, election, leans, field } = buildElection(state, candidacy);
  const units = expectedUnits(assembly, election, leans, rng);
  const rows = field
    .map(entry => ({ ...entry, units: Math.round(units[entry.id]) }))
    .sort((a, b) => b.units - a.units);
  return {
    seats: election.seats,
    line: winningLine(assembly),
    cutOff: rows[election.seats - 1]?.units ?? 0,
    playerRank: rows.findIndex(r => r.isPlayer) + 1,
    large: isLargeBoard(field),
    rows,
  };
}

// ─── Legacy helper ────────────────────────────────────────────────────────────

export function calcClanVotesForPlayer(
  clanId: string,
  state: GameState,
): { forPlayer: number; total: number; prob: number } {
  const clan = state.clans.find(c => c.id === clanId);
  if (!clan) return { forPlayer: 0, total: 0, prob: 0 };
  const totalVotes  = clan.leaders.reduce((s, l) => s + l.votes, 0);
  const weightedRel = clan.leaders.reduce((s, l) => s + l.relationship * l.votes, 0) / totalVotes;
  const prob        = clamp(0.05, 0.95, 0.5 + weightedRel / 130);
  return { forPlayer: Math.round(totalVotes * prob), total: totalVotes, prob };
}

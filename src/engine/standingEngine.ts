// The player's sway with each voter block, worked out from what ordinary play
// has built. Nothing here is persisted. Pure.

import { VOTE_ASSEMBLIES } from '../data/voteBlocks';
import { CITY_BLOCKS, RICH_BLOCKS } from '../data/voteStanding';
import { MUNIFICENCE_ACTS } from '../data/munificence';
import { BALANCE } from '../data/balance';
import { clientStanding } from './clientEngine';
import { getAncestryVotes, getSpoilsBonus } from './houseEngine';
import type { GameState } from '../state/gameStore';
import type { AssemblyId, BlockStanding, QuestionLeans, SwaySource, VoteBlockId } from '../models/vote';

export type StandingState = Pick<GameState,
  | 'clients' | 'obligations' | 'clans' | 'honouredDead' | 'house'
  | 'munificenceUsage' | 'turnNumber' | 'familyRank'>;

/** A source before it is shared out: how much of it each block feels. */
interface ReachingSource extends SwaySource {
  reach: (blockId: VoteBlockId) => number;
}

const everyBlock = () => 1;
const rich = (id: VoteBlockId) => RICH_BLOCKS[id] ?? 0;
const city = (id: VoteBlockId) => CITY_BLOCKS[id] ?? 0;

function clientSources(state: StandingState): ReachingSource[] {
  const { pointsPerClient, clientWeight } = BALANCE.standing;
  return state.clients.flatMap(client => {
    const { wealthClass, tribe } = client;
    if (!wealthClass || !tribe) return [];
    const { standing } = clientStanding(client);
    return [{
      kind: 'clients' as const,
      label: standing === 'attended' ? client.name : `${client.name} (neglected)`,
      points: pointsPerClient * clientWeight[standing],
      reach: (id: VoteBlockId) => (id === wealthClass || id === tribe ? 1 : 0),
    }];
  });
}

/** A leader who owes a favour, or is bound to the house, brings followers. */
function leaderSources(state: StandingState, plebeiansOnly: boolean): ReachingSource[] {
  const { favourPointsPerVote, tiePointsPerVote } = BALANCE.standing;
  return state.clans.flatMap(clan => clan.leaders).flatMap(leader => {
    if (leader.proscribed || (plebeiansOnly && leader.rank !== 'plebeian')) return [];
    const sources: ReachingSource[] = [];
    if (state.obligations.some(o => !o.settled && o.direction === 'theyOwe' && o.personId === leader.id)) {
      sources.push({
        kind: 'favour', label: `${leader.name} owes you a favour`,
        points: leader.votes * favourPointsPerVote, reach: everyBlock,
      });
    }
    if (leader.married || leader.alliance) {
      sources.push({
        kind: 'tie', label: `Your tie to ${leader.name}`,
        points: leader.votes * tiePointsPerVote, reach: everyBlock,
      });
    }
    return sources;
  });
}

function familySources(state: StandingState): ReachingSource[] {
  const cfg = BALANCE.standing;
  return [
    {
      kind: 'ancestors', label: 'Your ancestors', reach: rich,
      points: state.honouredDead.length * cfg.pointsPerAncestor
        + getAncestryVotes(state.house) * cfg.pointsPerAncestryVote,
    },
    {
      kind: 'spoils', label: 'Spoils on your doorposts', reach: rich,
      points: getSpoilsBonus(state.house, state.turnNumber).votes * cfg.pointsPerSpoilsVote,
    },
  ];
}

/** What was spent in public, fading as it is forgotten. Coin kept at home moves no one. */
function citySources(state: StandingState): ReachingSource[] {
  const { denariiPerPoint, spendingFadeSeasons } = BALANCE.standing;
  return MUNIFICENCE_ACTS.flatMap((act): ReachingSource[] => {
    const spent = act.costs.denarii;
    const last = state.munificenceUsage[act.id]?.lastUsedTurn;
    if (!spent || last === undefined) return [];
    const left = 1 - (state.turnNumber - last) / spendingFadeSeasons;
    return [{ kind: 'spending', label: act.name, points: (spent / denariiPerPoint) * Math.max(0, left), reach: city }];
  });
}

/** The share of his sway a house keeps in an assembly. A patrician has no vote
 *  of his own in the plebs: only his clients and his ties with plebeians (a
 *  favour is one) speak for him, and for less. */
export function outsiderWeight(state: Pick<GameState, 'familyRank'>, assembly: AssemblyId): number {
  const outsider = !VOTE_ASSEMBLIES[assembly].patriciansVote && state.familyRank === 'patrician';
  return outsider ? BALANCE.standing.patricianPlebsWeight : 1;
}

/** The player's sway with each block of an assembly, in voting order. */
export function getBlockStandings(state: StandingState, assembly: AssemblyId): BlockStanding[] {
  const { blocks } = VOTE_ASSEMBLIES[assembly];
  const weight = outsiderWeight(state, assembly);
  const outsider = weight < 1;
  const reaching = [
    ...clientSources(state), ...leaderSources(state, outsider),
    ...(outsider ? [] : [...familySources(state), ...citySources(state)]),
  ];

  return blocks.map(block => {
    const sources = reaching
      .map(({ kind, label, points, reach }) => ({ kind, label, points: points * reach(block.id) * weight }))
      .filter(s => s.points > 0);
    return { block, sources, sway: sources.reduce((sum, s) => sum + s.points, 0) };
  });
}

/** The standings as the vote engine takes them: the chance of a yes per block. */
export function standingLeans(standings: BlockStanding[]): QuestionLeans {
  const { minLean, maxLean } = BALANCE.standing;
  return Object.fromEntries(standings.map(({ block, sway }) =>
    [block.id, Math.min(maxLean, Math.max(minLean, block.baseLean + sway / 100))]));
}

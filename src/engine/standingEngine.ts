// The player's sway with each voter block, worked out from what ordinary play
// has built. Nothing here is persisted. Pure.

import { VOTE_ASSEMBLIES } from '../data/voteBlocks';
import { CITY_BLOCKS, CLIENT_VOTE_BY_TITLE, CLIENT_VOTE_BY_TYPE, RICH_BLOCKS } from '../data/voteStanding';
import { MUNIFICENCE_ACTS } from '../data/munificence';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { clientStanding } from './clientEngine';
import { getAncestryVotes, getSpoilsBonus } from './houseEngine';
import type { GameState } from '../state/gameStore';
import type { Client } from '../models/client';
import type { AssemblyId, BlockStanding, QuestionLeans, SwaySource, VoteBlockId } from '../models/vote';

export type StandingState = Pick<GameState,
  | 'clients' | 'obligations' | 'clans' | 'honouredDead' | 'house'
  | 'denarii' | 'munificenceUsage' | 'turnNumber' | 'familyRank'>;

/** Where a client votes, or null for one too far off to vote at Rome. */
export function clientVote(client: Client) {
  if (client.isProvincialClient) return null;
  return CLIENT_VOTE_BY_TITLE[client.flavourTitle]
    ?? CLIENT_VOTE_BY_TYPE[client.type]
    ?? null;
}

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
    const vote = clientVote(client);
    if (!vote) return [];
    const { standing } = clientStanding(client);
    return [{
      kind: 'clients' as const,
      label: standing === 'attended' ? client.name : `${client.name} (neglected)`,
      points: pointsPerClient * clientWeight[standing],
      reach: (id: VoteBlockId) => (id === vote.wealthClass || id === vote.district ? 1 : 0),
    }];
  });
}

/** A leader who owes a favour, or is bound to the house, brings followers. */
function leaderSources(state: StandingState): ReachingSource[] {
  const { favourPointsPerVote, tiePointsPerVote } = BALANCE.standing;
  return state.clans.flatMap(clan => clan.leaders).flatMap(leader => {
    if (leader.proscribed) return [];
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

function citySources(state: StandingState): ReachingSource[] {
  const cfg = BALANCE.standing;
  const money: ReachingSource = {
    kind: 'money', label: `Your ${MONEY.many}`, reach: city,
    points: Math.min(cfg.moneyCap, Math.max(0, Math.floor(state.denarii / cfg.denariiPerPoint))),
  };
  const games = MUNIFICENCE_ACTS.flatMap((act): ReachingSource[] => {
    const full = cfg.games[act.id];
    const last = state.munificenceUsage[act.id]?.lastUsedTurn;
    if (!full || last === undefined) return [];
    const left = 1 - (state.turnNumber - last) / cfg.gamesFadeSeasons;
    return [{ kind: 'games', label: act.name, points: full * Math.max(0, left), reach: city }];
  });
  return [money, ...games];
}

/** The player's sway with each block of an assembly, in voting order. */
export function getBlockStandings(state: StandingState, assembly: AssemblyId): BlockStanding[] {
  const { patriciansVote, blocks } = VOTE_ASSEMBLIES[assembly];
  // A patrician has no vote of his own here: only his clients and ties (a
  // favour is one) speak for him, and for less.
  const outsider = !patriciansVote && state.familyRank === 'patrician';
  const weight = outsider ? BALANCE.standing.patricianPlebsWeight : 1;
  const reaching = [
    ...clientSources(state), ...leaderSources(state),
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

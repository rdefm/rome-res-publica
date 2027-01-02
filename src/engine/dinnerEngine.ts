/**
 * dinnerEngine.ts — the evening's guests: who can come, what a favour's chances
 * are, and what the dinner leads to. Pure.
 */

import { adviserOdds } from './adviserEngine';
import { changeRegard } from './loyaltyEngine';
import type { GameState } from '../state/gameStore';
import type { Clan, ClanLeader } from '../models/clan';
import type { BlockChoice, BlockId, DayOption } from '../models/day';
import type { EventPackage } from '../models/eventPackage';
import type { RngFn } from '../utils/seededRng';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { EVENT_PACKAGES } from '../data/packages';
import { evalCondition } from './eventEngine';
import { fillCast, fillRoles } from './castEngine';
import { judgementPenalties } from './strainEngine';
import { getTableBonuses } from './houseEngine';
import { addObligation, openObligation, regardFor } from './relationshipEngine';
import { ambitionShown } from './personalAmbitionEngine';
import { adjustReputation, computeReputationDelta } from './reputationEngine';
import { addPledge, pledgedIds, runningRaces } from './campaignMovesEngine';

export interface Guest {
  id: string;
  name: string;
  title: string;
  /** What is known of his ambition; null while nothing is. */
  ambition: string | null;
  standing: string;
  /** The favour open between him and the house, if any. */
  owed?: string;
}

export interface FavourOption {
  id: string;
  label: string;
  gains: string;
  /** Chance of agreement in percent. */
  odds: number;
  factors: { label: string; bonus: number }[];
  /** Why it cannot be asked; absent when it can. */
  locked?: string;
}

/** The favour that asks for a man's votes, in each race. */
const VOTE_FAVOURS = { magistracy: 'votes', tribune: 'tribune-votes' } as const;

/** Dinners, and the favour asked by letter from away. */
export const hasGuests = (choice: BlockChoice) =>
  choice.option === 'dinner-tie' || choice.option === 'dinner-favour' || choice.option === 'letter-favour';

const dinner = () => BALANCE.day.dinner;

function findGuest(clans: Clan[], id: string): { clan: Clan; leader: ClanLeader } | null {
  for (const clan of clans) {
    const leader = clan.leaders.find(l => l.id === id && !l.proscribed);
    if (leader) return { clan, leader };
  }
  return null;
}

export function guestList(state: GameState): Guest[] {
  return state.clans.flatMap(c => c.leaders).filter(l => !l.proscribed).map(l => ({
    id: l.id,
    name: l.name,
    title: l.title,
    ambition: ambitionShown(l).text,
    standing: regardFor(l.relationship),
    owed: openObligation(state.obligations, l.id, 'youOwe') ? 'You owe him a favour.'
      : openObligation(state.obligations, l.id, 'theyOwe') ? 'He owes you a favour.'
      : undefined,
  }));
}

export function guestNames(state: GameState, ids: string[] = []): string {
  return ids.map(id => findGuest(state.clans, id)?.leader.name).filter(Boolean).join(', ');
}

export function dinnerCost(guests: number): number {
  return guests * dinner().assesPerGuest;
}

function oddsFor(state: GameState, leader: ClanLeader, byLetter: boolean, base = dinner().baseOdds) {
  // A letter carries nothing of the table.
  const table = byLetter ? [] : getTableBonuses(state.house).filter(t => t.odds);
  const pater = state.family.find(c => c.isPlayer);
  const factors = [
    { label: regardFor(leader.relationship), bonus: Math.round(leader.relationship * dinner().oddsPerRegard) },
    ...table.map(t => ({ label: t.label, bonus: t.odds })),
    ...adviserOdds(pater),
    ...judgementPenalties(pater),
  ];
  const total = factors.reduce((sum, f) => sum + f.bonus, base);
  return { odds: Math.min(dinner().maxOdds, Math.max(dinner().minOdds, total)), factors };
}

/** The regard each guest gains from a tie, with what the table adds. */
function tieGain(state: GameState): { gain: number; from: string } {
  const table = getTableBonuses(state.house).filter(t => t.regard);
  return {
    gain: table.reduce((sum, t) => sum + t.regard, dinner().relationshipGain),
    from: table.map(t => `${t.label} +${t.regard}`).join(', '),
  };
}

/** The written favours this guest can be asked. */
function writtenFavours(state: GameState, guestId: string): EventPackage[] {
  return EVENT_PACKAGES.filter(p => p.favour
    && (!p.seasons?.length || p.seasons.includes(state.seasonIndex))
    && p.conditions.every(c => evalCondition(c, state))
    && fillCast(p.cast ?? [], state, () => 0, { guest: guestId }) !== null);
}

/** What `guestId` can be asked for. Votes are listed only during a campaign. */
export function favourOptions(state: GameState, guestId: string, byLetter = false): FavourOption[] {
  const found = findGuest(state.clans, guestId);
  if (!found) return [];
  const { leader } = found;
  const owing = openObligation(state.obligations, guestId, 'youOwe')
    ? `You already owe ${leader.name} a favour.`
    : undefined;
  const option = (id: string, label: string, gains: string, base?: number, locked?: string): FavourOption =>
    ({ id, label, gains, ...oddsFor(state, leader, byLetter, base), locked: owing ?? locked });

  return [
    ...runningRaces(state).map(({ race, officeName }) => option(
      VOTE_FAVOURS[race], `His votes for ${officeName}`, `${leader.votes} votes pledged to you`, undefined,
      pledgedIds(state, race).includes(guestId) ? `${leader.name} is already pledged to you.` : undefined,
    )),
    option('loan', 'A loan', `${MONEY.title} +${dinner().loanAsses}`),
    ...writtenFavours(state, guestId).map(p => {
      const guest = { guest: { source: 'leader' as const, id: leader.id, name: leader.name } };
      return option(
        p.id, fillRoles(p.favour!.label, guest, 'name'), fillRoles(p.favour!.gains, guest, 'name'), p.favour!.base,
      );
    }),
  ];
}

/** The dinner as a day option, or null if it cannot be held as chosen. */
export function describeDinner(
  state: GameState, choice: BlockChoice, block: BlockId = 'evening',
): Omit<DayOption, 'choice'> | null {
  const ids = choice.guestIds ?? [];
  const byLetter = choice.option === 'letter-favour';
  const max = choice.option === 'dinner-tie' ? dinner().maxGuests : 1;
  if (!ids.length || ids.length > max || new Set(ids).size !== ids.length) return null;
  if (!ids.every(id => findGuest(state.clans, id))) return null;
  const cost = byLetter ? 0 : dinnerCost(ids.length);
  if (cost > state.denarii) return null;
  const names = guestNames(state, ids);
  const costs = `Your evening · ${cost} ${MONEY.many}`;

  if (choice.option === 'dinner-tie') {
    const { gain, from } = tieGain(state);
    return {
      title: `Dine with ${names}`,
      gains: `Regard +${gain} with each guest${from ? ` (${from})` : ''}`,
      costs,
      risks: 'None',
    };
  }
  const favour = favourOptions(state, ids[0], byLetter).find(f => f.id === choice.favourId);
  if (!favour || favour.locked) return null;
  return {
    title: `${byLetter ? `Write to ${names}` : `Ask ${names} a favour`}: ${favour.label}`,
    gains: [
      `${favour.gains} (${favour.odds}% chance)`,
      ...adviserOdds(state.family.find(c => c.isPlayer)).map(f => `${f.label} +${f.bonus}`),
    ].join(' · '),
    costs: `${byLetter ? `Your ${block}` : costs} · you will owe him if he agrees`,
    risks: 'He may refuse',
  };
}

function buildTies(state: GameState, ids: string[]): { state: GameState; outcome: string } {
  let s = state;
  const notes: string[] = [];
  for (const id of ids) {
    const { clan, leader } = findGuest(s.clans, id)!;
    const { gain } = tieGain(s);
    const clanVotes = clan.leaders.reduce((sum, l) => sum + l.votes, 0);
    const reputation = adjustReputation(
      s.familyReputations[clan.id] ?? 0, computeReputationDelta(gain, leader.votes, clanVotes),
    );
    if (reputation.crossedThreshold) {
      notes.push(`${clan.name} now regards the ${s.gensPlural} as "${reputation.crossedThreshold.label}".`);
    }
    s = {
      ...s,
      familyReputations: { ...s.familyReputations, [clan.id]: reputation.newScore },
      clans: s.clans.map(c => ({
        ...c,
        leaders: c.leaders.map(l =>
          (l.id === id ? changeRegard(l, gain, 'Dined with you', s.turnNumber) : l)),
      })),
    };
  }
  return { state: s, outcome: [`Regard rose with ${guestNames(s, ids)}.`, ...notes].join(' ') };
}

/** Hold a dinner that `describeDinner` accepts. `planned` is the state it was
 *  chosen in, so the odds rolled are the odds shown; `s` is where it lands. */
export function resolveDinner(
  planned: GameState, s: GameState, choice: BlockChoice, rng: RngFn,
): { state: GameState; outcome: string } {
  const ids = choice.guestIds!;
  const byLetter = choice.option === 'letter-favour';
  const how = byLetter ? 'by letter' : 'over dinner';
  const paid = byLetter ? s : { ...s, denarii: Math.max(0, s.denarii - dinnerCost(ids.length)) };
  if (choice.option === 'dinner-tie') return buildTies(paid, ids);

  const id = ids[0];
  const { name } = findGuest(paid.clans, id)!.leader;
  const favour = favourOptions(planned, id, byLetter).find(f => f.id === choice.favourId)!;
  if (rng() * 100 >= favour.odds) return { state: paid, outcome: `${name} refused.` };

  let next = paid;
  let reason: string;
  let outcome: string;
  if (favour.id === VOTE_FAVOURS.magistracy || favour.id === VOTE_FAVOURS.tribune) {
    next = addPledge(next, favour.id === VOTE_FAVOURS.tribune ? 'tribune' : 'magistracy', id);
    reason = `He pledged his votes to you ${how}`;
    outcome = `${name} pledged his votes.`;
  } else if (favour.id === 'loan') {
    next = { ...next, denarii: next.denarii + dinner().loanAsses };
    reason = `He lent you ${dinner().loanAsses} ${MONEY.many} ${how}`;
    outcome = `${name} lent you ${dinner().loanAsses} ${MONEY.many}.`;
  } else {
    const pkg = EVENT_PACKAGES.find(p => p.id === favour.id)!;
    // The card shows what the favour brings, so it is queued like any other.
    next = {
      ...next,
      pendingEvents: [...next.pendingEvents, {
        defId: pkg.id,
        firedAtTurn: next.turnNumber,
        targetCharacterId: next.family.find(c => c.isPlayer)!.id,
        cast: fillCast(pkg.cast!, planned, rng, { guest: id })!,
      }],
    };
    reason = `He agreed ${how}: ${favour.label}`;
    outcome = `${name} agreed: ${favour.label}.`;
  }

  return {
    state: { ...next, obligations: addObligation(next.obligations, next, id, 'youOwe', reason) },
    outcome: `${outcome} You owe him a favour.`,
  };
}

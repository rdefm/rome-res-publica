import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import { projectElection, type ElectionProjection } from '../../engine/electionEngine';
import { deriveRng } from '../../utils/seededRng';
import type { OfficeId } from '../../models/office';

/** How a character's candidacy stands now, or null with nothing to show. */
export function useElectionProjection(
  officeId: OfficeId | null, characterId: string | null,
): ElectionProjection | null {
  const state = useGameStore(useShallow(s => ({
    clients: s.clients, obligations: s.obligations, clans: s.clans, honouredDead: s.honouredDead,
    house: s.house, munificenceUsage: s.munificenceUsage, turnNumber: s.turnNumber,
    familyRank: s.familyRank, family: s.family, year: s.year, campaigning: s.campaigning,
    campaigningCharacterId: s.campaigningCharacterId, campaignVotes: s.campaignVotes, flags: s.flags,
    campaignEfforts: s.campaignEfforts, tribuneCandidateId: s.tribuneCandidateId,
    grandGamesVoteBonus: s.grandGamesVoteBonus, crisis: s.crisis, rngSeed: s.rngSeed,
  })));

  return useMemo(() => {
    if (!officeId || !characterId) return null;
    // Its own stream: looking at the board must not touch the real count.
    const rng = deriveRng(state.rngSeed, state.turnNumber, `vote:preview:${officeId}`);
    return projectElection(state, { officeId, characterId }, rng);
  }, [state, officeId, characterId]);
}

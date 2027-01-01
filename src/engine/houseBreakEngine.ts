// ─── A break with the house (characters ticket 16) ───────────────────────────
// One of the house walks out for good, by way of an event. Everything that was
// held in their name is given up at once, so nothing is left pointing at them.
// Pure.

import type { GameState } from '../state/gameStore';
import type { CityState } from '../models/city';
import type { EventCast } from '../models/event';
import { lapse } from './commandEngine';
import { clearEffort } from './campaignMovesEngine';
import { chooseRegent } from './inheritanceEngine';

/** Them, and the wife a son or brother brought into the house. */
function leaving(state: GameState, id: string): Set<string> {
  const person = state.family.find(c => c.id === id)!;
  const wife = state.family.find(c => c.id === person.marriage?.partnerId && c.role === 'wife');
  return new Set(wife ? [id, wife.id] : [id]);
}

function vacated(city: CityState, gone: (id: string | null | undefined) => boolean): CityState {
  return {
    ...city,
    playerGovernor: gone(city.playerGovernor?.characterId) ? null : city.playerGovernor,
    playerAmbassador: gone(city.playerAmbassador?.characterId) ? null : city.playerAmbassador,
    officerVolunteer: gone(city.officerVolunteer?.characterId) ? null : city.officerVolunteer,
    activeCampaign: city.activeCampaign && gone(city.activeCampaign.commanderCharacterId)
      ? { ...city.activeCampaign, commanderCharacterId: null }
      : city.activeCampaign,
  };
}

/** The changes made when `id` leaves. Nothing for the pater or a stranger. */
export function leaveHouse(state: GameState, id: string): Partial<GameState> {
  const person = state.family.find(c => c.id === id);
  if (!person || person.isPlayer) return {};
  const ids = leaving(state, id);
  const gone = (other: string | null | undefined) => !!other && ids.has(other);
  const paterId = state.family.find(c => c.isPlayer)?.id ?? '';
  const family = state.family.filter(c => !ids.has(c.id));

  let s: GameState = { ...state, family };
  for (const command of s.commands.filter(c => c.holderOwner === 'player' && gone(c.holderId))) {
    s = lapse(s, command);
  }
  if (gone(s.campaigningCharacterId)) {
    s = clearEffort({
      ...s, campaigning: null, campaigningCharacterId: null, campaignVotes: {}, electionRivals: [],
    }, 'magistracy');
  }
  if (gone(s.tribuneCandidateId)) s = clearEffort(s, 'tribune');
  // A card or a case already waiting with one of them in it is dropped.
  const without = (cast: EventCast | undefined) =>
    !Object.values(cast ?? {}).some(m => m.source === 'family' && gone(m.id));
  const secrets = s.secrets.filter(x => !(x.subject.kind === 'family' && gone(x.subject.characterId)));

  return {
    family,
    armies: s.armies.map(a => (gone(a.commanderId) ? { ...a, commanderId: null } : a)),
    commands: s.commands.map(c => ({
      ...c, posts: c.posts.filter(p => !(p.side === 'family' && gone(p.personId))),
    })),
    bills: s.bills,
    cities: s.cities.map(c => vacated(c, gone)),
    campaigning: s.campaigning,
    campaigningCharacterId: s.campaigningCharacterId,
    campaignVotes: s.campaignVotes,
    campaignEfforts: s.campaignEfforts,
    electionRivals: s.electionRivals,
    tribuneHolder: gone(s.tribuneHolder) ? null : s.tribuneHolder,
    tribuneCandidateId: gone(s.tribuneCandidateId) ? null : s.tribuneCandidateId,
    regency: s.regency && gone(s.regency.regentId)
      ? { ...s.regency, regentId: chooseRegent(family, s.regency.heirId)?.id ?? null }
      : s.regency,
    pendingSuccession: s.pendingSuccession && {
      ...s.pendingSuccession,
      eligibleHeirIds: s.pendingSuccession.eligibleHeirIds.filter(h => !ids.has(h)),
    },
    trials: s.trials
      .filter(t => !(t.defendant.kind === 'family' && gone(t.defendant.characterId)))
      .map(t => (gone(t.speakerId) ? { ...t, speakerId: paterId } : t)),
    secrets,
    latentSecrets: s.latentSecrets.filter(x => !gone(x.characterId)),
    pendingEvents: s.pendingEvents.filter(e => without(e.cast)),
    cases: s.cases.filter(c => without(c.cast)),
    pendingSecretDemand: s.pendingSecretDemand && secrets.some(x => x.id === s.pendingSecretDemand!.secretId)
      ? s.pendingSecretDemand : null,
    ambitions: s.ambitions.filter(a => !gone(a.assignedCharacterId)),
    selectedCharacterId: gone(s.selectedCharacterId) ? paterId : s.selectedCharacterId,
  };
}

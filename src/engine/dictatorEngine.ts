// ─── Dictator Engine (v2 ticket 45) ──────────────────────────────────────────
// The dictatorship is not elected: in an emergency a consul names a former
// consul. A consul of the house chooses for himself; otherwise the other
// consuls' man of most merit is named, on the Senate's advice. Pure.

import { effectiveSkill } from './skillEngine';
import type { GameState } from '../state/gameStore';
import type { CrisisState } from '../models/crisis';
import type { Character } from '../models/character';
import { BALANCE } from '../data/balance';
import { OFFICES } from '../data/offices';
import { findLeader, sittingConsuls } from './commandEngine';
import { injectNoticeEvent } from './eventEngine';
import { dictatorInPower, grantOffice } from './officeTerms';

const D = BALANCE.dictator;
const TERM = OFFICES.find(o => o.id === 'dictator')!.termSeasons;
const MALE_ROLES: Character['role'][] = ['paterfamilias', 'son', 'brother'];
const RESOLVED_FLAG = 'dictatorshipCrisisResolved';

export interface DictatorCandidate {
  id: string;
  owner: 'player' | 'rome_rival';
  name: string;
  merit: number;
}

export const isEmergency = (crisis: CrisisState): boolean =>
  [crisis.war, crisis.unrest, crisis.constitution, crisis.economy].some(t => t.level > D.emergencyLevel);

type SittingState = Pick<GameState, 'family' | 'clans'>;

export function sittingDictator(state: SittingState): Omit<DictatorCandidate, 'merit'> | null {
  const ours = state.family.find(c => c.officeId === 'dictator');
  if (ours) return { id: ours.id, owner: 'player', name: ours.name };
  const leader = state.clans.flatMap(c => c.leaders).find(l => l.currentOffice === 'dictator');
  return leader ? { id: leader.id, owner: 'rome_rival', name: leader.name } : null;
}

type NamingState = SittingState & Pick<GameState,
  | 'crisis' | 'flags' | 'commands' | 'lifetimeDignitas'
  | 'campaigning' | 'campaigningCharacterId' | 'tribuneHolder' | 'tribuneCandidateId'>;

/** A Dictator may be named: an emergency, and no one holding the office or
 *  refusing to give it up. */
export const canNameDictator = (state: NamingState): boolean =>
  isEmergency(state.crisis) && !sittingDictator(state) && !state.flags['dictator-overstaying'];

export const playerCanName = (state: NamingState): boolean =>
  canNameDictator(state) && sittingConsuls(state).some(k => k.owner === 'player');

/** Former consuls free to be named, best first. `namingConsulId` is an NPC
 *  consul whose regard for the house tilts it; without one this is the merit
 *  the Senate advises on. A man already in office is passed over. */
export function dictatorCandidates(state: NamingState, namingConsulId?: string): DictatorCandidate[] {
  const commanding = new Set((state.commands ?? []).map(c => c.holderId));
  const merit = (martial: number, standing: number) =>
    martial * D.meritPerMartial + Math.min(100, standing) * D.meritPerStanding;
  const regard = namingConsulId ? (findLeader(state.clans, namingConsulId)?.relationship ?? 0) : 0;

  const ours = state.family
    .filter(c => MALE_ROLES.includes(c.role) && (c.heldOffices ?? []).includes('consul') && !c.officeId
      && !commanding.has(c.id) && c.id !== state.tribuneHolder && c.id !== state.tribuneCandidateId
      && !(state.campaigning && c.id === state.campaigningCharacterId))
    .map(c => ({
      id: c.id, owner: 'player' as const, name: c.name,
      merit: merit(effectiveSkill(c, 'martial'), state.lifetimeDignitas) + regard * D.meritPerRegard,
    }));

  const theirs = state.clans.flatMap(clan => clan.leaders
    .filter(l => !l.proscribed && l.currentOffice === null && l.heldOffices.includes('consul')
      && !commanding.has(l.id))
    .map(l => ({
      id: l.id, owner: 'rome_rival' as const, name: l.name,
      merit: merit(effectiveSkill(l, 'martial'), clan.influence),
    })));

  return [...ours, ...theirs].sort((a, b) => b.merit - a.merit);
}

function install(state: GameState, man: DictatorCandidate): GameState {
  const { [RESOLVED_FLAG]: _resolved, ...flags } = state.flags;
  delete flags.dictatorTrialSuspension;
  const s: GameState = { ...state, flags, dictatorOverstaySeasons: 0, dictatorOverstayerId: null };
  if (man.owner === 'rome_rival') {
    return {
      ...s,
      clans: s.clans.map(clan => ({
        ...clan,
        leaders: clan.leaders.map(l => (l.id === man.id
          ? { ...l, currentOffice: 'dictator', turnsLeftInOffice: TERM }
          : l)),
      })),
    };
  }
  return {
    ...s,
    heldOffices: s.heldOffices.includes('dictator') ? s.heldOffices : [...s.heldOffices, 'dictator'],
    family: grantOffice(s.family, man.id, 'dictator', TERM, s.turnNumber),
  };
}

/** A consul of the house names his choice; null if he may not. */
export function nameDictator(state: GameState, candidateId: string): GameState | null {
  if (!playerCanName(state)) return null;
  const man = dictatorCandidates(state).find(c => c.id === candidateId);
  return man ? install(state, man) : null;
}

/** Refusing to resign is open to a Dictator of the house once the emergency
 *  that raised him has passed. Returns `state` itself if nothing changes. */
export function syncRefusal(state: GameState): GameState {
  const passed = sittingDictator(state)?.owner === 'player' && !isEmergency(state.crisis);
  if (passed === !!state.flags[RESOLVED_FLAG]) return state;
  const { [RESOLVED_FLAG]: _resolved, ...flags } = state.flags;
  return { ...state, flags: passed ? { ...flags, [RESOLVED_FLAG]: true } : flags };
}

/** Records who is overstaying, and ends what lasts only while a man of the
 *  house has the Dictator's power. Returns `state` itself if nothing changes. */
export function syncDictatorPower(state: GameState): GameState {
  const man = dictatorInPower(state);
  const flags = { ...state.flags };
  let { dictatorOverstayerId, dictatorOverstaySeasons } = state;
  if (flags['dictator-overstaying'] && man) {
    dictatorOverstayerId = man.id;
  } else {
    // A dead man cannot overstay.
    delete flags['dictator-overstaying'];
    dictatorOverstayerId = null;
    dictatorOverstaySeasons = 0;
  }
  if (!man) delete flags.dictatorTrialSuspension;
  const unchanged = dictatorOverstayerId === state.dictatorOverstayerId
    && dictatorOverstaySeasons === state.dictatorOverstaySeasons
    && Object.keys(flags).length === Object.keys(state.flags).length;
  return unchanged ? state : { ...state, flags, dictatorOverstayerId, dictatorOverstaySeasons };
}

/** The season's work, run once the crisis tracks have moved. */
export function tickDictatorship(state: GameState): { state: GameState; events: string[] } {
  const events: string[] = [];
  let s = syncRefusal(state);
  if (s.flags[RESOLVED_FLAG] && !state.flags[RESOLVED_FLAG]) {
    events.push('The emergency has passed. Your Dictator is expected to lay down his office.');
  }

  if (!canNameDictator(s)) return { state: s, events };

  const consuls = sittingConsuls(s);
  if (consuls.some(k => k.owner === 'player')) {
    if (dictatorCandidates(s).length > 0) {
      events.push('Rome is in danger: the Senate looks to your consul to name a Dictator (Dictator, among the offices).');
    }
    return { state: s, events };
  }

  const namer = consuls[0];
  const man = namer && dictatorCandidates(s, namer.id)[0];
  if (!man) return { state: s, events };
  s = install(s, man);
  const namerName = findLeader(s.clans, namer.id)?.name ?? 'The consul';
  events.push(`On the Senate's advice, the consul ${namerName} names ${man.name} Dictator.`);
  if (man.owner === 'player') {
    s = {
      ...s,
      pendingEvents: [...s.pendingEvents, injectNoticeEvent(
        'evt-dictator-named', s.turnNumber, man.id,
        {
          title: 'Named Dictator',
          bodyText: `Rome is in danger. On the Senate's advice the consul ${namerName} has named ${man.name} Dictator for ${TERM} seasons.`,
        },
      )],
    };
  }
  return { state: s, events };
}

// ─── Dictator Engine (v2 ticket 45) ──────────────────────────────────────────
// The dictatorship is not elected: in an emergency a consul names a former
// consul. A consul of the house chooses for himself; otherwise the other
// consuls' man of most merit is named, on the Senate's advice. Pure.

import type { GameState } from '../state/gameStore';
import type { CrisisState } from '../models/crisis';
import type { Character } from '../models/character';
import { BALANCE } from '../data/balance';
import { OFFICES } from '../data/offices';
import { findLeader, sittingConsuls } from './commandEngine';
import { injectNoticeEvent } from './eventEngine';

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

type SittingState = Pick<GameState, 'family' | 'clans' | 'currentOffice' | 'officeHolderId'>;

export function sittingDictator(state: SittingState): Omit<DictatorCandidate, 'merit'> | null {
  if (state.currentOffice === 'dictator') {
    const holder = state.family.find(c => c.id === state.officeHolderId);
    return { id: state.officeHolderId ?? '', owner: 'player', name: holder?.name ?? 'A man of your house' };
  }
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
 *  the Senate advises on. A man of the house is passed over while any of its
 *  men holds an office, as the house holds one at a time. */
export function dictatorCandidates(state: NamingState, namingConsulId?: string): DictatorCandidate[] {
  const commanding = new Set((state.commands ?? []).map(c => c.holderId));
  const merit = (martial: number, standing: number) =>
    martial * D.meritPerMartial + Math.min(100, standing) * D.meritPerStanding;
  const regard = namingConsulId ? (findLeader(state.clans, namingConsulId)?.relationship ?? 0) : 0;

  const ours = state.currentOffice ? [] : state.family
    .filter(c => MALE_ROLES.includes(c.role) && (c.heldOffices ?? []).includes('consul')
      && !commanding.has(c.id) && c.id !== state.tribuneHolder && c.id !== state.tribuneCandidateId
      && !(state.campaigning && c.id === state.campaigningCharacterId))
    .map(c => ({
      id: c.id, owner: 'player' as const, name: c.name,
      merit: merit(c.skills.martial, state.lifetimeDignitas) + regard * D.meritPerRegard,
    }));

  const theirs = state.clans.flatMap(clan => clan.leaders
    .filter(l => !l.proscribed && l.currentOffice === null && l.heldOffices.includes('consul')
      && !commanding.has(l.id))
    .map(l => ({
      id: l.id, owner: 'rome_rival' as const, name: l.name,
      merit: merit(l.skills.martial, clan.influence),
    })));

  return [...ours, ...theirs].sort((a, b) => b.merit - a.merit);
}

function install(state: GameState, man: DictatorCandidate): GameState {
  const { [RESOLVED_FLAG]: _resolved, ...flags } = state.flags;
  const s: GameState = { ...state, flags, dictatorOverstaySeasons: 0 };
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
    currentOffice: 'dictator',
    officeHolderId: man.id,
    officeSeasons: TERM,
    heldOffices: s.heldOffices.includes('dictator') ? s.heldOffices : [...s.heldOffices, 'dictator'],
    family: s.family.map(c => (c.id === man.id && !(c.heldOffices ?? []).includes('dictator')
      ? { ...c, heldOffices: [...(c.heldOffices ?? []), 'dictator'] }
      : c)),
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
  const passed = state.currentOffice === 'dictator' && !isEmergency(state.crisis);
  if (passed === !!state.flags[RESOLVED_FLAG]) return state;
  const { [RESOLVED_FLAG]: _resolved, ...flags } = state.flags;
  return { ...state, flags: passed ? { ...flags, [RESOLVED_FLAG]: true } : flags };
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

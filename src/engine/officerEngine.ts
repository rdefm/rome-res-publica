// ─── Officer posts (v2 ticket 44) ────────────────────────────────────────────
// Who may hold a post under a consul, how a petition is weighed, and the
// record of who has served. Pure; every roll takes its rng.

import { adviserOdds } from './adviserEngine';
import { changeLoyaltyOf, changeRegard } from './loyaltyEngine';
import { effectiveSkill } from './skillEngine';
import type { Character } from '../models/character';
import type { ClanLeader } from '../models/clan';
import type { Command, OfficerPost, OfficerPostKind } from '../models/command';
import type { Obligation } from '../models/relationship';
import type { Staff } from '../models/staff';
import type { GameState } from '../state/gameStore';
import type { RngFn } from '../utils/seededRng';
import { BALANCE } from '../data/balance';
import { OFFICER_POSTS, OFFICER_POST_KINDS } from '../data/officerPosts';
import { addObligation, openObligation, settleObligation } from './relationshipEngine';
import { findLeader, isAtWar, recordService } from './commandEngine';
import { actedFor, feelsAbout } from './ambitionActEngine';
import { changeLoyalty } from './loyaltyEngine';
import { VETERAN_ORIGIN } from '../data/staffRoles';

const P = BALANCE.campaign.officers;

const SENATORIAL_OFFICES = ['quaestor', 'aedile', 'praetor', 'consul', 'censor', 'dictator'];
const MALE_ROLES: Character['role'][] = ['paterfamilias', 'son', 'brother'];

export type ServiceState = Pick<GameState, 'family' | 'year' | 'wars' | 'tribuneHolder'>;
export type PostState = Pick<GameState,
  | 'family' | 'year' | 'turnNumber' | 'seasonIndex' | 'clans' | 'obligations' | 'commands'
  | 'senate' | 'tribuneHolder' | 'lifetimeDignitas' | 'staff'>;

/** Who may be put to an officer post: a man of the house or one of the staff. */
export type Officer = Character | Staff;

export const isStaffOfficer = (person: Officer): person is Staff => 'wage' in person;

/** A lieutenant, or a veteran taken into the household, has seen a year before
 *  they came to the house; posts held since are counted with it. */
export const serviceYears = (person: Officer): number =>
  (person.warService?.length ?? 0)
  + (isStaffOfficer(person) && (person.role === 'lieutenant' || person.origin === VETERAN_ORIGIN) ? 1 : 0);

const isFighter = (c: Character): boolean =>
  MALE_ROLES.includes(c.role) && c.age >= P.minAge && !c.captivity;

export const hasServed = (c: Character): boolean => (c.warService?.length ?? 0) > 0;

/** Only a man of the house can ever serve. */
export const canEverServe = (c: Character): boolean => MALE_ROLES.includes(c.role);

/** Why he cannot be sent to serve in the ranks just now, or null. */
export function serveBarrier(state: ServiceState, character: Character): string | null {
  if (!canEverServe(character)) return 'Only a man may serve';
  if (character.captivity) return 'Captive: not now';
  if (!isAtWar(state)) return 'Rome is at peace';
  if (character.age < P.minAge) return `Too young: from ${P.minAge}`;
  if (hasServed(character)) return 'Has served already';
  return state.tribuneHolder === character.id ? 'A Tribune may not leave the city' : null;
}

/** Whether he can be sent to serve in the ranks: the way onto the record. */
export const canServeInRanks = (state: ServiceState, character: Character): boolean =>
  serveBarrier(state, character) === null;

export function isSenator(state: Pick<GameState, 'senate'>, c: Character): boolean {
  if (c.isPlayer) return state.senate?.status === 'member';
  return (c.heldOffices ?? []).some(o => SENATORIAL_OFFICES.includes(o));
}

export const postsFilled = (command: Command, kind: OfficerPostKind): number =>
  command.posts.filter(p => p.kind === kind).length;

export const postOf = (commands: Command[], personId: string): OfficerPost | undefined =>
  commands.flatMap(c => c.posts).find(p => p.side !== 'leader' && p.personId === personId);

/** Why this man cannot hold the post under this consul, or null. */
export function postBarrier(
  state: PostState, command: Command, character: Officer, kind: OfficerPostKind,
): string | null {
  if (isStaffOfficer(character) ? character.captivity : !isFighter(character)) return 'Not able to serve';
  if (state.tribuneHolder === character.id) return 'A Tribune may not leave the city';
  if (state.commands.some(c => c.holderId === character.id)) return 'Holds a command of his own';
  if (postOf(state.commands, character.id)) return 'Already holds a post';
  if (postsFilled(command, kind) >= OFFICER_POSTS[kind].seats) return 'Every place is filled';
  if (kind === 'legate') {
    return !isStaffOfficer(character) && isSenator(state, character) ? null : 'Only a senator may be legate';
  }
  return serviceYears(character) > 0 ? null : 'He has not served with the legions';
}

const officers = (state: Pick<PostState, 'family' | 'staff'>): Officer[] =>
  [...state.family, ...(state.staff ?? [])];

export const findOfficer = (state: Pick<PostState, 'family' | 'staff'>, id: string): Officer | undefined =>
  officers(state).find(p => p.id === id);

/** The posts the house can ask for or fill now, each counted once however many
 *  of its men could take it. */
export function openPostCount(state: PostState): number {
  return state.commands
    .flatMap(command => OFFICER_POST_KINDS.filter(kind => officers(state).some(
      man => !command.refused.includes(man.id) && postBarrier(state, command, man, kind) === null)))
    .length;
}

/** The chance a consul grants the post, 0–1. */
export function petitionOdds(
  state: PostState, command: Command, character: Officer, kind: OfficerPostKind, asFavour: boolean,
): number {
  const leader = findLeader(state.clans, command.holderId);
  if (!leader) return 0;
  const chance = P.baseChance
    + effectiveSkill(character, 'martial') * P.perMartial
    + leader.relationship * P.perRegard
    + Math.min(P.familyCap, state.lifetimeDignitas * P.perDignitas)
    + Math.min(P.serviceCap, serviceYears(character) * P.perServiceYear)
    + (openObligation(state.obligations, leader.id, 'theyOwe') ? P.owedBonus : 0)
    + (asFavour ? P.favourBonus : 0)
    + P.postModifier[kind]
    + adviserOdds(character).reduce((sum, f) => sum + f.bonus, 0) / 100;
  return Math.max(P.minChance, Math.min(P.maxChance, chance));
}

const appoint = (commands: Command[], commandId: string, post: OfficerPost): Command[] =>
  commands.map(c => (c.id === commandId ? { ...c, posts: [...c.posts, post] } : c));

const housePost = (person: Officer, kind: OfficerPostKind): OfficerPost =>
  ({ kind, personId: person.id, name: person.name, side: isStaffOfficer(person) ? 'staff' : 'family' });

/** The house once its man has taken up a post: he has served, and thinks the
 *  better of the pater for it. */
const withPost = (state: PostState, characterId: string, kind: OfficerPostKind): Character[] =>
  actedFor(changeLoyaltyOf(
    recordService(state.family, [characterId], state.year), characterId,
    BALANCE.loyalty.office, `Made ${OFFICER_POSTS[kind].name}`, state.turnNumber,
  ), characterId, 'service', state.turnNumber);

/** The same for one of the staff. */
const staffWithPost = (state: PostState, person: Staff, kind: OfficerPostKind): Staff => feelsAbout(
  changeLoyalty(
    { ...person, warService: [...new Set([...(person.warService ?? []), state.year])] },
    BALANCE.loyalty.office, `Made ${OFFICER_POSTS[kind].name}`, state.turnNumber,
  ),
  'service', state.turnNumber,
);

const taken = (state: PostState, person: Officer, kind: OfficerPostKind): Partial<GameState> =>
  (isStaffOfficer(person)
    ? { staff: state.staff.map(s => (s.id === person.id ? staffWithPost(state, s, kind) : s)) }
    : { family: withPost(state, person.id, kind) });

/** Marks who of the staff is away on a post, and frees the posts of those of
 *  the house who have died or left it. The same lists when nothing has changed. */
export function syncStaffPosts(
  staff: Staff[], commands: Command[], family: Character[],
): { staff: Staff[]; commands: Command[] } {
  const kept = new Set([...family, ...staff].map(p => p.id));
  const posted = new Set<string>();
  let freed = false;
  const nextCommands = commands.map(c => {
    const posts = c.posts.filter(p => p.side === 'leader' || kept.has(p.personId));
    for (const p of posts) if (p.side === 'staff') posted.add(p.personId);
    if (posts.length === c.posts.length) return c;
    freed = true;
    return { ...c, posts };
  });
  let moved = false;
  const nextStaff = staff.map(s => {
    if (!!s.away === posted.has(s.id)) return s;
    moved = true;
    const { away: _, ...home } = s;
    return posted.has(s.id) ? { ...home, away: true } : home;
  });
  return { staff: moved ? nextStaff : staff, commands: freed ? nextCommands : commands };
}

export interface PetitionResult {
  patch: Partial<GameState>;
  granted: boolean;
  log: string;
}

/** The command, man and consul a petition would go to, or null when it cannot be made. */
export function petitionOpen(
  state: PostState, commandId: string, characterId: string, kind: OfficerPostKind,
): { command: Command; character: Officer; leader: ClanLeader } | null {
  const command = state.commands.find(c => c.id === commandId);
  const character = findOfficer(state, characterId);
  if (!command || !character || command.holderOwner !== 'rome_rival') return null;
  if (command.refused.includes(characterId) || postBarrier(state, command, character, kind)) return null;
  const leader = findLeader(state.clans, command.holderId);
  return leader ? { command, character, leader } : null;
}

/** Asks an NPC consul for a post. Asking as a favour calls in one he owes, or
 *  else leaves the house owing him once it is granted. Null when the petition
 *  cannot be made. */
export function petitionForPost(
  state: PostState, commandId: string, characterId: string, kind: OfficerPostKind,
  asFavour: boolean, rng: RngFn,
): PetitionResult | null {
  const open = petitionOpen(state, commandId, characterId, kind);
  if (!open) return null;
  const { command, character, leader } = open;

  const title = OFFICER_POSTS[kind].name;
  if (rng() >= petitionOdds(state, command, character, kind, asFavour)) {
    return {
      granted: false,
      patch: {
        commands: state.commands.map(c =>
          c.id === commandId ? { ...c, refused: [...c.refused, characterId] } : c),
      },
      log: `${leader.name} refuses ${character.name} the post of ${title}.`,
    };
  }

  let obligations: Obligation[] = state.obligations;
  if (asFavour) {
    obligations = openObligation(obligations, leader.id, 'theyOwe')
      ? settleObligation(obligations, leader.id, 'theyOwe', 'spent', state.turnNumber)
      : addObligation(obligations, state, leader.id, 'youOwe', `${character.name} made ${title} at your asking`);
  }
  return {
    granted: true,
    patch: {
      commands: appoint(state.commands, commandId, housePost(character, kind)),
      ...taken(state, character, kind),
      obligations,
    },
    log: `${leader.name} names ${character.name} ${title}.`,
  };
}

/** A consul of the house gives one of his own men a post. */
export function appointFamily(
  state: PostState, commandId: string, characterId: string, kind: OfficerPostKind,
): { patch: Partial<GameState>; log: string } | null {
  const command = state.commands.find(c => c.id === commandId);
  const character = findOfficer(state, characterId);
  if (!command || !character || command.holderOwner !== 'player') return null;
  if (postBarrier(state, command, character, kind)) return null;
  return {
    patch: {
      commands: appoint(state.commands, commandId, housePost(character, kind)),
      ...taken(state, character, kind),
    },
    log: `${character.name} is named ${OFFICER_POSTS[kind].name}.`,
  };
}

const withRegard = (
  clans: GameState['clans'], leaderId: string, delta: number, text: string, turn: number,
): GameState['clans'] =>
  clans.map(clan => ({
    ...clan,
    leaders: clan.leaders.map((l: ClanLeader) => (l.id === leaderId ? changeRegard(l, delta, text, turn) : l)),
  }));

/** A consul of the house answers a petition: granting it leaves the leader in
 *  his debt, refusing it is resented. */
export function answerPetition(
  state: PostState, commandId: string, petitionId: string, accept: boolean,
): { patch: Partial<GameState>; log: string } | null {
  const command = state.commands.find(c => c.id === commandId);
  const petition = command?.petitions.find(p => p.id === petitionId);
  if (!command || !petition) return null;
  const leader = findLeader(state.clans, petition.leaderId);
  if (accept && (!leader || postsFilled(command, petition.kind) >= OFFICER_POSTS[petition.kind].seats)) return null;

  const commands = state.commands.map(c =>
    c.id === commandId ? { ...c, petitions: c.petitions.filter(p => p.id !== petitionId) } : c);
  if (!leader) return { patch: { commands }, log: 'The petition is dropped.' };

  const title = OFFICER_POSTS[petition.kind].name;
  if (!accept) {
    return {
      patch: { commands, clans: withRegard(state.clans, leader.id, -P.refusalRegard, 'You refused their kinsman a post', state.turnNumber) },
      log: `You refuse ${leader.name} a post for his kinsman.`,
    };
  }
  return {
    patch: {
      commands: appoint(commands, commandId,
        { kind: petition.kind, personId: leader.id, name: `A kinsman of ${leader.name}`, side: 'leader' }),
      clans: withRegard(state.clans, leader.id, P.grantRegard, 'You gave their kinsman a post', state.turnNumber),
      obligations: addObligation(state.obligations, state, leader.id, 'theyOwe', `Their kinsman made ${title}`),
    },
    log: `A kinsman of ${leader.name} is named ${title}. ${leader.name} is in your debt.`,
  };
}

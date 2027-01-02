// ─── Command Engine (v2 ticket 44) ───────────────────────────────────────────
// Rome has two consuls, and while at war with Carthage each takes a command:
// a state legion, a war chest and officer posts to fill. It ends with his
// consular year unless the Senate extends it. Pure; rolls take their rng.

import { actedFor } from './ambitionActEngine';
import type { RngFn } from '../utils/seededRng';
import type { GameState } from '../state/gameStore';
import type { Army } from '../models/army';
import type { Bill } from '../models/bill';
import type { Character } from '../models/character';
import type { Clan, ClanLeader } from '../models/clan';
import type { Command, Petition } from '../models/command';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { OFFICES } from '../data/offices';
import { OFFICER_POST_KINDS } from '../data/officerPosts';
import { REGIONS } from '../data/theatreMap';
import { calcNpcElectionScore } from './electionEngine';
import { injectNoticeEvent } from './eventEngine';
import { rollMusteredUnit } from './musterEngine';
import { getRegionRelationship } from './theatreEngine';

const C = BALANCE.campaign.command;
const WINTER = 3;

export const CONSUL_SEATS = 2;
export const EXTENSION_BILL_PREFIX = 'extend-command-';

export const findLeader = (clans: Clan[], id: string): ClanLeader | undefined =>
  clans.flatMap(c => c.leaders).find(l => l.id === id);

export const isAtWar = (state: Pick<GameState, 'wars'>): boolean =>
  (state.wars ?? []).some(w => w.enemyId === 'carthage' && w.active);

/** `family` with this year added to each named man's service record. */
export function recordService(family: Character[], ids: string[], year: number): Character[] {
  return family.map(c =>
    ids.includes(c.id) && !(c.warService ?? []).includes(year)
      ? { ...c, warService: [...(c.warService ?? []), year] }
      : c);
}

/** Takes up to `amount` from one command's war chest. */
export function spendWarChest(
  commands: Command[], commandId: string | undefined, amount: number,
): { commands: Command[]; spent: number } {
  const spent = Math.min(commands.find(c => c.id === commandId)?.warChest ?? 0, amount);
  return {
    spent,
    commands: spent > 0
      ? commands.map(c => (c.id === commandId ? { ...c, warChest: c.warChest - spent } : c))
      : commands,
  };
}

/** A command of the house with at least this much in its war chest. */
export const houseChest = (commands: Command[], atLeast = 1): Command | undefined =>
  commands.find(c => c.holderOwner === 'player' && c.warChest >= atLeast);

/** Seasons until the next consuls take office, at the start of Winter. */
export const seasonsToConsularYearEnd = (seasonIndex: number): number =>
  ((WINTER - seasonIndex + 4) % 4) || 4;

export function commandHolderName(state: Pick<GameState, 'family' | 'clans'>, command: Command): string {
  return (command.holderOwner === 'player'
    ? state.family.find(c => c.id === command.holderId)?.name
    : findLeader(state.clans, command.holderId)?.name) ?? 'a commander';
}

export interface Consul {
  id: string;
  owner: Command['holderOwner'];
}

type ConsulState = Pick<GameState, 'family' | 'clans'>
  & Partial<Pick<GameState, 'commands'>>;

/** The sitting consuls, a man of the house first. A consul keeps his seat for
 *  as long as his year's command runs, even once his office term has ticked
 *  out. */
export function sittingConsuls(state: ConsulState): Consul[] {
  const inCommand = (state.commands ?? []).filter(c => !c.extended);
  const ours = state.family.filter(c =>
    c.officeId === 'consul' || inCommand.some(k => k.holderId === c.id)).map(c => c.id);
  const theirs = [
    ...inCommand.filter(c => c.holderOwner === 'rome_rival').map(c => c.holderId),
    ...state.clans.flatMap(c => c.leaders)
      .filter(l => l.currentOffice === 'consul' && !l.proscribed).map(l => l.id),
  ];
  return [
    ...ours.map(id => ({ id, owner: 'player' as const })),
    ...[...new Set(theirs)].map(id => ({ id, owner: 'rome_rival' as const })),
  ].slice(0, CONSUL_SEATS);
}

/** Fills any empty consul's seat from the clan leaders: ex-praetors who have
 *  not yet been consul first, then the strongest candidate. A leader still in
 *  command of an army is passed over. */
export function seatConsuls(state: ConsulState & Pick<GameState, 'seasonIndex'>): Clan[] {
  const open = CONSUL_SEATS - sittingConsuls(state).length;
  if (open <= 0) return state.clans;
  const usualAge = OFFICES.find(o => o.id === 'consul')?.usualAge ?? 42;
  const due = (l: ClanLeader) =>
    (l.heldOffices.includes('praetor') && !l.heldOffices.includes('consul') ? 2 : 0)
    + (l.age >= usualAge ? 1 : 0);
  const chosen = new Set(state.clans
    .flatMap(clan => clan.leaders.map(leader => ({ leader, influence: clan.influence })))
    .filter(x => x.leader.currentOffice === null && !x.leader.proscribed
      && !(state.commands ?? []).some(c => c.holderId === x.leader.id))
    .sort((a, b) => due(b.leader) - due(a.leader)
      || calcNpcElectionScore(b.leader, b.influence) - calcNpcElectionScore(a.leader, a.influence))
    .slice(0, open)
    .map(x => x.leader.id));
  return state.clans.map(clan => ({
    ...clan,
    leaders: clan.leaders.map(l => (chosen.has(l.id)
      ? { ...l, currentOffice: 'consul', turnsLeftInOffice: seasonsToConsularYearEnd(state.seasonIndex) }
      : l)),
  }));
}

/** Support the Senate starts from when asked to extend a command. */
export function extensionSupport(command: Command): number {
  const record = (command.battlesWon - command.battlesLost) * C.extensionPerBattle;
  return C.extensionBaseSupport + Math.max(-C.extensionRecordClamp, Math.min(C.extensionRecordClamp, record));
}

const extendedFlag = (commandId: string) => `command-extended-${commandId}`;

function extensionBill(state: GameState, command: Command): Bill {
  return {
    id: `${EXTENSION_BILL_PREFIX}${command.id}`,
    name: `Extend the command of ${commandHolderName(state, command)}`,
    desc: 'His consular year is ending. The Senate may leave him his army for another year, or let the new consuls have it.',
    type: 'military',
    vote: 'senate',
    support: extensionSupport(command),
    turnsLeft: 1,
    passEffect: `setFlag:${extendedFlag(command.id)}:true`,
    failEffect: '',
    repealable: false,
  };
}

/** The petitions a consul of the house receives on taking his command. */
function drawPetitions(clans: Clan[], commandId: string, rng: RngFn): Petition[] {
  const pool = clans.flatMap(c => c.leaders)
    .filter(l => !l.proscribed && l.currentOffice !== 'consul');
  return OFFICER_POST_KINDS.slice(0, pool.length).map(kind => {
    const [leader] = pool.splice(Math.floor(rng() * pool.length), 1);
    return { id: `petition-${commandId}-${kind}`, leaderId: leader.id, kind };
  });
}

/** Gives a consul his army: a state legion left without a commander is taken
 *  over and brought up to strength, and only otherwise is one raised. */
function raiseLegion(state: GameState, consul: Consul, holderName: string, rng: RngFn): Army[] {
  const relationship = getRegionRelationship(state.cities, 'latium');
  const units = (have: number, armyId: string): Army['units'] =>
    Array.from({ length: Math.max(0, C.grantStateCohorts - have) }, (_, i) =>
      rollMusteredUnit('standard', 'latium', relationship, state.turnNumber, `${armyId}-unit-${state.turnNumber}-${i}`, rng));
  const ours = consul.owner === 'player';
  const taken = {
    name: ours ? 'The Consular Legion' : `${holderName}'s Legion`,
    owner: ours ? 'rome_state' as const : 'rome_rival' as const,
    commanderId: consul.id,
    stance: ours ? 'avoid_battle' as const : 'give_battle' as const,
    ordersThisSeason: null,
    // The new consul has yet to lead it out.
    setOut: false,
  };

  const armies = state.armies ?? [];
  const spare = armies.find(a => a.id.startsWith('army-command') && !a.commanderId
    && (a.owner === 'rome_state' || a.owner === 'rome_rival'));
  if (spare) {
    return armies.map(a => (a.id === spare.id
      ? { ...a, ...taken, units: [...a.units, ...units(a.units.length, a.id)] }
      : a));
  }
  const id = `army-command-${state.turnNumber}-${consul.id}`;
  return [...armies, {
    ...taken,
    id,
    location: 'latium',
    stationedCityId: REGIONS.find(r => r.id === 'latium')?.cityIds[0] ?? null,
    units: units(0, id),
    fatigued: false,
    unpaidSeasons: 0,
  }];
}

/** Ends a command: its armies hold where they are, leaderless. */
export function lapse(state: GameState, command: Command): GameState {
  return {
    ...state,
    armies: (state.armies ?? []).map(a => (a.commanderId === command.holderId ? { ...a, commanderId: null } : a)),
    commands: state.commands.filter(c => c.id !== command.id),
    bills: state.bills.filter(b => b.id !== `${EXTENSION_BILL_PREFIX}${command.id}`),
  };
}

/** The season's work, run after the Senate has voted: seat the consuls, end
 *  or extend commands, grant new ones and put extensions to the Senate. */
export function tickCommands(state: GameState, rng: RngFn): { state: GameState; events: string[] } {
  const events: string[] = [];
  let s: GameState = { ...state, commands: state.commands ?? [] };
  const playerId = s.family.find(c => c.isPlayer)?.id ?? 'pc-1';
  const notice = (defId: string, title: string, bodyText: string) => {
    s = { ...s, pendingEvents: [...s.pendingEvents, injectNoticeEvent(defId, s.turnNumber, playerId, { title, bodyText })] };
  };

  for (const command of s.commands) {
    const name = commandHolderName(s, command);
    const alive = command.holderOwner === 'player'
      ? s.family.some(c => c.id === command.holderId)
      : !!findLeader(s.clans, command.holderId);
    if (!alive) {
      s = lapse(s, command);
      notice('evt-command-lapsed-death', 'A Command Falls Vacant',
        'The general is dead. His armies hold in place, leaderless, until a consul takes them over.');
      events.push('A command falls vacant: its holder has died.');
      continue;
    }
    if (s.turnNumber < command.expiresSeason) continue;
    if (s.flags[extendedFlag(command.id)]) {
      const { [extendedFlag(command.id)]: _spent, ...flags } = s.flags;
      s = {
        ...s,
        flags,
        commands: s.commands.map(c => (c.id === command.id ? {
          ...c,
          extended: true,
          // A new year: men turned down may ask again.
          refused: [],
          grantedSeason: s.turnNumber,
          expiresSeason: s.turnNumber + seasonsToConsularYearEnd(s.seasonIndex),
          warChest: c.warChest + C.extensionWarChestTopUp,
        } : c)),
      };
      events.push(`The Senate extends the command of ${name}.`);
    } else if (s.bills.some(b => b.id === `${EXTENSION_BILL_PREFIX}${command.id}`)) {
      // The Senate has not sat on it: he stays until it does.
      events.push(`The Senate has not voted: ${name} stays in command.`);
    } else {
      s = lapse(s, command);
      if (command.holderOwner === 'player') {
        notice('evt-command-lapsed', 'Your Command Ends',
          `The consular year is over and the Senate has not extended the command of ${name}. The army passes to the new consuls.`);
      }
      events.push(`The command of ${name} ends.`);
    }
  }

  s = { ...s, clans: seatConsuls(s) };
  if (!isAtWar(s)) return { state: s, events };

  // A man of the house elected late (an omen puts the count off) takes over
  // from whoever was seated in his place.
  const consuls = sittingConsuls(s);
  if (consuls.some(k => k.owner === 'player' && !s.commands.some(c => c.holderId === k.id))) {
    const displaced = s.commands.find(c => !c.extended && c.holderOwner === 'rome_rival'
      && !consuls.some(k => k.id === c.holderId));
    if (displaced) s = lapse(s, displaced);
  }

  const open = CONSUL_SEATS - s.commands.filter(c => !c.extended).length;
  const waiting = consuls.filter(k => !s.commands.some(c => c.holderId === k.id));
  for (const consul of waiting.slice(0, Math.max(0, open))) {
    const id = `command-${s.turnNumber}-${consul.id}`;
    const command: Command = {
      id,
      holderId: consul.id,
      holderOwner: consul.owner,
      grantedSeason: s.turnNumber,
      expiresSeason: s.turnNumber + seasonsToConsularYearEnd(s.seasonIndex),
      battlesWon: 0,
      battlesLost: 0,
      warChest: C.grantWarChest,
      posts: [],
      petitions: consul.owner === 'player' ? drawPetitions(s.clans, id, rng) : [],
      refused: [],
    };
    const name = commandHolderName(s, command);
    s = {
      ...s,
      armies: raiseLegion(s, consul, name, rng),
      family: actedFor(s.family, consul.id, 'command', s.turnNumber),
      commands: [...s.commands, command],
      imperium: consul.owner === 'player' ? s.imperium + C.grantImperium : s.imperium,
    };
    events.push(consul.owner === 'player'
      ? `The consul ${name} takes a command (+${C.grantImperium} Imperium, a state legion and a ${C.grantWarChest}-${MONEY.many} war chest).`
      : `The consul ${name} takes a command.`);
  }

  for (const command of s.commands) {
    if (command.expiresSeason - s.turnNumber !== 1) continue;
    if (s.bills.some(b => b.id === `${EXTENSION_BILL_PREFIX}${command.id}`)) continue;
    s = { ...s, bills: [...s.bills, extensionBill(s, command)] };
    events.push(`The Senate is asked whether to extend the command of ${commandHolderName(s, command)}.`);
  }

  const served = [
    ...(s.armies ?? []).map(a => a.commanderId ?? ''),
    ...s.commands.flatMap(c => [c.holderId, ...c.posts.filter(p => p.side === 'family').map(p => p.personId)]),
  ];
  // A member of staff on a post has served the year too.
  const staff = (s.staff ?? []).map(x => (x.away && !(x.warService ?? []).includes(s.year)
    ? { ...x, warService: [...(x.warService ?? []), s.year] }
    : x));
  s = { ...s, family: recordService(s.family, served, s.year), ...(s.staff ? { staff } : {}) };

  return { state: s, events };
}

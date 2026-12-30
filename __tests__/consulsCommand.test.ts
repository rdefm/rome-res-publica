// The consuls' commands and the officer posts under them (v2 ticket 44).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { processSeason } from '../src/engine/turnSequencer';
import { generateAgenda } from '../src/engine/agendaEngine';
import { assignNpcConsul } from '../src/engine/npcConsulEngine';
import { useGameStore } from '../src/state/gameStore';
import { BALANCE } from '../src/data/balance';
import { REGIONS } from '../src/data/theatreMap';
import type { Character } from '../src/models/character';
import type { Clan, ClanLeader } from '../src/models/clan';
import type { WarState } from '../src/models/war';
import type { Army } from '../src/models/army';
import type { TheatreState } from '../src/models/theatre';
import type { Command } from '../src/models/command';
import { tickCommands, sittingConsuls, seatConsuls, EXTENSION_BILL_PREFIX } from '../src/engine/commandEngine';
import {
  petitionForPost, petitionOdds, postBarrier, appointFamily, answerPetition, canServeInRanks,
} from '../src/engine/officerEngine';
import type { GameState } from '../src/state/gameStore';

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeCrisisTrack(id: string, level: number) {
  return { id, level, tier: 0, namedCrisis: null } as const;
}
const CRISIS_ALL_ZERO = {
  war: makeCrisisTrack('war', 0),
  unrest: makeCrisisTrack('unrest', 0),
  constitution: makeCrisisTrack('constitution', 0),
  economy: makeCrisisTrack('economy', 0),
};

function makeCharacter(overrides: Partial<Character> = {}): Character {
  return {
    id: 'pc-1', name: 'Marcus', role: 'paterfamilias', isPlayer: true, age: 44,
    skills: { rhetoric: 6, martial: 4, intrigus: 5 },
    traits: [], ambition: null, relationship: 100, familyTrust: 100,
    officeId: null, heldOffices: [], corruptionScore: 0, inheritedTraits: [], ambitionIds: [], reputationScores: {},
    formalImperium: 0, militaryImperium: 0,
    raisedLegions: [], veterans: [],
    ...overrides,
  } as unknown as Character;
}

function makeLeader(overrides: Partial<ClanLeader> = {}): ClanLeader {
  return {
    id: 'leader-1', name: 'Leader', title: 'Senator', emoji: '👤', age: 50,
    sphere: 'politics', relationship: 0, favour: 0, blackmail: false, bias: 'optimates', rank: 'patrician',
    votes: 0, bio: '', skills: { rhetoric: 0, martial: 0, intrigus: 0 },
    heldOffices: [], currentOffice: null, turnsLeftInOffice: null,
    ...overrides,
  };
}

function makeClan(overrides: Partial<Clan> = {}): Clan {
  return {
    id: 'clan-1', name: 'Clan', gensName: 'Testia', sigil: '🏛', influence: 0,
    desc: '', leaders: [],
    ...overrides,
  };
}

function makeWar(overrides: Partial<WarState> = {}): WarState {
  return {
    id: 'war-carthage', active: true, enemyId: 'carthage', scale: 'major', provinceId: null,
    warScore: 0, startedTurn: 1, lastSetPieceTurn: -1, weariness: 0, pendingSetPiece: null,
    treaty: null, phase: 'opening', ignitedYear: -264, endedYear: null, terminalOutcome: null,
    peaceOffered: false, lastFundingOfferTurn: -100,
    ...overrides,
  } as unknown as WarState;
}

function makeTheatre(): TheatreState {
  const controllers = {} as TheatreState['controllers'];
  const musteredThisYear = {} as TheatreState['musteredThisYear'];
  for (const region of REGIONS) {
    controllers[region.id] = region.startingController;
    musteredThisYear[region.id] = 0;
  }
  return { controllers, contested: {} as TheatreState['contested'], musteredThisYear };
}

function makeCommand(overrides: Partial<Command> = {}): Command {
  return {
    id: 'command-1', holderId: 'pc-1', holderOwner: 'player',
    grantedSeason: 1, expiresSeason: 5, battlesWon: 0, battlesLost: 0,
    warChest: 100, posts: [], petitions: [], refused: [],
    ...overrides,
  };
}

function makeArmy(overrides: Partial<Army> = {}): Army {
  return {
    id: 'army-1', name: 'Legion', owner: 'rome_state', commanderId: 'pc-1',
    location: 'latium', stationedCityId: 'latium', units: [],
    stance: 'give_battle', ordersThisSeason: null, fatigued: false, unpaidSeasons: 0,
    ...overrides,
  };
}

function makeState(overrides: Partial<GameState> = {}): GameState {
  const base = {
    year: -264, turnNumber: 10, seasonIndex: 0,
    fides: 60, denarii: 300, imperium: 0,
    lifetimeDignitas: 20, lifetimeImperium: 60,
    popularesRel: 0, optimatesRel: 0,
    rome: { stability: 50, plebs: 60, treasury: 50 },
    crisisLevel: 0, crisis: CRISIS_ALL_ZERO,
    flags: {},
    family: [makeCharacter()],
    selectedCharacterId: 'pc-1', trainedThisSeason: [],
    bills: [], _expandedBill: null, _expandedType: null, billIdSeq: 0,
    clans: [], expandedClanId: null, selectedLeaderId: null,
    currentOffice: null, officeSeasons: 0, officeHolderId: null, heldOffices: [], campaigning: null,
    campaigningCharacterId: null, campaignVotes: {}, electionRivals: [], pendingAmbitionScopes: [],
    clients: [], ownedAssets: [], ambitions: [], legacyObjectives: [],
    patronTier: 0, trialQueue: [], familyReputations: {},
    activeLaws: [], passedBills: [],
    pendingEvents: [], activeEvent: null, pendingBirthNaming: null,
    log: [], cursusLog: [],
    seasonOverlayVisible: false, seasonOverlayEvents: [],
    cities: [], senateResponse: null,
    npcConsul: null,
    tribuneHolder: null, tribuneImmunity: false, tribuneSeasonsServed: 0, tribuneHostilityDebt: {},
    lastOfficeActionResult: null,
    consulAuthorityActive: false, consulAuthoritySeasonsRemaining: 0, npcTribuneActive: false,
    activeCampaignExists: false, familyHasTroops: false, anyProvinceHasRoads: false,
    triumphBillInQueue: false, npcConsulExists: false, consultatumUsedThisTerm: false,
    senatePacked: false, dictatorOverstaySeasons: 0,
    wars: [makeWar()],
    // Campaign Map plan, Chunk C1–C4
    theatre: makeTheatre(),
    armies: [] as Army[],
    commands: [] as Command[],
    obligations: [],
    senate: { status: 'member' },
  };
  return { ...base, ...overrides } as unknown as GameState;
}

const cmd = BALANCE.campaign.command;
const officers = BALANCE.campaign.officers;
const rng = () => 0.5;

/** Two sitting consuls and a third leader. */
const romanClans = () => [makeClan({
  leaders: [
    makeLeader({ id: 'consul-a', name: 'A', currentOffice: 'consul', turnsLeftInOffice: 4 }),
    makeLeader({ id: 'consul-b', name: 'B', currentOffice: 'consul', turnsLeftInOffice: 4 }),
    makeLeader({ id: 'other', name: 'C' }),
  ],
})];

const npcCommand = (overrides: Partial<Command> = {}) =>
  makeCommand({ holderId: 'consul-a', holderOwner: 'rome_rival', ...overrides });

const son = (overrides: Partial<Character> = {}) =>
  makeCharacter({ id: 'son', name: 'Gaius', role: 'son', isPlayer: false, age: 20, ...overrides });

describe('the consuls', () => {
  test('both seats are filled from the leaders', () => {
    const clans = seatConsuls(makeState({
      clans: [makeClan({ leaders: [makeLeader({ id: 'a' }), makeLeader({ id: 'b' }), makeLeader({ id: 'c' })] })],
    }));
    expect(clans[0].leaders.filter(l => l.currentOffice === 'consul')).toHaveLength(2);
  });

  test('a man of the house takes one seat', () => {
    const state = makeState({ currentOffice: 'consul', officeHolderId: 'pc-1', clans: romanClans() });
    expect(sittingConsuls(state).map(c => c.id)).toEqual(['pc-1', 'consul-a']);
  });
});

describe('taking a command', () => {
  test('each consul takes one, with a legion and a war chest', () => {
    const { state } = tickCommands(makeState({ clans: romanClans() }), rng);
    expect(state.commands.map(c => c.holderId)).toEqual(['consul-a', 'consul-b']);
    for (const command of state.commands) {
      expect(command.warChest).toBe(cmd.grantWarChest);
      const army = state.armies.find(a => a.commanderId === command.holderId)!;
      expect(army.units).toHaveLength(cmd.grantStateCohorts);
      expect(army.owner).toBe('rome_rival');
    }
    expect(state.imperium).toBe(0);
  });

  test('a consul of the house gains imperium, petitions and service', () => {
    const state = makeState({
      currentOffice: 'consul', officeHolderId: 'pc-1', clans: romanClans(),
    });
    const next = tickCommands(state, rng).state;
    const ours = next.commands.find(c => c.holderOwner === 'player')!;
    expect(next.imperium).toBe(cmd.grantImperium);
    expect(ours.petitions.length).toBeGreaterThan(0);
    expect(next.family[0].warService).toEqual([-264]);
  });

  test('nobody takes a command in peacetime', () => {
    const { state } = tickCommands(makeState({ clans: romanClans(), wars: [] }), rng);
    expect(state.commands).toHaveLength(0);
  });

  test('a legion left without a commander is taken over, not duplicated', () => {
    const spare = makeArmy({ id: 'army-command-1', commanderId: null });
    const { state } = tickCommands(makeState({ clans: romanClans(), armies: [spare] }), rng);
    expect(state.armies).toHaveLength(2);
    expect(state.armies.find(a => a.id === 'army-command-1')!.units).toHaveLength(cmd.grantStateCohorts);
  });
});

describe('timing', () => {
  test('a command granted a season before it ends can still be extended', () => {
    const { state } = tickCommands(makeState({ clans: romanClans(), seasonIndex: 2 }), rng);
    expect(state.bills.filter(b => b.id.startsWith(EXTENSION_BILL_PREFIX))).toHaveLength(2);
  });

  test('a consul of the house elected late takes over from a stand-in', () => {
    const state = makeState({
      currentOffice: 'consul', officeHolderId: 'pc-1', clans: romanClans(),
      commands: [npcCommand({ expiresSeason: 14 }), npcCommand({ id: 'command-2', holderId: 'consul-b', expiresSeason: 14 })],
    });
    const next = tickCommands(state, rng).state;
    expect(next.commands.map(c => c.holderId).sort()).toEqual(['consul-a', 'pc-1']);
  });

  test('his seat is not refilled while his command runs', () => {
    const state = makeState({ clans: romanClans().map(c => ({ ...c, leaders: [c.leaders[0], c.leaders[2]] })), commands: [makeCommand({ expiresSeason: 14 })] });
    expect(sittingConsuls({ ...state, clans: seatConsuls(state) }).map(c => c.id)).toEqual(['pc-1', 'consul-a']);
  });

  test('the sitting consul is named the pater\'s colleague', () => {
    expect(assignNpcConsul(makeState({ clans: romanClans() })).npcConsul?.leaderId).toBe('consul-a');
  });

  test('petitions and an extension reach the agenda', () => {
    const command = makeCommand({ petitions: [{ id: 'p', leaderId: 'other', kind: 'prefect' }] });
    const bills = [{ id: `${EXTENSION_BILL_PREFIX}command-1`, name: 'Extend it' }] as GameState['bills'];
    const ids = generateAgenda({ ...useGameStore.getState(), commands: [command], bills }).map(i => i.id);
    expect(ids).toContain('agenda-command-petitions');
    expect(ids).toContain(`agenda-command-extension-${EXTENSION_BILL_PREFIX}command-1`);
  });

  test('a Tribune cannot be sent to the ranks', () => {
    const state = makeState({ family: [makeCharacter(), son()], tribuneHolder: 'son' });
    expect(canServeInRanks(state, state.family[1])).toBe(false);
  });
});

describe('the end of a command', () => {
  test('the Senate is asked to extend it a season before it ends', () => {
    const state = makeState({ clans: romanClans(), commands: [npcCommand({ expiresSeason: 11 })] });
    const next = tickCommands(state, rng).state;
    const bill = next.bills.find(b => b.id === `${EXTENSION_BILL_PREFIX}command-1`)!;
    expect(bill.vote).toBe('senate');
  });

  test('an extension passed keeps it, and the new consuls still get commands', () => {
    const state = makeState({
      clans: romanClans(), seasonIndex: 3, commands: [npcCommand({ holderId: 'other', expiresSeason: 10 })],
      flags: { 'command-extended-command-1': true },
    });
    const next = tickCommands(state, rng).state;
    expect(next.commands.map(c => c.holderId)).toEqual(['other', 'consul-a', 'consul-b']);
    expect(next.commands[0]).toMatchObject({
      extended: true, expiresSeason: 14, warChest: 100 + cmd.extensionWarChestTopUp,
    });
  });

  test('he stays in command while the Senate has not voted', () => {
    const bills = [{ id: `${EXTENSION_BILL_PREFIX}command-1` }] as GameState['bills'];
    const state = makeState({ clans: romanClans(), commands: [npcCommand({ expiresSeason: 10 })], bills });
    expect(tickCommands(state, rng).state.commands.map(c => c.holderId)).toContain('consul-a');
  });

  test('another man standing for office does not become consul', () => {
    const state = makeState({
      currentOffice: 'consul', officeHolderId: 'pc-1', campaigningCharacterId: 'son',
      family: [makeCharacter(), son()], clans: romanClans(),
    });
    expect(sittingConsuls(state)[0].id).toBe('pc-1');
  });

  test('without one the army is left leaderless', () => {
    const state = makeState({
      clans: romanClans(), wars: [], commands: [makeCommand({ expiresSeason: 10 })], armies: [makeArmy()],
    });
    const next = tickCommands(state, rng).state;
    expect(next.commands).toHaveLength(0);
    expect(next.armies[0].commanderId).toBeNull();
  });

  test('it falls vacant when its holder dies', () => {
    const state = makeState({
      wars: [], commands: [makeCommand({ holderId: 'gone' })], armies: [makeArmy({ commanderId: 'gone' })],
    });
    const next = tickCommands(state, rng).state;
    expect(next.commands).toHaveLength(0);
    expect(next.armies[0].commanderId).toBeNull();
  });

  test('an extension the Senate passes holds through the season it ends', () => {
    const command = npcCommand({ expiresSeason: 12, battlesWon: 3 });
    const state = makeState({ clans: romanClans(), seasonIndex: 1, commands: [command] });
    const asked = processSeason(state).nextState;
    expect(asked.bills.some(b => b.id === `${EXTENSION_BILL_PREFIX}command-1`)).toBe(true);
    const after = processSeason(asked).nextState;
    expect(after.commands.find(c => c.id === 'command-1')?.extended).toBe(true);
  });
});

describe('officer posts', () => {
  const base = (overrides: Partial<GameState> = {}) => makeState({
    clans: romanClans(), commands: [npcCommand()],
    family: [makeCharacter(), son({ warService: [-265] })], ...overrides,
  });

  test('tribune and prefect need service, legate needs a senator', () => {
    const state = base({ family: [makeCharacter(), son()] });
    const [command] = state.commands;
    const [pater, young] = state.family;
    expect(postBarrier(state, command, young, 'military-tribune')).toMatch(/served/);
    expect(postBarrier(state, command, young, 'legate')).toMatch(/senator/);
    expect(postBarrier(state, command, pater, 'legate')).toBeNull();
    expect(canServeInRanks(state, young)).toBe(true);
  });

  test('a Tribune may not take a post', () => {
    const state = base({ tribuneHolder: 'son' });
    expect(postBarrier(state, state.commands[0], state.family[1], 'prefect')).toMatch(/Tribune/);
  });

  test('martial, regard, service and favours all raise the odds', () => {
    const state = base();
    const odds = (s: GameState, man = s.family[1], favour = false) =>
      petitionOdds(s, s.commands[0], man, 'prefect', favour);
    const plain = odds(state);
    expect(odds(state, son({ warService: [-265], skills: { rhetoric: 0, martial: 9, intrigus: 0 } })))
      .toBeGreaterThan(plain);
    expect(odds(state, son({ warService: [-266, -265] }))).toBeGreaterThan(plain);
    expect(odds(state, state.family[1], true)).toBeCloseTo(plain + officers.favourBonus);
    const warm = base();
    warm.clans[0].leaders[0].relationship = 40;
    expect(odds(warm)).toBeGreaterThan(plain);
  });

  test('a refusal stands for the rest of the command', () => {
    const result = petitionForPost(base(), 'command-1', 'son', 'prefect', false, () => 0.99)!;
    expect(result.granted).toBe(false);
    const after = { ...base(), ...result.patch } as GameState;
    expect(petitionForPost(after, 'command-1', 'son', 'prefect', false, () => 0)).toBeNull();
  });

  test('a post asked as a favour leaves the house in debt', () => {
    const result = petitionForPost(base(), 'command-1', 'son', 'prefect', true, () => 0)!;
    expect(result.patch.commands![0].posts[0]).toMatchObject({ personId: 'son', kind: 'prefect' });
    expect(result.patch.obligations![0]).toMatchObject({ personId: 'consul-a', direction: 'youOwe' });
  });

  test('or calls in one the consul owes', () => {
    const owed = {
      id: 'o', personId: 'consul-a', personName: 'A', clanId: 'clan-1', direction: 'theyOwe' as const,
      reason: 'r', madeTurn: 1, madeYear: -264, madeSeasonIndex: 0,
    };
    const result = petitionForPost(base({ obligations: [owed] }), 'command-1', 'son', 'prefect', true, () => 0)!;
    expect(result.patch.obligations).toHaveLength(1);
    expect(result.patch.obligations![0].settled?.how).toBe('spent');
  });

  test('a consul of the house names his own men and answers petitions', () => {
    const command = makeCommand({ petitions: [{ id: 'p', leaderId: 'other', kind: 'prefect' }] });
    const state = base({ commands: [command] });
    expect(appointFamily(state, 'command-1', 'son', 'military-tribune')!.patch.commands![0].posts).toHaveLength(1);

    const granted = answerPetition(state, 'command-1', 'p', true)!.patch;
    expect(granted.obligations![0]).toMatchObject({ personId: 'other', direction: 'theyOwe' });
    expect(granted.commands![0].petitions).toHaveLength(0);

    const refused = answerPetition(state, 'command-1', 'p', false)!.patch;
    expect(refused.clans![0].leaders[2].relationship).toBe(-officers.refusalRegard);
  });
});

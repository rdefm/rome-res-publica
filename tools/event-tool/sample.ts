// A starting state to preview and play events from: a new Junii Bruti or Sergii
// family, with whatever the writer changes. It holds only what a card or an
// effect can read.

import { STARTING_FAMILY } from '../../src/data/startingFamily';
import { STARTING_CLANS } from '../../src/data/startingClans';
import { START_DEFINITIONS } from '../../src/data/startDefinitions';
import { fillCast } from '../../src/engine/castEngine';
import { evalCondition } from '../../src/engine/eventEngine';
import { viewCard } from '../../src/engine/cardRunner';
import type { GameState } from '../../src/state/gameStore';
import type { CrisisTrackId } from '../../src/models/crisis';
import type { BlockId, DayOptionId } from '../../src/models/day';
import type { Client, ClientType } from '../../src/models/client';
import type { EventPackage } from '../../src/models/eventPackage';
import type { EventCast } from '../../src/models/event';
import type { HouseholdRoleId } from '../../src/models/staff';
import { offeredStaff } from '../../src/engine/staffJoin';
import { staffRole } from '../../src/engine/staffRoleLookup';
import { STAFF_ROLES } from '../../src/data/staffRoles';
import { heldTraits } from '../../src/engine/traitEngine';

export const FAMILIES = { standard: 'Brutii', sergii: 'Sergii' } as const;
export type FamilyId = keyof typeof FAMILIES;

export const CRISIS_TRACKS: CrisisTrackId[] = ['war', 'unrest', 'constitution', 'economy'];
export const CLIENT_TYPES: Array<[ClientType, string]> = [
  ['muscle', 'Muscle'], ['publicSupport', 'Public support'], ['votingSway', 'Voting sway'],
];

/** Every field left out keeps the new family's own value. */
export interface SampleOptions {
  family?: FamilyId;
  season?: number;
  denarii?: number;
  fides?: number;
  imperium?: number;
  lifetimeDignitas?: number;
  crisisLevel?: number;
  rome?: Partial<Record<'stability' | 'plebs' | 'treasury', number>>;
  crisis?: Partial<Record<CrisisTrackId, number>>;
  office?: string;
  campaigning?: boolean;
  governing?: boolean;
  flags?: string[];
  assets?: string[];
  day?: Partial<Record<BlockId, DayOptionId>>;
  /** How many clients of each type; left out keeps the family's own. */
  clients?: Partial<Record<ClientType, number>>;
  /** Leader ids who owe the family a favour, and whom the family owes. */
  owed?: string[];
  owing?: string[];
  /** Leader id to how that leader regards the family. */
  regard?: Record<string, number>;
  strain?: number;
  illSeasons?: number;
  /** Strain on every relative and clan leader. */
  otherStrain?: number;
  /** Loyalty of every relative and member of staff. */
  loyalty?: number;
  /** Household roles that are filled. */
  staff?: HouseholdRoleId[];
  /** A trait every one of them has. */
  staffTrait?: string;
}

/** The game's own new-game values (INITIAL_STATE in the store, which cannot be
 *  bundled here; the tests hold the two together). */
const NEW_GAME = {
  denarii: 200,
  fides: 30,
  imperium: 0,
  lifetimeDignitas: 0,
  crisisLevel: 15,
  rome: { stability: 70, plebs: 60, treasury: 50 },
  crisis: { war: 20, unrest: 10, constitution: 5, economy: 15 },
  gensName: 'Junia',
  gensSurname: 'Brutus',
  gensPlural: 'Junii',
  family: STARTING_FAMILY,
  clients: [] as Client[],
};

const SPARE_NAMES = ['Titus', 'Gaius', 'Lucius', 'Aulus', 'Decimus', 'Sextus'];

/** The start's own clients, trimmed or added to until each type has its count. */
function clientsFor(own: Client[], counts: SampleOptions['clients']): Client[] {
  return CLIENT_TYPES.flatMap(([type]) => {
    const have = own.filter(c => c.type === type);
    const want = counts?.[type] ?? have.length;
    const extra = Array.from({ length: Math.max(0, want - have.length) }, (_, i) =>
      ({ id: `sample-${type}-${i}`, name: SPARE_NAMES[i % SPARE_NAMES.length], type, 
      bonus: {}, acquiredTurn: 0, flavourTitle: 'Client', flavourText: '' }));
    return [...have.slice(0, want), ...extra];
  });
}

export function sampleState(options: SampleOptions = {}): GameState {
  const start = START_DEFINITIONS.find(s => s.id === (options.family ?? 'standard'))!;
  const base = { ...NEW_GAME, ...(start.stateOverrides as Partial<typeof NEW_GAME>) };
  const owe = (ids: string[] = [], direction: 'theyOwe' | 'youOwe') =>
    ids.map(personId => ({ id: `sample-${direction}-${personId}`, personId, direction, reason: 'Sample' }));

  return {
    gensName: base.gensName,
    gensSurname: base.gensSurname,
    gensPlural: base.gensPlural,
    family: base.family.map(c => (c.isPlayer
      ? { ...c, strain: options.strain ?? c.strain, illSeasons: options.illSeasons ?? c.illSeasons,
          officeId: options.office || c.officeId }
      : { ...c, strain: options.otherStrain ?? c.strain, loyalty: options.loyalty ?? c.loyalty })),
    clans: STARTING_CLANS.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => ({
        ...l, relationship: options.regard?.[l.id] ?? l.relationship, strain: options.otherStrain ?? l.strain,
      })),
    })),
    clients: clientsFor(base.clients, options.clients),
    staff: (options.staff ?? []).map(role => {
      const person = offeredStaff({ rngSeed: 0, turnNumber: 1 }, role, staffRole(role)!.names[0]);
      return {
        ...person,
        loyalty: options.loyalty ?? person.loyalty,
        traits: options.staffTrait ? heldTraits([options.staffTrait], 'birth') : [],
      };
    }),
    denarii: options.denarii ?? base.denarii,
    fides: options.fides ?? base.fides,
    imperium: options.imperium ?? base.imperium,
    lifetimeDignitas: options.lifetimeDignitas ?? base.lifetimeDignitas,
    crisisLevel: options.crisisLevel ?? base.crisisLevel,
    rome: { ...NEW_GAME.rome, ...options.rome },
    crisis: Object.fromEntries(CRISIS_TRACKS.map(id =>
      [id, { id, level: options.crisis?.[id] ?? NEW_GAME.crisis[id], tier: 0, namedCrisis: null }])),
    seasonIndex: options.season ?? 0,
    turnNumber: 1,
    year: -264,
    rngSeed: 0,
    flags: Object.fromEntries((options.flags ?? []).map(f => [f, true])),
    ownedAssets: (options.assets ?? []).map(definitionId => ({ definitionId })),
    seasonPlan: Object.fromEntries(Object.entries(options.day ?? {}).map(([block, option]) => [block, { option }])),
    campaigning: options.campaigning ? 'consul' : null,
    campaignVotes: {},
    cities: options.governing ? [{ id: 'sample-city', playerGovernor: {} }] : [],
    obligations: [...owe(options.owed, 'theyOwe'), ...owe(options.owing, 'youOwe')],
    popularesRel: 0,
    optimatesRel: 0,
    house: { furnishings: [], shops: [], improvedShops: [] },
    activeEvent: null,
    pendingEvents: [],
    scheduledFollowUps: [],
    cases: [],
    caseWork: [],
    bills: [],
    passedBills: [],
    wars: [],
    latentSecrets: [],
    cadetBranch: null,
    pendingSuccession: null,
  } as unknown as GameState;
}

/** The same people every time, so the preview does not jump about. */
export function sampleCast(pkg: EventPackage, options: SampleOptions = {}): EventCast {
  const state = sampleState(options);
  // A new family may hold nobody with the trait asked for; the preview still
  // needs names.
  const anyone = (pkg.cast ?? []).map(r => (r.from === 'client' ? r : { ...r, trait: undefined, withoutTrait: undefined, loyalty: undefined }));
  const staffed = sampleState({ ...options, staff: STAFF_ROLES.map(r => r.id) });
  return fillCast(pkg.cast ?? [], state, () => 0) ?? fillCast(anyone, staffed, () => 0) ?? {};
}

export interface FamilyOdds {
  /** By choice id, for the choices decided by a check or locked. */
  choices: Record<string, { odds?: number; locked?: string }>;
  /** Why the event could not arrive for this family at all. */
  barred: string[];
}

/** How a card reads for a new family, and whether the event could reach it. */
export function familyOdds(pkg: EventPackage, cardId: string, family: FamilyId): FamilyOdds {
  const options = { family };
  const state = sampleState(options);
  const view = viewCard(pkg, cardId, state, sampleCast(pkg, options));
  const barred: string[] = [];
  if (pkg.trigger === 'season' && pkg.weight === 0) barred.push('its weight is 0');
  if (pkg.seasons?.length === 0) barred.push('it has no season');
  const unmet = pkg.conditions.filter(c => !evalCondition(c, state)).length;
  if (unmet) barred.push(`${unmet} of its conditions do not hold at the start`);
  if (pkg.cast && !fillCast(pkg.cast, state, () => 0)) barred.push('there is no one to fill its cast');
  return {
    choices: Object.fromEntries((view?.choices ?? []).map(c => [c.id, { odds: c.odds, locked: c.locked }])),
    barred,
  };
}

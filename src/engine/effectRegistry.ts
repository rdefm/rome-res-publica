// ─── Effect token registry ───────────────────────────────────────────────────
// Every token an effect string may contain, with its arguments and what it
// does. resourceEngine.applyEffectString dispatches through this and nothing
// else, so adding a token means adding one entry here. An entry marked `noop`
// is accepted and deliberately changes nothing.

import { getCityDefinition } from '../data/cityDefinitions';
import { changeLoyalty, changeLoyaltyOf, changeRegard } from './loyaltyEngine';
import { MAMERTINE_QUESTION_ID, MAMERTINE_QUESTION_NAME } from '../data/senateDebate';
import { debateTally } from './senateDebateEngine';
import { failedThisYear, sideFixed } from './assemblyEngine';
import type { RngFn } from '../utils/seededRng';
import type { GameState } from '../state/gameStore';
import type { Client, ClientType } from '../models/client';
import type { EventInstance } from '../models/event';
import type { CrisisTrackId } from '../models/crisis';
import type { WarState, WarScale } from '../models/war';
import type { Bill } from '../models/bill';
import type { SecretType } from '../models/secret';
import type { EpilogueOutcome } from '../models/epilogue';
import type { Character } from '../models/character';
import type { ObligationDirection } from '../models/relationship';
import { buildClient, generateClientName } from './clientEngine';
import { applyTrackDelta } from './crisisEngine';
import { applySuccession, inheritTies, listInheritance, promoteCadetToParterfamilias } from './inheritanceEngine';
import { buildInheritanceBody } from '../data/successionEvents';
import { generateLatentSecret } from './secretEngine';
import { castFor } from './castEngine';
import { leaveHouse } from './houseBreakEngine';
import { reduceMisfortune } from './houseEngine';
import { addObligation, settleObligation } from './relationshipEngine';
import { tokenizeSegment } from './effectTokens';
import type { EffectToken, TokenForm } from './effectTokens';
import { BALANCE } from '../data/balance';
import { changeTrait, describeTraitChange, findPerson, knownChanges } from './traitEngine';
import { attendFamily, revealHidden } from './staffAssign';
import { offeredStaff, takeRole } from './staffJoin';
import { STAFF_ROLES } from '../data/staffRoles';
import type { HouseholdRoleId, Staff } from '../models/staff';
import { changeStrain } from './strainEngine';
import { moveKnowledge } from './personalAmbitionEngine';
import { actedFor } from './ambitionActEngine';
import type { ClanLeader } from '../models/clan';

export interface ApplyEffectOptions {
  /** Source for any roll an effect token makes (new client name and bonus). */
  rng: RngFn;
  previewClientName?: string;
  instance?: EventInstance | null;
  /** The man who acted: personal results (corruption, skills, secrets) are
   *  his. The paterfamilias when no one else is named. */
  actorId?: string;
  /** What is doing this, told to the player with any trait it changes. */
  reason?: string;
}

export type EffectPatch = Partial<GameState> & { _addClient?: Client; _removeClient?: string };

interface EffectContext extends ApplyEffectOptions {
  /** State before the whole effect string. */
  state: GameState;
  /** Changes made by earlier segments; handlers write into it. */
  patch: EffectPatch;
}

/** What an argument names, for the content lint to resolve. Not checked at
 *  runtime: successor leaders and the like have generated ids. */
export type EffectRef =
  | 'event' | 'leader' | 'city' | 'enemy' | 'client' | 'character' | 'person' | 'trait'
  /** One of the household staff, and a relative or one of them. */
  | 'staff' | 'loyal';

export interface ParamSpec {
  name: string;
  accepts: (raw: string) => boolean;
  optional?: boolean;
  ref?: EffectRef;
}

export interface EffectTokenSpec {
  form: TokenForm;
  /** Colon-form arguments, in order. Delta form always takes one signed amount. */
  params: ParamSpec[];
  /** Extra rule across arguments, on top of each param's own. */
  usage?: { allows: (args: string[]) => boolean; text: string };
  apply: (ctx: EffectContext, args: string[]) => void;
  noop?: true;
}

// ─── Argument specs ──────────────────────────────────────────────────────────

const text = (name: string, ref?: EffectRef): ParamSpec => ({ name, ref, accepts: raw => raw !== '' });
const int = (name: string): ParamSpec => ({ name, accepts: raw => /^[+-]?\d+$/.test(raw) });
const decimal = (name: string): ParamSpec => ({ name, accepts: raw => /^[+-]?\d+(\.\d+)?$/.test(raw) });
const oneOf = (name: string, values: readonly string[]): ParamSpec => ({
  name,
  accepts: raw => values.includes(raw),
});
const optional = (spec: ParamSpec): ParamSpec => ({ ...spec, optional: true });

// Keyed records so a new union member fails the type check until listed.
const keysOf = <K extends string>(record: Record<K, true>): K[] => Object.keys(record) as K[];
const CLIENT_TYPES = keysOf<ClientType>({ muscle: true, publicSupport: true, votingSway: true });
const SECRET_TYPES = keysOf<SecretType>({
  affair: true, impiety: true, embezzlement: true, electoral_fraud: true,
  provincial_plunder: true, violence: true,
});
const WAR_SCALES = keysOf<WarScale>({ major: true, local: true });
const DIRECTIONS = keysOf<ObligationDirection>({ theyOwe: true, youOwe: true });
const EPILOGUES = keysOf<EpilogueOutcome>({
  victory: true, exhaustion: true, humbled: true, republic_falls: true, gens_ends: true,
});

// ─── Handler helpers ─────────────────────────────────────────────────────────

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function delta(apply: (ctx: EffectContext, amount: number) => void): EffectTokenSpec {
  return { form: 'delta', params: [], apply: (ctx, args) => apply(ctx, parseInt(args[0], 10)) };
}

function colon(params: ParamSpec[], apply: EffectTokenSpec['apply']): EffectTokenSpec {
  return { form: 'colon', params, apply };
}

function bare(apply: (ctx: EffectContext) => void): EffectTokenSpec {
  return { form: 'bare', params: [], apply };
}

/** Passes the dead man's ties to the new head of the house and queues the
 *  notice saying what came with them. */
function passOnTies(state: GameState, patch: EffectPatch, rng: RngFn) {
  const { patch: ties, waveringIds } = inheritTies({ ...state, ...patch } as GameState, rng);
  Object.assign(patch, ties);
  const now = { ...state, ...patch } as GameState;
  patch.pendingEvents = [...(now.pendingEvents ?? []), {
    defId: 'evt-succession-inheritance',
    firedAtTurn: now.turnNumber,
    targetCharacterId: now.family.find(c => c.isPlayer)?.id ?? '',
    bodyText: buildInheritanceBody(listInheritance(now, waveringIds)),
  }];
}

function actorOf({ state, patch, actorId }: EffectContext): Character | undefined {
  const family = patch.family ?? state.family;
  return family.find(c => c.id === actorId) ?? family.find(c => c.isPlayer);
}

function updateActor(ctx: EffectContext, update: (c: Character) => Character) {
  const id = actorOf(ctx)?.id;
  ctx.patch.family = (ctx.patch.family ?? ctx.state.family).map(c => (c.id === id ? update(c) : c));
}

function romeStat(stat: keyof GameState['rome']): EffectTokenSpec {
  return delta(({ state, patch }, amount) => {
    const rome = patch.rome ?? state.rome;
    patch.rome = { ...state.rome, ...patch.rome, [stat]: clamp(rome[stat] + amount, 0, 100) };
  });
}

function crisisTrack(trackId: CrisisTrackId): EffectTokenSpec {
  return delta(({ state, patch }, amount) => {
    const crisis = patch.crisis ?? state.crisis;
    patch.crisis = { ...crisis, [trackId]: applyTrackDelta(crisis[trackId], amount) };
  });
}

function factionRel(key: 'popularesRel' | 'optimatesRel'): EffectTokenSpec {
  return delta(({ state, patch }, amount) => {
    patch[key] = clamp((patch[key] ?? state[key]) + amount, -100, 100);
  });
}

const denarii = delta(({ state, patch }, amount) => {
  patch.denarii = Math.max(0, (patch.denarii ?? state.denarii) + amount);
});

// Legacy token — updates the backwards-compat scalar field. New content uses
// 'crisis-[trackId]±N'.
const legacyCrisis = delta(({ state, patch }, amount) => {
  patch.crisisLevel = clamp((patch.crisisLevel ?? state.crisisLevel) + amount, 0, 100);
});

/** 'rhetoric' trains the youngest non-player; the other skills the man who acted. */
function skillGrant(skill: 'rhetoric' | 'martial' | 'intrigus'): EffectTokenSpec {
  return delta((ctx, amount) => {
    const { state, patch } = ctx;
    const family = patch.family ?? state.family;
    const actorId = actorOf(ctx)?.id;
    const youngest = family.filter(c => !c.isPlayer).sort((a, b) => a.age - b.age)[0];
    const rhetoricTarget = youngest?.id ?? state.family.find(c => c.isPlayer)?.id;
    patch.family = family.map(char => {
      const targeted = skill === 'rhetoric' ? char.id === rhetoricTarget : char.id === actorId;
      if (!targeted) return char;
      return {
        ...char,
        skills: { ...char.skills, [skill]: Math.max(0, (char.skills[skill] ?? 0) + amount) },
      };
    });
  });
}

function updateLeader(
  ctx: EffectContext,
  leaderId: string,
  update: (leader: GameState['clans'][0]['leaders'][0]) => GameState['clans'][0]['leaders'][0],
) {
  ctx.patch.clans = (ctx.patch.clans ?? ctx.state.clans).map(clan => ({
    ...clan,
    leaders: clan.leaders.map(leader => (leader.id === leaderId ? update(leader) : leader)),
  }));
}

/** The relatives, leaders and staff as earlier segments have left them. */
const peopleOf = ({ state, patch }: EffectContext) => ({
  family: patch.family ?? state.family, clans: patch.clans ?? state.clans, staff: patch.staff ?? state.staff,
});

/** The member of staff named by id or by the role they hold. */
const staffNamed = (ctx: EffectContext, who: string) => findPerson({ staff: peopleOf(ctx).staff }, who) as Staff | undefined;

/** Writes the staff, and hands each relative those who now serve them. */
function putStaff(ctx: EffectContext, staff: Staff[]) {
  ctx.patch.staff = staff;
  ctx.patch.family = attendFamily(peopleOf(ctx).family, staff);
}

function replaceStaff(ctx: EffectContext, person: Staff) {
  putStaff(ctx, peopleOf(ctx).staff.map(s => (s.id === person.id ? person : s)));
}

/** Writes one of them back, whichever they are. */
function replacePerson(ctx: EffectContext, person: Character | ClanLeader | Staff) {
  const { family, staff } = peopleOf(ctx);
  if (family.some(c => c.id === person.id)) {
    ctx.patch.family = family.map(c => (c.id === person.id ? person as Character : c));
  } else if (staff?.some(s => s.id === person.id)) {
    replaceStaff(ctx, person as Staff);
  } else {
    updateLeader(ctx, person.id, () => person as ClanLeader);
  }
}

/** Gives or takes a trait, for a relative ('pater' included), a clan leader or
 *  one of the staff, and notes it for the season ledger. */
function traitToken(change: 'gain' | 'lose'): EffectTokenSpec {
  return colon([text('who', 'person'), text('traitId', 'trait')], (ctx, [who, traitId]) => {
    const { state, patch, reason } = ctx;
    const target = findPerson(peopleOf(ctx), who);
    if (!target) return;
    const { person, changes } = changeTrait(
      target, change === 'gain' ? { gain: traitId, source: 'event', from: reason } : { lose: traitId },
    );
    if (!changes.length) return;
    replacePerson(ctx, person);
    patch.pendingTraitReports = [
      ...(patch.pendingTraitReports ?? state.pendingTraitReports ?? []),
      ...knownChanges(target, changes).map(c => describeTraitChange(target.name, c, reason)),
    ];
  });
}

/** Raises or lowers the strain of a relative ('pater' included) or a clan
 *  leader. */
const strainToken = colon([text('who', 'person'), int('delta')], (ctx, [who, amount]) => {
  const target = findPerson(peopleOf(ctx), who);
  if (!target) return;
  const source = { text: ctx.reason ?? 'Events', amount: parseInt(amount, 10) };
  replacePerson(ctx, changeStrain(target, [source], ctx.state.turnNumber));
});

/** Moves what the player knows of a relative's or clan leader's ambition on or
 *  back, and notes it for the season ledger. The pater has none. */
const ambitionSteps = colon([text('who', 'person'), int('steps')], (ctx, [who, steps]) => {
  const { state, patch } = ctx;
  const target = findPerson(peopleOf(ctx), who);
  if (!target) return;
  const { person, notice } = moveKnowledge(target, parseInt(steps, 10));
  if (!notice) return;
  replacePerson(ctx, person);
  patch.pendingAmbitionReports = [...(patch.pendingAmbitionReports ?? state.pendingAmbitionReports ?? []), notice];
});
const ambitionToken: EffectTokenSpec = {
  ...ambitionSteps,
  usage: { allows: ([who]) => who !== 'pater', text: 'the paterfamilias has no hidden ambition' },
};

function updateCity(
  { state, patch }: EffectContext,
  cityId: string,
  update: (city: GameState['cities'][0]) => GameState['cities'][0],
) {
  patch.cities = (patch.cities ?? state.cities).map(c => (c.id === cityId ? update(c) : c));
}

function settle(how: 'spent' | 'cancelled'): EffectTokenSpec {
  return colon(
    [text('leaderId', 'leader'), oneOf('direction', DIRECTIONS)],
    ({ state, patch }, [leaderId, direction]) => {
      patch.obligations = settleObligation(
        patch.obligations ?? state.obligations, leaderId, direction as ObligationDirection, how, state.turnNumber,
      );
    },
  );
}

// ─── The registry ────────────────────────────────────────────────────────────

export const EFFECT_TOKENS: Record<string, EffectTokenSpec> = {
  // ── Resources and standing (key±N) ────────────────────────────────────────
  fides: delta(({ state, patch }, amount) => {
    patch.fides = Math.max(0, (patch.fides ?? state.fides) + amount);
  }),
  // Fides lost to an ill omen or a death in the family; the shrine softens it.
  misfortuneFides: delta(({ state, patch }, amount) => {
    const change = amount < 0 ? -reduceMisfortune(state.house, -amount) : amount;
    patch.fides = Math.max(0, (patch.fides ?? state.fides) + change);
  }),
  lifetimeDignitas: delta(({ state, patch }, amount) => {
    patch.lifetimeDignitas = Math.max(0, (patch.lifetimeDignitas ?? state.lifetimeDignitas) + amount);
  }),
  denarii,
  gold: denarii,
  crisis: legacyCrisis,
  crisisLevel: legacyCrisis,
  'crisis-war': crisisTrack('war'),
  'crisis-unrest': crisisTrack('unrest'),
  'crisis-constitution': crisisTrack('constitution'),
  'crisis-economy': crisisTrack('economy'),
  popularesRel: factionRel('popularesRel'),
  optimatesRel: factionRel('optimatesRel'),
  stability: romeStat('stability'),
  plebs: romeStat('plebs'),
  treasury: romeStat('treasury'),

  // ── Characters (key±N) ────────────────────────────────────────────────────
  corruption: delta((ctx, amount) =>
    updateActor(ctx, c => ({ ...c, corruptionScore: clamp((c.corruptionScore ?? 0) + amount, 0, 100) }))
  ),
  // The family's, not the acting man's: what musters and city events read.
  imperium: delta(({ state, patch }, amount) => {
    patch.imperium = Math.max(0, (patch.imperium ?? state.imperium) + amount);
  }),
  rhetoric: skillGrant('rhetoric'),
  martial: skillGrant('martial'),
  martialBonus: skillGrant('martial'),
  intrigus: skillGrant('intrigus'),

  // addTrait:who:traitId — who is a relative, a clan leader or 'pater'.
  addTrait: traitToken('gain'),
  removeTrait: traitToken('lose'),
  // strain:who:±N — who as for a trait.
  strain: strainToken,
  // ambition:who:±N — steps of knowledge; a relative or a clan leader.
  ambition: ambitionToken,

  // ── Household staff ───────────────────────────────────────────────────────
  // hireStaff:role:name — a named newcomer takes the role, and whoever held it
  // goes. The card says so before the choice is made.
  hireStaff: colon(
    [oneOf('role', STAFF_ROLES.map(r => r.id)), text('name')],
    (ctx, [role, name]) => {
      const now = { ...ctx.state, ...ctx.patch } as GameState;
      const newcomer = offeredStaff(now, role as HouseholdRoleId, name);
      putStaff(ctx, takeRole(now, newcomer, true)!.staff);
    },
  ),
  // dismissStaff:who — a household role, or a cast member of staff.
  dismissStaff: colon([text('who', 'staff')], (ctx, [who]) => {
    const person = staffNamed(ctx, who);
    if (person) putStaff(ctx, peopleOf(ctx).staff.filter(s => s !== person));
  }),
  // revealTrait:who — what was not clear about one of the staff comes out.
  revealTrait: colon([text('who', 'staff')], (ctx, [who]) => {
    const person = staffNamed(ctx, who);
    if (!person) return;
    const revealed = revealHidden(person);
    if (!revealed.notices.length) return;
    replaceStaff(ctx, revealed.person);
    ctx.patch.pendingTraitReports = [
      ...(ctx.patch.pendingTraitReports ?? ctx.state.pendingTraitReports ?? []),
      ...revealed.notices,
    ];
  }),

  // uncoverLeak:who — what that member of staff sold is found out.
  uncoverLeak: colon([text('who', 'staff')], (ctx, [who]) => {
    const person = staffNamed(ctx, who);
    if (!person) return;
    ctx.patch.secrets = (ctx.patch.secrets ?? ctx.state.secrets).map(
      s => (s.leakedBy === person.id ? { ...s, discovered: true } : s),
    );
  }),

  // ── Cadet branch ──────────────────────────────────────────────────────────
  cadetStanding: delta(({ state, patch }, amount) => {
    const cadet = patch.cadetBranch ?? state.cadetBranch;
    if (cadet) patch.cadetBranch = { ...cadet, standing: clamp(cadet.standing + amount, 0, 100) };
  }),
  continueAsCadet: bare(({ state, patch, rng }) => {
    const cadet = patch.cadetBranch ?? state.cadetBranch;
    if (!cadet) return;
    Object.assign(patch, promoteCadetToParterfamilias(cadet, { ...state, ...patch } as GameState, rng));
    passOnTies(state, patch, rng);
  }),
  cadetVisited: bare(({ state, patch }) => {
    const cadet = patch.cadetBranch ?? state.cadetBranch;
    if (!cadet) return;
    const metCount = cadet.metCount + 1;
    patch.cadetBranch = { ...cadet, metCount };
    if (metCount >= BALANCE.cadet.maxVisits) {
      patch.flags = { ...(patch.flags ?? state.flags), 'cadet-visits-exhausted': true };
    }
  }),

  // ── Flags and event chaining ──────────────────────────────────────────────
  // setFlag:flagKey:value — value can be true, false, or a number
  setFlag: colon(
    [text('flag'), { name: 'value', accepts: raw => raw === 'true' || raw === 'false' || /^-?\d+(\.\d+)?$/.test(raw) }],
    ({ state, patch }, [flag, raw]) => {
      const value: boolean | number = raw === 'true' ? true : raw === 'false' ? false : Number(raw);
      patch.flags = { ...(patch.flags ?? state.flags), [flag]: value };
    },
  ),
  clearFlag: colon([text('flag')], ({ state, patch }, [flag]) => {
    const flags = { ...(patch.flags ?? state.flags) };
    delete flags[flag];
    patch.flags = flags;
  }),
  // Queues another event: a choice can apply effects and chain to it.
  nextEvent: colon([text('eventId', 'event')], ({ state, patch, instance, rng }, [defId]) => {
    // A client lost earlier in this effect string is not yet out of the list.
    const clients = state.clients.filter(c => c.id !== patch._removeClient);
    const cast = castFor(defId, { ...state, ...patch, clients } as GameState, rng);
    if (cast === null) return; // nobody to play the parts
    const queued: EventInstance = {
      cast,
      defId,
      firedAtTurn: state.turnNumber,
      targetCharacterId: instance?.targetCharacterId ?? 'pc-1',
    };
    patch.pendingEvents = [...(patch.pendingEvents ?? state.pendingEvents), queued];
  }),

  // ── Clients ───────────────────────────────────────────────────────────────
  // addClient:type, or addClient:type:title:name for a named client.
  addClient: {
    // A named client needs both its title and its name.
    usage: { allows: args => args.length !== 2, text: 'addClient:type or addClient:type:title:name' },
    ...colon(
      [oneOf('type', CLIENT_TYPES), optional(text('title')), optional(text('name'))],
      (ctx, [type, title, name]) => {
        const { state, patch, rng, previewClientName } = ctx;
        const clientType = type as ClientType;
        const newId = () => `client-${state.turnNumber}-${Math.floor(rng() * 1e9)}`;
        if (name !== undefined) {
          patch._addClient = buildClient(newId(), name, clientType, title, 'Joined your household after the events of this season.', state.turnNumber, rng);
          return;
        }
        // Name before id: the order rolls are drawn in decides both.
        const drawn = previewClientName ?? generateClientName(clientType, state.clients, rng);
        patch._addClient = buildClient(newId(), drawn, clientType, 'Client', 'Met through circumstance.', state.turnNumber, rng);
      },
    ),
  },
  removeClient: colon([oneOf('type', CLIENT_TYPES)], ({ state, patch, instance }, [type]) => {
    const target = instance?.clientName
      ? state.clients.find(c => c.name === instance.clientName && c.type === type)
      : state.clients.filter(c => c.type === type).sort((a, b) => a.acquiredTurn - b.acquiredTurn)[0];
    if (target) patch._removeClient = target.id;
  }),

  // The client a package cast in a role; removeClient goes by type instead.
  loseClient: colon([text('clientId', 'client')], ({ patch }, [clientId]) => {
    patch._removeClient = clientId;
  }),
  // loyalty:who:±N — a relative's or one of the staff's; the pater has none.
  loyalty: colon([text('who', 'loyal'), int('delta')], (ctx, [id, amount]) => {
    const { state, patch, reason } = ctx;
    const member = staffNamed(ctx, id);
    if (member) {
      replaceStaff(ctx, changeLoyalty(member, parseInt(amount, 10), reason ?? 'Events', state.turnNumber));
      return;
    }
    patch.family = changeLoyaltyOf(
      patch.family ?? state.family, id, parseInt(amount, 10), reason ?? 'Events', state.turnNumber,
    );
  }),

  // leaveHouse:characterId — a relative breaks with the house for good, giving
  // up every post; the pater cannot.
  leaveHouse: colon([text('characterId', 'character')], ({ state, patch }, [id]) => {
    Object.assign(patch, leaveHouse({ ...state, ...patch } as GameState, id));
  }),

  // ── Clan leaders ──────────────────────────────────────────────────────────
  blackmail: colon([text('leaderId', 'leader')], ({ state, patch }, [leaderId]) => {
    patch.clans = (state.clans ?? []).map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => (l.id === leaderId ? { ...l, blackmail: true } : l)),
    }));
  }),
  // leaderRel:leaderId:delta — clamped to [−100, 100].
  leaderRel: colon([text('leaderId', 'leader'), int('delta')], (ctx, [leaderId, amount]) =>
    updateLeader(ctx, leaderId, l =>
      changeRegard(l, parseInt(amount, 10), ctx.reason ?? 'Events', ctx.state.turnNumber))
  ),
  // grantGroundwork:leaderId:amount — sets intelGroundwork to at least
  // `amount`; a head start toward a counter-Secret, never a reset.
  grantGroundwork: colon([text('leaderId', 'leader'), decimal('amount')], (ctx, [leaderId, amount]) =>
    updateLeader(ctx, leaderId, l => ({
      ...l,
      intelGroundwork: Math.max(l.intelGroundwork ?? 0, parseFloat(amount)),
    }))
  ),
  // createObligation:leaderId:theyOwe|youOwe:reason — the reason is shown to
  // the player as written, so it can hold no ':' or '|'.
  createObligation: colon(
    [text('leaderId', 'leader'), oneOf('direction', DIRECTIONS), text('reason')],
    ({ state, patch }, [leaderId, direction, reason]) => {
      patch.obligations = addObligation(
        patch.obligations ?? state.obligations, state, leaderId, direction as ObligationDirection, reason,
      );
    },
  ),
  spendObligation: settle('spent'),
  cancelObligation: settle('cancelled'),
  npcDignitas: {
    ...colon([text('leaderName'), int('amount')], (_ctx, [who, amount]) => {
      console.log(`[npcDignitas] ${who} gains ${amount} Dignitas (no-op)`);
    }),
    noop: true,
  },
  // bribeVotes:n — pledges the n biggest not-yet-pledged leaders 'for'. Only
  // meaningful mid-campaign; the originating event gates on 'campaigning'.
  bribeVotes: colon([int('n')], ({ state, patch }, [n]) => {
    const current = patch.campaignVotes ?? state.campaignVotes;
    const targets = state.clans
      .flatMap(c => c.leaders)
      .filter(l => current[l.id] !== 'for')
      .sort((a, b) => b.votes - a.votes)
      .slice(0, parseInt(n, 10));
    if (targets.length === 0) return;
    const bribed = { ...current };
    for (const l of targets) bribed[l.id] = 'for';
    patch.campaignVotes = bribed;
  }),

  // ── Secrets ───────────────────────────────────────────────────────────────
  // createLatentSecret:type:potency — a compromising fact the player took on;
  // secretEngine.latentSecretDiscoveryTick may later turn it into a Secret.
  createLatentSecret: colon(
    [oneOf('type', SECRET_TYPES), optional(oneOf('potency', ['1', '2', '3']))],
    (ctx, [type, potency]) => {
      const { state, patch, rng } = ctx;
      const actor = actorOf(ctx);
      if (!actor) return;
      const latent = generateLatentSecret(
        actor.id, actor.name, type as SecretType,
        parseInt(potency ?? '1', 10) as 1 | 2 | 3, state.turnNumber, rng,
      );
      patch.latentSecrets = [...(patch.latentSecrets ?? state.latentSecrets ?? []), latent];
    },
  ),

  // ── Succession ────────────────────────────────────────────────────────────
  // 'alt' is the "name a different heir" choice; it falls back to the default
  // heir when there is no other. With no eligible heir at all it does nothing
  // (the cadet-branch path handles that).
  succeedPaterfamilias: colon([oneOf('which', ['default', 'alt'])], ({ state, patch, rng }, [which]) => {
    const pending = state.pendingSuccession;
    const heirId = which === 'alt'
      ? (pending?.eligibleHeirIds[1] ?? pending?.eligibleHeirIds[0])
      : pending?.eligibleHeirIds[0];
    if (pending && heirId) {
      const isAlternative = which === 'alt' && heirId === pending.eligibleHeirIds[1];
      Object.assign(patch, applySuccession({ ...state, ...patch } as GameState, heirId, isAlternative));
      passOnTies(state, patch, rng);
    }
  }),
  setPendingEpilogue: colon([oneOf('outcome', EPILOGUES)], ({ patch }, [outcome]) => {
    patch.pendingEpilogue = outcome as EpilogueOutcome;
  }),

  // ── War ───────────────────────────────────────────────────────────────────
  // startWar:enemyId[:scale[:openingMomentum]]. Mirrors gameStore.startWar's
  // WarState by hand (importing it here would be circular). The third argument
  // seeds momentum, not warScore: warScore is recomputed every season.
  startWar: colon(
    [text('enemyId', 'enemy'), optional(oneOf('scale', WAR_SCALES)), optional(int('openingMomentum'))],
    ({ state, patch }, [enemyId, rawScale, rawMomentum]) => {
      const scale = (rawScale ?? 'major') as WarScale;
      const momentum = parseInt(rawMomentum ?? '0', 10);
      const wars = patch.wars ?? state.wars ?? [];
      if (wars.some(w => w.active && w.enemyId === enemyId && w.scale === scale)) return;
      const cap = BALANCE.campaign.standing.momentumCap;
      const war: WarState = {
        id: `war-${enemyId}-${state.turnNumber}`,
        active: true,
        enemyId,
        scale,
        provinceId: null,
        warScore: clamp(momentum, -100, 100),
        startedTurn: state.turnNumber,
        weariness: 0,
        enemyWeariness: 0,
        momentum: clamp(momentum, -cap, cap),
        treaty: null,
        // Ignition always falls in the first few years, which phaseForYear
        // calls 'opening'.
        phase: 'opening',
        ignitedYear: state.year,
        endedYear: null,
        terminalOutcome: null,
        peaceOffered: false,
        lastFundingOfferTurn: state.turnNumber - BALANCE.war.funding.recurTurns,
      };
      patch.wars = [...wars, war];
    },
  ),
  // warScoreDelta:enemyId:±N — a momentum injection into that active war.
  warScoreDelta: colon([text('enemyId', 'enemy'), int('delta')], ({ state, patch }, [enemyId, amount]) => {
    const cap = BALANCE.campaign.standing.momentumCap;
    patch.wars = (patch.wars ?? state.wars ?? []).map((w: WarState) =>
      w.active && w.enemyId === enemyId
        ? { ...w, momentum: clamp(w.momentum + parseInt(amount, 10), -cap, cap) }
        : w
    );
  }),
  // The answer to evt-messana-appeal: the house backs a side on the question
  // the consul is taking to the centuries.
  raiseMamertineQuestion: colon([oneOf('side', ['yes', 'no'])], ({ state, patch }, [side]) => {
    const bills = patch.bills ?? state.bills;
    const playerSide = side as 'yes' | 'no';
    const raised = bills.find(b => b.id.startsWith(MAMERTINE_QUESTION_ID));
    if (!raised) {
      // Struck out this year already: the card answers nothing.
      if (!failedThisYear(state, MAMERTINE_QUESTION_NAME)) {
        patch.bills = [...bills, buildMamertineQuestion(state, playerSide)];
      }
    } else if (!sideFixed(state, raised.id)) {
      patch.bills = bills.map(b => (b === raised ? { ...b, playerSide } : b));
    }
  }),

  // ── Cities ────────────────────────────────────────────────────────────────
  // Fired by a passed incorporation bill. Also recalls any player Ambassador.
  incorporateCity: colon([text('cityId', 'city')], (ctx, [cityId]) =>
    updateCity(ctx, cityId, c => ({
      ...c, status: 'incorporated', incorporationBillAvailable: false, playerAmbassador: null,
    }))
  ),
  // Fired by a passed ambassador-posting bill; cityEngine.tickPlayerAmbassador
  // ends the posting at the term limit.
  assignAmbassador: colon([text('cityId', 'city'), text('characterId')], (ctx, [cityId, characterId]) => {
    updateCity(ctx, cityId, c => ({
      ...c,
      playerAmbassador: {
        characterId, personalRapport: 0, turnsServed: 0, actionsUsedThisTurn: [], intelRevealed: 0,
      },
    }));
    const { state, patch } = ctx;
    const family = patch.family ?? state.family;
    // The pater has no loyalty to raise.
    if (!family.some(c => c.id === characterId && !c.isPlayer)) return;
    patch.family = actedFor(changeLoyaltyOf(
      family, characterId, BALANCE.loyalty.office,
      `Made ambassador to ${getCityDefinition(cityId)?.name ?? cityId}`, state.turnNumber,
    ), characterId, 'embassy', state.turnNumber);
  }),
};

/** The Senate's weight on it is how the debate divided the house. */
export function buildMamertineQuestion(
  state: Pick<GameState, 'turnNumber' | 'senateMove'>, side?: 'yes' | 'no',
): Bill {
  const tally = debateTally(state.senateMove);
  return {
    id: `${MAMERTINE_QUESTION_ID}-${state.turnNumber}`,
    name: MAMERTINE_QUESTION_NAME,
    desc: 'The consul asks the centuries to send aid to Messana. A yes means war with Carthage.',
    type: 'military',
    vote: 'war',
    support: tally.for - tally.against,
    turnsLeft: 1,
    passEffect: 'setFlag:messanaResolved:true|setFlag:messanaJoinsRome:true|startWar:carthage:major:8|crisis-war+15|fides+5',
    failEffect: '',
    playerSide: side,
    repealable: false,
  };
}

// ─── Lookup ──────────────────────────────────────────────────────────────────

export type ParsedSegment =
  | { ok: true; spec: EffectTokenSpec; token: EffectToken }
  | { ok: false; reason: string };

/** Tokenizes one segment and checks it against the registry. */
export function parseSegment(segment: string): ParsedSegment {
  const token = tokenizeSegment(segment);
  const spec = Object.prototype.hasOwnProperty.call(EFFECT_TOKENS, token.name)
    ? EFFECT_TOKENS[token.name]
    : undefined;
  if (!spec) return { ok: false, reason: `unknown effect token '${segment}'` };
  if (spec.form !== token.form) {
    return { ok: false, reason: `'${segment}': '${token.name}' is written in ${spec.form} form` };
  }
  if (spec.form !== 'colon') return { ok: true, spec, token };

  const required = spec.params.filter(p => !p.optional).length;
  if (token.args.length < required || token.args.length > spec.params.length) {
    const usage = [token.name, ...spec.params.map(p => (p.optional ? `[${p.name}]` : p.name))].join(':');
    return { ok: false, reason: `'${segment}': expected ${usage}` };
  }
  const bad = spec.params.find((p, i) => i < token.args.length && !p.accepts(token.args[i]));
  if (bad) return { ok: false, reason: `'${segment}': bad ${bad.name}` };
  if (spec.usage && !spec.usage.allows(token.args)) {
    return { ok: false, reason: `'${segment}': expected ${spec.usage.text}` };
  }
  return { ok: true, spec, token };
}

// ─── Omens ───────────────────────────────────────────────────────────────────
// A sign before a big decision, good or ill. It never changes the odds of what
// follows: it works on people, through the Pious and the Impious who would know
// of it. Any decision can use this: give it a key of its own and say who the
// omen touches. Naming an ill omen to put off a count is a different thing
// (campaignMovesEngine.nameOmen). How someone answers shapes them
// (behaviourEngine.countOmenAnswer), and clan leaders meet omens of their own.
// Pure.

import type { GameState } from '../state/gameStore';
import type { Omen, OmenAction, OmenAnswer, OmenKind, OmenParties, PendingOmen } from '../models/omen';
import type { Army, MovementOrder } from '../models/army';
import type { ClanLeader } from '../models/clan';
import type { Character } from '../models/character';
import { BALANCE } from '../data/balance';
import { OMEN_SIGNS } from '../data/omens';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { deriveRng } from '../utils/seededRng';
import { countOmenAnswer } from './behaviourEngine';
import { reduceMisfortune } from './houseEngine';
import { changeLoyalty, changeRegard } from './loyaltyEngine';
import { changeStrain } from './strainEngine';
import { findPerson, traitIds } from './traitEngine';

/** The omen this decision brings this season, if any. The same seed, season and
 *  key always give the same answer. */
export function omenFor(runSeed: number, turnNumber: number, key: string): Omen | null {
  const rng = deriveRng(runSeed, turnNumber, `omen:${key}`);
  if (rng() >= BALANCE.omens.chance) return null;
  const kind: OmenKind = rng() < BALANCE.omens.illShare ? 'ill' : 'good';
  const signs = OMEN_SIGNS[kind];
  return { key, kind, text: signs[Math.floor(rng() * signs.length)] };
}

const deciders = (state: Pick<GameState, 'family'>) => state.family.filter(c => c.isPlayer).map(c => c.id);

const grownKin = (state: Pick<GameState, 'family'>) => state.family
  .filter(c => !c.isPlayer && !c.captivity && c.age >= BALANCE.behaviour.adultAge)
  .map(c => c.id);

/** A candidacy is public: the house's grown members and every clan leader hear
 *  of its omen. */
export function candidacyParties(state: Pick<GameState, 'family' | 'clans'>, characterId: string): OmenParties {
  return {
    subjects: [characterId],
    deciders: deciders(state),
    relatives: grownKin(state),
    leaders: state.clans.flatMap(c => c.leaders).map(l => l.id),
  };
}

/** In the field only the commander and the officers would know of it. */
function fieldParties(
  state: Pick<GameState, 'family' | 'clans'>, commanderIds: string[], officerIds: string[],
): OmenParties {
  const present = new Set([...commanderIds, ...officerIds]);
  return {
    subjects: commanderIds,
    deciders: deciders(state),
    relatives: state.family.filter(c => !c.isPlayer && present.has(c.id)).map(c => c.id),
    leaders: state.clans.flatMap(c => c.leaders).map(l => l.id).filter(id => present.has(id)),
  };
}

/** The two sides of a waiting engagement, as Rome sees them. */
export function engagementSides(
  state: Pick<GameState, 'armies' | 'pendingEngagements'>, engagementId: string,
): { rome: Army; romeAttacks: boolean } | null {
  const engagement = state.pendingEngagements.find(e => e.id === engagementId);
  const attacker = state.armies.find(a => a.id === engagement?.attackerArmyId);
  const defender = state.armies.find(a => a.id === engagement?.defenderArmyId);
  if (!attacker || !defender) return null;
  const romeAttacks = attacker.owner !== 'carthage';
  return { rome: romeAttacks ? attacker : defender, romeAttacks };
}

/** The consul whose army would be setting out if it marched now; null for any
 *  other march. An army that has marched, or is away from where any of it was
 *  raised, has already set out. */
export function settingOut(state: Pick<GameState, 'family' | 'commands'>, army: Army): string | null {
  const id = army.commanderId;
  if (!id || army.setOut || !army.units.some(u => u.homeRegion === army.location)) return null;
  const consul = state.commands.some(c => c.holderOwner === 'player' && c.holderId === id)
    && state.family.some(c => c.id === id);
  return consul ? id : null;
}

/** The key of the omen before this decision. */
export function omenKey(action: OmenAction): string {
  switch (action.kind) {
    case 'candidacy': return candidacyKey(action.characterId);
    case 'battle': return `battle:${action.engagementId}`;
    case 'campaign': return `setout:${action.provinceId}`;
    case 'march': return `setout:${action.commanderId}`;
    case 'marriage': return `marriage:${action.relativeId}`;
  }
}

/** Who a campaign from this province would take out of the house. */
export function campaignGoers(
  state: Pick<GameState, 'family' | 'cities'>, provinceId: string, volunteerId?: string,
): { commander?: Character; volunteer?: Character } {
  const governorId = state.cities.find(c => c.id === provinceId)?.playerGovernor?.characterId;
  return {
    commander: state.family.find(c => c.id === governorId),
    volunteer: state.family.find(c => c.id === volunteerId),
  };
}

type PartiesState = Pick<GameState,
  'family' | 'clans' | 'cities' | 'armies' | 'commands' | 'pendingEngagements'>;

/** Who this decision's omen touches. */
export function omenParties(state: PartiesState, action: OmenAction): OmenParties {
  const officers = (commanderId: string | null) =>
    state.commands.find(c => c.holderId === commanderId)?.posts.map(post => post.personId) ?? [];
  switch (action.kind) {
    case 'candidacy':
      return candidacyParties(state, action.characterId);
    case 'battle': {
      // A leaderless army is led out by the pater (takeTheFieldForEngagement).
      const commanderId = engagementSides(state, action.engagementId)?.rome.commanderId ?? deciders(state)[0];
      return fieldParties(state, [commanderId], officers(commanderId));
    }
    case 'march':
      return fieldParties(state, [action.commanderId], officers(action.commanderId));
    case 'campaign': {
      const { commander, volunteer } = campaignGoers(state, action.provinceId, action.volunteerId);
      // With no commander of the house, the volunteer is the one setting out.
      const lead = commander ?? volunteer;
      return fieldParties(state, lead ? [lead.id] : [], volunteer ? [volunteer.id] : []);
    }
    // The partner is not counted: a generated one holds only a temperament,
    // so no omen could move or strain them.
    case 'marriage': {
      const clan = state.clans.find(c => c.leaders.some(l => l.id === action.leaderId));
      return {
        subjects: [action.relativeId],
        deciders: deciders(state),
        relatives: grownKin(state),
        leaders: clan?.leaders.map(l => l.id) ?? [],
      };
    }
  }
}

/** The consul whose march an omen has put off this season, or null. */
export function marchPutOff(
  state: Pick<GameState, 'family' | 'commands' | 'omensAnswered'>, army: Army,
): string | null {
  const id = settingOut(state, army);
  return id && omenHeeded(state, `setout:${id}`) ? id : null;
}

// ─── What it does ────────────────────────────────────────────────────────────

/** `received` happens when the omen appears; the rest are the answers to it. */
type OmenStep = 'received' | OmenAnswer;

/** How far a witness's loyalty or regard moves. */
function feeling(traits: string[], kind: OmenKind, step: OmenStep): number {
  const { pious, impious } = BALANCE.omens;
  if (traits.includes('pious')) {
    if (kind === 'ill') return step === 'ignore' ? pious.ignored : 0;
    return step === 'accept' ? pious.good : 0;
  }
  if (traits.includes('impious') && kind === 'ill') {
    if (step === 'ignore') return impious.ignored;
    if (step === 'heed') return impious.heeded;
  }
  return 0;
}

type State = Pick<GameState, 'family' | 'clans' | 'house' | 'turnNumber' | 'omensAnswered'>;

/** What answering also writes to. */
type AnswerState = State & Pick<GameState, 'rngSeed' | 'pendingTraitReports' | 'scheduledFollowUps'>;

export interface Judgement {
  id: string;
  name: string;
  delta: number;
}

/** The witnesses this step would move, and by how much. */
export function judgements(
  state: Pick<State, 'family' | 'clans'>, kind: OmenKind, parties: OmenParties, step: OmenStep,
): Judgement[] {
  return [...parties.relatives, ...parties.leaders].flatMap(id => {
    const person = findPerson(state, id);
    const delta = person ? feeling(traitIds(person), kind, step) : 0;
    return delta ? [{ id, name: person!.name, delta }] : [];
  });
}

/** The strain this step puts on the Pious among those it touches. */
export function omenStrain(
  state: Pick<State, 'family' | 'clans' | 'house'>, kind: OmenKind, parties: OmenParties, step: OmenStep,
): { id: string; name: string; amount: number }[] {
  if (kind !== 'ill' || (step !== 'received' && step !== 'ignore')) return [];
  const { strain } = BALANCE.omens;
  const amount = reduceMisfortune(state.house, step === 'received' ? strain.received : strain.against);
  const ids = step === 'received' ? parties.subjects : [...new Set([...parties.subjects, ...parties.deciders])];
  return ids.flatMap(id => {
    const person = findPerson(state, id);
    return person && amount && traitIds(person).includes('pious') ? [{ id, name: person.name, amount }] : [];
  });
}

const CAUSES: Record<OmenStep, string> = {
  received: 'An ill omen',
  heed: 'You heeded an ill omen',
  ignore: 'You went against an ill omen',
  accept: 'A good omen',
};

const done = (state: Pick<State, 'omensAnswered'>, key: string, step: OmenStep) =>
  state.omensAnswered.includes(`${key}:${step}`);

/** The key of the omen before this man's candidacy, whichever the office. */
export const candidacyKey = (characterId: string) => `candidacy:${characterId}`;

/** An omen heeded puts the decision off until next season. */
export const omenHeeded = (state: { omensAnswered?: string[] }, key: string): boolean =>
  !!state.omensAnswered?.includes(`${key}:heed`);

export const candidacyPutOff = (state: { omensAnswered?: string[] }, characterId: string): boolean =>
  omenHeeded(state, candidacyKey(characterId));

/** True once this season's omen for `key` has been gone past, so that the
 *  decision goes ahead without asking again. */
export const omenAnswered = (state: Pick<State, 'omensAnswered'>, key: string): boolean =>
  done(state, key, 'ignore') || done(state, key, 'accept');

/** Applies one step, once a season for each omen. */
function apply(state: AnswerState, omen: Omen, parties: OmenParties, step: OmenStep): Partial<GameState> {
  if (done(state, omen.key, step)) return {};
  const turn = state.turnNumber;
  const moved = new Map(judgements(state, omen.kind, parties, step).map(j => [j.id, j.delta]));
  const strained = new Map(omenStrain(state, omen.kind, parties, step).map(s => [s.id, s.amount]));
  const strain = <T extends { id: string; strain?: number }>(person: T): T => (strained.has(person.id)
    ? changeStrain(person, [{ text: CAUSES[step], amount: strained.get(person.id)! }], turn)
    : person);
  // Whoever had a hand in the answer is shaped by it.
  const answered = step === 'heed' || step === 'ignore' ? step : null;
  const shaped = new Set(answered ? [...parties.subjects, ...parties.deciders] : []);
  const reports: string[] = [];
  const mark = <T extends Character | ClanLeader>(person: T): T => {
    if (!answered || !shaped.has(person.id)) return person;
    const counted = countOmenAnswer(person, answered);
    reports.push(...counted.reports);
    return counted.person;
  };
  return {
    family: state.family.map(c => mark(strain(moved.has(c.id)
      ? changeLoyalty(c, moved.get(c.id)!, CAUSES[step], turn) : c))),
    clans: state.clans.map(clan => ({
      ...clan,
      leaders: clan.leaders.map(l => mark(strain(moved.has(l.id)
        ? changeRegard(l, moved.get(l.id)!, CAUSES[step], turn) : l))),
    })),
    omensAnswered: [...state.omensAnswered, `${omen.key}:${step}`],
    pendingTraitReports: [...(state.pendingTraitReports ?? []), ...reports],
  };
}

export const receiveOmen = (state: AnswerState, omen: Omen, parties: OmenParties): Partial<GameState> =>
  apply(state, omen, parties, 'received');

/** The package that brings an ignored ill omen up again. */
const ECHO_EVENT = 'evt-omen-remembered';

/** An ill omen gone against is sometimes remembered a few seasons on. */
function echo(state: AnswerState, omen: Omen, action: OmenAction, parties: OmenParties): Partial<GameState> {
  const { chance, after } = BALANCE.omens.echo;
  const subject = state.family.find(c => c.id === parties.subjects[0]);
  if (!subject || deriveRng(state.rngSeed, state.turnNumber, `omen:echo:${omen.key}`)() >= chance) return {};
  return {
    scheduledFollowUps: [...(state.scheduledFollowUps ?? []), {
      defId: ECHO_EVENT,
      cardId: 'start',
      dueTurn: state.turnNumber + after,
      cast: { who: { source: 'family', id: subject.id, name: subject.name } },
      caseState: { undertaking: action.kind === 'march' ? 'campaign' : action.kind },
      targetCharacterId: subject.id,
    }],
  };
}

/** `action` is what the omen came before; without one nothing is remembered. */
export function answerOmen(
  state: AnswerState, omen: Omen, parties: OmenParties, answer: OmenAnswer, action?: OmenAction,
): Partial<GameState> {
  const applied = apply(state, omen, parties, answer);
  const ignored = answer === 'ignore' && action && applied.omensAnswered;
  return ignored ? { ...applied, ...echo(state, omen, action, parties) } : applied;
}

// ─── Clan leaders' own omens ─────────────────────────────────────────────────

/** How likely this man is to put his own action off on an ill omen. */
export function leaderHeedChance(leader: ClanLeader): number {
  const { base, ...shifts } = BALANCE.omens.leaderHeeds;
  const held = traitIds(leader);
  const chance = Object.entries(shifts)
    .reduce((sum, [trait, shift]) => sum + (held.includes(trait) ? shift : 0), base);
  return Math.max(0, Math.min(1, chance));
}

/** What a leader makes of an omen before his own action this season. A good one
 *  changes nothing. */
export function leaderOmen(
  state: Pick<GameState, 'rngSeed' | 'turnNumber'>, leader: ClanLeader, key: string,
): { leader: ClanLeader; putOff: boolean; reports: string[] } {
  if (omenFor(state.rngSeed, state.turnNumber, key)?.kind !== 'ill') {
    return { leader, putOff: false, reports: [] };
  }
  const putOff = deriveRng(state.rngSeed, state.turnNumber, `omen:heed:${key}`)() < leaderHeedChance(leader);
  const { received, against } = BALANCE.omens.strain;
  // No shrine softens it: that is the player's house's.
  const strained = traitIds(leader).includes('pious')
    ? changeStrain(leader, [
      { text: CAUSES.received, amount: received },
      ...(putOff ? [] : [{ text: 'Went against an ill omen', amount: against }]),
    ], state.turnNumber)
    : leader;
  const counted = countOmenAnswer(strained, putOff ? 'heed' : 'ignore');
  return { leader: counted.person, putOff, reports: counted.reports };
}

/** Rival commanders meet an omen before giving battle: one who heeds it holds
 *  his ground. `orders` are theirs for the season, by army id. */
export function rivalBattleOmens(
  state: Pick<GameState, 'rngSeed' | 'turnNumber' | 'armies' | 'clans'>,
  orders: Map<string, MovementOrder | null>,
): { orders: Map<string, MovementOrder | null>; clans: GameState['clans']; heldBack: string[]; reports: string[] } {
  const next = new Map(orders);
  // One omen each, however many armies a man leads.
  const met = new Map<string, ReturnType<typeof leaderOmen>>();
  const heldBack: string[] = [];
  const reports: string[] = [];
  const leaders = state.clans.flatMap(c => c.leaders);
  for (const army of state.armies) {
    const leader = leaders.find(l => l.id === army.commanderId);
    if (!leader || next.get(army.id)?.intent !== 'attack') continue;
    let omen = met.get(leader.id);
    if (!omen) {
      omen = leaderOmen(state, leader, `leader-battle:${leader.id}`);
      met.set(leader.id, omen);
      reports.push(...omen.reports);
      if (omen.putOff) heldBack.push(`${leader.name} heeds an ill omen and will not give battle this season.`);
    }
    if (omen.putOff) next.set(army.id, null);
  }
  const clans = state.clans.map(clan => ({ ...clan, leaders: clan.leaders.map(l => met.get(l.id)?.leader ?? l) }));
  return { orders: next, clans, heldBack, reports };
}

// ─── What the player is told ─────────────────────────────────────────────────

export interface OmenChoice {
  answer: OmenAnswer;
  label: string;
  /** What it costs and who will mind. */
  lines: string[];
}

const AUTUMN = 2;

/** What heeding puts off, and what going on does. */
function outcomes(
  state: PartiesState & Pick<GameState, 'seasonIndex'>, action: OmenAction,
): { putOff: string[]; goesAhead: string } {
  const person = (id: string | undefined) => state.family.find(c => c.id === id)?.name;
  switch (action.kind) {
    case 'candidacy': {
      const name = person(action.characterId) ?? 'The candidate';
      const office = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === action.officeId)?.name ?? action.officeId;
      return {
        putOff: [
          `${name} does not stand for ${office}, or any office, until next season. Nothing is spent.`,
          ...(state.seasonIndex === AUTUMN ? ['The count comes at the end of this season.'] : []),
        ],
        goesAhead: `${name} stands for ${office}.`,
      };
    }
    case 'battle':
      return {
        putOff: [engagementSides(state, action.engagementId)?.romeAttacks
          ? 'The attack is called off and your army keeps its ground. Nothing is spent.'
          : 'Your army refuses battle and the two stand off where they are. Nothing is spent.'],
        goesAhead: 'Battle is joined.',
      };
    case 'campaign': {
      const { commander, volunteer } = campaignGoers(state, action.provinceId, action.volunteerId);
      const name = (commander ?? volunteer)?.name ?? 'Your house';
      return {
        putOff: [`${name} does not set out on this campaign until next season. Nothing is spent.`],
        goesAhead: `${name} sets out on campaign.`,
      };
    }
    case 'march': {
      const name = person(action.commanderId) ?? 'The consul';
      return {
        putOff: [`${name} does not set out until next season. Nothing is spent.`],
        goesAhead: `${name} sets out with the army.`,
      };
    }
    case 'marriage': {
      const name = person(action.relativeId) ?? 'Your kin';
      return {
        putOff: [`${name} does not marry until next season. Nothing is spent.`],
        goesAhead: `${name} marries.`,
      };
    }
  }
}

/** The choices before a decision that has drawn an omen. */
export function omenChoices(
  state: State & PartiesState & Pick<GameState, 'seasonIndex'>, { omen, action }: PendingOmen,
): OmenChoice[] {
  const parties = omenParties(state, action);
  const { putOff, goesAhead } = outcomes(state, action);

  const effects = (answer: OmenAnswer): string[] => {
    const witnesses = judgements(state, omen.kind, parties, answer);
    const names = (better: boolean) =>
      witnesses.filter(j => j.delta > 0 === better).map(j => j.name).join(', ');
    // Loading the dice is not on offer: only people move.
    return [
      ...(names(false) ? [`Will think worse of you: ${names(false)}`] : []),
      ...(names(true) ? [`Will think better of you: ${names(true)}`] : []),
      ...omenStrain(state, omen.kind, parties, answer).map(s => `${s.name} gains ${s.amount} strain`),
      ...(witnesses.length ? [] : ['No one who would know of it minds']),
    ];
  };

  if (omen.kind === 'good') {
    return [{ answer: 'accept', label: 'Go on', lines: [goesAhead, ...effects('accept')] }];
  }
  return [
    { answer: 'heed', label: 'Heed the omen', lines: [...putOff, ...effects('heed')] },
    { answer: 'ignore', label: 'Ignore it', lines: [goesAhead, 'The odds are no worse.', ...effects('ignore')] },
  ];
}

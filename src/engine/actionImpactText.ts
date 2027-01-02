// ─── Action Impact Text ──────────────────────────────────────────────────────
// Pure formatters turning effect strings into the lines the player reads:
// describeEffects (any token in effectRegistry.ts), describeBill, and
// describeActionImpact for an office action's preview row, which lists only
// its resource deltas and consequence descriptions.

import type { OfficeAction } from '../models/office';
import type { Bill } from '../models/bill';
import type { GameState } from '../state/gameStore';
import { ALLIANCES, MONEY } from '../data/terms';
import { BALANCE } from '../data/balance';
import { getCityDefinition } from '../data/cityDefinitions';
import { getTreatyTerm } from '../data/treatyTerms';
import { MAMERTINE_QUESTION_ID } from '../data/senateDebate';
import { EXTENSION_BILL_PREFIX } from './commandEngine';
import { lawIdOf } from './lawEngine';
import { splitEffect, tokenizeSegment } from './effectTokens';
import { changeTrait, describeTraitChange, findPerson, getTrait, hasHiddenTrait, knownChanges, knownTraits, UNCLEAR } from './traitEngine';
import { offeredStaff } from './staffJoin';
import { roleNoun, staffRole } from './staffRoleLookup';
import type { HouseholdRoleId } from '../models/staff';
import { moveKnowledge } from './personalAmbitionEngine';
import type { EffectToken } from './effectTokens';

const ACTION_KEYS = new Set([
  'gold', 'corruption', 'fides', 'plebs', 'martialBonus', 'treasury', 'stability', 'lifetimeDignitas', 'imperium',
]);

const DELTA_LABELS: Record<string, string> = {
  fides: 'Fides',
  misfortuneFides: 'Fides',
  lifetimeDignitas: 'Dignitas',
  denarii: MONEY.title,
  gold: MONEY.title,
  crisis: 'Crisis',
  crisisLevel: 'Crisis',
  'crisis-war': 'War Crisis',
  'crisis-unrest': 'Unrest',
  'crisis-constitution': 'Constitution Crisis',
  'crisis-economy': 'Economy Crisis',
  popularesRel: `${ALLIANCES.populares} Standing`,
  optimatesRel: `${ALLIANCES.optimates} Standing`,
  stability: 'Stability',
  plebs: 'Plebs Mood',
  treasury: 'Treasury',
  corruption: 'Corruption',
  imperium: 'Imperium',
  rhetoric: 'Rhetoric',
  martial: 'Martial',
  martialBonus: 'Martial',
  intrigus: 'Intrigue',
  cadetStanding: 'Cadet Branch Standing',
};

/** Whatever of the save the describer needs to put names to ids. */
export type ImpactNames = Partial<Pick<GameState, 'clans' | 'family' | 'clients' | 'staff' | 'rngSeed'>>;

const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Whether a change helps the house or hurts it. */
export type Tone = 'good' | 'bad' | 'neutral';

export interface EffectLine {
  text: string;
  tone: Tone;
}

/** Deltas where going up is the bad news. */
const BAD_WHEN_UP = new Set([
  'corruption', 'crisis', 'crisisLevel', 'crisis-war', 'crisis-unrest', 'crisis-constitution', 'crisis-economy',
]);

export const toneOf = (amount: number, badWhenUp = false): Tone =>
  amount === 0 ? 'neutral' : (amount > 0) !== badWhenUp ? 'good' : 'bad';

/** Tokens whose first argument can be a household role. */
const ABOUT_A_PERSON = new Set([
  'dismissStaff', 'revealTrait', 'loyalty', 'strain', 'ambition', 'addTrait', 'removeTrait',
]);

function toneOfToken({ form, name, args }: EffectToken): Tone {
  if (form === 'delta') return toneOf(parseInt(args[0], 10), BAD_WHEN_UP.has(name));
  const [a, b] = args;
  switch (name) {
    case 'addClient':
    case 'blackmail':
    case 'grantGroundwork':
    case 'bribeVotes':
      return 'good';
    case 'removeClient':
    case 'loseClient':
    case 'leaveHouse':
    case 'createLatentSecret':
    case 'dismissStaff':
      return 'bad';
    case 'hireStaff':
      return 'good';
    case 'loyalty':
    case 'ambition':
    case 'leaderRel':
    case 'warScoreDelta':
      return toneOf(parseInt(b, 10));
    case 'strain':
      return toneOf(parseInt(b, 10), true);
    case 'addTrait':
    case 'removeTrait': {
      const trait = getTrait(b);
      if (!trait || trait.temperament) return 'neutral';
      return (name === 'addTrait') !== !!trait.vice ? 'good' : 'bad';
    }
    case 'createObligation': return b === 'theyOwe' ? 'good' : 'bad';
    case 'spendObligation': return b === 'theyOwe' ? 'bad' : 'good';
    case 'cancelObligation': return b === 'theyOwe' ? 'bad' : 'good';
    case 'setFlag':
      return a.startsWith('triumph-granted-') ? 'good' : a.startsWith('triumph-denied-') ? 'bad' : 'neutral';
    default: return 'neutral';
  }
}

/** An effect string as the player reads it, one line per visible change.
 *  Bookkeeping tokens say nothing; no token is ever shown as written. Shared by
 *  bills, laws and event cards. */
export function describeEffectLines(effectStr: string | undefined, names: ImpactNames = {}): EffectLine[] {
  // Followed through the string, so that a later segment speaks of a newcomer.
  let staff = names.staff;
  const leader = (id: string) =>
    names.clans?.flatMap(c => c.leaders).find(l => l.id === id)?.name ?? 'a clan leader';
  const person = (id: string) => names.family?.find(c => c.id === id)?.name ?? 'your kinsman';
  const client = (id: string) => names.clients?.find(c => c.id === id)?.name ?? 'a client';
  const city = (id: string) => getCityDefinition(id)?.name ?? 'the city';
  /** One line for the trait, and one for any it pushes out. */
  const traitText = (who: string, traitId: string, gain: boolean) => {
    const found = findPerson({ ...names, staff }, who);
    const name = found?.name ?? (who === 'pater' ? 'The paterfamilias' : 'Your kinsman');
    const changes = found
      ? changeTrait(found, gain ? { gain: traitId, source: 'event' } : { lose: traitId }).changes
      : [{ traitId, change: gain ? 'gained' as const : 'lost' as const }];
    const told = found ? knownChanges(found, changes) : changes;
    return told.map(c => describeTraitChange(name, c).replace(/\.$/, '')).join('; ') || null;
  };

  const describe = ({ form, name, args }: EffectToken): string | null => {
    if (form === 'delta') {
      const label = DELTA_LABELS[name];
      return label ? `${signed(parseInt(args[0], 10))} ${label}` : null;
    }
    const [a, b] = args;
    // A household role nobody holds: nothing would happen to anyone.
    if (staff && ABOUT_A_PERSON.has(name) && staffRole(a as HouseholdRoleId) && !staff.some(s => s.role === a)) return null;
    const who = (id: string) => findPerson({ ...names, staff }, id);
    switch (name) {
      case 'hireStaff': {
        const role = a as HouseholdRoleId;
        if (!staffRole(role)) return null;
        const newcomer = offeredStaff({ rngSeed: names.rngSeed ?? 0, turnNumber: 0 }, role, b);
        const old = staff?.find(s => s.role === role);
        if (staff) staff = [...staff.filter(s => s !== old), newcomer];
        const wage = names.rngSeed === undefined ? '' : `, ${newcomer.wage} ${MONEY.title} a season`;
        // What a search would show of them, before they are chosen.
        const shown = [
          ...knownTraits(newcomer.traits).map(t => getTrait(t.id)!.name),
          ...(hasHiddenTrait(newcomer) ? [UNCLEAR] : []),
        ];
        const traits = shown.length ? ` (${shown.join(' · ')})` : '';
        return `${b} joins as your ${roleNoun(role)}${wage}${traits}${old ? `, replacing ${old.name}` : ''}`;
      }
      case 'dismissStaff': {
        const person = findPerson({ staff }, a);
        if (person) staff = staff!.filter(s => s !== person);
        return `${person?.name ?? 'One of your staff'} is dismissed`;
      }
      case 'revealTrait': {
        const person = findPerson({ staff }, a);
        if (person && !hasHiddenTrait(person)) return null;
        return `You learn what was not clear about ${person?.name ?? 'one of your staff'}`;
      }
      case 'setFlag':
        if (b === 'false') return null;
        if (a === 'messanaJoinsRome') return 'Messana joins Rome';
        if (a.startsWith('triumph-granted-')) return `${capitalize(person(a.slice('triumph-granted-'.length)))} is granted a Triumph`;
        if (a.startsWith('triumph-denied-')) return `${capitalize(person(a.slice('triumph-denied-'.length)))} is refused a Triumph`;
        if (a.startsWith('command-extended-')) return 'The command is extended for another year';
        return null;
      case 'nextEvent': return 'Something may follow from this';
      case 'continueAsCadet': return 'The cadet branch takes up the headship of the house';
      case 'succeedPaterfamilias': return 'A new paterfamilias takes over the house';
      case 'addClient': return args.length > 1 ? `Gain a client: ${args[2]}` : 'Gain a client';
      case 'removeClient': return 'Lose a client';
      case 'loseClient': return `Lose ${client(a)} as a client`;
      case 'addTrait': return traitText(a, b, true);
      case 'removeTrait': return traitText(a, b, false);
      case 'strain': {
        const name = who(a)?.name ?? (a === 'pater' ? 'the paterfamilias' : 'your kinsman');
        return `${signed(parseInt(b, 10))} strain for ${name}`;
      }
      case 'leaveHouse': return `${capitalize(person(a))} leaves the house for good`;
      case 'loyalty': return `${signed(parseInt(b, 10))} loyalty from ${who(a)?.name ?? 'your kinsman'}`;
      case 'ambition': {
        // Says only that knowledge moves, never what the ambition is.
        const found = who(a);
        const steps = parseInt(b, 10);
        if (found && !moveKnowledge(found, steps).notice) return null;
        const name = found?.name ?? 'your kinsman';
        return steps > 0 ? `You learn more of what ${name} wants` : `You lose your read on ${name}`;
      }
      case 'blackmail': return `You gain a hold over ${leader(a)}`;
      case 'leaderRel': return `${signed(parseInt(b, 10))} regard with ${leader(a)}`;
      case 'grantGroundwork': return `A head start on intelligence against ${leader(a)}`;
      case 'createObligation':
        return b === 'theyOwe' ? `${capitalize(leader(a))} owes you a favour` : `You owe ${leader(a)} a favour`;
      case 'spendObligation':
      case 'cancelObligation':
        return b === 'theyOwe'
          ? `The favour ${leader(a)} owes you is ${name === 'spendObligation' ? 'used up' : 'lost'}`
          : `Your debt to ${leader(a)} is ${name === 'spendObligation' ? 'repaid' : 'forgiven'}`;
      case 'bribeVotes': return `Up to ${a} more leaders pledge you their votes`;
      case 'createLatentSecret': return 'This could be used against you later';
      case 'startWar': return `War with ${capitalize(a)}`;
      case 'warScoreDelta': return `${signed(parseInt(b, 10))} momentum in the war with ${capitalize(a)}`;
      case 'raiseMamertineQuestion':
        return a === 'yes' ? 'You back sending aid to Messana' : 'You back refusing aid to Messana';
      case 'setPendingEpilogue': return 'This chapter of the house is judged';
      case 'incorporateCity':
        return `${city(a)} becomes a province under a governor, and any ambassador there comes home`;
      case 'assignAmbassador':
        return `${capitalize(person(b))} serves as ambassador to ${city(a)} for ${BALANCE.laws.ambassadorTermSeasons} seasons`;
      default: return null; // clearFlag, cadetVisited, epilogues, no-ops
    }
  };

  return splitEffect(effectStr ?? '').flatMap(segment => {
    const token = tokenizeSegment(segment);
    const text = describe(token);
    return text === null ? [] : [{ text, tone: toneOfToken(token) }];
  });
}

export function describeEffects(effectStr: string | undefined, names: ImpactNames = {}): string[] {
  return describeEffectLines(effectStr, names).map(line => line.text);
}

// ─── Laws and bills ──────────────────────────────────────────────────────────

/** What a law does each season it stands, by its template id. */
export function describeLawEachSeason(
  law: { billId: string; ongoingEffect?: string }, names: ImpactNames = {},
): string[] {
  const lines = describeEffects(law.ongoingEffect, names).map(line => `Each season: ${line}`);
  if (law.billId === 'lex-de-viis') {
    lines.push(
      'Each season: +1 infrastructure in every city Rome holds outside the heartland',
      `Each season: -${BALANCE.laws.roadUpkeepPerCity} Treasury for each of those cities`,
    );
  }
  if (law.billId === 'lex-de-provinciarum-cultura') {
    lines.push('Each season: your governors who exploit or neglect a province are made to maintain it');
  }
  return lines;
}

export interface BillImpact {
  pass: string[];
  fail: string[];
}

export type BillImpactState = ImpactNames & Partial<Pick<GameState, 'wars' | 'activeLaws'>>;

/** How long the bill would stand as a law, when that means anything. */
function lifetimeLine(bill: Bill, hasOngoing: boolean): string | null {
  if (bill.duration !== undefined) {
    return `Stands for ${bill.duration} seasons, then ${bill.renewable ? 'comes back to the Senate for renewal' : 'lapses'}`;
  }
  if (!hasOngoing) return null;
  return bill.repealable ? 'Stands until repealed' : 'Stands for good';
}

/** "If it passes" and "If it fails": the effect strings, plus what the engine
 *  does on seeing the bill passed. */
export function describeBill(bill: Bill, state: BillImpactState = {}): BillImpact {
  const pass = describeEffects(bill.passEffect, state);
  const fail = describeEffects(bill.failEffect, state);

  const eachSeason = describeLawEachSeason({ billId: lawIdOf(bill), ongoingEffect: bill.ongoingEffect }, state);
  const lifetime = lifetimeLine(bill, eachSeason.length > 0);
  pass.push(...eachSeason, ...(lifetime ? [lifetime] : []));

  if (bill.passEffect.includes('incorporateCity:')) {
    pass.push('Each season: the province pays into the Treasury, according to its taxes');
  }

  if (bill.type === 'repeal') {
    const law = state.activeLaws?.find(l => l.billId === bill.repeals);
    const name = law?.name ?? 'the law';
    pass.unshift(`${capitalize(name)} is struck down`);
    if (law && describeLawEachSeason(law, state).length > 0) pass.push('Its effects each season end');
    fail.unshift(`${capitalize(name)} stays in force`);
  }

  const war = state.wars?.find(w =>
    bill.id.startsWith(`treaty-${w.id}-`)
    || bill.id.startsWith(`war-funding-${w.id}-`)
    || bill.id.startsWith(`sue-for-peace-${w.id}-`));
  const majorEnd = war?.scale === 'major' ? ', and this chapter of Rome is judged (epilogue)' : '';
  // warEngine holds these two until no treaty stands in the way.
  if (war?.treaty && (bill.id.startsWith('war-funding-') || bill.id.startsWith('sue-for-peace-'))) {
    pass.push('Takes effect only once the treaty business is settled');
  }
  if (bill.id.startsWith('treaty-')) {
    const enemy = war ? capitalize(war.enemyId) : 'the enemy';
    pass.push(`The war with ${enemy} ends${majorEnd}`);
    for (const id of war?.treaty?.termIds ?? []) {
      const term = getTreatyTerm(id);
      if (term) pass.push(`Treaty term: ${term.label}`);
    }
    fail.push(
      `The war goes on and ${enemy} takes heart`,
      `No new treaty for ${BALANCE.war.treaty.retableLockoutTurns} seasons`,
    );
  } else if (bill.id.startsWith('war-funding-')) {
    pass.push('Your side gains momentum in the war');
  } else if (bill.id.startsWith('sue-for-peace-')) {
    pass.push(`The war${war ? ` with ${capitalize(war.enemyId)}` : ''} ends, judged by how it stands${majorEnd}`);
    fail.push('The war goes on');
  } else if (bill.id.startsWith(EXTENSION_BILL_PREFIX)) {
    fail.push('The command ends with the consular year');
  } else if (bill.id.startsWith(MAMERTINE_QUESTION_ID)) {
    fail.push('Rome sends no aid to Messana');
  }

  if (pass.length === 0) pass.push('Nothing changes');
  if (fail.length === 0) fail.push('Nothing changes');
  return { pass, fail };
}

/** One line per recognised successEffect token, in the string's own order,
 *  followed by each consequences[] entry's existing human-readable
 *  description (already authored for exactly this purpose — see
 *  models/office.ts's CrossTabConsequence.description doc comment). */
export function describeActionImpact(action: OfficeAction): string[] {
  const lines: string[] = [];

  if (action.successEffect) {
    for (const segment of splitEffect(action.successEffect)) {
      // setFlag:*, crisis-*, etc. are not listed on an action's preview.
      if (!ACTION_KEYS.has(tokenizeSegment(segment).name)) continue;
      lines.push(...describeEffects(segment));
    }
  }

  for (const consequence of action.consequences ?? []) {
    lines.push(consequence.description);
  }

  return lines;
}

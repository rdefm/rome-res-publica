// ─── Household staff ─────────────────────────────────────────────────────────
// Searching for, hiring and dismissing staff. A search takes a block of the
// pater's season at once, as work on a case does. Pure.

import type { GameState } from '../state/gameStore';
import type { BlockId } from '../models/day';
import type { Character, HeldTrait } from '../models/character';
import type { HouseholdRoleId, Staff } from '../models/staff';
import type { Agreement, Request } from '../models/request';
import type { AmbitionAct } from '../models/ambition';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { HOUSEHOLD_ROLES, STAFF_TRAITS, type StaffRoleDef } from '../data/staffRoles';
import { rngInt, type RngFn } from '../utils/seededRng';
import {
  caseWorkOn, freeCaseBlocks, freePater, lessonOdds, middayHeld, paterAtHome, paterAway, plannedAsses,
} from './dayEngine';
import { assignBarrier, tutorLessonBonus } from './staffAssign';
import { isAbsent, roleNoun, staffRole } from './staffRoleLookup';
import { traitsExclude } from './traitEngine';
import { regardFor } from './relationshipEngine';
import { clientStanding } from './clientEngine';
import { hasServed } from './officerEngine';
import { effectiveSkill, staffSkillBonus } from './skillEngine';
import { SKILLS } from './characterViewEngine';
import { listNames, paySplit, stewardGain, wagesDue } from './staffPay';
import { calcHouseholdIncome } from './resourceEngine';
import { agreementOdds, refusalOf } from './requestEngine';
import { feelsAbout } from './ambitionActEngine';
import { roleHolder, takeRole, wageFor } from './staffJoin';
import { settleArmyUpkeep, upkeepFalls } from './upkeepEngine';

export { wagesDue, staffRole, roleNoun, roleHolder, takeRole, wageFor };

/** When the coming wages cannot all be paid: what is due, what the purse is
 *  looked to hold after upkeep and income, and who the money reaches. */
export function wageShortfall(state: GameState) {
  if (!state.staff.length) return null;
  // What the plan brings in comes first, then the armies are paid.
  const planned = { ...state, denarii: state.denarii + plannedAsses(state) };
  const afterUpkeep = upkeepFalls(state) ? settleArmyUpkeep(planned).denarii : planned.denarii;
  const purse = afterUpkeep + calcHouseholdIncome(state).denarii;
  const split = paySplit(state.staff, purse);
  return split.unpaid.length ? { ...split, due: wagesDue(state.staff), purse: Math.max(0, purse) } : null;
}

export function shortfallText({ due, purse, paid, unpaid }: NonNullable<ReturnType<typeof wageShortfall>>): string {
  const reached = paid.length ? `Paid: ${listNames(paid)}. ` : '';
  return `Wages of ${due} are due at season’s end and you look to have ${purse}. ${reached}Unpaid: ${listNames(unpaid)}.`;
}

/** The blocks a search can be made in, the first preferred. */
export const SEARCH_BLOCKS: BlockId[] = ['afternoon', 'morning', 'midday'];

export const ON_LEAVE = 'On leave until the season’s end';
export const HELD_CAPTIVE = 'Held captive';

/** What the house would go without while they are on a post, or ''. */
export function awayCost(state: Pick<GameState, 'family'>, person: Staff): string {
  const role = staffRole(person.role)!;
  const gain = stewardGain(person);
  if (gain) return `While away, the house goes without +${gain} ${MONEY.title} a season.`;
  const served = state.family.find(c => (role.one ? c.id === person.assignedTo : role.adds && c.isPlayer));
  if (!served) return '';
  if (person.role === 'tutor') return `While away, ${served.name} has no tutor.`;
  const bonus = staffSkillBonus(person, role.adds!);
  return bonus ? `While away they give ${served.name} no +${bonus} ${skillName(role.adds!)}.` : '';
}

/** Whom or what this one serves, with what it brings. */
export function staffServes(person: Staff, family: Character[]): string {
  const { serves, one, adds } = staffRole(person.role)!;
  // A lieutenant has nothing at home to be struck from.
  if (staffRole(person.role)!.many && isAbsent(person)) return person.captivity ? HELD_CAPTIVE : 'Serves with the army';
  if (person.onLeave) return ON_LEAVE;
  const pupil = one && family.find(c => c.id === person.assignedTo);
  if (pupil) {
    const bonus = adds ? staffSkillBonus(person, adds) : 0;
    return `${one.verb} ${pupil.name}${bonus ? ` · +${bonus} ${skillName(adds!)}` : ''}`;
  }
  const gain = stewardGain(person);
  if (gain) return `${serves} · +${gain} ${MONEY.title} a season`;
  const bonus = adds && !one ? staffSkillBonus(person, adds) : 0;
  return bonus ? `${serves} · +${bonus} ${skillName(adds!)}` : serves;
}

export interface AssignOption {
  /** Null for nobody. */
  id: string | null;
  title: string;
  detail: string;
  current: boolean;
  disabled: boolean;
}

/** Whom one who serves a single person could be given to, and what each would
 *  gain by it. Empty for a role that serves the house. */
export function assignOptions(state: GameState, person: Staff): AssignOption[] {
  const role = staffRole(person.role);
  if (!role?.one) return [];
  const served = state.family.find(c => c.id === person.assignedTo);
  const gain = (c: Character) => {
    if (role.adds) return skillWith(c, person);
    if (person.role !== 'tutor') return '';
    if (c.role !== 'son' || c.isPlayer) return 'No lessons to take · grows better';
    if (c.age < BALANCE.childGrowth.minTrainingAge) return 'Too young for lessons · grows better';
    // The odds without any tutor, and with this one.
    const others = state.staff.filter(s => s.role !== 'tutor');
    const without = lessonOdds({ ...state, staff: others }, c.id);
    const withThem = lessonOdds({ ...state, staff: [...others, { ...person, assignedTo: c.id }] }, c.id);
    return `Lesson odds ${percent(without)} → ${percent(withThem)} · grows better`;
  };
  return [
    ...state.family.map(c => {
      const barrier = assignBarrier(person.role, c);
      const current = c === served;
      return {
        id: c.id,
        title: `${c.name} · ${c.age}`,
        detail: barrier ?? (current ? `Now · ${gain(c)}` : gain(c)),
        current,
        disabled: barrier !== null,
      };
    }),
    { id: null, title: 'Nobody', detail: 'Still paid.', current: !served, disabled: false },
  ];
}

const percent = (chance: number) => `${Math.round(chance * 100)}%`;

export const skillName = (id: keyof Character['skills']) => SKILLS.find(s => s.id === id)!.label;

/** A relative's skill without this member of staff and with them, or, when they
 *  are being lost, the other way about. */
function skillWith(person: Character, member: Staff, losing = false): string {
  const skill = staffRole(member.role)!.adds!;
  const others = (person.attendants ?? []).filter(s => s.role !== member.role);
  const total = (attendants: Staff[]) => effectiveSkill({ ...person, attendants }, skill);
  const [from, to] = [total(others), total([...others, member])];
  return `${skillName(skill)} ${losing ? `${to} → ${from}` : `${from} → ${to}`}`;
}

/** What dismissing them would take from the one they serve, or ''. */
export function dismissalLoss(state: GameState, person: Staff): string {
  const role = staffRole(person.role);
  // One who adds a skill and serves the house adds it to the pater.
  const served = role?.adds && state.family.find(c => (role.one ? c.id === person.assignedTo : c.isPlayer));
  if (served) return `${served.name}, ${skillWith(served, person, true)}. `;
  const pupil = person.role === 'tutor' && state.family.find(c => c.id === person.assignedTo);
  if (!pupil || pupil.role !== 'son' || pupil.isPlayer || pupil.age < BALANCE.childGrowth.minTrainingAge) return '';
  const without = { ...state, staff: state.staff.filter(s => s.id !== person.id) };
  return `${pupil.name}, lesson odds ${percent(lessonOdds(state, pupil.id))} → ${percent(lessonOdds(without, pupil.id))}. `;
}

/** What a tutor would add to lessons, as shown when they are compared. */
export const tutorBrings = (person: Staff) => `+${percent(tutorLessonBonus(person))}`;

/** What a change of whom they serve is to their ambition; null when it is no
 *  change. */
function moveAct(person: Staff, characterId: string | null): AmbitionAct | null {
  const from = person.assignedTo ?? null;
  if (from === characterId) return null;
  if (from === null) return 'given-charge';
  return characterId === null ? 'charge-taken' : 'moved';
}

const moveRequest = (
  person: Staff, characterId: string | null,
): Extract<Request, { kind: 'move' }> | null => {
  const act = moveAct(person, characterId);
  return act && { kind: 'move', act };
};

/** The chance they agree to serve another, or nobody; null when it is not in
 *  doubt. */
export function moveOdds(person: Staff, characterId: string | null): Agreement | null {
  const request = moveRequest(person, characterId);
  return request && agreementOdds(person, request);
}

/** Gives them to a relative, or to nobody. `refused` is their reply when they
 *  will not be moved, and then nothing changes. Null when it cannot be done. */
export function assignStaff(
  state: GameState, staffId: string, characterId: string | null,
): { staff: Staff[] } | { refused: string } | null {
  const person = state.staff.find(s => s.id === staffId);
  if (!person || person.captivity || !staffRole(person.role)?.one) return null;
  const target = state.family.find(c => c.id === characterId);
  if (characterId !== null && (!target || assignBarrier(person.role, target) !== null)) return null;
  const request = moveRequest(person, characterId);
  if (!request) return null;
  const refused = refusalOf(state, person, request);
  if (refused) return { refused };
  const moved = feelsAbout({ ...person, assignedTo: characterId ?? undefined }, request.act, state.turnNumber);
  return { staff: state.staff.map(s => (s === person ? moved : s)) };
}

/** The blocks a search could still take this season. In Rome or away, where it
 *  is done by letter; not by a captive. */
export function freeSearchBlocks(state: GameState): BlockId[] {
  if (paterAtHome(state)) return freeCaseBlocks(state, SEARCH_BLOCKS);
  return paterAway(state) ? SEARCH_BLOCKS.filter(b => !caseWorkOn(state, b) && !middayHeld(state, b)) : [];
}

/** The block a search would take: one with nothing planned, if there is one. */
export function searchBlock(state: GameState): BlockId | null {
  const free = freeSearchBlocks(state);
  return free.find(b => !state.seasonPlan?.[b]) ?? free[0] ?? null;
}

/** Why no search can be made just now, or null. */
export function searchBarrier(state: GameState): string | null {
  if (!freePater(state)) return 'You are held captive.';
  if (!searchBlock(state)) return 'No block of this season is free for it.';
  const cost = BALANCE.staff.searchCost;
  return state.denarii < cost ? `Need ${cost} ${MONEY.title}` : null;
}

/** Takes one from the list, so that it is not drawn twice. */
const draw = <T,>(list: T[], rng: RngFn): T => list.splice(rngInt(rng, 0, list.length - 1), 1)[0];

export interface SearchHelp {
  /** As it stands in the house now. */
  text: string;
  helps: boolean;
}

/** What brings better candidates to a search, and whether the house has it. */
export function searchHelps(state: Pick<GameState, 'clans' | 'clients' | 'family'>): SearchHelp[] {
  const b = BALANCE.staff;
  const [friend] = state.clans.flatMap(c => c.leaders)
    .filter(l => l.relationship >= b.helpRegard)
    .sort((x, y) => y.relationship - x.relationship);
  const kept = state.clients.filter(c => clientStanding(c).standing === 'attended').length;
  const clientsHelp = kept >= b.helpClients;
  return [
    friend
      ? { text: `${friend.name} is friendly`, helps: true }
      : { text: `A leader ${regardFor(b.helpRegard).toLowerCase()} or better`, helps: false },
    { text: clientsHelp ? `${kept} clients well looked after` : `${b.helpClients} clients well looked after`, helps: clientsHelp },
    { text: 'Army service in the house', helps: state.family.some(hasServed) },
  ];
}

function candidateTraits(rng: RngFn): HeldTrait[] {
  const pool = [...STAFF_TRAITS];
  const ids = [draw(pool, rng)];
  if (rng() < BALANCE.staff.secondTraitChance) {
    const others = pool.filter(id => !traitsExclude(id, ids[0]));
    ids.push(draw(others, rng));
  }
  const traits: HeldTrait[] = ids.map(id => ({ id, source: 'birth' }));
  if (rng() < BALANCE.staff.hiddenTraitChance) {
    const others = pool.filter(id => !ids.some(held => held === id || traitsExclude(id, held)));
    traits.push({ id: draw(others, rng), source: 'birth', hidden: true });
  }
  return traits;
}

/** `bonus` is added after the draw, so that help changes how good they are and
 *  not who comes. */
function candidates(role: StaffRoleDef, taken: string[], bonus: number, rng: RngFn): Staff[] {
  const b = BALANCE.staff;
  const free = role.names.filter(n => !taken.includes(n));
  // A house with many lieutenants may meet a name twice.
  const names = free.length >= b.candidates ? free : [...role.names];
  return Array.from({ length: b.candidates }, () => {
    const name = draw(names, rng);
    const skill = ([lo, hi]: [number, number]) => rngInt(rng, lo, hi);
    const skills = {
      rhetoric: skill(role.skills.rhetoric),
      martial: skill(role.skills.martial),
      intrigus: skill(role.skills.intrigus),
    };
    skills[role.mainSkill] = Math.min(10, skills[role.mainSkill] + bonus);
    return {
      id: `staff-${role.id}-${rngInt(rng, 0, 999_999_999)}`,
      name,
      age: rngInt(rng, b.age.min, b.age.max),
      role: role.id,
      origin: role.origins[rngInt(rng, 0, role.origins.length - 1)],
      skills,
      traits: candidateTraits(rng),
      loyalty: b.startLoyalty,
      wage: wageFor(skills),
    };
  });
}

/** Spends the block and the money and brings the candidates. A second search for
 *  a role replaces those still waiting. Null when it cannot be made. */
export function searchStaff(
  state: GameState, roleId: HouseholdRoleId, block: BlockId, rng: () => RngFn,
): Partial<GameState> | null {
  const role = staffRole(roleId);
  if (!role || searchBarrier(state) || !freeSearchBlocks(state).includes(block)) return null;
  const taken = state.staff.map(s => s.name);
  const helped = searchHelps(state).filter(h => h.helps).map(h => h.text);
  return {
    denarii: state.denarii - BALANCE.staff.searchCost,
    caseWork: [
      ...state.caseWork,
      { block, defId: 'staff-search', lead: `Searching for a ${roleNoun(roleId)}`, search: roleId },
    ],
    staffSearches: [
      ...state.staffSearches.filter(x => x.role !== roleId),
      { role: roleId, candidates: candidates(role, taken, helped.length * BALANCE.staff.helpSkillBonus, rng()), helped },
    ],
  };
}

export function findCandidate(state: Pick<GameState, 'staffSearches'>, id: string): Staff | undefined {
  return state.staffSearches.flatMap(x => x.candidates).find(c => c.id === id);
}

/** Hires a waiting candidate and sends the others away. */
export function hireStaff(
  state: GameState, candidateId: string, replace: boolean,
): { patch: Partial<GameState>; hired: Staff; replaced?: Staff } | null {
  const candidate = findCandidate(state, candidateId);
  const taken = candidate && takeRole(state, candidate, replace);
  if (!taken) return null;
  const { hired, replaced, staff } = taken;
  return {
    hired,
    replaced,
    patch: { staff, staffSearches: state.staffSearches.filter(x => x.role !== hired.role) },
  };
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** The Household row of Domus. Hot while candidates wait, or someone is unpaid
 *  or about to leave. */
export function describeHousehold(state: Pick<GameState, 'staff' | 'staffSearches'>): { summary: string; hot: boolean } {
  const { staff } = state;
  const [waiting] = state.staffSearches;
  const leaving = staff.filter(s => s.wageState === 'leaving');
  const unpaid = staff.filter(s => s.wageState === 'unpaid');
  if (leaving.length || unpaid.length) {
    const parts = [
      ...(leaving.length ? [`${listNames(leaving)} ${leaving.length === 1 ? 'is' : 'are'} about to leave`] : []),
      ...(unpaid.length ? [`${unpaid.length} unpaid`] : []),
      ...(waiting ? ['candidates waiting'] : []),
    ];
    return { summary: parts.join(' · '), hot: true };
  }
  if (waiting) {
    return { summary: `${count(waiting.candidates.length, roleNoun(waiting.role))} waiting · gone at season’s end`, hot: true };
  }
  if (!staff.length) return { summary: 'No staff', hot: false };
  const lieutenants = staff.filter(s => s.role === 'lieutenant').length;
  const parts = [
    `${staff.length - lieutenants} of ${count(HOUSEHOLD_ROLES.length, 'role')}`,
    ...(lieutenants ? [count(lieutenants, 'lieutenant')] : []),
    `wages ${wagesDue(staff)}`,
  ];
  return {
    summary: parts.join(' · '),
    hot: false,
  };
}

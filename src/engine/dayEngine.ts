/**
 * dayEngine.ts — which options each block of the pater's day offers, and what
 * the season's plan leads to. Pure.
 */

import { changeLoyalty } from './loyaltyEngine';
import { effectiveSkill } from './skillEngine';
import type { GameState } from '../state/gameStore';
import type { Character, CharacterSkills } from '../models/character';
import type {
  BlockChoice, BlockId, BlockResult, DayOption, DayOptionId, PlanNotices, SeasonPlan, StrainChange, Summons, SummonsDef,
} from '../models/day';
import type { Bill } from '../models/bill';
import type { ClanLeader } from '../models/clan';
import type { RngFn } from '../utils/seededRng';
import { MAMERTINE_SUMMONS_ID } from '../data/senateDebate';
import { moveReport } from './senateDebateEngine';
import {
  AWAY_REST_TITLE, CASE_WORK_TITLE, DAY_BLOCKS, DAY_OPTION_TITLES, EMPTY_SEASON_PLAN,
  ASSEMBLY_CLOSED, ATTENDANCE_OPTIONS, SENATE_CLOSED, SENATE_CLOSED_QUESTION, STAFF_SEARCH_TITLE,
} from '../data/dayBlocks';
import { BALANCE } from '../data/balance';
import { MONEY } from '../data/terms';
import { SUMMONSES } from '../data/summonses';
import { assemblyOf } from './assemblyEngine';
import { evalCondition } from './eventEngine';
import { getChildSkillCap, isGrowingUp } from './inheritanceEngine';
import { describeDinner, guestNames, hasGuests, resolveDinner } from './dinnerEngine';
import {
  campArmies, drillMen, isAtHome, inspectTroops, planStrategy, scoutReport, sendScouts, standDownPreparations,
} from './campEngine';
import { getLessonBonus, getRestRelief } from './houseEngine';
import { tutorLessonBonus, tutorOf } from './staffAssign';
import { isAbsent, isIdle } from './staffRoleLookup';
import { canvass, canvassTargetId, canvassTargets } from './campaignMovesEngine';
import { feelsAbout } from './ambitionActEngine';
import type { Staff } from '../models/staff';
import { KNOWLEDGE_NAMES, getPersonalAmbition, moveKnowledge, studyChance } from './personalAmbitionEngine';
import { learningHelps } from './spymasterEngine';
import { calcHouseholdIncome } from './resourceEngine';
import { estimateProvincialGold } from './cityEngine';

export { isAtHome };

const SKILL_LABELS: Record<keyof CharacterSkills, string> = {
  rhetoric: 'Rhetoric',
  martial: 'Martial',
  intrigus: 'Intrigus',
};

/** The skill the father has most to pass on, or null if the son has nothing
 *  left he can learn at his age. */
function lessonFor(father: Character, son: Character): keyof CharacterSkills | null {
  if (son.age < BALANCE.childGrowth.minTrainingAge) return null;
  const cap = isGrowingUp(son) ? getChildSkillCap(son.age) : BALANCE.training.skillCap;
  const open = (Object.keys(SKILL_LABELS) as (keyof CharacterSkills)[])
    .filter(k => son.skills[k] < cap)
    .sort((a, b) => (effectiveSkill(father, b) - effectiveSkill(son, b))
      - (effectiveSkill(father, a) - effectiveSkill(son, a)));
  return open[0] ?? null;
}

/** The chance a lesson with this pupil takes, in this house. */
export function lessonOdds(state: GameState, pupilId: string): number {
  const tutor = tutorOf(state.staff, pupilId);
  return Math.min(1, BALANCE.day.teachSon.chance + getLessonBonus(state.house)
    + (tutor ? tutorLessonBonus(tutor) : 0));
}

const percentOf = (chance: number) => Math.round(chance * 100);

/** What the tutor adds to this pupil's odds: less than their full bonus when
 *  the odds top out. */
export function tutorLessonPart(state: GameState, pupilId: string): number {
  const untaught = { ...state, staff: state.staff.filter(s => s.role !== 'tutor') };
  return lessonOdds(state, pupilId) - lessonOdds(untaught, pupilId);
}

/** The odds as shown, naming the tutor's part in them. */
function lessonOddsText(state: GameState, pupilId: string): string {
  const tutor = tutorOf(state.staff, pupilId);
  const part = tutor && !isIdle(tutor) ? `; ${tutor.name}, tutor +${percentOf(tutorLessonPart(state, pupilId))}` : '';
  return `${percentOf(lessonOdds(state, pupilId))}% chance${part}`;
}

/** The pater, if he is free to spend a day anywhere. A captive is not. */
export function freePater(state: GameState): Character | null {
  return state.family.find(c => c.isPlayer && !c.captivity) ?? null;
}

/** The pater, if he is in Rome to spend a day there. */
export function paterAtHome(state: GameState): Character | null {
  const pater = state.family.find(c => c.isPlayer);
  return pater && isAtHome(state, pater) ? pater : null;
}

/** The pater, if he is commanding or posted away from Rome. */
export function paterAway(state: GameState): Character | null {
  const pater = freePater(state);
  return pater && !isAtHome(state, pater) ? pater : null;
}

function receptionFides(state: GameState): number {
  return state.clients.length * BALANCE.day.receiveClients.fidesPerClient;
}

/** What a rest block does to strain. The house's comforts stay at home. */
function restStrain(state: GameState): number {
  return BALANCE.strain.perChoice.rest - (paterAtHome(state) ? getRestRelief(state.house) : 0);
}

/** A strain change as the player is told it. */
export function strainText(change: number): string {
  return `Strain ${change > 0 ? '+' : '−'}${Math.abs(change)}`;
}

function option(
  choice: BlockChoice, title: string, gains: string, time: string, risks = 'None',
): DayOption {
  const costs = `${time} · ${strainText(BALANCE.strain.perChoice[choice.option])}`;
  return { choice, title, gains, costs, risks };
}

/** A lesson for each son at home who has something left to learn, taught in
 *  person or by letter. */
function lessonOptions(
  state: GameState, pater: Character, id: 'teach-son' | 'letter-son', time: string,
): DayOption[] {
  return state.family.flatMap(son => {
    if (son.role !== 'son' || son.isPlayer || !isAtHome(state, son)) return [];
    const skill = lessonFor(pater, son);
    if (!skill) return [];
    return [option(
      { option: id, targetId: son.id },
      DAY_OPTION_TITLES[id].replace('{son}', son.name),
      `${SKILL_LABELS[skill]} +1 (${lessonOddsText(state, son.id)})`,
      time,
      'The lesson may not take',
    )];
  });
}

/** Receiving callers, or answering their letters; nobody calls on no clients. */
function clientOptions(state: GameState, id: 'receive-clients' | 'letter-clients', time: string): DayOption[] {
  const waiting = state.clients.length;
  if (!waiting) return [];
  return [option(
    { option: id }, DAY_OPTION_TITLES[id], `Fides +${receptionFides(state)} · ${waiting} waiting`, time,
  )];
}

/** He has said he will stay away from a sitting of the Senate. */
function shunsSitting(state: GameState): boolean {
  const called = summonsFor(state, 'midday');
  return !!called && !called.forced && !!called.def.senateSitting;
}

const isSenatorHouse = (state: GameState) => state.senate?.status === 'member';

/** The midday that opens bills to the house: the Senate for a senator, the
 *  assembly for anyone else. */
function attendOptions(state: GameState): DayOption[] {
  if (shunsSitting(state)) return [];
  const id = isSenatorHouse(state) ? 'attend-senate' : 'attend-assembly';
  return [option(
    { option: id }, DAY_OPTION_TITLES[id],
    isSenatorHouse(state)
      ? 'Vote, speak, filibuster and back a side on any bill'
      : 'Back a side and work on the count of any question put to the people',
    'Your midday',
  )];
}

/** Why a midday given to other work is closed to bills. */
function middaySpent(state: GameState): string | null {
  const work = caseWorkOn(state, 'midday');
  return work ? (work.search ? SENATE_CLOSED.search : SENATE_CLOSED.caseWork) : null;
}

/** Why the house cannot vote, speak or filibuster this season; null when it
 *  can. A sitting the pater is summoned to counts as attending. */
export function senateClosed(state: GameState): string | null {
  if (!paterAtHome(state)) return SENATE_CLOSED.away;
  if (!isSenatorHouse(state)) return SENATE_CLOSED.notSenator;
  const called = summonsFor(state, 'midday');
  if (called?.forced && called.def.senateSitting) return null;
  const spent = middaySpent(state);
  if (spent) return spent;
  // Last season's habit may still name the Senate beneath the refusal.
  if (shunsSitting(state)) return SENATE_CLOSED.stayingAway;
  return state.seasonPlan?.midday?.option === 'attend-senate' ? null : SENATE_CLOSED.notChosen;
}

/** Why the house cannot back a side or work the count on a question before an
 *  assembly; null when it can. */
export function questionClosed(state: GameState, bill: Bill): string | null {
  if (!paterAtHome(state)) return SENATE_CLOSED.away;
  if (isSenatorHouse(state)) return senateClosed(state) && SENATE_CLOSED_QUESTION;
  if (assemblyOf(bill) === 'plebs' && state.familyRank === 'patrician') return ASSEMBLY_CLOSED.patrician;
  const spent = middaySpent(state);
  if (spent) return spent;
  return state.seasonPlan?.midday?.option === 'attend-assembly' ? null : ASSEMBLY_CLOSED.notChosen;
}

/** The midday block that opens bills to the house. */
export interface Attendance {
  option: DayOptionId;
  title: string;
  chosen: boolean;
}

/** The house's attendance this season; null when its midday cannot be given. */
export function middayAttendance(state: GameState): Attendance | null {
  const option = listBlockOptions(state, 'midday')
    .map(o => o.choice.option)
    .find(id => ATTENDANCE_OPTIONS.includes(id));
  if (!option) return null;
  // A forced sitting already opens the Senate; any other summons or a case holds the block.
  const chosen = (option === 'attend-senate' && senateClosed(state) === null)
    || state.seasonPlan?.midday?.option === option;
  if (!chosen && (summonsFor(state, 'midday')?.forced || caseWorkOn(state, 'midday'))) return null;
  return { option, title: DAY_OPTION_TITLES[option], chosen };
}

/** The staff who are in Rome: all but those serving a relative who is not. */
export const staffAtHome = (state: GameState) => state.staff.filter(s => {
  if (isAbsent(s)) return false;
  const charge = s.assignedTo && state.family.find(c => c.id === s.assignedTo);
  return !charge || isAtHome(state, charge);
});

/** Whoever still has something to be found out: relatives and staff in Rome and
 *  clan leaders, with the chance a block spent on each would have. */
function studyTargets(state: GameState, pater: Character) {
  const intrigus = effectiveSkill(pater, 'intrigus');
  const helps = learningHelps(pater);
  // Each helper's part is what they truly add, which the cap can trim.
  const chances = (closeness: Parameters<typeof studyChance>[0]) => {
    let help = 0;
    let chance = studyChance(closeness, intrigus);
    const why: string[] = [];
    for (const helper of helps) {
      help += helper.chance;
      const helped = studyChance(closeness, intrigus, help);
      const points = Math.round(helped * 100) - Math.round(chance * 100);
      if (points) why.push(`${helper.label} +${points}`);
      chance = helped;
    }
    return { chance, why: why.join(' · ') || null };
  };
  const people = [
    ...state.family.filter(c => !c.isPlayer && isAtHome(state, c))
      .map(person => ({ person, ...chances({ of: 'relative', value: person.loyalty }) })),
    ...state.clans.flatMap(c => c.leaders).filter(l => !l.proscribed)
      .map(person => ({ person, ...chances({ of: 'leader', value: person.relationship }) })),
    ...staffAtHome(state).map(person => ({ person, ...chances({ of: 'relative', value: person.loyalty }) })),
  ];
  return people.filter(({ person }) => {
    const held = person.personalAmbition;
    return !!held && held.knowledge !== 'known' && !!getPersonalAmbition(held.id);
  });
}

/** A block spent finding out what one of them wants. */
function studyOptions(state: GameState, pater: Character, time: string): DayOption[] {
  return studyTargets(state, pater).map(({ person, chance, why }) => option(
    { option: 'study-ambition', targetId: person.id },
    DAY_OPTION_TITLES['study-ambition'].replace('{person}', person.name),
    [`${Math.round(chance * 100)}% chance of learning more`, why, `now ${KNOWLEDGE_NAMES[person.personalAmbition!.knowledge]}`]
      .filter(Boolean).join(' · '),
    time,
    'You may learn nothing',
  ));
}

/** One block of one race a day, worked in the Forum. */
function canvassOptions(state: GameState): DayOption[] {
  return canvassTargets(state).map(({ race, block, min, max, factors }) => option(
    { option: 'canvass', targetId: canvassTargetId(race.race, block.id) },
    DAY_OPTION_TITLES.canvass.replace('{block}', `the ${block.name.toLowerCase()}`),
    [`Sway +${min} to +${max} for ${race.officeName}`, ...factors.map(f => `${f.label} +${f.bonus}`)].join(' · '),
    'Your midday',
  ));
}

/** The share of a season's income the pater finds by going over the accounts. */
export function accountsShare(pater: Character): number {
  const r = BALANCE.day.accounts;
  return Math.min(r.maxShare,
    r.baseShare + effectiveSkill(pater, 'rhetoric') * r.sharePerRhetoric + effectiveSkill(pater, 'intrigus') * r.sharePerIntrigus);
}

export function accountsBonus(income: number, share: number): number {
  return Math.max(0, Math.round(income * share));
}

/** What this season looks like bringing in, household and provinces together,
 *  as things stand before it is played. */
export function expectedSeasonAsses(state: GameState): number {
  return calcHouseholdIncome(state).denarii + estimateProvincialGold(state.cities, state.family);
}

const percent = (share: number) => `${Number((share * 100).toFixed(1))}%`;

/** A letter about the accounts is written to the steward by name, if there is
 *  one. */
function accountsTitle(state: GameState, id: DayOptionId): string {
  const steward = id === 'letter-accounts' && state.staff.find(x => x.role === 'steward' && !isAbsent(x));
  return steward ? `Instruct ${steward.name}` : DAY_OPTION_TITLES[id];
}

function accountsOption(
  state: GameState, pater: Character, id: 'accounts' | 'letter-accounts', time: string,
): DayOption {
  const share = accountsShare(pater);
  const bonus = accountsBonus(expectedSeasonAsses(state), share);
  return option(
    { option: id }, accountsTitle(state, id),
    `${MONEY.title} +${bonus} (${percent(share)} of the season's income)`, time,
  );
}

function restOption(state: GameState, title: string, gains: string): DayOption {
  return {
    choice: { option: 'rest' },
    title,
    gains: `${gains} · ${strainText(restStrain(state))}`,
    costs: 'Your afternoon',
    risks: 'None',
  };
}

function homeOptions(state: GameState, pater: Character, block: BlockId): DayOption[] {
  if (block === 'morning') {
    return [...clientOptions(state, 'receive-clients', 'Your morning'), ...studyOptions(state, pater, 'Your morning')];
  }
  if (block === 'midday') {
    return [...attendOptions(state), ...canvassOptions(state), ...studyOptions(state, pater, 'Your midday')];
  }
  if (block !== 'afternoon') return [];
  return [
    accountsOption(state, pater, 'accounts', 'Your afternoon'),
    ...lessonOptions(state, pater, 'teach-son', 'Your afternoon'),
    restOption(state, DAY_OPTION_TITLES.rest, 'A quiet afternoon'),
    ...studyOptions(state, pater, 'Your afternoon'),
  ];
}

/** The blocks a letter home can be written in while away. */
export const LETTER_BLOCKS: BlockId[] = ['midday', 'evening'];

/** Away from Rome: camp routine, and a letter home at midday and another in the
 *  evening. */
function awayOptions(state: GameState, pater: Character, block: BlockId): DayOption[] {
  const camp = BALANCE.day.camp;
  const hasArmy = campArmies(state, pater.id).length > 0;

  if (block === 'morning') {
    if (!hasArmy) return [];
    const morning = (id: 'inspect-troops' | 'plan-strategy' | 'send-scouts', gains: string) =>
      option({ option: id }, DAY_OPTION_TITLES[id], gains, 'Your morning');
    return [
      morning('inspect-troops', `Army loyalty +${camp.inspectLoyalty}`),
      morning('plan-strategy', `Martial +${camp.planMartialBonus} in your army's battles this season`),
      morning('send-scouts', 'Report of the enemy nearby · no raid can surprise your army this season'),
    ];
  }

  if (block === 'afternoon') {
    return [
      ...(hasArmy ? [option(
        { option: 'drill' }, DAY_OPTION_TITLES.drill, `Army strength +${camp.drillStrength}`, 'Your afternoon',
      )] : []),
      option(
        { option: 'supplies' }, DAY_OPTION_TITLES.supplies,
        `${MONEY.title} +${camp.suppliesAsses}`, 'Your afternoon',
      ),
      restOption(state, AWAY_REST_TITLE, 'A quiet afternoon'),
    ];
  }

  if (LETTER_BLOCKS.includes(block)) {
    const time = `Your ${block}`;
    return [
      ...clientOptions(state, 'letter-clients', time),
      accountsOption(state, pater, 'letter-accounts', time),
      ...lessonOptions(state, pater, 'letter-son', time),
    ];
  }

  return [];
}

export function listBlockOptions(state: GameState, block: BlockId): DayOption[] {
  const home = paterAtHome(state);
  if (home) return homeOptions(state, home, block);
  const away = paterAway(state);
  return away ? awayOptions(state, away, block) : [];
}

const guestKey = (c: BlockChoice) => [...(c.guestIds ?? [])].sort().join();

export function sameChoice(a: BlockChoice | null, b: BlockChoice | null): boolean {
  if (!a || !b) return a === b;
  return a.option === b.option && a.targetId === b.targetId
    && a.favourId === b.favourId && guestKey(a) === guestKey(b);
}

/** The choices naming a guest are too many to list, so each is described from
 *  the choice itself (engine/dinnerEngine). Dinners are in Rome, in the
 *  evening; a favour is asked by letter only from away, and of one man once a
 *  season, the midday letter going first. */
function guestOption(state: GameState, block: BlockId, choice: BlockChoice): DayOption | null {
  const byLetter = choice.option === 'letter-favour';
  if (!(byLetter ? LETTER_BLOCKS.includes(block) : block === 'evening')) return null;
  if (byLetter && block === 'evening') {
    const earlier = state.seasonPlan?.midday;
    if (earlier?.option === 'letter-favour' && earlier.guestIds?.[0] === choice.guestIds?.[0]) return null;
  }
  const there = byLetter ? paterAway(state) : paterAtHome(state);
  const described = there && describeDinner(state, choice, block);
  return described ? { ...described, choice } : null;
}

export function findOption(state: GameState, block: BlockId, choice: BlockChoice): DayOption | null {
  if (hasGuests(choice)) return guestOption(state, block, choice);
  return listBlockOptions(state, block).find(o => sameChoice(o.choice, choice)) ?? null;
}

/** A name for a choice that can no longer be looked up among the options. */
function lostTitle(state: GameState, choice: BlockChoice): string {
  const relative = state.family.find(c => c.id === choice.targetId);
  const person = relative ?? state.clans.flatMap(c => c.leaders).find(l => l.id === choice.targetId)
    ?? state.staff.find(s => s.id === choice.targetId);
  return accountsTitle(state, choice.option)
    .replace('{son}', relative?.name ?? 'your son')
    .replace('{block}', 'a voter block')
    .replace('{person}', person?.name ?? 'someone')
    .replace('{guests}', guestNames(state, choice.guestIds) || 'your guest');
}

/** A block spent finding out what is by now known. */
function learnedAll(state: GameState, choice: BlockChoice): boolean {
  if (choice.option !== 'study-ambition') return false;
  return [...state.family, ...state.clans.flatMap(c => c.leaders), ...state.staff]
    .some(p => p.id === choice.targetId && p.personalAmbition?.knowledge === 'known');
}

/** The plan with every choice that is no longer possible cleared, and why. */
export function reconcilePlan(state: GameState, plan: SeasonPlan): { plan: SeasonPlan; cleared: PlanNotices } {
  const next = { ...plan };
  const cleared: PlanNotices = {};
  for (const { id } of DAY_BLOCKS) {
    const choice = plan[id];
    if (!choice || findOption(state, id, choice)) continue;
    next[id] = null;
    cleared[id] = learnedAll(state, choice)
      ? `"${lostTitle(state, choice)}" is done: you know it now.`
      : `"${lostTitle(state, choice)}" is no longer possible, so it was cleared.`;
  }
  return { plan: next, cleared };
}

/** What the refusal costs, as the player is told it. */
export function refusalText(refusal: NonNullable<SummonsDef['refusal']>): string {
  return `Dignitas −${refusal.dignitas}`;
}

/** A summons to the Senate reaches only a house that sits there. */
function reaches(def: SummonsDef, state: GameState): boolean {
  return !def.senatorsOnly || isSenatorHouse(state);
}

/** The summonses for the season `state` is in, at most one to a block. */
export function dealSummonses(state: GameState, rng: RngFn, defs: SummonsDef[] = SUMMONSES): Summons[] {
  if (!paterAtHome(state)) return [];
  const dealt: Summons[] = [];
  for (const def of defs) {
    if (dealt.some(s => s.block === def.block)) continue;
    if (!reaches(def, state) || !def.conditions.every(c => evalCondition(c, state))) continue;
    if (rng() < def.chance) dealt.push({ defId: def.id, block: def.block, declined: false });
  }
  return dealt;
}

/** The summons standing over a block, if the pater is in Rome to get it.
 *  `forced` while he has not chosen to stay away. */
export function summonsFor(
  state: GameState, block: BlockId,
): (Summons & { def: SummonsDef; forced: boolean }) | null {
  const summons = state.summonses?.find(s => s.block === block);
  const def = summons && SUMMONSES.find(d => d.id === summons.defId);
  return def && reaches(def, state) && paterAtHome(state) ? { ...summons, def, forced: !summons.declined } : null;
}

/** A midday the house has acted on a bill with cannot be spent again. */
export function middayHeld(state: GameState, block: BlockId): boolean {
  return block === 'midday' && state.senateActed;
}

/** The blocks a case lead could still take this season: not taken by a summons
 *  and not already spent. None while the pater is away. */
export function freeCaseBlocks(state: GameState, blocks: BlockId[]): BlockId[] {
  if (!paterAtHome(state)) return [];
  return blocks.filter(b => !summonsFor(state, b)?.forced && !caseWorkOn(state, b) && !middayHeld(state, b));
}

export function caseWorkOn(state: GameState, block: BlockId) {
  return state.caseWork?.find(w => w.block === block);
}

/** Where the season's plan will take the pater's strain; null while he is a
 *  captive, when it does not move. */
export function strainForecast(state: GameState): StrainChange | null {
  const pater = freePater(state);
  if (!pater) return null;
  const r = BALANCE.strain;
  const before = pater.strain ?? 0;
  let after = before;
  for (const { id } of DAY_BLOCKS) {
    // Under a forced block the stored choice is only the habit.
    if (summonsFor(state, id)?.forced) {
      after += r.summons;
      continue;
    }
    // Work on a case adds no strain, and is not the rest an empty block gives.
    // A search for staff is a day's work like any other.
    const work = caseWorkOn(state, id);
    if (work) {
      if (work.search) after += BALANCE.staff.searchStrain;
      continue;
    }
    const choice = state.seasonPlan?.[id];
    if (choice && findOption(state, id, choice)) {
      after += choice.option === 'rest' ? restStrain(state) : r.perChoice[choice.option];
    } else {
      after += r.emptyBlock;
    }
  }
  return { before, after: Math.min(r.max, Math.max(0, after)) };
}

/** Carry out a block spent finding out. An earlier block of the same season may
 *  already have learned all there was. */
function study(state: GameState, pater: Character, targetId: string, rng: RngFn): { state: GameState; outcome: string } {
  const target = studyTargets(state, pater).find(t => t.person.id === targetId);
  if (!target) return { state, outcome: 'There was nothing more to learn.' };
  const moved = rng() < target.chance ? moveKnowledge(target.person, 1) : null;
  if (!moved) return { state, outcome: `You learned nothing new of ${target.person.name}.` };
  const move = <T extends Character | ClanLeader | Staff>(p: T): T => (p.id === targetId ? moveKnowledge(p, 1).person : p);
  return {
    state: {
      ...state,
      family: state.family.map(move),
      clans: state.clans.map(clan => ({ ...clan, leaders: clan.leaders.map(move) })),
      staff: state.staff.map(move),
    },
    outcome: moved.notice!,
  };
}

/** Carry out the season's plan. `carriedOut` is what the pater actually did of
 *  it: less whatever could not be done, or a summons took the place of. */
/** The Asses the season's plan, as it stands, will bring in when it is played:
 *  the accounts and the camp's supplies. */
export function plannedAsses(state: GameState): number {
  const pater = freePater(state);
  if (!pater) return 0;
  let total = 0;
  for (const { id } of DAY_BLOCKS) {
    const choice = state.seasonPlan?.[id];
    if (!choice || summonsFor(state, id)?.forced || caseWorkOn(state, id) || !findOption(state, id, choice)) continue;
    if (choice.option === 'accounts' || choice.option === 'letter-accounts') {
      total += accountsBonus(expectedSeasonAsses(state), accountsShare(pater));
    }
    if (choice.option === 'supplies') total += BALANCE.day.camp.suppliesAsses;
  }
  return total;
}

export function resolveSeasonPlan(
  state: GameState, rng: RngFn,
): { state: GameState; results: BlockResult[]; carriedOut: SeasonPlan } {
  let s = standDownPreparations(state);
  const results: BlockResult[] = [];
  const carriedOut: SeasonPlan = { ...EMPTY_SEASON_PLAN };
  const plan = state.seasonPlan ?? EMPTY_SEASON_PLAN;
  const day = BALANCE.day;

  for (const { id } of DAY_BLOCKS) {
    const called = summonsFor(s, id);
    if (called?.forced) {
      const outcome = called.def.id === MAMERTINE_SUMMONS_ID ? moveReport(s, s.senateMove) : called.def.attended;
      results.push({ block: id, title: called.def.title, outcome });
      continue;
    }
    if (called?.def.refusal) {
      // A house cannot lose more standing than it has.
      const dignitas = Math.min(s.lifetimeDignitas, called.def.refusal.dignitas);
      s = { ...s, lifetimeDignitas: s.lifetimeDignitas - dignitas };
      results.push({ block: id, title: called.def.title, outcome: `You stayed away: ${refusalText({ dignitas })}` });
    }

    const work = caseWorkOn(s, id);
    if (work) {
      results.push({ block: id, title: work.search ? STAFF_SEARCH_TITLE : CASE_WORK_TITLE, outcome: work.lead });
      continue;
    }

    const choice = plan[id];
    if (!choice) continue;
    const pater = freePater(state);
    const option = findOption(state, id, choice);
    if (!option || !pater) {
      results.push({ block: id, title: lostTitle(state, choice), outcome: 'Not done: it was no longer possible.' });
      continue;
    }

    let outcome: string;
    switch (choice.option) {
      case 'receive-clients':
      case 'letter-clients':
        s = { ...s, fides: s.fides + receptionFides(s) };
        outcome = `Fides +${receptionFides(s)}`;
        break;
      case 'accounts':
      case 'letter-accounts':
      {
        // Paid now, so the season's costs can draw on it, and on the income the
        // plan was shown, so he gets the figure he chose.
        const share = accountsShare(pater);
        const bonus = accountsBonus(expectedSeasonAsses(state), share);
        s = { ...s, denarii: s.denarii + bonus };
        outcome = `${MONEY.title} +${bonus} (${percent(share)} of the season's income)`;
      }
        break;
      case 'teach-son':
      case 'letter-son': {
        const pupil = s.family.find(c => c.id === choice.targetId)!;
        const skill = lessonFor(pater, pupil);
        // Taken or not, the time spent on him is noticed.
        const son = skill
          ? feelsAbout(
            changeLoyalty(pupil, BALANCE.loyalty.lesson, 'A lesson from their father', s.turnNumber),
            'training', s.turnNumber)
          : pupil;
        s = { ...s, family: s.family.map(c => (c.id === son.id ? son : c)) };
        // A first letter may have taught him all there was left to learn.
        if (!skill) {
          outcome = `${son.name} has nothing more to learn this year.`;
        } else if (rng() < lessonOdds(s, son.id)) {
          const taught = { ...son, skills: { ...son.skills, [skill]: son.skills[skill] + 1 } };
          s = { ...s, family: s.family.map(c => (c.id === son.id ? taught : c)) };
          outcome = `${son.name}'s ${SKILL_LABELS[skill]} rose to ${effectiveSkill(taught, skill)}.`;
        } else {
          outcome = `The lesson in ${SKILL_LABELS[skill]} did not take.`;
        }
        break;
      }
      case 'attend-senate':
        outcome = s.senateActed ? 'You took your part in the business of the Senate.' : 'You sat with the fathers.';
        break;
      case 'attend-assembly':
        outcome = s.senateActed ? 'You took your part in the business of the people.' : 'You stood among the citizens.';
        break;
      case 'canvass':
        ({ state: s, outcome } = canvass(s, choice.targetId!, rng));
        break;
      case 'study-ambition': {
        ({ state: s, outcome } = study(s, pater, choice.targetId!, rng));
        break;
      }
      case 'rest':
        outcome = 'You rested.';
        break;
      case 'inspect-troops':
        s = inspectTroops(s, pater.id);
        outcome = `Army loyalty +${day.camp.inspectLoyalty}`;
        break;
      case 'plan-strategy':
        s = planStrategy(s, pater.id);
        outcome = 'Your battle plan is laid for the season.';
        break;
      case 'send-scouts':
        outcome = scoutReport(s, pater.id);
        s = sendScouts(s, pater.id);
        break;
      case 'drill':
        s = drillMen(s, pater.id);
        outcome = `Army strength +${day.camp.drillStrength}`;
        break;
      case 'supplies':
        s = { ...s, denarii: s.denarii + day.camp.suppliesAsses };
        outcome = `${MONEY.title} +${day.camp.suppliesAsses}`;
        break;
      case 'dinner-tie':
      case 'dinner-favour':
      case 'letter-favour':
        ({ state: s, outcome } = resolveDinner(state, s, choice, rng));
        break;
    }
    results.push({ block: id, title: option.title, outcome });
    carriedOut[id] = choice;
  }

  const strain = strainForecast(state);
  if (strain) {
    s = { ...s, family: s.family.map(c => (c.isPlayer ? { ...c, strain: strain.after } : c)) };
  }

  return { state: s, results, carriedOut };
}

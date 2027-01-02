/**
 * characterViewEngine.ts — what the character view says about a person: where
 * they are, what they hold, and what training and ransom would do. Pure.
 */

import type { GameState } from '../state/gameStore';
import type { Character, CharacterSkills } from '../models/character';
import type { ClanLeader } from '../models/clan';
import { BALANCE } from '../data/balance';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { OFFICER_POSTS } from '../data/officerPosts';
import { getCityDefinition } from '../data/cityDefinitions';
import { REGIONS } from '../data/theatreMap';
import { MONEY } from '../data/terms';
import { HOME_REGION } from './campEngine';
import { findLeader } from './commandEngine';
import { postOf } from './officerEngine';
import { getChildSkillCap, isGrowingUp } from './inheritanceEngine';
import { calcTrainingCost } from './resourceEngine';
import { rollTraining } from './houseEngine';
import { effectiveSkill } from './skillEngine';
import { agreementOdds } from './requestEngine';
import type { Agreement } from '../models/request';

export const SKILLS: { id: keyof CharacterSkills; label: string }[] = [
  { id: 'rhetoric', label: 'Rhetoric' },
  { id: 'martial', label: 'Martial' },
  { id: 'intrigus', label: 'Intrigus' },
];

const seasons = (n: number) => `${n} season${n === 1 ? '' : 's'}`;

function officeName(officeId: string): string {
  return [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === officeId)?.name ?? officeId;
}

const termLeft = (n?: number | null) => (n ? ' · ' + seasons(n) + ' left' : '');

export function officeLine(state: Pick<GameState, 'tribuneHolder'>, c: Character): string {
  if (state.tribuneHolder === c.id) return TRIBUNE_OFFICE.name;
  if (!c.officeId) return 'No office';
  return `${officeName(c.officeId)}${termLeft(c.officeSeasons)}`;
}

export function leaderOfficeLine(leader: ClanLeader): string {
  if (!leader.currentOffice) return 'No office';
  return `${officeName(leader.currentOffice)}${termLeft(leader.turnsLeftInOffice)}`;
}

export interface PersonStatus {
  label: string;
  detail?: string;
  /** Not free: drawn as a warning. */
  alert: boolean;
}

/** Why nothing can be asked of him in person just now, or null. Being away is
 *  no bar. */
export function unfitReason(c: Character): 'Captive' | 'Ill' | null {
  if (c.captivity) return 'Captive';
  return c.illSeasons ? 'Ill' : null;
}

function postingText(state: GameState, c: Character): string | null {
  for (const city of state.cities ?? []) {
    const name = getCityDefinition(city.id)?.name ?? city.id;
    if (city.playerGovernor?.characterId === c.id) return `governing ${name}`;
    if (city.playerAmbassador?.characterId === c.id) return `ambassador to ${name}`;
  }
  const army = state.armies?.find(a => a.commanderId === c.id && a.location !== HOME_REGION);
  if (army) return `with ${army.name} in ${REGIONS.find(r => r.id === army.location)?.name ?? army.location}`;
  return null;
}

export function characterStatus(state: GameState, c: Character): PersonStatus {
  if (c.captivity) {
    return {
      label: 'Captive · held by the enemy',
      detail: c.captivity.status === 'awaiting_ransom'
        ? `Ransom ${c.captivity.demandDenarii} ${MONEY.title}. Nothing can be asked of them.`
        : 'The ransom was refused. Held until a peace that returns prisoners.',
      alert: true,
    };
  }
  if (c.illSeasons) {
    return { label: `Ill · ${seasons(c.illSeasons)}`, detail: 'Cannot be trained until well.', alert: true };
  }
  const posting = postingText(state, c)
    ?? ((state.commands ?? []).some(x => x.holderId === c.id) ? 'holds a consul\'s command' : null);
  if (posting) return { label: `Away · ${posting}`, alert: true };
  const post = postLine(state, c.id);
  if (post) return { label: `Serving · ${post}`, alert: false };
  return { label: 'At home · free', alert: false };
}

/** The officer post they hold and under whom, or null. */
export function postLine(
  state: Pick<GameState, 'commands' | 'family' | 'clans'>, personId: string,
): string | null {
  const post = postOf(state.commands ?? [], personId);
  if (!post) return null;
  const command = state.commands.find(x => x.posts.includes(post))!;
  const holder = state.family.find(f => f.id === command.holderId)?.name
    ?? findLeader(state.clans, command.holderId)?.name ?? 'a consul';
  return `${OFFICER_POSTS[post.kind].name} under ${holder}`;
}

export function leaderStatus(state: Pick<GameState, 'commands'>, leader: ClanLeader): PersonStatus {
  const commanding = (state.commands ?? []).some(c => c.holderId === leader.id);
  return commanding
    ? { label: "Away · holds a consul's command", alert: true }
    : { label: 'At Rome', alert: false };
}

export interface TrainingOption {
  skill: keyof CharacterSkills;
  title: string;
  detail: string;
  cost: string;
  disabled: boolean;
  /** The chance they agree; absent for the pater and for a row that cannot be asked. */
  agreement?: Agreement;
}

/** One row per skill. Cost and cap go by the base skill; the totals are given
 *  alongside. gameStore.trainCharacter refuses whatever is disabled here. */
export function trainingOptions(state: GameState, c: Character): TrainingOption[] {
  const growingUp = isGrowingUp(c);
  const tooYoung = growingUp && c.age < BALANCE.childGrowth.minTrainingAge;
  const cap = growingUp ? getChildSkillCap(c.age) : BALANCE.training.skillCap;
  const unfit = unfitReason(c);

  return SKILLS.map(({ id, label }) => {
    const level = c.skills[id];
    const total = effectiveSkill(c, id);
    const next = effectiveSkill({ ...c, skills: { ...c.skills, [id]: level + 1 } }, id);
    const cost = calcTrainingCost(level);
    const atCap = level >= cap;
    const step = `Base ${level} → ${level + 1} sets the cost · total ${total} → ${next}`;
    const until = c.age < 10 ? 'age 10' : 'adulthood (18)';

    const blocked =
      unfit ? `${unfit}: not now`
      : tooYoung ? `Too young: training begins at ${BALANCE.childGrowth.minTrainingAge}`
      : atCap ? `Base ${level}, total ${total}: ${growingUp ? `the base is capped at ${cap} until ${until}` : `the base is at its limit of ${cap}`}`
      : state.trainedThisSeason.includes(c.id) ? `${step}. Already trained this season`
      : state.fides < cost ? `${step}. Need ${cost} Fides`
      : null;

    const chance = Math.round(rollTraining(level, 0).chance * 100);
    return {
      skill: id,
      title: `Train ${label}`,
      detail: blocked ?? `${step}. ${chance}% to succeed; Fides spent either way`,
      cost: atCap ? 'MAX' : `${cost} Fides`,
      disabled: blocked !== null,
      agreement: blocked === null ? agreementOdds(c, { kind: 'train', skill: id }) ?? undefined : undefined,
    };
  });
}

export interface RansomOption {
  choice: 'pay' | 'negotiate' | 'refuse';
  title: string;
  detail: string;
  cost: string;
  disabled: boolean;
}

/** The choices for a captive whose ransom is still asked; none otherwise. */
export function ransomOptions(state: GameState, c: Pick<Character, 'captivity'>): RansomOption[] {
  if (c.captivity?.status !== 'awaiting_ransom') return [];
  const demand = c.captivity.demandDenarii;
  const r = BALANCE.war.ransom;
  const intrigus = effectiveSkill(state.family.find(f => f.isPlayer), 'intrigus');
  const halves = intrigus >= r.negotiateIntrigusDifficulty;
  const bargained = halves ? Math.round(demand * r.negotiateSuccessMult) : demand;

  return [
    {
      choice: 'pay',
      title: 'Pay the ransom',
      detail: 'Comes home at once.',
      cost: `${demand} ${MONEY.title}`,
      disabled: state.denarii < demand,
    },
    {
      choice: 'negotiate',
      title: 'Negotiate',
      detail: halves
        ? `Your Intrigus ${intrigus} is enough: comes home for ${bargained} ${MONEY.title}.`
        : `Needs your Intrigus at ${r.negotiateIntrigusDifficulty} (now ${intrigus}): comes home at the full ${bargained} ${MONEY.title}.`,
      cost: `${r.negotiateFidesCost} Fides + ${bargained} ${MONEY.title}`,
      disabled: state.fides < r.negotiateFidesCost || state.denarii < bargained,
    },
    {
      choice: 'refuse',
      title: 'Refuse to pay',
      detail: `Held until a peace that returns prisoners. You lose ${Math.abs(r.refuseLifetimeDignitasPenalty)} Dignitas.`,
      cost: '',
      disabled: false,
    },
  ];
}

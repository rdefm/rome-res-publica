/**
 * romaSummaryEngine.ts — the one-line rows of the Roma sections, and which
 * rows and sections need the player. Pure: derives everything from game state.
 */

import type { GameState } from '../state/gameStore';
import type { Character } from '../models/character';
import type { AgendaItem, RomaSection, RomaSheetRef } from '../models/agenda';
import type { AssemblyId } from '../models/vote';
import type { DayOptionId } from '../models/day';
import { ATTENDANCE_OPTIONS, DAY_OPTION_TITLES } from '../data/dayBlocks';
import { MUNIFICENCE_ACTS } from '../data/munificence';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { VOTE_ASSEMBLIES } from '../data/voteBlocks';
import { generateAgenda } from './agendaEngine';
import { effortOf, runningRaces, seasonsToCount } from './campaignMovesEngine';
import { caseWorkOn, listBlockOptions, senateClosed, summonsFor } from './dayEngine';
import { sameSheet, type SummaryRowItem } from './domusSummaryEngine';
import { checkMunificenceRequirements } from './munificenceEngine';
import { seasonsLeft } from './officeTerms';
import { getBlockStandings } from './standingEngine';

export type RomaRow = SummaryRowItem<RomaSheetRef>;

/** The midday block that opens bills to the house. */
export interface Attendance {
  option: DayOptionId;
  title: string;
  chosen: boolean;
}

export interface RomaView {
  hot: Record<RomaSection, boolean>;
  /** Null when this season's midday cannot be given to it. */
  attendance: Attendance | null;
  senate: { laws: RomaRow; trials: RomaRow; war: RomaRow; works: RomaRow };
  offices: { men: RomaRow[]; elections: RomaRow[]; voters: RomaRow[] };
  people: { dossier: RomaRow; hotClans: string[] };
}

const ASSEMBLIES: AssemblyId[] = ['centuries', 'tribes', 'plebs'];

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function attendanceOf(state: GameState): Attendance | null {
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

function lawsSummary(state: GameState): string {
  const laws = state.activeLaws ?? [];
  if (laws.length === 0) return 'None';
  return `${laws.length} · ${laws.map(l => l.name).join(', ')}`;
}

function defendantName(state: GameState, trial: GameState['trials'][number]): string {
  const who = trial.defendant;
  const name = who.kind === 'family'
    ? state.family.find(c => c.id === who.characterId)?.name
    : state.clans.flatMap(c => c.leaders).find(l => l.id === who.leaderId)?.name;
  return name ?? 'the accused';
}

function trialsSummary(state: GameState): string {
  const trial = state.trials.find(t => t.status !== 'resolved');
  if (trial) {
    const name = defendantName(state, trial);
    return trial.seat === 'defense' ? `Trial of ${name}` : `You prosecute ${name}`;
  }
  const last = [...state.trials].reverse().find(t => t.outcome);
  return last ? `None pending · last: ${last.outcome}` : 'None pending';
}

function warSummary(state: GameState): string {
  const wars = (state.wars ?? []).filter(w => w.active);
  const parts = [wars.length
    ? `At war with ${wars.map(w => capitalise(w.enemyId)).join(', ')}`
    : 'Rome is at peace'];
  if (wars.some(w => w.treaty?.stage === 'ai_offer')) parts.push('terms offered');
  const petitions = state.commands.reduce((sum, c) => sum + c.petitions.length, 0);
  if (petitions > 0) parts.push(plural(petitions, 'petition'));
  return parts.join(' · ');
}

function worksSummary(state: GameState): string {
  const open = MUNIFICENCE_ACTS.filter(act => checkMunificenceRequirements(state, act).ok);
  return open.length ? `${open.map(a => a.name).join(', ')} within your means` : 'Nothing you can pay for now';
}

function officeSummary(state: GameState, man: Character): string {
  const parts: string[] = [];
  const office = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === man.officeId);
  if (office) {
    const left = seasonsLeft(man, state.tribuneSeasonsServed);
    parts.push(`${plural(left, 'season')} left`);
  } else {
    parts.push('No office');
  }
  if (state.campaigning && state.campaigningCharacterId === man.id) {
    parts.push(`standing for ${OFFICES.find(o => o.id === state.campaigning)?.name ?? state.campaigning}`);
  }
  if (state.tribuneCandidateId === man.id) parts.push('standing for Tribune');
  return parts.join(' · ');
}

function officeTitle(man: Character): string {
  const office = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === man.officeId);
  const name = man.isPlayer ? 'You' : man.name;
  return office ? `${name}: ${office.name}` : name;
}

function swaySummary(state: GameState, assembly: AssemblyId): string {
  const best = getBlockStandings(state, assembly)
    .filter(s => s.sway >= 0.5)
    .sort((a, b) => b.sway - a.sway)
    .slice(0, 3);
  return best.length
    ? `Your sway: ${best.map(s => `+${Math.round(s.sway)} ${s.block.name.toLowerCase()}`).join(', ')}`
    : 'Your sway: none';
}

export function describeRoma(state: GameState): RomaView {
  // 'info' items tell; they ask nothing of the player.
  const asks: AgendaItem[] = generateAgenda(state)
    .filter(i => i.severity !== 'info' && i.target?.tab === 'Roma');
  const row = (sheet: RomaSheetRef, title: string, summary: string, needs = false): RomaRow => ({
    sheet, title, summary,
    hot: needs || asks.some(i => sameSheet(i.target?.sheet, sheet)),
  });

  const laws = row({ kind: 'laws' }, 'Laws in force', lawsSummary(state));
  const trials = row({ kind: 'trials' }, 'Trials', trialsSummary(state),
    asks.some(i => i.target?.trialId) || state.trials.some(t => t.status === 'in_session'));
  const war = row({ kind: 'war' }, 'War and peace', warSummary(state),
    (state.wars ?? []).some(w => w.treaty?.stage === 'ai_offer'));
  const works = row({ kind: 'works' }, 'Games and public works', worksSummary(state));

  const adults = state.family.filter(c => c.age >= 18);
  const men = adults
    .map(c => row({ kind: 'offices', id: c.id }, officeTitle(c), officeSummary(state, c)))
    .sort((a, b) => Number(b.hot) - Number(a.hot));

  const elections = runningRaces(state).map(({ race, officeName, characterId }) => {
    const man = state.family.find(c => (characterId ? c.id === characterId : c.isPlayer))!;
    const until = seasonsToCount(effortOf(state, race), state.seasonIndex);
    const when = until === 1 ? 'counted this season' : `counted in ${until} seasons`;
    return row({ kind: 'offices', id: man.id }, `Campaign: ${officeName}`, `${man.name} · ${when}`);
  });

  const voters = ASSEMBLIES.map(id => row(
    { kind: 'voters', id }, capitalise(VOTE_ASSEMBLIES[id].name), swaySummary(state, id)));

  const held = state.secrets.filter(s => s.holder === 'player'
    && (s.status === 'held' || s.status === 'extorting')).length;
  const against = state.secrets.filter(s => s.holder !== 'player' && s.subject.kind === 'family'
    && s.discovered && (s.status === 'held' || s.status === 'extorting')).length;
  const dossier = row({ kind: 'dossier' }, 'Dossiers and secrets',
    held || against ? `${held} held · ${against} against you` : 'No secrets yet');

  const hotClans = asks.flatMap(i => (i.target?.sheet?.kind === 'clan' ? [i.target.sheet.id] : []));

  const sectionAsks = (section: RomaSection) => asks.some(i => i.target?.section === section);
  return {
    hot: {
      senate: sectionAsks('senate') || [laws, trials, war, works].some(r => r.hot),
      offices: sectionAsks('offices') || [...men, ...elections].some(r => r.hot),
      people: sectionAsks('people') || dossier.hot,
    },
    attendance: attendanceOf(state),
    senate: { laws, trials, war, works },
    offices: { men, elections, voters },
    people: { dossier, hotClans },
  };
}

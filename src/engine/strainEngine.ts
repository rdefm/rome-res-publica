/**
 * strainEngine.ts — strain, and what it leads to. Pure. Every relative and clan
 * leader carries it. The pater's change follows his day's blocks
 * (dayEngine.strainForecast) and only his brings illness, death or poorer
 * judgement; everyone else's follows what they go through (passStrain).
 */

import type { GameState } from '../state/gameStore';
import type { Character, StrainCause } from '../models/character';
import type { RngFn } from '../utils/seededRng';
import type { StrainChange } from '../models/day';
import { BALANCE } from '../data/balance';
import { HOME_REGION } from './campEngine';

/** Odds points lost to strain and illness, each named for the check card. */
export function judgementPenalties(pater: Character | undefined): { label: string; bonus: number }[] {
  const r = BALANCE.strain;
  const penalties = [];
  if ((pater?.strain ?? 0) >= r.dangerAt) penalties.push({ label: 'Strain', bonus: -r.strainPenalty });
  if (pater?.illSeasons) penalties.push({ label: 'Illness', bonus: -r.illnessPenalty });
  return penalties;
}

/** Whether this season's end can harm him: only if he ends it in danger, and
 *  the player had already been warned when planning it. */
export function harmPossible({ before, after }: StrainChange): boolean {
  return before >= BALANCE.strain.warnAt && after >= BALANCE.strain.dangerAt;
}

/** What to warn of while the season is planned: 'harm' if its end can bring
 *  illness or death, 'weary' if strain is high enough to watch. */
export function strainWarning(change: StrainChange): 'harm' | 'weary' | null {
  if (harmPossible(change)) return 'harm';
  return Math.max(change.before, change.after) >= BALANCE.strain.warnAt ? 'weary' : null;
}

/** What danger brings, as the player is told it. */
export function dangerText(): string {
  return `From ${BALANCE.strain.dangerAt}: poorer judgement, then illness or death.`;
}

/** One season's end for the living pater: whether it kills him, and the
 *  seasons of illness left to him. illnessReduction: the share (0–1) the
 *  house takes off the chance of illness. */
export function rollStrain(
  pater: Character, change: StrainChange | null, rng: RngFn, illnessReduction = 0,
): { dies: boolean; fellIll: boolean; illSeasons: number } {
  const r = BALANCE.strain;
  const illSeasons = Math.max(0, (pater.illSeasons ?? 0) - 1);
  if (!change || !harmPossible(change)) return { dies: false, fellIll: false, illSeasons };
  if (rng() < r.deathChance) return { dies: true, fellIll: false, illSeasons };
  const fallsIll = !illSeasons && rng() < r.illnessChance * (1 - illnessReduction);
  return { dies: false, fellIll: fallsIll, illSeasons: fallsIll ? r.illnessSeasons : illSeasons };
}

// ─── Everyone's strain ───────────────────────────────────────────────────────

export interface StrainBearer {
  strain?: number;
  strainCauses?: StrainCause[];
}

export interface StrainSource {
  text: string;
  amount: number;
}

/** A cause is shown for the season it arose in and the one after. */
const isRecent = (cause: StrainCause, turn: number) => cause.turn >= turn - 1;

/** What has lately raised his strain, newest first, as the view shows it. */
export function recentCauses(person: StrainBearer, turn: number): string[] {
  if (!person.strain) return [];
  return (person.strainCauses ?? []).filter(c => isRecent(c, turn)).map(c => c.text);
}

/** Moves one person's strain: `sources` raise it (or lower it) and are noted
 *  as causes, `ease` comes off on top. Unchanged if there is nothing to do. */
export function changeStrain<T extends StrainBearer>(
  person: T, sources: StrainSource[], turn: number, ease = 0,
): T {
  const before = person.strain ?? 0;
  const raised = sources.filter(s => s.amount > 0);
  const sum = sources.reduce((total, s) => total + s.amount, 0);
  const after = Math.max(0, Math.min(BALANCE.strain.max, before + sum - ease));
  if (after === before && !raised.length) return person;
  const added = raised.map(s => ({ text: s.text, turn }));
  const kept = (person.strainCauses ?? [])
    .filter(c => isRecent(c, turn) && !added.some(a => a.text === c.text));
  return { ...person, strain: after, strainCauses: after ? [...added, ...kept] : [] };
}

/** What this season puts on each relative and clan leader, by id. Read before
 *  the season is resolved, while they still hold their posts. The pater is
 *  left out. */
export function strainSources(
  state: Pick<GameState, 'family' | 'clans' | 'commands' | 'armies' | 'cities' | 'trials'>,
): Map<string, StrainSource[]> {
  const { relative: r, leader: l } = BALANCE.strain;
  const commands = state.commands ?? [];
  const holds = (id: string) => commands.some(c => c.holderId === id);
  const sources = new Map<string, StrainSource[]>();

  for (const c of state.family) {
    if (c.isPlayer) continue;
    const list: StrainSource[] = [];
    const atWar = holds(c.id)
      || commands.some(x => x.posts.some(p => p.personId === c.id))
      || (state.armies ?? []).some(a => a.commanderId === c.id && a.location !== HOME_REGION);
    if (c.captivity) list.push({ text: 'Captivity', amount: r.captive });
    else if (atWar) list.push({ text: 'War service', amount: r.war });
    if ((state.cities ?? []).some(x => x.playerGovernor?.characterId === c.id)) {
      list.push({ text: 'Governing a province', amount: r.governor });
    }
    if ((state.cities ?? []).some(x => x.playerAmbassador?.characterId === c.id)) {
      list.push({ text: 'An embassy abroad', amount: r.ambassador });
    }
    sources.set(c.id, list);
  }

  for (const leader of state.clans.flatMap(c => c.leaders)) {
    const list: StrainSource[] = [];
    if (leader.currentOffice) list.push({ text: 'Holding office', amount: l.office });
    if (holds(leader.id)) list.push({ text: "A consul's command", amount: l.command });
    const onTrial = (state.trials ?? []).some(t => t.status !== 'resolved'
      && t.defendant.kind === 'leader' && t.defendant.leaderId === leader.id);
    if (onTrial) list.push({ text: 'Facing trial', amount: l.trial });
    sources.set(leader.id, list);
  }
  return sources;
}

/** The line that tells of one who has newly reached a level worth watching. */
export function strainNotice(name: string, before: number, after: number): string[] {
  const { warnAt, dangerAt } = BALANCE.strain;
  if (before < dangerAt && after >= dangerAt) return [`${name} is under heavy strain.`];
  return before < warnAt && after >= warnAt ? [`${name} is beginning to feel the strain.`] : [];
}

/** The season's end for everyone but the pater: what they went through raises
 *  their strain, and it eases. `notices` names relatives who have newly reached
 *  a level worth watching. */
export function passStrain(
  state: Pick<GameState, 'family' | 'clans' | 'turnNumber'>, sources: Map<string, StrainSource[]>,
): { family: Character[]; clans: GameState['clans']; notices: string[] } {
  const { ease } = BALANCE.strain;
  // The turn has already advanced; the causes belong to the season just past.
  const pass = <T extends StrainBearer & { id: string }>(person: T): T =>
    changeStrain(person, sources.get(person.id) ?? [], state.turnNumber - 1, ease);
  const notices: string[] = [];
  const family = state.family.map(c => {
    if (c.isPlayer) return c;
    const next = pass(c);
    notices.push(...strainNotice(c.name, c.strain ?? 0, next.strain ?? 0));
    return next;
  });
  const clans = state.clans.map(clan => ({ ...clan, leaders: clan.leaders.map(pass) }));
  return { family, clans, notices };
}

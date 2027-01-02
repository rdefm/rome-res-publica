/**
 * domusSummaryEngine.ts — the one-line rows of the Domus sections, and which
 * rows and sections need the player. Pure: derives everything from game state.
 */

import { effectiveSkill, type SkillName } from './skillEngine';
import type { GameState } from '../state/gameStore';
import type { Character } from '../models/character';
import type { Client, ClientType } from '../models/client';
import type { AgendaItem, DomusSection, DomusSheetRef, SheetRef } from '../models/agenda';
import { PATRON_TIER_DEFINITIONS } from '../models/patronLadder';
import { BALANCE } from '../data/balance';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import { LEGACY_DEFINITIONS } from '../data/legacyDefinitions';
import { generateAgenda } from './agendaEngine';
import { getAmbitionDefinition } from './ambitionEngine';
import { caseLapsed, caseTimeLeft } from './caseEngine';
import { clientStanding, isWaitingOnHouse, type ClientStanding } from './clientEngine';
import { freePater, strainForecast } from './dayEngine';
import { getEventPackage } from './eventEngine';
import { describeHouse } from './floorplanEngine';
import { getClientLimit } from './houseEngine';
import { getChildSkillCap, isGrowingUp } from './inheritanceEngine';
import { describeHousehold } from './staffEngine';
import { strainWarning } from './strainEngine';

export type SummaryItem = SummaryRowItem<DomusSheetRef>;

export interface SummaryRowItem<S extends SheetRef = SheetRef> {
  sheet: S;
  title: string;
  summary: string;
  /** Needs the player. */
  hot: boolean;
}

export interface DomusView {
  hot: Record<DomusSection, boolean>;
  family: SummaryItem[];
  household: SummaryItem;
  tree: SummaryItem;
  directives: SummaryItem;
  legacy: SummaryItem;
  patron: SummaryItem;
  clients: SummaryItem[];
}

const CLIENT_LABELS: Record<ClientType, string> = {
  muscle: 'Muscle',
  publicSupport: 'Public support',
  votingSway: 'Voting sway',
};

const STANDING_TEXT: Record<ClientStanding, string> = {
  attended: 'content',
  waiting:  'waiting on you',
  warned:   'close to leaving',
  distant:  'in their province',
};

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** A child at home who can still be trained this season. */
function canBeTaught(state: GameState, c: Character): boolean {
  if (!isGrowingUp(c) || c.age < BALANCE.childGrowth.minTrainingAge) return false;
  if (state.trainedThisSeason.includes(c.id)) return false;
  return Object.values(c.skills).some(level => level < getChildSkillCap(c.age));
}

function memberSummary(state: GameState, c: Character): string {
  const office = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === c.officeId);
  const parts = [`${c.age}`, office?.name ?? capitalise(c.role)];
  if (c.isPlayer) {
    const forecast = strainForecast(state);
    const watch = forecast && strainWarning(forecast) ? ', watch it' : '';
    parts.push(`Strain ${c.strain ?? 0}${watch}`);
    if (c.illSeasons) parts.push('Ill');
  } else if (isGrowingUp(c)) {
    const [skill, level] = (Object.keys(c.skills) as SkillName[])
      .map(k => [k, effectiveSkill(c, k)] as const)
      .sort((a, b) => b[1] - a[1])[0];
    parts.push(`${capitalise(skill)} ${level}`);
    if (canBeTaught(state, c)) parts.push('can be taught');
  }
  return parts.join(' · ');
}

function legacySummary(state: GameState): string {
  const ambition = state.ambitions.find(a => a.status === 'active' && a.scope === 'family');
  const parts = [(ambition && getAmbitionDefinition(ambition.definitionId)?.title) ?? 'No family ambition'];
  // The legacy furthest along, as a share of its last milestone.
  const [best] = LEGACY_DEFINITIONS.flatMap(def => {
    const obj = state.legacyObjectives.find(o => o.definitionId === def.id);
    if (!obj) return [];
    const share = obj.currentValue / def.milestones[def.milestones.length - 1].threshold;
    return [{ def, obj, share }];
  }).sort((a, b) => b.share - a.share);
  if (best) parts.push(`${best.def.title}: ${best.obj.milestonesReached.length} of ${best.def.milestones.length}`);
  return parts.join(' · ');
}

function patronSummary(state: GameState): string {
  const tier = PATRON_TIER_DEFINITIONS[state.patronTier];
  const next = PATRON_TIER_DEFINITIONS[state.patronTier + 1];
  return [
    `Rank: ${tier.label}`,
    next ? `next at Dignitas ${next.requiresDignitasTotal}` : 'highest rank',
    `${state.clients.length}/${getClientLimit(state.house)} clients`,
  ].join(' · ');
}

export function sameSheet(a: SheetRef | undefined, b: SheetRef): boolean {
  return !!a && a.kind === b.kind && ('id' in b ? 'id' in a && a.id === b.id : true);
}

/** A room marked for a matter of the House section: what another section
 *  lists is marked there instead. */
function houseRoomNeedsPlayer(state: GameState): boolean {
  return describeHouse(state).some(room => room.alerts.some(i => i.severity !== 'info'
    && !(i.target?.tab === 'Domus' && i.target.section !== 'house')));
}

/** A case with a lead that can still be followed this season. */
function caseNeedsPlayer(state: GameState): boolean {
  return state.cases.some(c =>
    !caseLapsed(state, getEventPackage(c.defId)!, c.cast) && caseTimeLeft(state, c).now > 0);
}

export function describeDomus(state: GameState): DomusView {
  // 'info' items tell; they ask nothing of the player.
  const asks: AgendaItem[] = generateAgenda(state).filter(i => i.severity !== 'info');
  const sectionAsks = (section: DomusSection) =>
    asks.some(i => i.target?.tab === 'Domus' && i.target.section === section);
  const row = (sheet: DomusSheetRef, title: string, summary: string, needs = false): SummaryItem => ({
    sheet, title, summary,
    hot: needs || asks.some(i => sameSheet(i.target?.sheet, sheet)),
  });

  const family = state.family.map(c => row(
    { kind: 'character', id: c.id },
    c.isPlayer ? `${c.name} (you)` : c.name,
    memberSummary(state, c),
  ));

  const staffed = describeHousehold(state);
  const household = row({ kind: 'household' }, 'Household', staffed.summary, staffed.hot);

  const masks = state.honouredDead.length;
  const tree = row({ kind: 'tree' }, 'Family tree and ancestors',
    masks ? `${masks} ancestor mask${masks === 1 ? '' : 's'}` : 'No masks yet');
  const directives = row({ kind: 'directives' }, 'Domestic directives', 'Eulogy · adoption');
  const legacy = row({ kind: 'legacy' }, 'Legacy and ambition', legacySummary(state));
  const patron = row({ kind: 'patron' }, 'Your patron ladder', patronSummary(state));

  const canAttend = !!freePater(state);
  const clientRow = (c: Client) => row(
    { kind: 'client', id: c.id },
    c.name,
    `${c.isProvincialClient ? 'Provincial' : CLIENT_LABELS[c.type]} · ${STANDING_TEXT[clientStanding(c).standing]}`,
    canAttend && isWaitingOnHouse(c),
  );
  // Those who need the player come first.
  const clients = state.clients.map(clientRow).sort((a, b) => Number(b.hot) - Number(a.hot));

  return {
    hot: {
      house: sectionAsks('house') || caseNeedsPlayer(state)
        || houseRoomNeedsPlayer(state),
      family: sectionAsks('family') || [...family, household, tree, directives, legacy].some(r => r.hot),
      clients: sectionAsks('clients') || [patron, ...clients].some(r => r.hot),
    },
    family, household, tree, directives, legacy, patron, clients,
  };
}

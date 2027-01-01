/**
 * orbisSummaryEngine.ts — the one-line rows of the Orbis sections, and which
 * rows and sections need the player. Pure: derives everything from game state.
 */

import { houseCampaignOpen, officerCandidates } from './campaignEngine';
import type { GameState } from '../state/gameStore';
import type { AgendaItem, OrbisSection, OrbisSheetRef } from '../models/agenda';
import type { Army } from '../models/army';
import type { CityState } from '../models/city';
import { getAssetDefinition } from '../data/cityAssets';
import { getCityDefinition } from '../data/cityDefinitions';
import { REGIONS } from '../data/theatreMap';
import { generateAgenda } from './agendaEngine';
import { armyStrength } from './armyEngine';
import { isAtWar } from './commandEngine';
import { sameSheet, type SummaryRowItem } from './domusSummaryEngine';
import { quoteMuster } from './musterEngine';
import { openPostCount } from './officerEngine';
import { familyHolds } from './officeTerms';

export type OrbisRow = SummaryRowItem<OrbisSheetRef>;

export interface OrbisView {
  hot: Record<OrbisSection, boolean>;
  /** Null when there is no unwatched replay of the season's movements. */
  movements: { title: string; summary: string } | null;
  armies: {
    legions: OrbisRow[];
    muster: OrbisRow;
    /** The regions that can levy now, listed in the muster sheet. */
    musterRegions: OrbisRow[];
    officers: OrbisRow;
    /** Null when there is no major war. */
    war: OrbisRow | null;
    campaigns: OrbisRow[];
  };
  holdings: {
    cities: OrbisRow[];
    governorships: OrbisRow[];
    envoys: OrbisRow[];
    /** Every city outside Latium, listed in the abroad sheet. */
    abroad: OrbisRow[];
  };
}

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const cityName = (id: string) => getCityDefinition(id)?.name ?? id;
const regionName = (id: string) => REGIONS.find(r => r.id === id)?.name ?? id;

/** Whether the season's movements are still waiting to be replayed: the Orbis
 *  badge and the replay row go by this. */
export const hasUnwatchedMovements = (state: Pick<GameState, 'campaignLog'>) =>
  !!state.campaignLog?.entries.length;

function movementsRow(state: GameState): OrbisView['movements'] {
  if (!hasUnwatchedMovements(state)) return null;
  const { entries } = state.campaignLog!;
  const moved = new Set(entries.flatMap(e => (e.type === 'move' || e.type === 'withdrawal' ? [e.armyId] : []))).size;
  return {
    title: 'Season’s movements',
    summary: `${moved ? `${moved === 1 ? '1 army' : `${moved} armies`} moved` : plural(entries.length, 'report')} · watch`,
  };
}

function armySummary(army: Army): string {
  const loyalty = army.units.length
    ? Math.round(army.units.reduce((sum, u) => sum + u.loyalty, 0) / army.units.length)
    : 0;
  const parts = [`Strength ${Math.round(armyStrength(army))}`, `loyalty ${loyalty}`, `in ${regionName(army.location)}`];
  const destination = army.ordersThisSeason?.path.at(-1);
  if (destination && destination !== army.location) parts.push(`ordered to ${regionName(destination)}`);
  if (army.unpaidSeasons > 0) parts.push('unpaid');
  if (!army.commanderId) parts.push('no commander');
  return parts.join(' · ');
}

function musterRegions(state: GameState): OrbisRow[] {
  const holdsOffice = familyHolds(state.family);
  const holdsCommand = state.commands.some(c => c.holderOwner === 'player');
  return REGIONS.flatMap(region => {
    const quote = quoteMuster(region.id, 'emergency', state.theatre, state.cities, state.armies,
      state.imperium, holdsOffice, holdsCommand);
    if (!quote.eligible || quote.cohortsRemaining <= 0) return [];
    return [{
      sheet: { kind: 'region' as const, id: region.id },
      title: region.name,
      summary: `${plural(quote.cohortsRemaining, 'cohort')} left this year`,
      hot: false,
    }];
  });
}

function officersRow(state: GameState): OrbisRow {
  const petitions = state.commands
    .filter(c => c.holderOwner === 'player')
    .reduce((sum, c) => sum + c.petitions.length, 0);
  const open = openPostCount(state);
  const summary = petitions ? `${plural(petitions, 'petition')} to answer`
    : open ? `${plural(open, 'post')} open to your house`
    : state.commands.length ? 'No post open to your house'
    : isAtWar(state) ? 'The consuls take their commands at season’s end'
    : 'Rome is at peace';
  return { sheet: { kind: 'officers' }, title: 'Officer posts', summary, hot: petitions > 0 || open > 0 };
}

function warRow(state: GameState): OrbisRow | null {
  const war = state.wars.find(w => w.active && w.scale === 'major');
  if (!war) return null;
  const standing = war.warScore > 10 ? 'Rome ahead' : war.warScore < -10 ? 'Rome losing ground' : 'an even fight';
  return { sheet: { kind: 'warStatus' }, title: 'War status', summary: `${capitalise(war.enemyId)} · ${standing}`, hot: false };
}

function campaignRows(state: GameState): OrbisRow[] {
  return state.cities.flatMap(city => {
    const cohorts = state.family
      .flatMap(c => [...c.raisedLegions, ...c.veterans])
      .filter(t => t.musterProvinceId === city.id).length;
    const parts = [
      city.revoltActive && 'In revolt',
      city.activeCampaign && 'Campaign under way',
      city.officerVolunteer && 'Officer volunteered',
      cohorts > 0 && `${plural(cohorts, 'cohort')} of yours`,
    ].filter(Boolean);
    if (parts.length === 0) return [];
    // What the military tab offers: a revolt to answer, the War Room's season to
    // commit, officer decisions to make, or a place for an officer.
    const campaign = city.activeCampaign;
    const deciding = !!city.officerVolunteer && !city.officerVolunteer.resolved;
    const commanded = houseCampaignOpen(campaign);
    const uncommitted = commanded && campaign.committedTurn !== state.turnNumber;
    const canVolunteer = houseCampaignOpen(campaign) && !city.officerVolunteer
      && officerCandidates(state.family, campaign.commanderCharacterId).length > 0;
    return [{
      sheet: { kind: 'city' as const, id: city.id, tab: 'military' as const },
      title: cityName(city.id),
      summary: parts.join(' · '),
      hot: (city.revoltActive && !campaign) || uncommitted || deciding || canVolunteer,
    }];
  });
}

const assetNames = (assets: CityState['ownedAssets']) =>
  assets.map(a => getAssetDefinition(a.definitionId)?.name ?? a.definitionId);

function citySummary(state: GameState, city: CityState): string {
  const latium = city.id === 'latium';
  const parts: string[] = [];
  const assets = assetNames(latium ? state.ownedAssets : city.ownedAssets);
  if (assets.length) parts.push(assets.join(', '));
  if (city.playerGovernor) parts.push('your governor');
  if (city.playerAmbassador) parts.push('your envoy');
  if (!latium) parts.push(`support ${Math.round(city.localSupport)}`);
  return parts.join(' · ') || 'No holdings yet';
}

export function describeOrbis(state: GameState): OrbisView {
  // 'info' items tell; they ask nothing of the player.
  const asks: AgendaItem[] = generateAgenda(state)
    .filter(i => i.severity !== 'info' && i.target?.tab === 'Orbis');
  const asked = (sheet: OrbisSheetRef) => asks.some(i => sameSheet(i.target?.sheet, sheet));
  const cityRow = (city: CityState, title: string, summary: string): OrbisRow => {
    const sheet: OrbisSheetRef = { kind: 'city', id: city.id };
    return { sheet, title, summary, hot: asked(sheet) };
  };

  const movements = movementsRow(state);

  const legions = state.armies
    .filter(a => a.owner === 'player' || a.owner === 'rome_state')
    .map(army => ({
      sheet: { kind: 'region' as const, id: army.location, armyId: army.id },
      title: army.name,
      summary: armySummary(army),
      hot: army.unpaidSeasons > 0 || !army.commanderId,
    }));
  const regions = musterRegions(state);
  const muster: OrbisRow = {
    sheet: { kind: 'muster' },
    title: 'Muster troops',
    summary: regions.length ? `${plural(regions.length, 'region')} can levy` : 'No region can levy for you now',
    hot: false,
  };
  const officers = officersRow(state);
  const campaigns = campaignRows(state);

  const cities = state.cities
    .filter(c => c.id === 'latium' || c.ownedAssets.length > 0 || c.playerGovernor
      || c.playerAmbassador || c.localSupport > 0 || asked({ kind: 'city', id: c.id }))
    .map(c => cityRow(c, cityName(c.id), citySummary(state, c)))
    .sort((a, b) => Number(b.hot) - Number(a.hot));

  const abroadRow = (title: string, summary: string): OrbisRow =>
    ({ sheet: { kind: 'abroad' }, title, summary, hot: false });
  const governed = state.cities.filter(c => c.playerGovernor);
  const governorships = governed.length
    ? governed.map(c => cityRow(c, `Governorship: ${cityName(c.id)}`, 'Posting active'))
    : [abroadRow('Governorship', 'None')];
  const visited = state.cities.filter(c => c.playerAmbassador);
  const envoys = visited.length
    ? visited.map(c => cityRow(c, `Envoy: ${cityName(c.id)}`, 'Mission open'))
    : [abroadRow('Envoys and treaties', 'No mission open')];
  // With both posts held, neither row above opens the list of cities.
  if (governed.length && visited.length) {
    envoys.push(abroadRow('Cities and peoples', `${state.cities.length - 1} abroad`));
  }
  const abroad = state.cities
    .filter(c => c.id !== 'latium')
    .map(c => cityRow(c, cityName(c.id),
      `${capitalise(c.status)} · relationship ${Math.round(c.relationshipScore)}`));

  const sectionAsks = (section: OrbisSection) => asks.some(i => i.target?.section === section);
  return {
    hot: {
      map: sectionAsks('map') || !!movements,
      armies: sectionAsks('armies') || [...legions, officers, ...campaigns].some(r => r.hot),
      holdings: sectionAsks('holdings') || cities.some(r => r.hot),
    },
    movements,
    armies: { legions, muster, musterRegions: regions, officers, war: warRow(state), campaigns },
    holdings: { cities, governorships, envoys, abroad },
  };
}

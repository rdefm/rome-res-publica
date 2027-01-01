// Orbis: the Map (region and city sheets), Armies (legions, muster, officers,
// campaigns) and Holdings (cities, governorships, diplomacy).

import { effectiveSkill } from '../engine/skillEngine';
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DragSheet from '../components/shared/DragSheet';
import { COLORS, FONTS, SPACING, RADIUS, RESOURCE_BAR_HEIGHT } from '../utils/theme';
import { useGameStore } from '../state/gameStore';
import MapView from '../components/provinciae/MapView';
import CitySheet from '../components/provinciae/CitySheet';
import LatiumSheet from '../components/provinciae/LatiumSheet';
import RegionSheet from '../components/provinciae/RegionSheet';
import WarStatusModal from '../components/provinciae/WarStatusModal';
import { ArmiesSection, HoldingsSection, OrbisListSheet } from '../components/provinciae/OrbisSections';
import SectionTabs, { useSection, SectionDef } from '../components/shared/SectionTabs';
import SummaryRow from '../components/shared/SummaryRow';
import useSheet from '../components/shared/useSheet';
import { describeOrbis, type OrbisView } from '../engine/orbisSummaryEngine';
import type { OrbisSection, OrbisSheetRef, SheetRef } from '../models/agenda';
import type { GovernorPolicy } from '../models/city';
import type { AmbassadorActionId } from '../engine/cityEngine';
import type { RegionId } from '../models/theatre';
import { calcTotalImperium } from '../engine/troopEngine';
import { reachable } from '../engine/movementEngine';
import { marchPutOff } from '../engine/omenEngine';
import { familyHolds } from '../engine/officeTerms';

const SECTIONS: SectionDef<OrbisSection>[] = [
  { key: 'map',      label: 'MAP' },
  { key: 'armies',   label: 'ARMIES' },
  { key: 'holdings', label: 'HOLDINGS' },
];

// A record, so that a new kind of sheet cannot be left out.
const ORBIS_SHEETS: Record<OrbisSheetRef['kind'], true> = {
  city: true, region: true, muster: true, officers: true, warStatus: true, abroad: true,
};
const isOrbisSheet = (sheet: SheetRef): sheet is OrbisSheetRef => sheet.kind in ORBIS_SHEETS;

// A city or a region opens in the drag sheet, over the map or a list.
type PlaceRef = Extract<OrbisSheetRef, { kind: 'city' | 'region' }>;
const isPlace = (sheet: OrbisSheetRef | null): sheet is PlaceRef =>
  sheet?.kind === 'city' || sheet?.kind === 'region';
// Everything else but the war's standing is a list of rows.
const isList = (sheet: OrbisSheetRef | null): sheet is OrbisSheetRef & { kind: 'muster' | 'officers' | 'abroad' } =>
  !!sheet && !isPlace(sheet) && sheet.kind !== 'warStatus';

export default function ProvinciaeScreen() {
  // The rows read most of the state (through the agenda), so subscribe to
  // what would be shown.
  const shown = useGameStore(s => JSON.stringify(describeOrbis(s)));
  const view = useMemo(() => JSON.parse(shown) as OrbisView, [shown]);
  const [section, setSection] = useSection(SECTIONS);
  const [sheet, setSheet] = useSheet(isOrbisSheet);
  // DragSheet slides closed after `sheet` is cleared, so its content is held
  // until it has gone (see DragSheet.tsx's header comment).
  const [heldPlace, setHeldPlace] = useState<PlaceRef | null>(null);
  useEffect(() => {
    if (isPlace(sheet)) setHeldPlace(sheet);
  }, [sheet]);
  const place = isPlace(sheet) ? sheet : heldPlace;
  const selectedProvinceId = place?.kind === 'city' ? place.id : null;
  const selectedRegionId = place?.kind === 'region' ? place.id : null;
  // Campaign Map plan, Chunk C5 — order mode is its own top-level UI state,
  // mutually exclusive with the bottom sheet (entering it always closes
  // whichever sheet is open — see enterOrderMode below).
  const [orderModeArmyId, setOrderModeArmyId] = useState<string | null>(null);
  const [orderModeForcedMarch, setOrderModeForcedMarch] = useState(false);
  const [orderModeRaiding, setOrderModeRaiding] = useState(false);
  // The season's movements replay when asked for.
  const [watching, setWatching] = useState(false);

  // Both belong to the map.
  useEffect(() => {
    if (section === 'map') return;
    setOrderModeArmyId(null);
    setWatching(false);
  }, [section]);

  // ── Store state — only fields that exist in GameState ────────────────────────
  const provinces                = useGameStore(s => s.cities);
  const imperium                 = useGameStore(s => s.imperium);
  const fides                    = useGameStore(s => s.fides);
  const denarii                  = useGameStore(s => s.denarii);
  const family                   = useGameStore(s => s.family);
  const clients                  = useGameStore(s => s.clients);
  const selectedCharacterId      = useGameStore(s => s.selectedCharacterId);
  const bills                    = useGameStore(s => s.bills);
  const armies                   = useGameStore(s => s.armies);
  const wars                     = useGameStore(s => s.wars);
  const theatre                  = useGameStore(s => s.theatre);
  const commands                 = useGameStore(s => s.commands);
  const seasonIndex               = useGameStore(s => s.seasonIndex);
  const omensAnswered             = useGameStore(s => s.omensAnswered);
  // Campaign Map plan, Chunk C7 — turn-end playback.
  const campaignLog              = useGameStore(s => s.campaignLog);
  const dismissCampaignLog        = useGameStore(s => s.dismissCampaignLog);

  // ── Store actions — only actions that exist in GameActions ───────────────────
  const updateProvincePolicy     = useGameStore(s => s.updateCityPolicy);
  const resolveAmbassadorAction  = useGameStore(s => s.resolveAmbassadorAction);
  const proposeIncorporationBill = useGameStore(s => s.proposeIncorporationBill);
  const proposeDeclareWarBill    = useGameStore(s => s.proposeDeclareWarBill);
  const seekAmbassadorPosting    = useGameStore(s => s.seekAmbassadorPosting);
  const recruitProvincialClient  = useGameStore(s => s.recruitCityClient);
  const startCampaign            = useGameStore(s => s.startCampaign);
  const commitCampaignSeason     = useGameStore(s => s.commitCampaignSeason);
  const volunteerOfficer         = useGameStore(s => s.volunteerOfficer);
  const resolveOfficerDecision   = useGameStore(s => s.resolveOfficerDecision);
  const combineArmies            = useGameStore(s => s.combineArmies);
  const divideArmy               = useGameStore(s => s.divideArmy);
  const assignArmyCommander      = useGameStore(s => s.assignArmyCommander);
  const setArmyStance            = useGameStore(s => s.setArmyStance);
  const raiseTroops              = useGameStore(s => s.raiseTroops);
  const issueMovementOrder       = useGameStore(s => s.issueMovementOrder);
  const clearOrder               = useGameStore(s => s.clearOrder);

  // ── Derived ──────────────────────────────────────────────────────────────────
  const selectedProvince = provinces.find(p => p.id === selectedProvinceId);

  // Imperium display — use selected character, fall back to player character
  const activeCharacter = family.find(c => c.id === selectedCharacterId) ?? family.find(c => c.isPlayer);
  const totalImperium = activeCharacter
    ? calcTotalImperium(activeCharacter.formalImperium, activeCharacter.militaryImperium)
    : 0 as 0 | 1 | 2 | 3;
  const IMPERIUM_LABELS: Record<0 | 1 | 2 | 3, string> = {
    0: 'Privatus',
    1: 'Cum Imperio',
    2: 'Maius Imperium',
    3: 'Imperator',
  };

  // Campaign Map plan, Chunk C3 — same "senateAuthorised = holds a formal
  // office" rule gameStore.raiseTroops uses: any man of the house will do.
  const playerHoldsOffice = familyHolds(family);
  // Holding a command sanctions muster the same way.
  const playerHoldsCommand = commands.some(c => c.holderOwner === 'player');

  const governorCharacterId = selectedProvince?.playerGovernor?.characterId;
  const governorCharacter   = governorCharacterId
    ? family.find(c => c.id === governorCharacterId)
    : null;
  const governorMartial = effectiveSkill(governorCharacter, 'martial');

  const recruitedClientIds = clients
    .filter(c => c.isProvincialClient)
    .map(c => c.provincialClientDefId ?? c.id);

  // July Fixes plan, Chunk C — the one major foreign war (see warEngine.ts's
  // own "primary major war" convention — local-scale revolt wars keep their
  // existing CitySheet/Military-tab UI, not this banner).
  const activeMajorWar = wars.find(w => w.active && w.scale === 'major');

  // ── Sheets ───────────────────────────────────────────────────────────────────

  const openSheet = (provinceId: string) => setSheet({ kind: 'city', id: provinceId });
  const openRegionSheet = (regionId: RegionId, armyId?: string) =>
    setSheet({ kind: 'region', id: regionId, armyId });
  const closeSheet = () => setSheet(null);

  function handleSheetClosed() {
    setHeldPlace(null);
    // Dragged shut: the sheet is still asked for.
    setSheet(current => (isPlace(current) ? null : current));
  }

  // Campaign Map plan, Chunk C5 — order mode.
  function enterOrderMode(armyId: string) {
    closeSheet();
    setSection('map');
    setWatching(false);
    setOrderModeForcedMarch(false);
    setOrderModeRaiding(false);
    setOrderModeArmyId(armyId);
  }

  function exitOrderMode() {
    setOrderModeArmyId(null);
  }

  function handleOrderRegionPress(regionId: RegionId) {
    if (!orderModeArmyId) return;
    issueMovementOrder(orderModeArmyId, regionId, orderModeForcedMarch, orderModeRaiding);
    exitOrderMode();
  }

  const orderModeArmy = orderModeArmyId ? armies.find(a => a.id === orderModeArmyId) ?? null : null;
  // A consul who heeded an omen on setting out does not march this season.
  const heldBack = !!orderModeArmy && !!marchPutOff({ family, commands, omensAnswered }, orderModeArmy);
  const orderModeAllDestinations = orderModeArmy && !heldBack
    ? reachable(orderModeArmy, armies, theatre, seasonIndex, orderModeForcedMarch)
    : null;
  // Raiding your own territory isn't a valid order (movementEngine
  // .buildMovementOrder rejects it) — while the Raid toggle is on, only
  // highlight destinations it could actually apply to, same "map preview is
  // the one source of truth" rule this destinations set already follows.
  const orderModeDestinations = orderModeAllDestinations && orderModeRaiding
    ? orderModeAllDestinations.filter(d => d.raidable)
    : orderModeAllDestinations;

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>

      {/* Character Imperium line */}
      <View style={styles.imperiumSubHeader}>
        {activeCharacter && (
          <Text style={styles.imperiumSubName}>
            {activeCharacter.name}
            <Text style={styles.imperiumSubValue}>
              {' · '}{IMPERIUM_LABELS[totalImperium]}{' ('}{totalImperium}{')'}
            </Text>
          </Text>
        )}
        <View style={styles.imperiumBadge}>
          <Text style={styles.imperiumLabel}>IMPERIUM</Text>
          <Text style={styles.imperiumValue}>{imperium}</Text>
        </View>
      </View>

      <SectionTabs sections={SECTIONS} active={section} onChange={setSection} hot={view.hot} />

      {section === 'armies' && <ArmiesSection view={view} onOpen={setSheet} />}
      {section === 'holdings' && <HoldingsSection view={view} onOpen={setSheet} />}

      {section === 'map' && (
        <>
      {/* Map */}
      <View style={styles.mapContainer}>
        <MapView
          provinces={provinces}
          onProvincePress={openSheet}
          selectedProvinceId={selectedProvinceId}
          armies={armies}
          onRegionPress={openRegionSheet}
          orderModeDestinations={orderModeDestinations}
          onOrderRegionPress={handleOrderRegionPress}
          playbackLog={watching ? campaignLog : null}
          onPlaybackComplete={() => {
            setWatching(false);
            dismissCampaignLog();
          }}
        />

        {/* July Fixes plan, Chunk C — war status banner. MapView itself stays
            a pure, store-free rendering component; the banner belongs here. */}
        {activeMajorWar && (
          <TouchableOpacity
            style={styles.warBanner}
            onPress={() => setSheet({ kind: 'warStatus' })}
            activeOpacity={0.8}
          >
            <Text style={styles.warBannerIcon}>⚔</Text>
            <Text style={styles.warBannerText}>
              {activeMajorWar.enemyId.charAt(0).toUpperCase() + activeMajorWar.enemyId.slice(1)} War
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Campaign Map plan, Chunk C5 — order-mode banner */}
      {orderModeArmy && (
        <View style={styles.orderBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.orderBannerTitle}>Ordering {orderModeArmy.name}</Text>
            <Text style={styles.orderBannerSub}>
              {heldBack ? 'Put off by an ill omen until next season.' : 'Tap a highlighted region, or cancel.'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.orderBannerToggle, orderModeForcedMarch && styles.orderBannerToggleActive]}
            onPress={() => setOrderModeForcedMarch(v => !v)}
            activeOpacity={0.75}
          >
            <Text style={[styles.orderBannerToggleText, orderModeForcedMarch && styles.orderBannerToggleTextActive]}>
              Forced March
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.orderBannerToggle, orderModeRaiding && styles.orderBannerToggleActive]}
            onPress={() => setOrderModeRaiding(v => !v)}
            activeOpacity={0.75}
          >
            <Text style={[styles.orderBannerToggleText, orderModeRaiding && styles.orderBannerToggleTextActive]}>
              Raid
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.orderBannerCancel} onPress={exitOrderMode} activeOpacity={0.75}>
            <Text style={styles.orderBannerCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}

      {view.movements && (
        <View style={styles.movements}>
          <SummaryRow
            title={view.movements.title}
            summary={watching ? 'Playing · tap the map to skip' : view.movements.summary}
            hot={!watching}
            onPress={() => {
              setOrderModeArmyId(null);
              setWatching(true);
            }}
          />
        </View>
      )}

      {/* Map legend */}
      <View style={styles.legend}>
        {[
          { colour: COLORS.gold,    label: 'Heartland' },
          { colour: '#c47a4a',      label: 'Player Governor' },
          { colour: '#5a6b3a',      label: 'NPC Governor' },
          { colour: COLORS.crimson, label: 'Revolt' },
          { colour: '#4a2a5a',      label: 'Carthaginian' },
          { colour: '#3a5a5a',      label: 'Independent' },
        ].map(item => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: item.colour }]} />
            <Text style={styles.legendLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
        </>
      )}

      {/* Bottom sheet overlay */}
      <DragSheet visible={isPlace(sheet)} onClose={handleSheetClosed}>
            {place?.kind === 'region' ? (
              <RegionSheet
                regionId={place.id}
                armies={armies}
                cities={provinces}
                theatre={theatre}
                family={family}
                focusArmyId={place.armyId}
                playerImperium={imperium}
                playerHoldsOffice={playerHoldsOffice}
                playerHoldsCommand={playerHoldsCommand}
                denarii={denarii}
                onClose={closeSheet}
                onCombineArmies={combineArmies}
                onDivideArmy={divideArmy}
                onAssignCommander={assignArmyCommander}
                onSetStance={setArmyStance}
                onRaiseTroops={(tier, targetArmyId) =>
                  raiseTroops(place.id, tier, targetArmyId)
                }
                onOrderMode={enterOrderMode}
                onClearOrder={clearOrder}
              />
            ) : selectedProvince?.id === 'latium' ? (
              <LatiumSheet onClose={closeSheet} />
            ) : selectedProvince ? (
            <CitySheet
              province={selectedProvince}
              family={family}
              playerFides={fides}
              playerDenarii={denarii}
              playerImperium={imperium}
              playerGoverningMartial={governorMartial}
              recruitedClientIds={recruitedClientIds}
              officerVolunteer={selectedProvince?.officerVolunteer ?? null}
              bills={bills}
              initialTab={place?.kind === 'city' ? place.tab : undefined}
              onClose={closeSheet}
              onPolicyChange={(provinceId, policy) => updateProvincePolicy(provinceId, policy)}
              onAmbassadorAction={(provinceId, actionId) => resolveAmbassadorAction(provinceId, actionId)}
              onRecruitClient={(provinceId, clientId) => recruitProvincialClient(provinceId, clientId)}
              onSeekPosting={seekAmbassadorPosting}
              onProposeIncorporation={(provinceId) => proposeIncorporationBill(provinceId)}
              onProposeDeclareWar={(provinceId) => proposeDeclareWarBill(provinceId)}
              onStartCampaign={startCampaign}
              onCommitCampaignSeason={commitCampaignSeason}
              onVolunteerOfficer={volunteerOfficer}
              onResolveOfficerDecision={(provinceId, idx, risk) => resolveOfficerDecision(provinceId, idx, risk)}
            />
            ) : null}
      </DragSheet>

      {isList(sheet) && (
        <OrbisListSheet kind={sheet.kind} view={view} onOpen={setSheet} onClose={closeSheet} />
      )}

      {activeMajorWar && (
        <WarStatusModal
          warId={activeMajorWar.id}
          visible={sheet?.kind === 'warStatus'}
          onClose={closeSheet}
        />
      )}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingTop: RESOURCE_BAR_HEIGHT,
  } as ViewStyle,

  // Campaign Map plan, Chunk C5 — order mode.
  orderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    padding: SPACING.sm,
    backgroundColor: '#2e2a24',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 10,
  } as ViewStyle,
  orderBannerTitle: { color: COLORS.gold, fontFamily: FONTS.display, fontSize: 13, fontWeight: '700' } as TextStyle,
  orderBannerSub: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 10, marginTop: 2 } as TextStyle,
  orderBannerToggle: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 14,
    paddingHorizontal: 10, paddingVertical: 6,
  } as ViewStyle,
  orderBannerToggleActive: { backgroundColor: '#1a2818', borderColor: COLORS.laurel } as ViewStyle,
  orderBannerToggleText: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 10 } as TextStyle,
  orderBannerToggleTextActive: { color: '#8fc98f', fontWeight: '700' } as TextStyle,
  orderBannerCancel: {
    borderWidth: 1, borderColor: COLORS.crimson, borderRadius: 14,
    paddingHorizontal: 10, paddingVertical: 6,
  } as ViewStyle,
  orderBannerCancelText: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 10, fontWeight: '700' } as TextStyle,

  imperiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: '#1a1a2a',
    borderRadius: 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#3a3a6a',
  } as ViewStyle,

  imperiumLabel: {
    color: '#8a8acc',
    fontFamily: FONTS.ui,
    fontSize: 9,
    letterSpacing: 1,
  } as TextStyle,

  imperiumValue: {
    color: '#aaaaee',
    fontFamily: FONTS.ui,
    fontSize: 14,
    fontWeight: '700',
  } as TextStyle,

  imperiumSubHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  } as ViewStyle,

  imperiumSubName: {
    color: COLORS.marble,
    fontFamily: FONTS.ui,
    fontSize: 11,
    fontWeight: '600',
  } as TextStyle,

  imperiumSubValue: {
    color: '#aaaaee',
    fontFamily: FONTS.ui,
    fontSize: 11,
    letterSpacing: 0.3,
  } as TextStyle,

  mapContainer: { flex: 1, overflow: 'hidden' } as ViewStyle,

  movements: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm } as ViewStyle,

  // July Fixes plan, Chunk C — war status banner, pinned top-right over the map.
  warBanner: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(30,16,12,0.85)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.crimson + 'aa',
  } as ViewStyle,

  warBannerIcon: {
    fontSize: 13,
  } as TextStyle,

  warBannerText: {
    color: COLORS.marble,
    fontFamily: FONTS.ui,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  } as TextStyle,

  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: '#1a1714',
  } as ViewStyle,

  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 } as ViewStyle,

  legendDot: { width: 8, height: 8, borderRadius: 4 } as ViewStyle,

  legendLabel: {
    color: COLORS.dust,
    fontFamily: FONTS.ui,
    fontSize: 9,
    letterSpacing: 0.5,
  } as TextStyle,

});

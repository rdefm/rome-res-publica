import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ImageBackground,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../state/gameStore';
import { describeDomus, type DomusView, type SummaryItem } from '../engine/domusSummaryEngine';
import Floorplan from '../components/domus/Floorplan';
import DomusSheet from '../components/domus/DomusSheet';
import CaseFiles from '../components/shared/CaseFiles';
import DebugPanel from '../components/shared/DebugPanel';
import SectionTabs, { useSection, SectionDef } from '../components/shared/SectionTabs';
import SummaryRow, { SummaryHeading } from '../components/shared/SummaryRow';
import type { DomusSection, SheetRef } from '../models/agenda';
import { COLORS, FONTS, SPACING, CONTENT_PADDING_BOTTOM, RESOURCE_BAR_HEIGHT } from '../utils/theme';

const BG_DOMUS = require('../assets/images/bg-domus.png');

const SECTIONS: SectionDef<DomusSection>[] = [
  { key: 'house',   label: 'HOUSE' },
  { key: 'family',  label: 'FAMILY' },
  { key: 'clients', label: 'CLIENTS' },
];

/** The sheet that is open. A request to go anywhere shuts it, and a request
 *  for a sheet opens that one. */
function useSheet() {
  const [sheet, setSheet] = useState<SheetRef | null>(null);
  const navRequest = useGameStore(s => s.uiNavRequest);
  const sheetRequest = useGameStore(s => s.sheetRequest);
  const requestSheet = useGameStore(s => s.requestSheet);

  useEffect(() => {
    if (navRequest) setSheet(null);
  }, [navRequest]);

  useEffect(() => {
    if (!sheetRequest) return;
    setSheet(sheetRequest);
    requestSheet(null);
  }, [sheetRequest]);

  return [sheet, setSheet] as const;
}

export default function DomusScreen() {
  const gensName = useGameStore(s => s.gensName);
  const debugMode = useGameStore(s => s.debugMode);
  // The rows read most of the state (through the agenda), so subscribe to
  // what would be shown.
  const shown = useGameStore(s => JSON.stringify(describeDomus(s)));
  const view = useMemo(() => JSON.parse(shown) as DomusView, [shown]);
  const [section, setSection] = useSection(SECTIONS);
  const [sheet, setSheet] = useSheet();

  const row = ({ sheet: ref, title, summary, hot }: SummaryItem) => (
    <SummaryRow
      key={'id' in ref ? ref.id : ref.kind}
      title={title}
      summary={summary}
      hot={hot}
      onPress={() => setSheet(ref)}
    />
  );

  return (
    <ImageBackground
      source={BG_DOMUS}
      style={styles.screen}
      resizeMode="cover"
      imageStyle={{ backgroundColor: COLORS.terracotta }}
    >
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        {/* Floating header — no panel behind it, floats over fresco */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>DOMUS {gensName.toUpperCase()}</Text>
        </View>

        <SectionTabs sections={SECTIONS} active={section} onChange={setSection} hot={view.hot} />

        <ScrollView key={section} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {section === 'house' && (
            <>
              <Floorplan onOpen={setSheet} />
              <CaseFiles />
              {debugMode && <DebugPanel />}
            </>
          )}

          {section === 'family' && (
            <>
              {view.family.map(row)}
              {row(view.tree)}
              <SummaryHeading label="THE HOUSE’S FUTURE" />
              {row(view.directives)}
              {row(view.legacy)}
            </>
          )}

          {section === 'clients' && (
            <>
              {row(view.patron)}
              <SummaryHeading label={`CLIENTS · ${view.clients.length}`} termId="client" />
              {view.clients.length === 0 && <Text style={styles.empty}>No clients yet.</Text>}
              {view.clients.map(row)}
            </>
          )}

          <View style={{ height: CONTENT_PADDING_BOTTOM }} />
        </ScrollView>

        {sheet && <DomusSheet sheet={sheet} onOpen={setSheet} onClose={() => setSheet(null)} />}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: RESOURCE_BAR_HEIGHT,
  },
  safeArea: {
    flex: 1,
  },
  // Header floats over the fresco — no background panel
  header: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  headerTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 28,
    color: COLORS.gold,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  empty: { color: COLORS.dust, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 13 },
});

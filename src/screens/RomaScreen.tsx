// Roma: the Senate (state of the Republic, bills, laws, trials, war and peace,
// games and works), Offices (the house's men, elections and voter blocks) and
// People (the dossier and the clans). A summary row opens its panel in a sheet.

import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useGameStore } from '../state/gameStore';
import { describeRoma, type RomaView } from '../engine/romaSummaryEngine';
import SectionTabs, { useSection, SectionDef } from '../components/shared/SectionTabs';
import useSheet from '../components/shared/useSheet';
import DragSheet from '../components/shared/DragSheet';
import BasilicaSheet from '../components/curia/BasilicaSheet';
import SenateSection from '../components/roma/SenateSection';
import OfficesSection from '../components/roma/OfficesSection';
import PeopleSection from '../components/roma/PeopleSection';
import RomaSheet from '../components/roma/RomaSheet';
import type { RomaSection, RomaSheetRef, SheetRef } from '../models/agenda';
import { COLORS, SPACING, RESOURCE_BAR_HEIGHT } from '../utils/theme';

const SECTIONS: SectionDef<RomaSection>[] = [
  { key: 'senate',  label: 'SENATE' },
  { key: 'offices', label: 'OFFICES' },
  { key: 'people',  label: 'PEOPLE' },
];

// A record, so that a new kind of sheet cannot be left out.
const ROMA_SHEETS: Record<RomaSheetRef['kind'], true> = {
  offices: true, voters: true, clan: true, laws: true, trials: true, war: true, works: true, dossier: true,
};
const isRomaSheet = (sheet: SheetRef): sheet is RomaSheetRef => sheet.kind in ROMA_SHEETS;

export default function RomaScreen() {
  // The rows read most of the state (through the agenda), so subscribe to
  // what would be shown.
  const shown = useGameStore(s => JSON.stringify(describeRoma(s)));
  const view = useMemo(() => JSON.parse(shown) as RomaView, [shown]);
  const [section, setSection] = useSection(SECTIONS);
  const [sheet, setSheet] = useSheet(isRomaSheet);

  // The Basilica opens over the tab: an agenda link and the trial's own button
  // both ask for it. A sheet would cover it, so the sheet shuts. Visibility and
  // the trial are separate so DragSheet can animate closed.
  const selectedTrialId = useGameStore(s => s.selectedTrialId);
  const selectTrialForBasilica = useGameStore(s => s.selectTrialForBasilica);
  const [basilica, setBasilica] = useState<{ trialId: string | null; visible: boolean }>(
    { trialId: null, visible: false });

  // Going anywhere else shuts it, so it cannot cover what was asked for.
  const navRequest = useGameStore(s => s.uiNavRequest);
  useEffect(() => {
    if (navRequest) setBasilica(b => ({ ...b, visible: false }));
  }, [navRequest]);

  useEffect(() => {
    if (!selectedTrialId) return;
    setSheet(null);
    setBasilica({ trialId: selectedTrialId, visible: true });
    selectTrialForBasilica(null);
  }, [selectedTrialId]);

  return (
    <View style={styles.screen}>
      <SectionTabs sections={SECTIONS} active={section} onChange={setSection} hot={view.hot} />
      {section === 'senate' && <SenateSection view={view} onOpen={setSheet} />}
      {section === 'offices' && <OfficesSection view={view} onOpen={setSheet} />}
      {section === 'people' && <PeopleSection view={view} onOpen={setSheet} />}

      {sheet && <RomaSheet sheet={sheet} onClose={() => setSheet(null)} />}

      <DragSheet visible={basilica.visible} onClose={() => setBasilica({ trialId: null, visible: false })}>
        {basilica.trialId && (
          <BasilicaSheet
            trialId={basilica.trialId}
            onClose={() => setBasilica(b => ({ ...b, visible: false }))}
          />
        )}
      </DragSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg, paddingTop: RESOURCE_BAR_HEIGHT + SPACING.sm },
});

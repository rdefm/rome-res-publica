// The Armies and Holdings sections of Orbis, and the list sheets their rows
// open. A row for one city or region opens its own sheet, which the screen holds.

import React from 'react';
import { Text, ScrollView, StyleSheet } from 'react-native';
import type { OrbisRow, OrbisView } from '../../engine/orbisSummaryEngine';
import type { OrbisSheetRef } from '../../models/agenda';
import { useGameStore } from '../../state/gameStore';
import { isAtWar } from '../../engine/commandEngine';
import FrescoBackground from '../shared/FrescoBackground';
import SummaryRow, { SummaryHeading } from '../shared/SummaryRow';
import SummarySheet from '../shared/SummarySheet';
import CommandPanel from '../curia/CommandPanel';
import { COLORS, FONTS, SPACING, CONTENT_PADDING_BOTTOM } from '../../utils/theme';

type Open = (sheet: OrbisSheetRef) => void;

const rows = (list: OrbisRow[], onOpen: Open) => list.map(({ sheet, title, summary, hot }) => (
  <SummaryRow key={`${title}-${JSON.stringify(sheet)}`} title={title} summary={summary} hot={hot} onPress={() => onOpen(sheet)} />
));

function Section({ children }: { children: React.ReactNode }) {
  return (
    <FrescoBackground style={styles.screen}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>{children}</ScrollView>
    </FrescoBackground>
  );
}

function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

export function ArmiesSection({ view, onOpen }: { view: OrbisView; onOpen: Open }) {
  const { legions, muster, officers, war, campaigns } = view.armies;
  return (
    <Section>
      {legions.length === 0 && <Empty text="No army is under your command." />}
      {rows(legions, onOpen)}
      <SummaryHeading label="COMMAND" />
      {rows(war ? [muster, officers, war] : [muster, officers], onOpen)}
      <SummaryHeading label="CAMPAIGNS AND LEGIONS" />
      {campaigns.length === 0 && <Empty text="No campaign under way." />}
      {rows(campaigns, onOpen)}
    </Section>
  );
}

export function HoldingsSection({ view, onOpen }: { view: OrbisView; onOpen: Open }) {
  const { cities, governorships, envoys } = view.holdings;
  return (
    <Section>
      <SummaryHeading label="CITIES YOU HOLD OR INFLUENCE" />
      {rows(cities, onOpen)}
      <SummaryHeading label="ABROAD" />
      {rows([...governorships, ...envoys], onOpen)}
    </Section>
  );
}

const TITLES = { muster: 'Muster troops', officers: 'Officer posts', abroad: 'Cities and peoples' } as const;

export function OrbisListSheet({ kind, view, onOpen, onClose }: {
  kind: keyof typeof TITLES;
  view: OrbisView;
  onOpen: Open;
  onClose: () => void;
}) {
  const noCommands = useGameStore(s => s.commands.length === 0 && !isAtWar(s));
  return (
    <SummarySheet title={TITLES[kind]} dark onClose={onClose}>
      {kind === 'muster' && (
        <>
          {view.armies.musterRegions.length === 0 && <Empty text="No region can levy for you now." />}
          {rows(view.armies.musterRegions, onOpen)}
        </>
      )}
      {kind === 'officers' && (noCommands
        ? <Empty text="Rome is at peace: there is no post to fill." />
        : <CommandPanel />)}
      {kind === 'abroad' && rows(view.holdings.abroad, onOpen)}
    </SummarySheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.md, paddingBottom: CONTENT_PADDING_BOTTOM },
  empty: { color: COLORS.dust, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 13, marginBottom: SPACING.sm },
});

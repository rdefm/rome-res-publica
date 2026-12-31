// The Offices section: the house's men, the races under way and the voter blocks.

import React from 'react';
import { Text, ScrollView, StyleSheet } from 'react-native';
import type { RomaRow, RomaView } from '../../engine/romaSummaryEngine';
import type { RomaSheetRef } from '../../models/agenda';
import FrescoBackground from '../shared/FrescoBackground';
import SummaryRow, { SummaryHeading } from '../shared/SummaryRow';
import { COLORS, FONTS, SPACING, CONTENT_PADDING_BOTTOM } from '../../utils/theme';

export default function OfficesSection({ view, onOpen }: {
  view: RomaView;
  onOpen: (sheet: RomaSheetRef) => void;
}) {
  const { men, elections, voters } = view.offices;
  const row = ({ sheet, title, summary, hot }: RomaRow) => (
    <SummaryRow key={title} title={title} summary={summary} hot={hot} onPress={() => onOpen(sheet)} />
  );

  return (
    <FrescoBackground style={styles.screen}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {men.map(row)}
        <SummaryHeading label="ELECTIONS · COUNTED IN WINTER" />
        {elections.length === 0 && <Text style={styles.empty}>No campaign under way.</Text>}
        {elections.map(row)}
        <SummaryHeading label="THE VOTERS" />
        {voters.map(row)}
      </ScrollView>
    </FrescoBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.md, paddingBottom: CONTENT_PADDING_BOTTOM },
  empty: { color: COLORS.dust, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 13 },
});

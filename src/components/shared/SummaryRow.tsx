// One line of a section: what it is, how it stands, and a tap to open its
// sheet. A gold border and dot mean it needs the player.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import InfoTap from './InfoTap';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

export default function SummaryRow({ title, summary, hot, onPress }: {
  title: string;
  summary: string;
  hot?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.row, hot && styles.hot]}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityLabel={`${title}, ${summary}${hot ? ', needs you' : ''}`}
    >
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.summary} numberOfLines={2}>{summary}</Text>
      </View>
      {hot && <View style={styles.dot} />}
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
}

/** A heading between groups of rows, with its glossary entry if it has one. */
export function SummaryHeading({ label, termId }: { label: string; termId?: string }) {
  const text = <Text style={styles.heading}>{label}</Text>;
  return termId ? <InfoTap termId={termId}>{text}</InfoTap> : text;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 52,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.panelElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  hot: { borderColor: COLORS.gold },
  text: { flex: 1 },
  title: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 14, fontWeight: '700' },
  summary: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.gold },
  chevron: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 16 },
  heading: {
    color: COLORS.gold,
    fontFamily: FONTS.ui,
    fontSize: 11,
    letterSpacing: 2,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
  },
});

// Effects as pills: gains green, losses red.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { EffectLine } from '../../engine/actionImpactText';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

export default function EffectChips({ lines }: { lines: EffectLine[] }) {
  return (
    <View style={styles.chips}>
      {lines.map((line, i) => (
        <View key={i} style={[styles.chip, styles[line.tone]]}>
          <Text style={[styles.text, line.tone === 'neutral' && styles.neutralText]}>{line.text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  chip: {
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  good: { backgroundColor: COLORS.laurel },
  bad: { backgroundColor: COLORS.crimson },
  neutral: { backgroundColor: COLORS.portraitPlaceholder },
  text: {
    color: COLORS.marble,
    fontFamily: FONTS.ui,
    fontSize: 13,
  },
  neutralText: { color: COLORS.parchmentText },
});

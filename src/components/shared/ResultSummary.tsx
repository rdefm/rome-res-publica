// The result screen of an event card: how it went, and what changed.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { EffectLine } from '../../engine/actionImpactText';
import { COLORS, FONTS, SPACING, RADIUS, EVENT_TEXT } from '../../utils/theme';
import EffectChips from './EffectChips';

interface ResultSummaryProps {
  /** Absent when the choice had no check. */
  succeeded?: boolean;
  text?: string;
  changes: EffectLine[];
}

export default function ResultSummary({ succeeded, text, changes }: ResultSummaryProps) {
  return (
    <View style={styles.result}>
      {succeeded !== undefined && (
        <Text style={[styles.verdict, succeeded ? styles.won : styles.lost]}>
          {succeeded ? 'You succeed.' : 'You fail.'}
        </Text>
      )}
      {!!text && <Text style={styles.text}>{text}</Text>}
      {changes.length > 0 && (
        <View style={styles.changes}>
          <Text style={styles.heading}>What changed</Text>
          <EffectChips lines={changes} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  result: {
    gap: SPACING.sm,
  },
  verdict: {
    fontFamily: FONTS.display,
    fontSize: 18,
  },
  won: { color: COLORS.gold },
  lost: { color: COLORS.crimsonMuted },
  text: {
    color: COLORS.marble,
    fontFamily: FONTS.body,
    ...EVENT_TEXT,
    fontStyle: 'italic',
  },
  changes: {
    backgroundColor: COLORS.parchment,
    borderWidth: 3,
    borderColor: COLORS.parchmentBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    gap: SPACING.sm,
  },
  heading: {
    color: COLORS.parchmentText,
    fontFamily: FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
});

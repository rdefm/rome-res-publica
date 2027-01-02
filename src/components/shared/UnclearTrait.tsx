// The mark on one with a trait that cannot be seen yet.

import React from 'react';
import { Text, StyleSheet } from 'react-native';
import InfoTap from './InfoTap';
import { UNCLEAR } from '../../engine/traitEngine';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

export default function UnclearTrait() {
  return <InfoTap termId="unclear-trait"><Text style={styles.unclear}>{UNCLEAR}</Text></InfoTap>;
}

const styles = StyleSheet.create({
  unclear: {
    color: COLORS.crimson, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 11, textAlign: 'center',
    borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.crimson, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs,
  },
});

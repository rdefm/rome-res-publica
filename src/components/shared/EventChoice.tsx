// One choice on an event card. Tapping it only selects it: the card's confirm
// button commits.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS, eventChoiceSelected } from '../../utils/theme';

interface EventChoiceProps {
  label: string;
  /** Shown beside the label: the odds of a check. */
  chance?: string;
  notes?: string;
  /** Why the choice cannot be taken. */
  locked?: string;
  selected: boolean;
  onPress: () => void;
}

export default function EventChoice({ label, chance, notes, locked, selected, onPress }: EventChoiceProps) {
  return (
    <TouchableOpacity
      style={[styles.choice, selected && styles.selected, !!locked && styles.locked]}
      onPress={onPress}
      disabled={!!locked}
      activeOpacity={0.75}
      accessibilityState={{ selected, disabled: !!locked }}
    >
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        {!!chance && <Text style={styles.chance}>{chance}</Text>}
      </View>
      {!!notes && <Text style={styles.notes}>{notes}</Text>}
      {!!locked && <Text style={styles.lockReason}>{locked}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  choice: {
    backgroundColor: COLORS.parchment,
    borderWidth: 3,
    borderColor: COLORS.parchmentBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  selected: {
    borderColor: COLORS.crimson,
    backgroundColor: eventChoiceSelected,
  },
  locked: {
    opacity: 0.45,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  label: {
    flex: 1,
    color: COLORS.parchmentText,
    fontFamily: FONTS.display,
    fontSize: 16,
    fontWeight: '700',
  },
  chance: {
    color: COLORS.parchmentText,
    fontFamily: FONTS.ui,
    fontSize: 15,
    fontWeight: '700',
  },
  notes: {
    color: COLORS.parchmentDark,
    fontFamily: FONTS.ui,
    fontSize: 13,
    lineHeight: 18,
    marginTop: SPACING.xs,
  },
  lockReason: {
    color: COLORS.parchmentText,
    fontFamily: FONTS.ui,
    fontSize: 13,
    fontStyle: 'italic',
    marginTop: SPACING.xs,
  },
});

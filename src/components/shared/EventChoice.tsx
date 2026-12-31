// One choice on an event card: its odds, cost, why it is locked and what it
// does. Tapping it only selects it: the card's confirm button commits.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import type { ChoiceView } from '../../engine/cardRunner';
import type { EffectLine } from '../../engine/actionImpactText';
import { COLORS, FONTS, SPACING, RADIUS, eventChoiceSelected } from '../../utils/theme';
import EffectChips from './EffectChips';

interface EventChoiceProps {
  choice: ChoiceView;
  selected: boolean;
  onPress: () => void;
}

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}`;

export default function EventChoice({ choice, selected, onPress }: EventChoiceProps) {
  const { label, locked, odds, threshold, base, factors, costText, detail, success, failure } = choice;
  const chance = threshold ? (odds ? 'Will succeed' : 'Will fail') : `${odds}%`;
  const why = threshold ?? (base === undefined ? '' : [
    `Base ${base}`, ...factors.map(f => `${f.label} ${signed(f.bonus)}`),
  ].join(' · '));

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
        {odds !== undefined && <Text style={styles.chance}>{chance}</Text>}
      </View>
      {!!costText && <Text style={styles.cost}>{costText}</Text>}
      {!!locked && <Text style={styles.lockReason}>{locked}</Text>}
      {!!why && <Text style={styles.notes}>{why}</Text>}
      {!!detail && <Text style={styles.notes}>{detail}</Text>}
      <Effects heading={failure ? 'Success' : 'Effect'} lines={success} />
      {!!failure && <Effects heading="Failure" lines={failure} />}
    </TouchableOpacity>
  );
}

function Effects({ heading, lines }: { heading: string; lines: EffectLine[] }) {
  if (!lines.length) return null;
  return (
    <View style={styles.effects}>
      <Text style={styles.heading}>{heading.toUpperCase()}</Text>
      <View style={styles.effectChips}><EffectChips lines={lines} /></View>
    </View>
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
  cost: {
    alignSelf: 'flex-start',
    color: COLORS.marble,
    backgroundColor: COLORS.crimsonDeep,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    marginTop: SPACING.xs,
    fontFamily: FONTS.ui,
    fontSize: 12,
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
    fontWeight: '700',
    marginTop: SPACING.xs,
  },
  effects: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  heading: {
    width: 64,
    paddingTop: SPACING.xs,
    color: COLORS.parchmentMid,
    fontFamily: FONTS.ui,
    fontSize: 11,
    fontWeight: '700',
  },
  effectChips: {
    flex: 1,
  },
});

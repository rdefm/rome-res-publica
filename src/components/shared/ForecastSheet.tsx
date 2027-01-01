// "Next season": what makes up the Asses figure in the top bar
// (plans/v2/mockups/15-household.html).

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import { calcHouseholdIncome } from '../../engine/resourceEngine';
import { shortfallText, wageShortfall } from '../../engine/staffEngine';
import { MONEY } from '../../data/terms';
import SummarySheet from './SummarySheet';
import InfoTap from './InfoTap';
import { PARCHMENT } from './ScrollModal';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

export default function ForecastSheet({ onClose }: { onClose: () => void }) {
  const [property, stewardName, gain, wages, staffCount] = useGameStore(useShallow(s => {
    const income = calcHouseholdIncome(s);
    return [
      income.denarii - (income.steward?.gain ?? 0),
      income.steward?.name, income.steward?.gain ?? 0, income.wages, s.staff.length,
    ] as const;
  }));
  const warning = useGameStore(s => {
    const short = wageShortfall(s);
    return short && shortfallText(short);
  });

  return (
    <SummarySheet title="Next season" onClose={onClose}>
      <View style={styles.box}>
        <Line label="House, shops, investments" value={property} />
        {stewardName !== undefined && (
          <InfoTap termId="steward"><Line label={`${stewardName}, steward`} value={gain} /></InfoTap>
        )}
        {staffCount > 0 && (
          <InfoTap termId="wage"><Line label={`Wages (${staffCount})`} value={-wages} /></InfoTap>
        )}
        <View style={styles.sum}>
          <InfoTap termId="asses"><Line label={MONEY.title} value={property + gain - wages} /></InfoTap>
        </View>
      </View>
      {warning && (
        <InfoTap termId="wage"><Text style={styles.warn}>⚠ {warning}</Text></InfoTap>
      )}
      <Text style={styles.note}>Provinces are paid apart.</Text>
    </SummarySheet>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.line}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, value > 0 && styles.good, value < 0 && styles.bad]}>
        {value > 0 ? '+' : ''}{value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.md, padding: SPACING.sm },
  sum: { borderTopWidth: 1, borderColor: PARCHMENT.border, marginTop: SPACING.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm, paddingVertical: SPACING.xs },
  label: { color: PARCHMENT.heading, fontFamily: FONTS.ui, fontSize: 13 },
  value: { color: PARCHMENT.heading, fontFamily: FONTS.ui, fontSize: 13, fontWeight: '700' },
  good: { color: COLORS.laurel },
  bad: { color: COLORS.crimson },
  warn: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 12, marginTop: SPACING.sm },
  note: { color: PARCHMENT.body, fontFamily: FONTS.ui, fontSize: 11, marginTop: SPACING.xs },
});

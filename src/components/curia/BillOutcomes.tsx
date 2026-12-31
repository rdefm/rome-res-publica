// What a bill does if it passes and if it fails, on the dark bill card and on
// the parchment of its detail view.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS, SPACING } from '../../utils/theme';
import { useGameStore } from '../../state/gameStore';
import { describeBill } from '../../engine/actionImpactText';
import { PARCHMENT } from '../shared/ScrollModal';
import InfoTap from '../shared/InfoTap';
import type { Bill } from '../../models/bill';

/** The first game term a line names gets its glossary entry. */
const TERMS: [RegExp, string][] = [
  [/ Fides$/, 'fides'],
  [/ Dignitas$/, 'lifetime-dignitas'],
  [/ Imperium$/, 'imperium'],
  [/Treasury/, 'treasury'],
  [/ Stability$/, 'rome-stability'],
  [/ Plebs Mood$/, 'rome-plebs'],
  [/ War Crisis$/, 'crisis-war'],
  [/ Unrest$/, 'crisis-unrest'],
  [/ Constitution Crisis$/, 'crisis-constitution'],
  [/ Economy Crisis$/, 'crisis-economy'],
  [/ambassador/i, 'ambassador'],
];

export default function BillOutcomes({ bill, tone = 'card' }: { bill: Bill; tone?: 'card' | 'parchment' }) {
  const clans = useGameStore(s => s.clans);
  const family = useGameStore(s => s.family);
  const clients = useGameStore(s => s.clients);
  const wars = useGameStore(s => s.wars);
  const activeLaws = useGameStore(s => s.activeLaws);
  const impact = describeBill(bill, { clans, family, clients, wars, activeLaws });
  const parchment = tone === 'parchment';

  const section = (label: string, color: string, lines: string[]) => (
    <View style={parchment ? styles.parchmentSection : styles.cardSection}>
      <Text style={[styles.label, { color }]}>{label}</Text>
      {lines.map((line, i) => {
        const text = <Text style={parchment ? styles.parchmentLine : styles.cardLine}>{line}</Text>;
        const term = TERMS.find(([pattern]) => pattern.test(line))?.[1];
        return term
          ? <InfoTap key={i} termId={term}>{text}</InfoTap>
          : <React.Fragment key={i}>{text}</React.Fragment>;
      })}
    </View>
  );

  return (
    <>
      {section('If it passes', COLORS.laurel, impact.pass)}
      {section('If it fails', COLORS.crimson, impact.fail)}
    </>
  );
}

const styles = StyleSheet.create({
  cardSection: { marginTop: SPACING.xs },
  parchmentSection: { marginTop: SPACING.md },
  label: { fontFamily: FONTS.ui, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 2 },
  cardLine: { flexShrink: 1, color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 11 },
  parchmentLine: { flexShrink: 1, color: PARCHMENT.heading, fontFamily: FONTS.ui, fontSize: 13, marginBottom: 2 },
});

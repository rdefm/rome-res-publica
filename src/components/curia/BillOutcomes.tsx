// What a bill does if it passes and if it fails, on the dark bill card and on
// the parchment of its detail view.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS, SPACING } from '../../utils/theme';
import { useGameStore } from '../../state/gameStore';
import { describeBill } from '../../engine/actionImpactText';
import { PARCHMENT } from '../shared/ScrollModal';
import type { Bill } from '../../models/bill';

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
      {lines.map((line, i) => (
        <Text key={i} style={parchment ? styles.parchmentLine : styles.cardLine}>{line}</Text>
      ))}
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
  cardLine: { color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 11 },
  parchmentLine: { color: PARCHMENT.heading, fontFamily: FONTS.ui, fontSize: 13, marginBottom: 2 },
});

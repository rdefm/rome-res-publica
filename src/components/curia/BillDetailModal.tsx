// Curia Tab Redesign, Chunk C3 — moved out of CuriaScreen.tsx's old inline
// BillDetailModal, unchanged behaviour.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FONTS, SPACING } from '../../utils/theme';
import { useGameStore } from '../../state/gameStore';
import { calcRomeStatVoteModifier } from '../../data/billTemplates';
import BillOutcomes from './BillOutcomes';
import ScrollModal, { PARCHMENT } from '../shared/ScrollModal';
import type { Bill } from '../../models/bill';
import { BILL_TYPE_LABELS } from '../../data/terms';

export default function BillDetailModal({ bill, visible, onClose }: { bill: Bill; visible: boolean; onClose: () => void }) {
  const rome = useGameStore(s => s.rome);
  const romeMod = calcRomeStatVoteModifier(bill, rome);
  const effectiveSupport = (bill.support ?? 0) + romeMod;


  return (
    <ScrollModal
      visible={visible}
      onClose={onClose}
      title={bill.name}
      subtitle={bill.type ? BILL_TYPE_LABELS[bill.type].toUpperCase() : undefined}
    >
      <Text style={styles.desc}>{bill.desc}</Text>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>{bill.turnsLeft} season{bill.turnsLeft !== 1 ? 's' : ''} left</Text>
        <Text style={styles.metaText}>
          Support: {effectiveSupport > 0 ? '+' : ''}{effectiveSupport}
          {romeMod !== 0 ? ` (Rome mod ${romeMod > 0 ? '+' : ''}${romeMod})` : ''}
        </Text>
      </View>

      <BillOutcomes bill={bill} tone="parchment" />
    </ScrollModal>
  );
}

const styles = StyleSheet.create({
  desc: { color: PARCHMENT.body, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 13 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.md, paddingBottom: SPACING.sm, borderBottomWidth: 1, borderBottomColor: PARCHMENT.border },
  metaText: { color: PARCHMENT.muted, fontFamily: FONTS.ui, fontSize: 11 },
});

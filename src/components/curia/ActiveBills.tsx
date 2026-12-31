// The bills before the house, in the Senate section's scroll region. That
// ScrollView is passed in so a deep-linked bill can be scrolled to and
// highlighted.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, findNodeHandle } from 'react-native';
import { COLORS, FONTS, SPACING } from '../../utils/theme';
import { useGameStore } from '../../state/gameStore';
import InfoTap from '../shared/InfoTap';
import BillCard from './BillCard';
import VoteResults from './VoteResults';

interface ActiveBillsProps {
  scrollRef: React.RefObject<ScrollView>;
}

export default function ActiveBills({ scrollRef }: ActiveBillsProps) {
  const bills = useGameStore(s => s.bills);
  const curiaBillTargetRequest = useGameStore(s => s.curiaBillTargetRequest);
  const requestCuriaBillTarget = useGameStore(s => s.requestCuriaBillTarget);

  const [highlightedBillId, setHighlightedBillId] = useState<string | null>(null);

  const rowRefs = useRef<Record<string, View | null>>({});

  useEffect(() => {
    if (!curiaBillTargetRequest) return;
    const billId = curiaBillTargetRequest;
    const node = rowRefs.current[billId];
    const scrollHandle = findNodeHandle(scrollRef.current);
    if (node && scrollHandle) {
      // @ts-ignore — measureLayout exists on the native host component ref at runtime.
      node.measureLayout(scrollHandle, (_x: number, y: number) => {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - SPACING.md), animated: true });
      }, () => {});
    }
    setHighlightedBillId(billId);
    requestCuriaBillTarget(null);
    const timeout = setTimeout(() => setHighlightedBillId(null), 2500);
    return () => clearTimeout(timeout);
  }, [curiaBillTargetRequest]);

  return (
    <View>
      <InfoTap termId="rogatio">
        <Text style={styles.sectionLabel}>BEFORE THE SENATE</Text>
      </InfoTap>

      {bills.length === 0
        ? <Text style={styles.emptyText}>No active bills. Propose one or end the season.</Text>
        : bills.map(bill => (
            <View
              key={bill.id}
              ref={node => { rowRefs.current[bill.id] = node; }}
              style={highlightedBillId === bill.id ? styles.highlighted : undefined}
            >
              <BillCard bill={bill} />
            </View>
          ))
      }

      <VoteResults />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { color: COLORS.gold, fontFamily: FONTS.ui, fontSize: 11, letterSpacing: 2, marginBottom: SPACING.sm },
  emptyText: { color: COLORS.dust, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 13, marginBottom: SPACING.sm },
  highlighted: {
    borderWidth: 2,
    borderColor: COLORS.gold,
    borderRadius: 6,
  },
});

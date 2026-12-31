// A question bound for an assembly: what the Senate advises, the side the house
// backs, how the count looks, and the moves before it. Rules:
// engine/assemblyEngine.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import { adviceOn, carryOdds, contestOf, sideFixed, sideOf } from '../../engine/assemblyEngine';
import { VOTE_ASSEMBLIES } from '../../data/voteBlocks';
import { SENATE_CLOSED_QUESTION } from '../../data/dayBlocks';
import type { Bill } from '../../models/bill';
import type { AssemblyId } from '../../models/vote';
import { senateClosed } from '../../engine/dayEngine';
import CampaignMoves from '../cursus/CampaignMoves';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

export default function QuestionPanel({ bill, assembly }: { bill: Bill; assembly: AssemblyId }) {
  // The leans read much of the house; a shallow pick keeps other writes out.
  const state = useGameStore(useShallow(s => ({
    clients: s.clients, obligations: s.obligations, clans: s.clans, honouredDead: s.honouredDead,
    house: s.house, munificenceUsage: s.munificenceUsage, turnNumber: s.turnNumber,
    familyRank: s.familyRank, campaignEfforts: s.campaignEfforts, crisis: s.crisis,
  })));
  const setQuestionSide = useGameStore(s => s.setQuestionSide);
  const side = sideOf(bill);
  const odds = Math.round(carryOdds(state, bill) * 100);
  const fixed = sideFixed(state, bill.id);
  // The reason itself is shown under the coins above this panel.
  const closed = useGameStore(s => !!senateClosed(s));
  const advice = adviceOn(state, bill);

  return (
    <View style={styles.panel}>
      <InfoTap termId="senate-advice">
        <Text style={styles.advice}>
          {advice === 'divided' ? 'The Senate is DIVIDED' : `The Senate advises ${advice.toUpperCase()}`}
        </Text>
      </InfoTap>
      <Text style={styles.meta}>
        The {VOTE_ASSEMBLIES[assembly].name.toLowerCase()} decide. Chance it carries: {odds}%
      </Text>
      <View style={styles.sides}>
        {(['yes', 'no'] as const).map(option => (
          <TouchableOpacity
            key={option}
            style={[styles.side, side === option && styles.sideOn, (closed || (fixed && side !== option)) && styles.dim]}
            disabled={fixed || closed}
            accessibilityState={{ selected: side === option }}
            onPress={() => setQuestionSide(bill.id, option)}
          >
            <Text style={styles.sideText}>Back {option}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {closed
        ? <Text style={styles.meta}>{SENATE_CLOSED_QUESTION}</Text>
        : <CampaignMoves race={contestOf(bill.id)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: SPACING.sm },
  advice: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 13, fontWeight: '700' },
  meta: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, marginTop: 2 },
  sides: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.xs },
  side: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs,
  },
  dim: { opacity: 0.4 },
  sideOn: { borderColor: COLORS.gold, backgroundColor: COLORS.gold + '33' },
  sideText: { color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 12 },
});

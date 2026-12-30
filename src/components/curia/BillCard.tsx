// Curia Tab Redesign, Chunk C3 — tabula dealbata: whitewashed board in a
// dark frame. Moved/rebuilt out of CuriaScreen.tsx's old inline BillCard,
// same verdict/support logic, new visual pieces (WaxVerdictSeal, VoteBar,
// ActionCluster) replacing the old inline verdict text + BlocMeter + action
// row respectively.
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { useGameStore } from '../../state/gameStore';
import { calcRomeStatVoteModifier } from '../../data/billTemplates';
import WaxVerdictSeal from './WaxVerdictSeal';
import VoteBar from './VoteBar';
import ActionCluster from './ActionCluster';
import QuestionPanel from './QuestionPanel';
import { assemblyOf, playerIsTribune } from '../../engine/assemblyEngine';
import { npcVeto, vetoReaction } from '../../engine/vetoEngine';
import BillDetailModal from './BillDetailModal';
import type { Bill } from '../../models/bill';
import { BILL_TYPE_LABELS } from '../../data/terms';
import InfoTap from '../shared/InfoTap';

export default function BillCard({ bill }: { bill: Bill }) {
  const rome = useGameStore(s => s.rome);
  const [detailVisible, setDetailVisible] = useState(false);
  const tribune = useGameStore(s => playerIsTribune(s));
  const vetoBill = useGameStore(s => s.vetoBill);
  const clans = useGameStore(s => s.clans);
  const bills = useGameStore(s => s.bills);
  const npcTribuneActive = useGameStore(s => s.npcTribuneActive);
  const lastNpcVeto = useGameStore(s => s.lastNpcVeto);
  const year = useGameStore(s => s.year);
  const threat = npcVeto({ clans, npcTribuneActive, lastNpcVeto }, bills, year);
  const reaction = vetoReaction({ clans }, bill);
  const names = (leaders: { name: string }[]) => leaders.map(l => l.name).join(', ') || 'no one';
  const assembly = assemblyOf(bill);

  const romeMod = calcRomeStatVoteModifier(bill, rome);
  // An assembly question shows the support the Senate's advice is read from.
  const effectiveSupport = (bill.support ?? 0) + (assembly ? 0 : romeMod);

  return (
    <View style={styles.card}>
      <TouchableOpacity activeOpacity={0.75} onPress={() => setDetailVisible(true)}>
        <View style={styles.topRow}>
          <View style={styles.nameWrap}>
            <Text style={styles.name}>{bill.name}</Text>
            {bill.type && <Text style={styles.type}>{BILL_TYPE_LABELS[bill.type].toUpperCase()}</Text>}
          </View>
          {!assembly && <WaxVerdictSeal effectiveSupport={effectiveSupport} />}
        </View>

        <View style={styles.badges}>
          {bill.playerSubmitted && <View style={styles.badge}><Text style={styles.badgeText}>YOURS</Text></View>}
          {bill.playerVote && (
            <View style={[styles.badge, { borderColor: bill.playerVote === 'filibuster' ? COLORS.crimson : COLORS.gold }]}>
              <Text style={[styles.badgeText, { color: bill.playerVote === 'filibuster' ? COLORS.crimson : COLORS.gold }]}>
                {bill.playerVote.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        <Text style={styles.desc}>{bill.desc}</Text>
        {bill.ongoingEffect && <Text style={styles.ongoing}>Ongoing: {bill.ongoingEffect} per season</Text>}

        <View style={styles.row}>
          <Text style={styles.meta}>
            {!assembly ? `${bill.turnsLeft} seasons left`
              : bill.heldSeasons ? 'Count put off' : 'Counted at season end'}
          </Text>
          {!assembly && romeMod !== 0 && <Text style={styles.modNote}>Rome mod: {romeMod > 0 ? '+' : ''}{romeMod}</Text>}
        </View>
        <VoteBar effectiveSupport={effectiveSupport} />
      </TouchableOpacity>

      <BillDetailModal bill={bill} visible={detailVisible} onClose={() => setDetailVisible(false)} />

      <ActionCluster bill={bill} />

      {assembly && <QuestionPanel bill={bill} assembly={assembly} />}

      {threat?.bill.id === bill.id && (
        <InfoTap termId="veto">
          <Text style={styles.vetoWarning}>
            {threat.leader.name} will have a Tribune veto this at season end.
          </Text>
        </InfoTap>
      )}

      {tribune && (
        <Text style={styles.meta}>
          A veto angers {names(reaction.angered)}; it pleases {names(reaction.pleased)}.
        </Text>
      )}

      {tribune && (
        <InfoTap termId="veto">
          <TouchableOpacity style={styles.veto} onPress={() => vetoBill(bill.id)}>
            <Text style={styles.vetoText}>Veto (Intercessio)</Text>
          </TouchableOpacity>
        </InfoTap>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.panelElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  nameWrap: { flex: 1, marginRight: SPACING.sm },
  name: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 15, fontWeight: '600' },
  type: { color: COLORS.goldDim, fontFamily: FONTS.ui, fontSize: 9, letterSpacing: 1, marginTop: 1 },
  badges: { flexDirection: 'row', gap: 4, marginTop: 4 },
  badge: { borderWidth: 1, borderColor: COLORS.goldDim, borderRadius: 2, paddingHorizontal: 4 },
  badgeText: { color: COLORS.goldDim, fontFamily: FONTS.ui, fontSize: 8, textTransform: 'uppercase' },
  desc: { color: COLORS.dust, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, marginTop: 4 },
  ongoing: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 10, marginTop: 3 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 6 },
  veto: {
    alignSelf: 'flex-start', marginTop: SPACING.sm, borderWidth: 1, borderColor: COLORS.crimson,
    borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs,
  },
  vetoWarning: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 11, marginTop: SPACING.sm },
  vetoText: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 12, fontWeight: '700' },
  meta: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11 },
  modNote: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 9 },
});

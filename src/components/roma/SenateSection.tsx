// The Senate section: the state of the Republic, the midday that opens bills to
// the house, the bills themselves, and a row for everything else.

import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import type { RomaRow, RomaView } from '../../engine/romaSummaryEngine';
import type { RomaSheetRef } from '../../models/agenda';
import StateOfRepublicPanel from '../curia/StateOfRepublicPanel';
import ActiveBills from '../curia/ActiveBills';
import SubmitBillModal from '../curia/SubmitBillModal';
import SummaryRow, { SummaryHeading } from '../shared/SummaryRow';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS, SPACING, RADIUS, CONTENT_PADDING_BOTTOM } from '../../utils/theme';

const PROPOSAL_FIDES = 10;

export default function SenateSection({ view, onOpen }: {
  view: RomaView;
  onOpen: (sheet: RomaSheetRef) => void;
}) {
  const fides = useGameStore(s => s.fides);
  const setBlockChoice = useGameStore(s => s.setBlockChoice);
  const [stateCollapsed, setStateCollapsed] = useState(true);
  const [proposing, setProposing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const { attendance, senate } = view;
  const canPropose = fides >= PROPOSAL_FIDES;

  const row = ({ sheet, title, summary, hot }: RomaRow) => (
    <SummaryRow key={sheet.kind} title={title} summary={summary} hot={hot} onPress={() => onOpen(sheet)} />
  );

  return (
    <View style={styles.screen}>
      <StateOfRepublicPanel
        collapsed={stateCollapsed}
        onToggleCollapse={() => setStateCollapsed(c => !c)}
      />
      <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.content}>
        {attendance && (attendance.chosen ? (
          <InfoTap termId="attend-senate">
            <Text style={styles.note}>Your midday: {attendance.title}. Fides costs still apply.</Text>
          </InfoTap>
        ) : (
          <TouchableOpacity
            style={styles.attend}
            onPress={() => setBlockChoice('midday', { option: attendance.option })}
          >
            <Text style={styles.attendText}>{attendance.title.toUpperCase()}</Text>
            <Text style={styles.attendSub}>Uses your midday</Text>
          </TouchableOpacity>
        ))}

        <ActiveBills scrollRef={scrollRef} />

        <SummaryHeading label="ALSO HERE" />
        {row(senate.laws)}
        {row(senate.trials)}
        {row(senate.war)}
        {row(senate.works)}
        <SummaryRow
          title="Propose a bill"
          summary={canPropose
            ? `${PROPOSAL_FIDES} Fides · takes none of your time`
            : `Needs ${PROPOSAL_FIDES} Fides`}
          onPress={() => { if (canPropose) setProposing(true); }}
        />
      </ScrollView>

      <SubmitBillModal visible={proposing} onClose={() => setProposing(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: SPACING.md, paddingBottom: CONTENT_PADDING_BOTTOM },
  attend: {
    alignItems: 'center',
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.crimsonDark,
    borderWidth: 2,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.md,
  },
  attendText: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 14, fontWeight: '700' },
  attendSub: { color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 11 },
  note: {
    color: COLORS.gold,
    fontFamily: FONTS.ui,
    fontSize: 12,
    borderWidth: 1,
    borderColor: COLORS.goldDim,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
});

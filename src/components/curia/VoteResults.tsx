// What was counted at the last season end: the Senate's advice beside one
// yes-or-no bar, and the count block by block.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { describeAdvice } from '../../engine/assemblyEngine';
import { winningLine } from '../../engine/voteEngine';
import { VOTE_ASSEMBLIES } from '../../data/voteBlocks';
import type { QuestionResult } from '../../models/vote';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

const OUTCOME = { carried: 'CARRIED', rejected: 'REJECTED', vetoed: 'VETOED' };

function Count({ result }: { result: QuestionResult }) {
  const { count, assembly } = result;
  if (!count || !assembly) return null;
  const { blocks, name } = VOTE_ASSEMBLIES[assembly];
  const total = blocks.reduce((sum, b) => sum + b.units, 0);
  const last = count.steps[count.steps.length - 1];

  return (
    <View>
      <View style={styles.bar}>
        <View style={{ flex: last.yesTotal, backgroundColor: COLORS.laurel }} />
        <View style={{ flex: total - last.yesTotal - last.noTotal }} />
        <View style={{ flex: last.noTotal, backgroundColor: COLORS.crimson }} />
      </View>
      <Text style={styles.meta}>
        {name}: yes {last.yesTotal}, no {last.noTotal} ({winningLine(assembly)} carries)
      </Text>
      {count.steps.map(step => (
        <View key={step.blockId} style={styles.step}>
          <Text style={styles.meta}>{blocks.find(b => b.id === step.blockId)?.name}</Text>
          <Text style={styles.meta}>{step.yes} yes · {step.no} no · total {step.yesTotal} to {step.noTotal}</Text>
        </View>
      ))}
    </View>
  );
}

export default function VoteResults() {
  const results = useGameStore(s => s.voteResults);
  if (results.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <InfoTap termId="senate-advice">
        <Text style={styles.heading}>LAST COUNTS</Text>
      </InfoTap>
      {results.map(result => (
        <View key={result.billId} style={styles.card}>
          <Text style={styles.name}>{result.name}: {OUTCOME[result.outcome]}</Text>
          <Text style={styles.advice}>
            {result.senate ? 'Decided by the Senate' : describeAdvice(result.advice).replace(/^t/, 'T')}
          </Text>
          {result.vetoedBy && <Text style={styles.meta}>A Tribune acted for {result.vetoedBy}.</Text>}
          <Count result={result} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: SPACING.md },
  heading: { color: COLORS.goldDim, fontFamily: FONTS.ui, fontSize: 11, letterSpacing: 2, marginBottom: SPACING.sm },
  card: {
    backgroundColor: COLORS.panelElevated, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: RADIUS.md, padding: SPACING.sm, marginBottom: SPACING.sm,
  },
  name: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 14, fontWeight: '600' },
  advice: { color: COLORS.gold, fontFamily: FONTS.ui, fontSize: 11, marginTop: 2 },
  bar: { flexDirection: 'row', height: 10, backgroundColor: COLORS.panelSurface, borderRadius: RADIUS.sm, overflow: 'hidden', marginTop: SPACING.xs },
  meta: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, marginTop: 2 },
  step: { flexDirection: 'row', justifyContent: 'space-between' },
});

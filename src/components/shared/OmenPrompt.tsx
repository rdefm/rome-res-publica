// The omen before a big decision: the sign, and what each answer to it costs.
// Mounted once at the app root, since the decisions come from every tab.

import React, { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { omenChoices } from '../../engine/omenEngine';
import type { PendingOmen } from '../../models/omen';
import EventScreen, { EventModalShell } from './EventScreen';
import InfoTap from './InfoTap';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

export default function OmenPrompt() {
  const pending = useGameStore(s => s.pendingOmen);
  return pending ? <OmenCard key={pending.omen.key} pending={pending} /> : null;
}

function OmenCard({ pending }: { pending: PendingOmen }) {
  const state = useGameStore(useShallow(s => ({
    family: s.family, clans: s.clans, house: s.house, cities: s.cities, armies: s.armies,
    commands: s.commands, pendingEngagements: s.pendingEngagements, rngSeed: s.rngSeed,
    turnNumber: s.turnNumber, seasonIndex: s.seasonIndex, omensAnswered: s.omensAnswered,
  })));
  const answerOmen = useGameStore(s => s.answerOmen);
  const choices = omenChoices(state, pending);
  // A single answer needs no choosing.
  const [picked, setPicked] = useState(choices.length === 1 ? choices[0] : undefined);

  return (
    <EventModalShell>
      <EventScreen
        kicker="AN OMEN"
        title={pending.omen.kind === 'ill' ? 'An ill omen' : 'A good omen'}
        image="sacred-chickens-omen"
        action={{
          label: picked?.label ?? 'Choose',
          onPress: () => { if (picked) answerOmen(picked.answer); },
          disabled: !picked,
        }}
      >
        <Text style={styles.sign}>{pending.omen.text}</Text>
        <InfoTap termId="omen">
          <Text style={styles.line}>What an omen means</Text>
        </InfoTap>
        {choices.map(choice => {
          const selected = picked?.answer === choice.answer;
          return (
            <TouchableOpacity
              key={choice.answer}
              testID={`omen-${choice.answer}`}
              style={[styles.choice, selected && styles.selected]}
              onPress={() => setPicked(choice)}
              accessibilityState={{ selected }}
            >
              <Text style={styles.label}>{choice.label}</Text>
              {choice.lines.map(line => <View key={line}><Text style={styles.line}>{line}</Text></View>)}
            </TouchableOpacity>
          );
        })}
      </EventScreen>
    </EventModalShell>
  );
}

const styles = StyleSheet.create({
  sign: { color: COLORS.marble, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 16, lineHeight: 23 },
  choice: {
    padding: SPACING.md,
    gap: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.panelSurface,
  },
  selected: { borderColor: COLORS.gold, backgroundColor: COLORS.panelElevated },
  label: { color: COLORS.gold, fontFamily: FONTS.display, fontSize: 15, fontWeight: '700' },
  line: { color: COLORS.dust, fontFamily: FONTS.body, fontSize: 13 },
});

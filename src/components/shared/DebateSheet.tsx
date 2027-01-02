// DebateSheet — the Senate in session: the opinions given before the player's
// turn, his place in the order, and what he can do when it comes.

import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../../state/gameStore';
import { debateTally, moveReport, speakOdds } from '../../engine/senateDebateEngine';
import { adviserOdds } from '../../engine/adviserEngine';
import { speakingPlace } from '../../engine/censorEngine';
import { MAMERTINE_DEBATE } from '../../data/senateDebate';
import { BALANCE } from '../../data/balance';
import type { DebateSide } from '../../models/senate';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { PARCHMENT } from './ScrollModal';
import InfoTap from './InfoTap';

const SIDES: DebateSide[] = ['for', 'against'];

/** Rendered inside SeasonPlanModal, which re-renders it when the move is made. */
export default function DebateSheet({ onClose }: { onClose: () => void }) {
  const state = useGameStore.getState();
  const { senateMove, makeSenateMove } = state;
  const debate = MAMERTINE_DEBATE;
  const leaders = state.clans.flatMap(c => c.leaders);
  const nameOf = (id: string) => leaders.find(l => l.id === id)?.name ?? 'A senator';
  const pater = state.family.find(c => c.isPlayer);
  const tally = debateTally(senateMove);
  const odds = speakOdds(state);
  const R = BALANCE.senateDebate;

  return (
    <SafeAreaView style={styles.screen}>
      <TouchableOpacity onPress={onClose} style={styles.back}>
        <Text style={styles.backText}>‹ Leave the Curia</Text>
      </TouchableOpacity>
      <Text style={styles.heading}>{debate.question}</Text>
      <InfoTap termId="speaking-order">
        <Text style={styles.sub}>Put by {debate.putBy}. Opinions are asked by rank.</Text>
      </InfoTap>

      <ScrollView contentContainerStyle={styles.body}>
        {debate.speakers.map(s => (
          <View key={s.leaderId} style={styles.opinion}>
            <View style={styles.row}>
              <Text style={styles.name}>{s.place}. {nameOf(s.leaderId)}</Text>
              <Text style={[styles.name, { color: s.side === 'for' ? COLORS.laurel : COLORS.crimson }]}>
                {s.side.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.quote}>"{s.quote}"</Text>
          </View>
        ))}
        <View style={styles.opinion}>
          <Text style={styles.name}>{debate.others.places}. {debate.others.label}</Text>
          <Text style={styles.quote}>{debate.others.quote}</Text>
        </View>

        <View style={styles.turn}>
          <Text style={styles.turnHead}>{speakingPlace(state.senate)}. YOU, {pater?.name}</Text>
          {senateMove ? (
            <Text style={styles.turnText}>{moveReport(state, senateMove)}</Text>
          ) : (
            <>
              {debate.speakers.map(s => (
                <TouchableOpacity
                  key={s.leaderId}
                  style={styles.move}
                  onPress={() => makeSenateMove({ kind: 'cross', speakerId: s.leaderId })}
                >
                  <Text style={styles.moveText}>Cross to {nameOf(s.leaderId)} ({s.side})</Text>
                </TouchableOpacity>
              ))}
              {SIDES.map(side => (
                <TouchableOpacity key={side} style={styles.move} onPress={() => makeSenateMove({ kind: 'speak', side })}>
                  <Text style={styles.moveText}>Ask to speak {side} the aid: {odds}% to be heard well</Text>
                </TouchableOpacity>
              ))}
              {adviserOdds(pater).map(f => (
                <Text key={f.label} style={styles.turnText}>{f.label} +{f.bonus}% to be heard well</Text>
              ))}
              <Text style={styles.turnText}>
                Crossing: the man's goodwill, and ill will from the other side.
              </Text>
              <Text style={styles.turnText}>
                Speaking: your rhetoric sets the odds. Heard well, Dignitas +{R.speak.dignitas} and the goodwill of
                that side; badly, Dignitas −{R.speak.failDignitas}. The other side takes it ill either way.
              </Text>
              <TouchableOpacity style={styles.move} onPress={onClose}>
                <Text style={styles.moveText}>Say nothing: no friends gained, none lost</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.bar}>
          <View style={[styles.barFor, { flex: tally.for }]} />
          <View style={[styles.barAgainst, { flex: tally.against }]} />
        </View>
        <View style={styles.row}>
          <Text style={styles.sub}>For {tally.for}%</Text>
          <Text style={styles.sub}>The house is deadlocked</Text>
          <Text style={styles.sub}>Against {tally.against}%</Text>
        </View>
        <Text style={styles.sub}>With no advice agreed, the consuls may take it to the people.</Text>
        <Text style={styles.sub}>
          Who spoke, in what order and in what words is not recorded: these speeches are a reconstruction.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  back: { minHeight: 44, justifyContent: 'center' },
  backText: { fontFamily: FONTS.ui, fontSize: 13, color: COLORS.gold },
  heading: { fontFamily: FONTS.display, fontSize: 18, color: COLORS.gold },
  sub: { fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, color: COLORS.dust },
  body: { gap: SPACING.sm, paddingBottom: SPACING.sm },
  opinion: {
    backgroundColor: PARCHMENT.pill,
    borderWidth: 1,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    gap: SPACING.xs,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm },
  name: { fontFamily: FONTS.display, fontSize: 12, color: PARCHMENT.heading, flexShrink: 1 },
  quote: { fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, color: PARCHMENT.body },
  turn: {
    backgroundColor: PARCHMENT.pill,
    borderWidth: 3,
    borderColor: COLORS.crimson,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    gap: SPACING.sm,
  },
  turnHead: { fontFamily: FONTS.display, fontSize: 14, color: PARCHMENT.heading },
  turnText: { fontFamily: FONTS.ui, fontSize: 12, color: PARCHMENT.body },
  move: {
    borderWidth: 2,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.sm,
    minHeight: 44,
    padding: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveText: { fontFamily: FONTS.display, fontSize: 12, color: PARCHMENT.heading, textAlign: 'center' },
  bar: { flexDirection: 'row', height: 14, borderWidth: 1, borderColor: COLORS.border },
  barFor: { backgroundColor: COLORS.laurel },
  barAgainst: { backgroundColor: COLORS.crimson },
});

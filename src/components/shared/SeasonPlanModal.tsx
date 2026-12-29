// SeasonPlanModal — how the pater spends the season: four blocks of the day,
// one choice each, and the button that ends it.

import React, { useState } from 'react';
import { Modal, View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { useGameStore } from '../../state/gameStore';
import { listBlockOptions, paterAtHome, reconcilePlan, sameChoice } from '../../engine/dayEngine';
import { DAY_BLOCKS } from '../../data/dayBlocks';
import type { BlockId, DayOption } from '../../models/day';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { PARCHMENT } from './ScrollModal';
import InfoTap from './InfoTap';
import EndSeasonButton from './EndSeasonButton';

const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function SeasonPlanModal({ visible, onClose }: Props) {
  return (
    <Modal visible={visible} onRequestClose={onClose} animationType="slide">
      <SafeAreaProvider>
        {visible && <PlanSheet onClose={onClose} />}
      </SafeAreaProvider>
    </Modal>
  );
}

function OptionDetail({ option }: { option: DayOption }) {
  return (
    <>
      <Text style={styles.title}>{option.title}</Text>
      <Text style={styles.detail}>Gains: {option.gains}</Text>
      <Text style={styles.detail}>Costs: {option.costs}</Text>
      <Text style={styles.detail}>Risks: {option.risks}</Text>
    </>
  );
}

function PlanSheet({ onClose }: { onClose: () => void }) {
  // The options derive from much of the state, so subscribe to what would be
  // drawn and read the rest when that changes.
  useGameStore(s => JSON.stringify([
    s.seasonPlan, s.lastSeasonPlan, s.planNotices, s.seasonIndex, s.year,
    DAY_BLOCKS.map(b => listBlockOptions(s, b.id)),
  ]));
  const state = useGameStore.getState();
  const [openBlock, setOpenBlock] = useState<BlockId | null>(null);

  const { plan, cleared } = reconcilePlan(state, state.seasonPlan);
  const notices = { ...state.planNotices, ...cleared };
  const away = !paterAtHome(state);
  const hasHabits = Object.values(state.lastSeasonPlan).some(Boolean);
  const intro = away ? 'You are away from the house.'
    : hasHabits ? "Last season's habits are filled in. Change what matters."
    : 'Choose how to spend each part of the day.';

  function choose(block: BlockId, option: DayOption | null) {
    state.setBlockChoice(block, option?.choice ?? null);
    setOpenBlock(null);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topRow}>
        <TouchableOpacity onPress={onClose} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.date}>
          {SEASON_NAMES[state.seasonIndex]}, {Math.abs(state.year)} BC
        </Text>
      </View>

      <InfoTap termId="season-plan">
        <Text style={styles.heading}>How will you spend the season?</Text>
      </InfoTap>
      <Text style={styles.sub}>{intro}</Text>

      <ScrollView contentContainerStyle={styles.blocks}>
        {DAY_BLOCKS.map(block => {
          const options = listBlockOptions(state, block.id);
          const choice = plan[block.id];
          const chosen = choice ? options.find(o => sameChoice(o.choice, choice)) : undefined;
          const tag = !chosen
            ? 'not set'
            : sameChoice(chosen.choice, state.lastSeasonPlan[block.id]) ? 'as last season' : 'changed';
          const open = openBlock === block.id;

          return (
            <View key={block.id} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.label}>{block.label}</Text>
                <Text style={styles.label}>{tag}</Text>
              </View>

              {notices[block.id] && <Text style={styles.notice}>{notices[block.id]}</Text>}

              {!open && (chosen
                ? <OptionDetail option={chosen} />
                : <Text style={styles.empty}>{block.emptyText}</Text>)}

              {open && options.map(option => (
                <TouchableOpacity
                  key={`${option.choice.option}-${option.choice.targetId ?? ''}`}
                  style={[styles.option, chosen === option && styles.optionChosen]}
                  onPress={() => choose(block.id, option)}
                >
                  <OptionDetail option={option} />
                </TouchableOpacity>
              ))}
              {open && (
                <TouchableOpacity style={styles.option} onPress={() => choose(block.id, null)}>
                  <Text style={styles.title}>Leave it empty</Text>
                </TouchableOpacity>
              )}

              {options.length > 0 && (
                <TouchableOpacity style={styles.change} onPress={() => setOpenBlock(open ? null : block.id)}>
                  <Text style={styles.changeText}>{open ? 'Close' : chosen ? 'Change' : 'Choose'}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </ScrollView>

      <EndSeasonButton onLeave={onClose} />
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  back: {
    minHeight: 44,
    justifyContent: 'center',
  },
  backText: {
    fontFamily: FONTS.ui,
    fontSize: 13,
    color: COLORS.gold,
  },
  date: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: COLORS.dust,
  },
  heading: {
    fontFamily: FONTS.display,
    fontSize: 18,
    color: COLORS.gold,
  },
  sub: {
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
    color: COLORS.dust,
  },
  blocks: {
    gap: SPACING.sm,
    paddingBottom: SPACING.sm,
  },
  card: {
    backgroundColor: PARCHMENT.pill,
    borderWidth: 2,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    gap: SPACING.xs,
  },
  cardHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: FONTS.display,
    fontSize: 11,
    color: PARCHMENT.body,
  },
  notice: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: COLORS.crimson,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 15,
    color: PARCHMENT.heading,
  },
  detail: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: PARCHMENT.body,
  },
  empty: {
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
    color: PARCHMENT.muted,
  },
  option: {
    borderWidth: 1,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  optionChosen: {
    borderWidth: 2,
    borderColor: COLORS.crimson,
  },
  change: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  changeText: {
    fontFamily: FONTS.display,
    fontSize: 12,
    color: PARCHMENT.heading,
    textDecorationLine: 'underline',
  },
});

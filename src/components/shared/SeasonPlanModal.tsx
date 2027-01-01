// SeasonPlanModal — how the pater spends the season: four blocks of the day,
// one choice each, and the button that ends it.

import React, { useState } from 'react';
import { Modal, View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { useGameStore } from '../../state/gameStore';
import {
  LETTER_BLOCKS, caseWorkOn, findOption, listBlockOptions, middayHeld, paterAtHome, paterAway, reconcilePlan, refusalText, sameChoice,
  strainForecast, strainText, summonsFor,
} from '../../engine/dayEngine';
import { SEARCH_BLOCKS, roleNoun, searchBarrier } from '../../engine/staffEngine';
import { STAFF_ROLES } from '../../data/staffRoles';
import { MONEY } from '../../data/terms';
import { guestList } from '../../engine/dinnerEngine';
import DinnerSheet from './DinnerSheet';
import DebateSheet from './DebateSheet';
import { traitBonusText, traitBonusTotals } from '../../engine/traitEngine';
import { MAMERTINE_SUMMONS_ID } from '../../data/senateDebate';
import { dangerText, strainWarning } from '../../engine/strainEngine';
import { BALANCE } from '../../data/balance';
import { AWAY_BLOCK_TEXT, CASE_WORK_TITLE, SENATE_MIDDAY_HELD, ATTENDANCE_OPTIONS, DAY_BLOCKS, STUDY_GROUP_TEXT, STAFF_SEARCH_TITLE } from '../../data/dayBlocks';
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
    traitBonusTotals(s.family), s.seasonPlan, s.lastSeasonPlan, s.planNotices, s.summonses, s.senateMove, s.senateActed, s.caseWork, s.seasonIndex, s.year, s.denarii,
    DAY_BLOCKS.map(b => listBlockOptions(s, b.id)), strainForecast(s),
    LETTER_BLOCKS.map(id => s.seasonPlan[id] && findOption(s, id, s.seasonPlan[id]!)),
  ]));
  const state = useGameStore.getState();
  const [openBlock, setOpenBlock] = useState<BlockId | null>(null);
  /** Whether the open block is naming who could be read. */
  const [studying, setStudying] = useState(false);

  /** The block being filled on the guest sheet. */
  const [dining, setDining] = useState<BlockId | null>(null);
  const [inSenate, setInSenate] = useState(false);

  const { plan, cleared } = reconcilePlan(state, state.seasonPlan);
  const notices = { ...state.planNotices, ...cleared };
  const atHome = !!paterAtHome(state);
  const away = !!paterAway(state);
  const hasHabits = Object.values(state.lastSeasonPlan).some(Boolean);
  const intro = !atHome && !away ? 'You are held captive, and the days are not yours.'
    : hasHabits ? "Last season's habits are filled in. Change what matters."
    : away ? 'You are away from Rome. Choose how to spend each part of the day.'
    : 'Choose how to spend each part of the day.';

  const strain = strainForecast(state);
  const traitBonus = traitBonusText(traitBonusTotals(state.family));
  const warning = strain && strainWarning(strain);
  const emptyStrain = strainText(BALANCE.strain.emptyBlock);

  function choose(block: BlockId, option: DayOption | null) {
    state.setBlockChoice(block, option?.choice ?? null);
    setOpenBlock(null);
  }

  if (inSenate) return <DebateSheet onClose={() => setInSenate(false)} />;
  if (dining) return <DinnerSheet block={dining} byLetter={away} onClose={() => setDining(null)} />;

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
      {away && (
        <InfoTap termId="camp-day">
          <Text style={styles.sub}>Away from Rome</Text>
        </InfoTap>
      )}
      {!!traitBonus && (
        <InfoTap termId="trait">
          <Text style={styles.sub}>Your house's traits will bring {traitBonus}</Text>
        </InfoTap>
      )}
      {strain && (
        <>
          <InfoTap termId="strain">
            <Text style={[styles.strain, warning && styles.strainHigh]}>
              Strain {strain.before} → {strain.after} by season's end
            </Text>
          </InfoTap>
          {warning && (
            <Text style={styles.notice}>
              {warning === 'harm'
                ? 'Worn to the bone: your judgement suffers, and you may fall ill or die when this season ends.'
                : `You are growing weary. ${dangerText()}`}
            </Text>
          )}
        </>
      )}

      <ScrollView contentContainerStyle={styles.blocks}>
        {DAY_BLOCKS.map(home => {
          const block = away ? { ...home, ...AWAY_BLOCK_TEXT[home.id] } : home;
          const options = listBlockOptions(state, block.id);
          const studyable = options.filter(o => o.choice.option === 'study-ambition');
          const ordinary = options.filter(o => o.choice.option !== 'study-ambition');
          const choice = plan[block.id];
          const chosen = choice ? findOption(state, block.id, choice) : null;
          // At home the evening is chosen on its own sheet, guest by guest;
          // away, only a favour asked by letter is.
          const canInvite = (away ? LETTER_BLOCKS.includes(block.id) : block.id === 'evening')
            && guestList(state).length > 0;
          const evening = block.id === 'evening' && atHome;
          // A midday already used in the Senate cannot be spent again.
          const held = middayHeld(state, block.id) && !!choice && ATTENDANCE_OPTIONS.includes(choice.option);
          // A search for staff takes the block as soon as it is chosen.
          const canSearch = (atHome || away) && SEARCH_BLOCKS.includes(block.id) && !middayHeld(state, block.id);
          const canChoose = !held && (evening ? canInvite : options.length > 0 || canSearch);
          const tag = !chosen
            ? 'not set'
            : sameChoice(chosen.choice, state.lastSeasonPlan[block.id]) ? 'as last season' : 'changed';
          const called = summonsFor(state, block.id);
          const open = openBlock === block.id && !called?.forced;
          const calledTag = called?.def.kind === 'visitor' ? 'VISITOR' : 'SUMMONED';

          if (called?.forced) {
            const { title, reason, refusal } = called.def;
            const debate = called.def.id === MAMERTINE_SUMMONS_ID;
            // Once he has taken his turn he has been seen, and cannot stay away.
            const moved = debate && state.senateMove !== null;
            return (
              <View key={block.id} style={[styles.card, styles.cardForced]}>
                <View style={styles.cardHead}>
                  <Text style={styles.label}>{block.label}</Text>
                  <InfoTap termId="summons">
                    <Text style={[styles.label, styles.forcedTag]}>{calledTag}</Text>
                  </InfoTap>
                </View>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.reason}>{reason}</Text>
                <Text style={styles.detail}>Strain +{BALANCE.strain.summons}</Text>
                {notices[block.id] && <Text style={styles.notice}>{notices[block.id]}</Text>}
                {chosen && <Text style={styles.detail}>{chosen.title} returns next season.</Text>}
                {debate && (
                  <TouchableOpacity style={styles.change} onPress={() => setInSenate(true)}>
                    <Text style={styles.changeText}>{moved ? 'See the session' : 'Attend the session'}</Text>
                  </TouchableOpacity>
                )}
                {refusal && !moved && (
                  <>
                    <Text style={styles.detail}>Staying away costs: {refusalText(refusal)}</Text>
                    <TouchableOpacity style={styles.change} onPress={() => state.setSummonsDeclined(block.id, true)}>
                      <Text style={styles.changeText}>Stay away</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            );
          }

          const work = caseWorkOn(state, block.id);
          if (work) {
            return (
              <View key={block.id} style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={styles.label}>{block.label}</Text>
                  <InfoTap termId={work.search ? 'household-staff' : 'case-file'}>
                    <Text style={styles.label}>SPENT</Text>
                  </InfoTap>
                </View>
                <Text style={styles.title}>{work.search ? STAFF_SEARCH_TITLE : CASE_WORK_TITLE}</Text>
                <Text style={styles.detail}>{work.lead}</Text>
                {work.search && state.staffSearches.some(x => x.role === work.search) && (
                  <Text style={styles.detail}>The candidates wait in the Household, under Domus and Family.</Text>
                )}
                {called?.def.refusal && (
                  <Text style={styles.notice}>
                    You will stay away: {called.def.title}. {refusalText(called.def.refusal)}
                  </Text>
                )}
                {chosen && <Text style={styles.detail}>{chosen.title} returns next season.</Text>}
              </View>
            );
          }

          const optionRow = (option: DayOption) => (
            <TouchableOpacity
              key={`${option.choice.option}-${option.choice.targetId ?? ''}`}
              style={[styles.option, sameChoice(choice, option.choice) && styles.optionChosen]}
              onPress={() => choose(block.id, option)}
            >
              <OptionDetail option={option} />
            </TouchableOpacity>
          );

          return (
            <View key={block.id} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.label}>{block.label}</Text>
                <Text style={styles.label}>{tag}</Text>
              </View>

              {called?.def.refusal && (
                <>
                  <Text style={styles.notice}>
                    You will stay away: {called.def.title}. {refusalText(called.def.refusal)}
                  </Text>
                  <TouchableOpacity
                    style={styles.change}
                    onPress={() => { state.setSummonsDeclined(block.id, false); setOpenBlock(null); }}
                  >
                    <Text style={styles.changeText}>Answer it after all</Text>
                  </TouchableOpacity>
                </>
              )}

              {notices[block.id] && <Text style={styles.notice}>{notices[block.id]}</Text>}

              {!open && (chosen
                ? <OptionDetail option={chosen} />
                : <Text style={styles.empty}>{strain ? `${block.emptyText} ${emptyStrain}` : 'Nothing here is yours to choose.'}</Text>)}

              {open && ordinary.map(optionRow)}
              {open && studyable.length > 0 && (
                <>
                  <TouchableOpacity style={styles.option} onPress={() => setStudying(!studying)}>
                    <Text style={styles.title}>{STUDY_GROUP_TEXT.title}</Text>
                    <Text style={styles.detail}>{STUDY_GROUP_TEXT.detail}</Text>
                  </TouchableOpacity>
                  {studying && studyable.map(optionRow)}
                </>
              )}
              {open && canSearch && STAFF_ROLES.map(role => {
                const barrier = searchBarrier(state);
                return (
                  <TouchableOpacity
                    key={role.id}
                    style={styles.option}
                    disabled={barrier !== null}
                    accessibilityState={{ disabled: barrier !== null }}
                    onPress={() => { state.searchStaff(role.id, block.id); setOpenBlock(null); }}
                  >
                    <Text style={styles.title}>Search for a {roleNoun(role.id)}</Text>
                    <Text style={styles.detail}>
                      {barrier ?? `Costs ${BALANCE.staff.searchCost} ${MONEY.title} and this block · ${strainText(BALANCE.staff.searchStrain)}. Done at once.`}
                    </Text>
                    {state.staffSearches.some(x => x.role === role.id) && (
                      <Text style={styles.notice}>The candidates waiting now will leave.</Text>
                    )}
                  </TouchableOpacity>
                );
              })}
              {open && away && canInvite && (
                <TouchableOpacity style={styles.option} onPress={() => { setOpenBlock(null); setDining(block.id); }}>
                  <Text style={styles.title}>Ask a favour by letter</Text>
                  <Text style={styles.detail}>Choose who to write to, and what to ask.</Text>
                </TouchableOpacity>
              )}
              {open && (
                <TouchableOpacity style={styles.option} onPress={() => choose(block.id, null)}>
                  <Text style={styles.title}>Leave it empty</Text>
                  <Text style={styles.detail}>{emptyStrain}</Text>
                </TouchableOpacity>
              )}

              {held && <Text style={styles.detail}>{SENATE_MIDDAY_HELD}</Text>}

              {canChoose && (
                <TouchableOpacity
                  style={styles.change}
                  onPress={() => {
                    setStudying(false);
                    if (evening) setDining(block.id);
                    else setOpenBlock(open ? null : block.id);
                  }}
                >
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
  strain: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: COLORS.dust,
  },
  strainHigh: {
    color: COLORS.crimson,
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
  cardForced: {
    borderWidth: 3,
    borderColor: COLORS.crimson,
  },
  forcedTag: {
    color: COLORS.crimson,
  },
  reason: {
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
    color: PARCHMENT.body,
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

// DinnerSheet — the evening's guests: who to invite, and whether the night is
// for building a tie or asking a favour. Away from Rome it asks the favour by
// letter instead, in either letter block.

import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../../state/gameStore';
import { findOption } from '../../engine/dayEngine';
import { dinnerCost, favourOptions, guestList } from '../../engine/dinnerEngine';
import { BALANCE } from '../../data/balance';
import { MONEY } from '../../data/terms';
import type { BlockChoice, BlockId } from '../../models/day';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { PARCHMENT } from './ScrollModal';
import InfoTap from './InfoTap';

type Purpose = 'dinner-tie' | 'dinner-favour' | 'letter-favour';

/** Rendered inside SeasonPlanModal, which re-renders it when what it reads changes. */
interface Props {
  onClose: () => void;
  byLetter?: boolean;
  /** The block being filled; a dinner is always the evening's. */
  block?: BlockId;
}

export default function DinnerSheet({ onClose, byLetter = false, block = 'evening' }: Props) {
  const state = useGameStore.getState();
  const current = state.seasonPlan[block];
  const [purpose, setPurpose] = useState<Purpose>(
    byLetter ? 'letter-favour' : current?.option === 'dinner-favour' ? 'dinner-favour' : 'dinner-tie',
  );
  const [invited, setInvited] = useState<string[]>(current?.guestIds ?? []);
  const [favourId, setFavourId] = useState(current?.favourId);

  const asking = purpose !== 'dinner-tie';
  const max = asking ? 1 : BALANCE.day.dinner.maxGuests;
  const guests = invited.slice(0, max);
  const favours = asking && guests[0] ? favourOptions(state, guests[0], byLetter) : [];
  const choice: BlockChoice = asking
    ? { option: purpose, guestIds: guests, favourId }
    : { option: purpose, guestIds: guests };
  const option = guests.length ? findOption(state, block, choice) : null;
  const cost = byLetter ? 0 : dinnerCost(guests.length);

  function toggle(id: string) {
    if (guests.includes(id)) setInvited(guests.filter(g => g !== id));
    else if (max === 1) setInvited([id]);
    else if (guests.length < max) setInvited([...guests, id]);
  }

  function set(next: BlockChoice | null) {
    state.setBlockChoice(block, next);
    onClose();
  }

  return (
    <SafeAreaView style={styles.screen}>
      <TouchableOpacity onPress={onClose} style={styles.back}>
        <Text style={styles.backText}>‹ The season</Text>
      </TouchableOpacity>
      <InfoTap termId={byLetter ? 'camp-day' : 'dinner'}>
        <Text style={styles.heading}>{byLetter ? 'A letter to Rome' : 'Dinner'}</Text>
      </InfoTap>

      {!byLetter && <View style={styles.purposes}>
        {([['dinner-tie', 'Build a tie'], ['dinner-favour', 'Ask a favour']] as const).map(([id, label]) => (
          <TouchableOpacity
            key={id}
            accessibilityState={{ selected: purpose === id }}
            style={[styles.purpose, purpose === id && styles.purposeOn]}
            onPress={() => setPurpose(id)}
          >
            <Text style={[styles.purposeText, purpose === id && styles.purposeTextOn]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>}
      <Text style={styles.sub}>
        {byLetter ? 'Choose one man and name what you want of him.'
          : `${asking ? 'Invite one man and name what you want of him.' : `Tap up to ${max} guests for your couches.`} ${BALANCE.day.dinner.assesPerGuest} ${MONEY.many} a guest.`}
      </Text>

      <ScrollView contentContainerStyle={styles.list}>
        {guestList(state).map(guest => {
          const on = guests.includes(guest.id);
          return (
            <View key={guest.id} style={styles.entry}>
              <TouchableOpacity
                accessibilityState={{ selected: on }}
                style={[styles.card, on && styles.cardOn]}
                onPress={() => toggle(guest.id)}
              >
                <View style={styles.cardHead}>
                  <Text style={styles.name}>{guest.name}</Text>
                  <Text style={styles.detail}>{on ? (byLetter ? '✓ chosen' : '✓ invited') : byLetter ? 'write' : 'invite'}</Text>
                </View>
                <Text style={styles.detail}>{guest.title} · {guest.standing}</Text>
                <Text style={styles.ambition}>{guest.ambition ?? 'What he wants is not known.'}</Text>
                {guest.owed && <Text style={styles.detail}>{guest.owed}</Text>}
              </TouchableOpacity>

              {on && favours.map(favour => (
                <TouchableOpacity
                  key={favour.id}
                  disabled={!!favour.locked}
                  accessibilityState={{ selected: favourId === favour.id, disabled: !!favour.locked }}
                  style={[styles.favour, favourId === favour.id && !favour.locked && styles.cardOn]}
                  onPress={() => setFavourId(favour.id)}
                >
                  <View style={styles.cardHead}>
                    <Text style={styles.name}>{favour.label}</Text>
                    {!favour.locked && <Text style={styles.name}>{favour.odds}%</Text>}
                  </View>
                  <Text style={styles.detail}>{favour.locked ?? favour.gains}</Text>
                  {!favour.locked && favour.factors.map(f => (
                    <Text key={f.label} style={styles.detail}>
                      {f.label} {f.bonus >= 0 ? '+' : '−'}{Math.abs(f.bonus)}
                    </Text>
                  ))}
                </TouchableOpacity>
              ))}
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.summary}>
        {option ? (
          <>
            <Text style={styles.detail}>Gains: {option.gains}</Text>
            <Text style={styles.detail}>Costs: {option.costs}</Text>
            <Text style={styles.detail}>Risks: {option.risks}</Text>
          </>
        ) : (
          <Text style={styles.detail}>
            {cost > state.denarii ? `You do not have ${cost} ${MONEY.many}.`
              : !guests.length ? (byLetter ? 'Choose who to write to.' : 'Choose a guest.')
              : byLetter && favourId ? 'That cannot be sent. You may already be writing to him at midday.'
              : 'Choose a favour.'}
          </Text>
        )}
      </View>

      <TouchableOpacity
        disabled={!option}
        style={[styles.confirm, !option && styles.confirmOff]}
        onPress={() => set(choice)}
      >
        <Text style={styles.confirmText}>{byLetter ? 'SEND THE LETTER' : 'SET THE EVENING'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.back} onPress={() => set(null)}>
        <Text style={styles.backText}>Leave the {block} empty</Text>
      </TouchableOpacity>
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
  purposes: { flexDirection: 'row', gap: SPACING.sm },
  purpose: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.sm,
  },
  purposeOn: { backgroundColor: COLORS.gold },
  purposeText: { fontFamily: FONTS.display, fontSize: 13, color: COLORS.gold },
  purposeTextOn: { color: COLORS.bg },
  list: { gap: SPACING.sm, paddingBottom: SPACING.sm },
  entry: { gap: SPACING.xs },
  card: {
    backgroundColor: PARCHMENT.pill,
    borderWidth: 2,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    gap: SPACING.xs,
  },
  cardOn: { borderWidth: 3, borderColor: COLORS.crimson },
  favour: {
    marginLeft: SPACING.md,
    minHeight: 44,
    backgroundColor: PARCHMENT.pill,
    borderWidth: 1,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm },
  name: { fontFamily: FONTS.display, fontSize: 14, color: PARCHMENT.heading },
  detail: { fontFamily: FONTS.ui, fontSize: 12, color: PARCHMENT.body },
  ambition: { fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, color: PARCHMENT.body },
  summary: {
    backgroundColor: PARCHMENT.pill,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
  },
  confirm: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.crimson,
    borderWidth: 2,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.sm,
  },
  confirmOff: { opacity: 0.5 },
  confirmText: { fontFamily: FONTS.display, fontSize: 15, color: COLORS.parchmentText },
});

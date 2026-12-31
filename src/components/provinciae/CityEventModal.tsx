// ─── City Event Modal (July 2026 fixes, Chunk D) ─────────────────────────────
// Presents state.activeCityEvent — a governor or ambassador situational card
// (a package with that trigger), fired either by cityEngine's passive
// per-season roll (rollCityEventTick) or by the Ambassador's "Arrange Cultural
// Exchange" action's guaranteed fire. Its own modal rather than EventModal:
// the effects act on a city, with their own resolver.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { getEventPackage } from '../../engine/eventEngine';
import { viewCard } from '../../engine/cardRunner';
import { fillEventText } from '../../utils/eventText';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import ScrollModal, { PARCHMENT } from '../shared/ScrollModal';

export default function CityEventModal() {
  const activeCityEvent = useGameStore(s => s.activeCityEvent);
  const cities = useGameStore(s => s.cities);
  // What a card's locks read: subscribed so the card redraws when they change.
  useGameStore(s => s.fides);
  useGameStore(s => s.denarii);
  useGameStore(s => s.imperium);
  const gensName = useGameStore(s => s.gensName);
  const gensSurname = useGameStore(s => s.gensSurname);
  const gensPlural = useGameStore(s => s.gensPlural);
  const resolveCityEventChoice = useGameStore(s => s.resolveCityEventChoice);
  const dismissCityEvent = useGameStore(s => s.dismissCityEvent);

  if (!activeCityEvent) return null;

  const pkg = getEventPackage(activeCityEvent.defId);
  const city = cities.find(c => c.id === activeCityEvent.cityId);
  const view = pkg && viewCard(pkg, undefined, useGameStore.getState());
  if (!pkg || !city || !view) return null;

  const roleLabel = pkg.trigger === 'governor' ? "GOVERNOR'S DESK" : "AMBASSADOR'S DESK";
  const filled = (text: string) => fillEventText(text, { gensName, gensSurname, gensPlural });

  return (
    <ScrollModal
      visible={!!activeCityEvent}
      onClose={dismissCityEvent}
      title={roleLabel}
      subtitle={city.id}
      animationType="fade"
    >
      <View style={styles.card}>
        <Text style={styles.title}>{filled(view.card.title)}</Text>
        <Text style={styles.body}>{filled(view.card.body)}</Text>

        <View style={styles.choicesContainer}>
          {view.choices.map(choice => {
            const check = view.card.choices.find(c => c.id === choice.id)!.check;
            return (
              <TouchableOpacity
                key={choice.id}
                style={[styles.choiceBtn, !!choice.locked && styles.choiceBtnDisabled]}
                onPress={() => resolveCityEventChoice(choice.id)}
                disabled={!!choice.locked}
                activeOpacity={0.75}
              >
                <Text style={styles.choiceLabel}>{filled(choice.label)}</Text>
                {!!choice.detail && <Text style={styles.detail}>{filled(choice.detail)}</Text>}
                {check && 'atLeast' in check && (
                  <Text style={styles.hint}>{check.skill} ≥ {check.atLeast}</Text>
                )}
                {!!choice.locked && <Text style={styles.hint}>{choice.locked}</Text>}
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity style={styles.dismissBtn} onPress={dismissCityEvent} activeOpacity={0.75}>
          <Text style={styles.dismissTxt}>Dismiss</Text>
        </TouchableOpacity>
      </View>
    </ScrollModal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.panelSurface,
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  title: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: SPACING.sm,
  },
  body: {
    color: COLORS.marble,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: SPACING.md,
  },
  choicesContainer: {
    gap: SPACING.sm,
  },
  choiceBtn: {
    backgroundColor: COLORS.panelElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  choiceBtnDisabled: {
    opacity: 0.4,
  },
  choiceLabel: {
    color: COLORS.marble,
    fontFamily: FONTS.display,
    fontSize: 14,
    fontWeight: '600',
  },
  detail: {
    color: COLORS.dust,
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 2,
  },
  hint: {
    color: COLORS.dust,
    fontFamily: FONTS.ui,
    fontSize: 10,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dismissBtn: {
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    alignItems: 'center',
  },
  dismissTxt: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.ui,
    fontSize: 12,
    letterSpacing: 1,
  },
});

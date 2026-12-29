// EndSeasonButton — the foot of the season plan. Warns of critical matters,
// then ends the season.

import React, { useState } from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { getCriticalItems } from '../../engine/agendaEngine';
import type { AgendaItem } from '../../models/agenda';
import ScrollModal, { PARCHMENT } from './ScrollModal';

interface Props {
  /** Called before the season ends or the agenda opens, to close the plan. */
  onLeave: () => void;
}

export default function EndSeasonButton({ onLeave }: Props) {
  const endSeason = useGameStore(s => s.endSeason);
  const showAgenda = useGameStore(s => s.showAgenda);

  const [warningVisible, setWarningVisible] = useState(false);
  const [criticalItems, setCriticalItems]   = useState<AgendaItem[]>([]);

  function finish() {
    setWarningVisible(false);
    onLeave();
    endSeason();
  }

  function handlePress() {
    // Check for critical items before processing the season
    const criticals = getCriticalItems(useGameStore.getState());
    if (criticals.length > 0) {
      setCriticalItems(criticals);
      setWarningVisible(true);
    } else {
      finish();
    }
  }

  function handleAttend() {
    setWarningVisible(false);
    onLeave();
    showAgenda();
  }

  // Items shown in the warning: up to 3, then "…and more"
  const shownItems  = criticalItems.slice(0, 3);
  const hiddenCount = criticalItems.length - 3;

  return (
    <View>
      <TouchableOpacity style={styles.button} onPress={handlePress} activeOpacity={0.75}>
        <Text style={styles.label}>END THE SEASON</Text>
      </TouchableOpacity>

      {/* ── Philon's warning dialog ───────────────────────────────────────── */}
      <ScrollModal
        visible={warningVisible}
        onClose={() => setWarningVisible(false)}
        title="PHILON CLEARS HIS THROAT"
        animationType="fade"
      >
        <Text style={warnStyles.intro}>
          "Domine, before the season closes —"
        </Text>

        {shownItems.map(item => (
          <Text key={item.id} style={warnStyles.item}>
            · {item.title}
          </Text>
        ))}

        {hiddenCount > 0 && (
          <Text style={warnStyles.more}>
            …and {hiddenCount} more {hiddenCount === 1 ? 'matter' : 'matters'}.
          </Text>
        )}

        {/* Action buttons */}
        <View style={warnStyles.buttonRow}>
          <TouchableOpacity
            style={[warnStyles.btn, warnStyles.btnAttend]}
            onPress={handleAttend}
            activeOpacity={0.75}
          >
            <Text style={warnStyles.btnAttendText}>Let me attend to it</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[warnStyles.btn, warnStyles.btnEnd]}
            onPress={finish}
            activeOpacity={0.75}
          >
            <Text style={warnStyles.btnEndText}>End the season anyway</Text>
          </TouchableOpacity>
        </View>
      </ScrollModal>
    </View>
  );
}

// ─── Main button styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.crimson,
    borderWidth: 2,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.sm,
    paddingVertical: SPACING.sm,
  },
  label: {
    fontFamily: FONTS.display,
    fontSize: 15,
    color: COLORS.marble,
    letterSpacing: 2,
  },
});

// ─── Philon warning dialog styles (on-parchment) ─────────────────────────────

const warnStyles = StyleSheet.create({
  intro: {
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 14,
    color: PARCHMENT.body,
    lineHeight: 21,
    marginBottom: 12,
    textAlign: 'center',
  },
  item: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: PARCHMENT.body,
    lineHeight: 20,
    marginBottom: 4,
    paddingLeft: 8,
  },
  more: {
    fontFamily: FONTS.ui,
    fontSize: 11,
    color: PARCHMENT.muted,
    marginTop: 4,
    marginBottom: 8,
    paddingLeft: 8,
  },
  buttonRow: {
    marginTop: 16,
    gap: 8,
  },
  btn: {
    borderRadius: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  // Primary: "Let me attend to it" — prominent, acts on the warning
  btnAttend: {
    backgroundColor: PARCHMENT.pillActive,
    borderColor: PARCHMENT.border,
  },
  btnAttendText: {
    fontFamily: FONTS.display,
    fontSize: 13,
    color: PARCHMENT.heading,
  },
  // Secondary: dismiss and proceed
  btnEnd: {
    backgroundColor: 'transparent',
    borderColor: PARCHMENT.border,
  },
  btnEndText: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: PARCHMENT.muted,
    letterSpacing: 0.5,
  },
});

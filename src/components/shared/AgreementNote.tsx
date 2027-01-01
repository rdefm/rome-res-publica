// Under something a relative can be asked to do: the chance they agree and why,
// before asking, and their reply if they said no.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { Agreement } from '../../models/request';
import { oddsText } from './oddsText';
import InfoTap from './InfoTap';
import { COLORS, FONTS, SPACING } from '../../utils/theme';

export default function AgreementNote({ agreement, reply, dark }: {
  agreement?: Agreement | null;
  reply?: string | null;
  /** On a dark panel rather than parchment. */
  dark?: boolean;
}) {
  if (!agreement && !reply) return null;
  return (
    <View style={styles.note}>
      {agreement && (
        <>
          <View style={styles.row}>
            <InfoTap termId="agreement"><Text style={[styles.text, dark && styles.darkText]}>Chance they agree</Text></InfoTap>
            <Text style={[styles.chance, dark && styles.darkText]}>{agreement.chance}%</Text>
          </View>
          <Text style={[styles.why, dark && styles.darkWhy]}>{oddsText(agreement.base, agreement.factors, agreement.baseLabel)}</Text>
        </>
      )}
      {!!reply && <Text style={[styles.reply, dark && styles.darkReply]} accessibilityLiveRegion="polite">{reply}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: SPACING.sm, paddingBottom: SPACING.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
  text: { color: COLORS.parchmentText, fontFamily: FONTS.ui, fontSize: 13 },
  chance: { color: COLORS.parchmentText, fontFamily: FONTS.ui, fontSize: 15, fontWeight: '700' },
  why: { color: COLORS.parchmentDark, fontFamily: FONTS.ui, fontSize: 13, lineHeight: 18 },
  reply: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 13, fontWeight: '700', marginTop: SPACING.xs },
  darkText: { color: COLORS.marble },
  darkWhy: { color: COLORS.dust },
  darkReply: { color: COLORS.gold },
});

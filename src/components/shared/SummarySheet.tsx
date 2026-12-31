// The sheet a summary row opens: a parchment panel from the foot of the screen
// holding the full panel for that row.

import React from 'react';
import { View, Text, Modal, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PARCHMENT } from './ScrollModal';
import { COLORS, FONTS, SPACING, RADIUS, withAlpha } from '../../utils/theme';

export default function SummarySheet({ title, dark, onClose, children }: {
  title: string;
  /** For panels drawn for a dark ground. */
  dark?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.scrim} activeOpacity={1} onPress={onClose} />
      <View style={[styles.sheet, dark && styles.dark, { paddingBottom: insets.bottom + SPACING.sm }]}>
        <Text style={[styles.title, dark && styles.darkTitle]}>{title}</Text>
        <ScrollView style={styles.scroll}>{children}</ScrollView>
        <TouchableOpacity style={styles.close} onPress={onClose}>
          <Text style={styles.closeText}>Close</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: withAlpha(COLORS.bg, 0.7) },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '78%',
    padding: SPACING.md,
    backgroundColor: COLORS.parchment,
    borderTopWidth: 3,
    borderColor: COLORS.border,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
  },
  dark: { backgroundColor: COLORS.bg },
  darkTitle: { color: COLORS.gold },
  title: { color: PARCHMENT.heading, fontFamily: FONTS.display, fontSize: 18, marginBottom: SPACING.sm },
  scroll: { flexGrow: 0, flexShrink: 1 },
  close: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.md,
    backgroundColor: PARCHMENT.pill,
  },
  closeText: { color: PARCHMENT.heading, fontFamily: FONTS.ui, fontSize: 13, fontWeight: '700' },
});

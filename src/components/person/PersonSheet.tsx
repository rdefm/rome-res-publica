// The sheet a person opens in: parchment from the foot of the screen, tall
// enough that the essentials need no scrolling.

import React from 'react';
import { Modal, ScrollView, TouchableOpacity, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SPACING, RADIUS, withAlpha } from '../../utils/theme';

export default function PersonSheet({ onClose, children }: {
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.scrim} activeOpacity={1} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: insets.bottom + SPACING.lg }}>
          {children}
        </ScrollView>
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
    maxHeight: '92%',
    backgroundColor: COLORS.parchment,
    borderTopWidth: 3,
    borderColor: COLORS.goldBorder,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
  },
});

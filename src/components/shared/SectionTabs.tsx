import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import type { TabSection } from '../../models/agenda';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

export interface SectionDef<K extends TabSection> {
  key: K;
  label: string;
}

/** The open section of a tab. A deep link for one of `sections` switches to it
 *  and is cleared; a link for another tab's section is left alone. */
export function useSection<K extends TabSection>(sections: SectionDef<K>[]) {
  const [active, setActive] = useState<K>(sections[0].key);
  const sectionRequest = useGameStore(s => s.sectionRequest);
  const requestSection = useGameStore(s => s.requestSection);

  useEffect(() => {
    const match = sections.find(s => s.key === sectionRequest);
    if (!match) return;
    setActive(match.key);
    requestSection(null);
  }, [sectionRequest]);

  return [active, setActive] as const;
}

export default function SectionTabs<K extends TabSection>({
  sections,
  active,
  onChange,
  hot,
}: {
  sections: SectionDef<K>[];
  active: K;
  onChange: (key: K) => void;
  /** Sections that need the player: each gets a gold dot. */
  hot?: Partial<Record<K, boolean>>;
}) {
  return (
    <View style={styles.bar}>
      {sections.map(({ key, label }) => {
        const isActive = active === key;
        return (
          <TouchableOpacity
            key={key}
            style={[styles.tab, isActive && styles.tabActive]}
            onPress={() => onChange(key)}
            activeOpacity={0.75}
          >
            <Text style={[styles.label, isActive && styles.labelActive]}>{label}</Text>
            {hot?.[key] && <View style={styles.dot} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  tab: {
    flex: 1,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panelSurface,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.gold },
  tabActive: {
    backgroundColor: COLORS.panelElevated,
    borderColor: COLORS.gold,
  },
  label: {
    fontFamily: FONTS.ui,
    fontSize: 11,
    letterSpacing: 1.5,
    color: COLORS.dust,
  },
  labelActive: {
    color: COLORS.gold,
  },
});

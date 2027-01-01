import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGameStore } from '../../state/gameStore';
import { calcHouseholdIncome } from '../../engine/resourceEngine';
import SettingsModal from './SettingsModal';
import InfoTap from './InfoTap';
import SeasonPlanModal from './SeasonPlanModal';
import ForecastSheet from './ForecastSheet';
import { MONEY } from '../../data/terms';
import { COLORS, FONTS, SPACING, RESOURCE_BAR_HEIGHT } from '../../utils/theme';

// Fides icon: reusing icon-gratia.png (clasped hands) until a dedicated
// icon-fides.png asset is provided.
const RESOURCE_ICONS = {
  fides:   require('../../assets/images/icon-gratia.png'),
  denarii: require('../../assets/images/icon-denarii.png'),
};

const RESOURCE_TINTS = {
  fides:   COLORS.fidesColor,
  denarii: COLORS.denariiColor,
};

function ResourceItem({ value, projectedIncome, tintColor, icon }: {
  value: number;
  projectedIncome: number;
  tintColor: string;
  icon: ReturnType<typeof require>;
}) {
  // Chunk J of cursustabuifixesplan.md — sign-based coloring (laurel/crimson
  // are this codebase's existing win/loss precedent tokens, e.g.
  // CursusScreen.tsx's ep.rankBadgeWin/ep.rankBadgeLose); zero stays neutral
  // since it's neither a gain nor a loss.
  const projectedColor = projectedIncome > 0 ? COLORS.laurel
    : projectedIncome < 0 ? COLORS.crimson
    : COLORS.dust;

  return (
    <View style={styles.resourceItem}>
      <Image source={icon} style={[styles.resourceIcon, { tintColor }]} />
      <Text style={[styles.resourceValue, { color: tintColor }]}>{value}</Text>
      <Text style={[styles.resourceProjected, { color: projectedColor }]}>
        {projectedIncome >= 0 ? '+' : ''}{projectedIncome}
      </Text>
    </View>
  );
}

export default function ResourceBar() {
  const fides = useGameStore(s => s.fides);
  const denarii = useGameStore(s => s.denarii);
  const year = useGameStore(s => s.year);
  const seasonIndex = useGameStore(s => s.seasonIndex);
  const seasonOverlayVisible = useGameStore(s => s.seasonOverlayVisible);
  const fidesIncome = useGameStore(s => calcHouseholdIncome(s).fides);
  const denariiNet = useGameStore(s => {
    const income = calcHouseholdIncome(s);
    return income.denarii - income.wages;
  });
  const [forecastOpen, setForecastOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [planOpen, setPlanOpen] = useState(false);

  return (
    <>
      <View style={[styles.bar, { paddingTop: insets.top }]}>

        {/* Left — gear */}
        <TouchableOpacity
          onPress={() => setSettingsOpen(true)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.gearBtn}
        >
          <Text style={styles.gearIcon}>⚙️</Text>
        </TouchableOpacity>

        {/* Centre — resources */}
        <View style={styles.resources}>
          <InfoTap termId="fides">
            <ResourceItem
              value={fides}
              projectedIncome={fidesIncome}
              icon={RESOURCE_ICONS.fides}
              tintColor={RESOURCE_TINTS.fides}
            />
          </InfoTap>
          <TouchableOpacity
            onPress={() => setForecastOpen(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={`${MONEY.title} ${denarii}. Show what makes up next season`}
          >
            <ResourceItem
              value={denarii}
              projectedIncome={denariiNet}
              icon={RESOURCE_ICONS.denarii}
              tintColor={RESOURCE_TINTS.denarii}
            />
          </TouchableOpacity>
        </View>

        {/* Right — single unified box: date on left, divider, the main button on right */}
        <TouchableOpacity
          style={[styles.endBox, seasonOverlayVisible && styles.endBoxDisabled]}
          onPress={() => setPlanOpen(true)}
          disabled={seasonOverlayVisible}
          activeOpacity={0.75}
        >
          {/* Date column */}
          <View style={styles.dateCol}>
            <Text style={styles.yearText}>{Math.abs(year)} BC</Text>
            <Text style={styles.seasonText}>{SEASON_NAMES[seasonIndex].toUpperCase()}</Text>
          </View>

          {/* Vertical divider */}
          <View style={styles.divider} />

          {/* The main button: opens the plan, which ends the season */}
          <Text style={styles.endText}>PLAN{'\n'}SEASON</Text>
        </TouchableOpacity>

      </View>

      <SettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <SeasonPlanModal visible={planOpen} onClose={() => setPlanOpen(false)} />

      {forecastOpen && <ForecastSheet onClose={() => setForecastOpen(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: 'rgba(15, 10, 8, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xs,
    minHeight: RESOURCE_BAR_HEIGHT,
  },
  gearBtn: {
    marginRight: SPACING.sm,
  },
  gearIcon: {
    fontSize: 18,
  },
  resources: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  resourceItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  resourceIcon: {
    width: 20,
    height: 20,
    marginBottom: 1,
  },
  resourceValue: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    fontWeight: 'bold',
  },
  resourceProjected: {
    fontFamily: FONTS.ui,
    fontSize: 11,
  },

  // Single unified rectangle — date | divider | PLAN SEASON
  endBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3a2a0e',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 8,
  },
  endBoxDisabled: {
    opacity: 0.4,
  },
  dateCol: {
    alignItems: 'center',
  },
  yearText: {
    fontFamily: FONTS.display,
    fontSize: 11,
    color: COLORS.gold,
    letterSpacing: 0.5,
  },
  seasonText: {
    fontFamily: FONTS.display,
    fontSize: 9,
    color: COLORS.marble,
    letterSpacing: 1,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.gold,
    opacity: 0.4,
  },
  endText: {
    fontFamily: FONTS.display,
    fontSize: 10,
    color: COLORS.marble,
    letterSpacing: 2,
    textAlign: 'center',
    lineHeight: 14,
  },
});

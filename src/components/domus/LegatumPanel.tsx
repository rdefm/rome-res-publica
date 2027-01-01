import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { LEGACY_DEFINITIONS } from '../../data/legacyDefinitions';
import { getNextMilestone } from '../../engine/legacyEngine';
import { getTrait } from '../../engine/traitEngine';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { PARCHMENT } from '../shared/ScrollModal';
import InfoTap from '../shared/InfoTap';
import { MONEY } from '../../data/terms';

// ─── Bonus description helper ─────────────────────────────────────────────────

function bonusLines(bonus: {
  flatBonus?: Record<string, number>;
  resourceMultiplier?: Record<string, number>;
  unlocksTrait?: string;
  unlocksAsset?: string;
}): string[] {
  const lines: string[] = [];
  const keyLabel: Record<string, string> = {
    gold: MONEY.title, lifetimeDignitas: 'Dignitas (Legacy)', fides: 'Fides', imperium: 'Imperium',
  };
  if (bonus.flatBonus) {
    for (const [k, v] of Object.entries(bonus.flatBonus)) {
      lines.push(`+${v} ${keyLabel[k] ?? k}/season (permanent)`);
    }
  }
  if (bonus.resourceMultiplier) {
    for (const [k, v] of Object.entries(bonus.resourceMultiplier)) {
      lines.push(`×${v} ${keyLabel[k] ?? k} income (permanent)`);
    }
  }
  if (bonus.unlocksTrait) lines.push(`The paterfamilias gains the trait ${getTrait(bonus.unlocksTrait)?.name ?? bonus.unlocksTrait}`);
  if (bonus.unlocksAsset) lines.push(`Unlocks asset: ${bonus.unlocksAsset}`);
  return lines;
}

// ─── Full detail ──────────────────────────────────────────────────────────────

export default function LegatumDetail() {
  const legacyObjectives = useGameStore(s => s.legacyObjectives);

  return (
    <>
      <InfoTap termId="legatum">
        <Text style={modal.sub}>Permanent achievements that persist across generations.</Text>
      </InfoTap>
          {LEGACY_DEFINITIONS.map(def => {
            const obj = legacyObjectives.find(o => o.definitionId === def.id);
            if (!obj) return null;
            const next = getNextMilestone(obj);
            const maxThreshold = def.milestones[def.milestones.length - 1].threshold;
            const pct = Math.min(1, obj.currentValue / maxThreshold);

            return (
              <View key={def.id} style={modal.objectiveBlock}>
                <Text style={modal.objTitle}>{def.title}</Text>
                <Text style={modal.objDesc}>{def.description}</Text>

                {/* Progress bar with milestone markers */}
                <View style={modal.trackWrap}>
                  <View style={modal.track}>
                    <View style={[modal.trackFill, { width: `${pct * 100}%` }]} />
                    {def.milestones.map(ms => {
                      const markerPct = ms.threshold / maxThreshold;
                      const reached = obj.milestonesReached.includes(ms.threshold);
                      return (
                        <View
                          key={ms.threshold}
                          style={[
                            modal.marker,
                            { left: `${markerPct * 100}%` },
                            reached && modal.markerReached,
                          ]}
                        />
                      );
                    })}
                  </View>
                  <View style={modal.trackLabels}>
                    <Text style={modal.trackValue}>{obj.currentValue.toLocaleString()}</Text>
                    <Text style={modal.trackUnit}>{def.trackingUnit}</Text>
                  </View>
                </View>

                {/* Milestones */}
                {def.milestones.map(ms => {
                  const reached = obj.milestonesReached.includes(ms.threshold);
                  const lines = bonusLines(ms.permanentBonus);
                  return (
                    <View
                      key={ms.threshold}
                      style={[modal.milestone, reached && modal.milestoneReached]}
                    >
                      <View style={modal.msRow}>
                        <Text style={modal.msDot}>{reached ? '✓' : '○'}</Text>
                        <Text style={[modal.msLabel, reached && modal.msLabelReached]}>
                          {ms.label}
                        </Text>
                        <Text style={modal.msThreshold}>
                          at {ms.threshold.toLocaleString()}
                        </Text>
                      </View>
                      {lines.map((l, i) => (
                        <Text key={i} style={[modal.msBonus, reached && modal.msBonusReached]}>
                          {reached ? '✦ ' : '◇ '}{l}
                        </Text>
                      ))}
                    </View>
                  );
                })}

                {/* Next milestone hint */}
                {next && (
                  <Text style={modal.nextHint}>
                    Next: "{next.label}" in {(next.threshold - obj.currentValue).toLocaleString()} more {def.trackingUnit.toLowerCase()}
                  </Text>
                )}
                {!next && (
                  <Text style={[modal.nextHint, { color: COLORS.gold }]}>
                    All milestones reached.
                  </Text>
                )}
              </View>
            );
          })}
    </>
  );
}

const modal = StyleSheet.create({
  sub: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
    marginBottom: SPACING.md,
  },
  objectiveBlock: {
    marginBottom: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: SPACING.md,
  },
  objTitle: {
    color: PARCHMENT.heading,
    fontFamily: FONTS.display,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  objDesc: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 11,
    marginBottom: SPACING.sm,
  },
  trackWrap: {
    marginBottom: SPACING.sm,
  },
  track: {
    height: 8,
    backgroundColor: COLORS.bg,
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: PARCHMENT.border,
    position: 'relative',
    marginBottom: 4,
  },
  trackFill: {
    height: '100%',
    backgroundColor: COLORS.gold,
    borderRadius: 4,
  },
  marker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: COLORS.border,
    marginLeft: -1,
  },
  markerReached: {
    backgroundColor: COLORS.laurel,
  },
  trackLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  trackValue: {
    color: PARCHMENT.gold,
    fontFamily: FONTS.ui,
    fontSize: 10,
    fontWeight: '700',
  },
  trackUnit: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.ui,
    fontSize: 10,
  },
  milestone: {
    paddingVertical: 4,
    paddingLeft: SPACING.sm,
    opacity: 0.5,
  },
  milestoneReached: {
    opacity: 1,
  },
  msRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  msDot: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.ui,
    fontSize: 11,
  },
  msLabel: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.display,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  msLabelReached: {
    color: PARCHMENT.heading,
  },
  msThreshold: {
    color: PARCHMENT.gold,
    fontFamily: FONTS.ui,
    fontSize: 10,
  },
  msBonus: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.ui,
    fontSize: 11,
    marginLeft: SPACING.md,
    marginTop: 1,
  },
  msBonusReached: {
    color: COLORS.laurel,
  },
  nextHint: {
    color: PARCHMENT.muted,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 11,
    marginTop: SPACING.xs,
  },
});

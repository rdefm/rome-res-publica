// One card of an event package: art, text, and choices with their odds, what
// moves them, and why a locked one is locked. Rules live in engine/cardRunner.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { viewCard } from '../../engine/cardRunner';
import { caseStateOf } from '../../engine/caseState';
import type { CardView, ChoiceView, MeterView } from '../../engine/cardRunner';
import type { EventPackage } from '../../models/eventPackage';
import type { EventInstance } from '../../models/event';
import { EVENT_IMAGES } from '../../data/eventImages';
import { DAY_BLOCKS } from '../../data/dayBlocks';
import { GLOSSARY_TERMS } from '../../data/glossaryTerms';
import { fillEventText } from '../../utils/eventText';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import InfoTap from './InfoTap';

interface PackageCardProps {
  pkg: EventPackage;
  instance: EventInstance;
  onChoiceMade: (choiceId: string) => void;
}

export default function PackageCard({ pkg, instance, onChoiceMade }: PackageCardProps) {
  // A condition can read almost any field, so subscribe to the view itself:
  // this re-renders only when something on the card changes.
  const viewJson = useGameStore(s => JSON.stringify(
    viewCard(pkg, instance.cardId, s, instance.cast, caseStateOf(pkg, instance, s.rngSeed)),
  ));
  const gensName = useGameStore(s => s.gensName);
  const gensSurname = useGameStore(s => s.gensSurname);
  const gensPlural = useGameStore(s => s.gensPlural);

  const view: CardView | null = JSON.parse(viewJson);
  if (!view) return null;

  const text = (s: string) => fillEventText(s, {
    clientName: instance.clientName,
    clientType: instance.clientType,
    gensName, gensSurname, gensPlural,
  });

  // An event opened by a block of the day says which.
  const dayCondition = pkg.conditions.find(c => c.type === 'dayChoice');
  const block = DAY_BLOCKS.find(b => dayCondition?.type === 'dayChoice' && b.id === dayCondition.block);
  const isFirstCard = (instance.cardId ?? pkg.start) === pkg.start;

  return (
    <View style={styles.card}>
      {block && isFirstCard && <Text style={styles.block}>{block.label}</Text>}
      <Image source={EVENT_IMAGES[view.card.image]} style={styles.art} />
      <Text style={styles.title}>{text(view.card.title)}</Text>
      <Text style={styles.body}>{text(view.card.body)}</Text>
      {view.meter && (
        <View>
          {view.meter.term ? (
            <InfoTap termId={view.meter.term}><MeterText meter={view.meter} /></InfoTap>
          ) : <MeterText meter={view.meter} />}
          <View style={styles.meterTrack}>
            <View style={[styles.meterFill, { width: `${(view.meter.value / view.meter.max) * 100}%` }]} />
          </View>
        </View>
      )}
      {view.card.term && (
        <InfoTap termId={view.card.term}>
          <Text style={styles.termLink}>{GLOSSARY_TERMS.find(t => t.id === view.card.term)?.term}</Text>
        </InfoTap>
      )}
      {view.choices.some(c => c.odds !== undefined) && (
        <InfoTap termId="check">
          <Text style={styles.oddsKey}>Odds of success are shown beside a check</Text>
        </InfoTap>
      )}
      <View style={styles.choices}>
        {view.choices.map(choice => (
          <Choice key={choice.id} choice={choice} onPress={() => onChoiceMade(choice.id)} />
        ))}
      </View>
    </View>
  );
}

function MeterText({ meter }: { meter: MeterView }) {
  return <Text style={styles.meterText}>{meter.label} {meter.band} ({meter.value} of {meter.max})</Text>;
}

function Choice({ choice, onPress }: { choice: ChoiceView; onPress: () => void }) {
  const factors = choice.factors
    .map(f => `${f.label} (${f.bonus >= 0 ? '+' : '−'}${Math.abs(f.bonus)})`);
  const notes = [choice.costText, ...factors, choice.detail].filter(Boolean).join(' · ');

  return (
    <TouchableOpacity
      style={[styles.choice, !!choice.locked && styles.choiceLocked]}
      onPress={onPress}
      disabled={!!choice.locked}
      activeOpacity={0.75}
    >
      <View style={styles.choiceRow}>
        <Text style={styles.choiceLabel}>{choice.label}</Text>
        {choice.odds !== undefined && <Text style={styles.odds}>{choice.odds}%</Text>}
      </View>
      {!!notes && <Text style={styles.choiceNotes}>{notes}</Text>}
      {!!choice.locked && <Text style={styles.lockReason}>{choice.locked}</Text>}
    </TouchableOpacity>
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
    gap: SPACING.sm,
  },
  block: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: '700',
  },
  art: {
    width: '100%',
    height: 160,
    resizeMode: 'cover',
    borderWidth: 3,
    borderColor: COLORS.goldBorder,
  },
  title: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    color: COLORS.marble,
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 21,
  },
  oddsKey: {
    color: COLORS.dust,
    fontFamily: FONTS.ui,
    fontSize: 11,
  },
  meterText: {
    color: COLORS.marble,
    fontFamily: FONTS.display,
    fontSize: 12,
  },
  meterTrack: {
    height: 8,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    marginTop: SPACING.xs,
  },
  meterFill: {
    height: '100%',
    backgroundColor: COLORS.gold,
  },
  termLink: {
    color: COLORS.dust,
    fontFamily: FONTS.ui,
    fontSize: 11,
  },
  choices: {
    gap: SPACING.sm,
  },
  choice: {
    backgroundColor: COLORS.parchment,
    borderWidth: 2,
    borderColor: COLORS.parchmentBorder,
    padding: SPACING.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  choiceLocked: {
    opacity: 0.55,
  },
  choiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  choiceLabel: {
    flex: 1,
    color: COLORS.parchmentText,
    fontFamily: FONTS.display,
    fontSize: 14,
    fontWeight: '700',
  },
  odds: {
    color: COLORS.parchmentText,
    fontFamily: FONTS.ui,
    fontSize: 13,
    fontWeight: '700',
  },
  choiceNotes: {
    color: COLORS.parchmentDark,
    fontFamily: FONTS.ui,
    fontSize: 12,
    lineHeight: 17,
    marginTop: SPACING.xs,
  },
  lockReason: {
    color: COLORS.parchmentText,
    fontFamily: FONTS.ui,
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: SPACING.xs,
  },
});

// One card of an event package: art, text, and choices with their odds, what
// moves them, and why a locked one is locked. Rules live in engine/cardRunner.

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { viewCard, runContext } from '../../engine/cardRunner';
import { outcomeOf } from '../../engine/packageStep';
import { officeEventMan } from '../../engine/eventEngine';
import { generateClientName } from '../../engine/clientEngine';
import { splitEffect } from '../../engine/effectTokens';
import { deriveRng } from '../../utils/seededRng';
import type { ClientType } from '../../models/client';
import { caseStateOf } from '../../engine/caseState';
import type { CardView, ChoiceView, MeterView } from '../../engine/cardRunner';
import type { EventPackage } from '../../models/eventPackage';
import type { EventInstance } from '../../models/event';
import { DAY_BLOCKS } from '../../data/dayBlocks';
import { GLOSSARY_TERMS } from '../../data/glossaryTerms';
import { fillEventText } from '../../utils/eventText';
import { COLORS, FONTS, SPACING, EVENT_TEXT } from '../../utils/theme';
import InfoTap from './InfoTap';
import EventScreen from './EventScreen';
import EventChoice from './EventChoice';

interface PackageCardProps {
  pkg: EventPackage;
  instance: EventInstance;
  onChoiceMade: (choiceId: string, previewClientName?: string) => void;
  onDismiss?: () => void;
  /** Drawn as a panel inside a case file, not as a full screen. */
  inline?: boolean;
}

export default function PackageCard({ pkg, instance, onChoiceMade, onDismiss, inline }: PackageCardProps) {
  // A condition can read almost any field, so subscribe to the view itself:
  // this re-renders only when something on the card changes.
  const viewJson = useGameStore(s => JSON.stringify(
    viewCard(pkg, instance.cardId, s, instance.cast, caseStateOf(pkg, instance, s.rngSeed),
      runContext(pkg, instance, s.family)),
  ));
  const officeMan = useGameStore(s => {
    const man = officeEventMan(pkg, instance, s.family);
    return man && !man.isPlayer ? man.name : undefined;
  });
  /** The choice tapped, not yet confirmed. */
  const [tappedId, setTappedId] = useState<string>();
  /** The choice taken, while its result text is read. */
  const [taken, setTaken] = useState<{ choiceId: string; text: string } | null>(null);

  // A client the card may bring is named before he is taken on, so the text can
  // use the name the player will get.
  const [previewClientName, setPreviewClientName] = useState<string>();
  useEffect(() => {
    const card = pkg.cards.find(c => c.id === (instance.cardId ?? pkg.start));
    const token = card?.choices
      .flatMap(c => splitEffect(c.success.effects ?? ''))
      .find(segment => segment.startsWith('addClient:'));
    if (!token || instance.clientName) return;
    const { clients, rngSeed, turnNumber } = useGameStore.getState();
    setPreviewClientName(generateClientName(token.split(':')[1] as ClientType, clients,
      deriveRng(rngSeed, turnNumber, `action:clientName:${pkg.id}`)));
  }, [pkg, instance.cardId, instance.clientName]);
  const gensName = useGameStore(s => s.gensName);
  const gensSurname = useGameStore(s => s.gensSurname);
  const gensPlural = useGameStore(s => s.gensPlural);

  const view: CardView | null = JSON.parse(viewJson);
  if (!view) {
    // A card that no longer exists must not leave a full screen with no way out.
    return onDismiss
      ? <EventScreen title="" image="" action={{ label: 'Dismiss', onPress: onDismiss }}>{null}</EventScreen>
      : null;
  }

  const text = (s: string) => fillEventText(s, {
    clientName: instance.clientName ?? previewClientName,
    clientType: instance.clientType,
    gensName, gensSurname, gensPlural,
  });

  // An event opened by a block of the day says which.
  const dayCondition = pkg.conditions.find(c => c.type === 'dayChoice');
  const block = DAY_BLOCKS.find(b => dayCondition?.type === 'dayChoice' && b.id === dayCondition.block);
  const isFirstCard = (instance.cardId ?? pkg.start) === pkg.start;

  // Code that raised the event may have worded its first card itself.
  const title = (isFirstCard && instance.title) || view.card.title;
  const body = (isFirstCard && instance.bodyText) || view.card.body;

  const selected = view.choices.find(c => c.id === tappedId && !c.locked);
  const commit = () => {
    if (!selected) return;
    setTappedId(undefined);
    const result = outcomeOf(pkg, instance, selected.id, useGameStore.getState())?.text;
    if (result) setTaken({ choiceId: selected.id, text: result });
    else onChoiceMade(selected.id, previewClientName);
  };
  const action = taken
    ? { label: 'Continue', onPress: () => { setTaken(null); onChoiceMade(taken.choiceId, previewClientName); } }
    : { label: selected ? text(selected.label) : 'Choose an answer', onPress: commit, disabled: !selected };

  return (
    <EventScreen
      inline={inline}
      scrollResetKey={taken ? 'result' : 'card'}
      kicker={block && isFirstCard ? block.label : undefined}
      title={text(title)}
      image={view.card.image}
      action={action}
      onDismiss={onDismiss}
    >
      {officeMan && (
        <Text style={styles.officeMan}>This falls to {officeMan}'s office. His skill decides any test.</Text>
      )}
      <Text style={styles.body}>{text(body)}</Text>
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
          <Text style={styles.oddsKey}>A check shows its odds, or whether it will succeed</Text>
        </InfoTap>
      )}
      {taken ? (
        <Text style={styles.resultText}>{text(taken.text)}</Text>
      ) : (
        <View style={styles.choices}>
          {view.choices.map(choice => (
            <Choice
              key={choice.id}
              choice={choice}
              selected={selected?.id === choice.id}
              onPress={() => setTappedId(choice.id)}
            />
          ))}
        </View>
      )}
    </EventScreen>
  );
}

function MeterText({ meter }: { meter: MeterView }) {
  return <Text style={styles.meterText}>{meter.label} {meter.band} ({meter.value} of {meter.max})</Text>;
}

function Choice({ choice, selected, onPress }: { choice: ChoiceView; selected: boolean; onPress: () => void }) {
  const factors = choice.factors
    .map(f => `${f.label} (${f.bonus >= 0 ? '+' : '−'}${Math.abs(f.bonus)})`);
  const notes = [choice.costText, choice.threshold, ...factors, choice.detail].filter(Boolean).join(' · ');
  const chance = choice.threshold ? (choice.odds ? 'Will succeed' : 'Will fail') : `${choice.odds}%`;

  return (
    <EventChoice
      label={choice.label}
      chance={choice.odds !== undefined ? chance : undefined}
      notes={notes}
      locked={choice.locked}
      selected={selected}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  officeMan: {
    color: COLORS.dust,
    fontFamily: FONTS.ui,
    fontSize: 12,
  },
  resultText: {
    color: COLORS.marble,
    fontFamily: FONTS.body,
    ...EVENT_TEXT,
    fontStyle: 'italic',
  },
  body: {
    color: COLORS.marble,
    fontFamily: FONTS.body,
    ...EVENT_TEXT,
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
});

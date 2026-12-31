// ─── City Event Modal (July 2026 fixes, Chunk D) ─────────────────────────────
// Presents state.activeCityEvent — a governor or ambassador situational card
// (a package with that trigger), fired either by cityEngine's passive
// per-season roll (rollCityEventTick) or by the Ambassador's "Arrange Cultural
// Exchange" action's guaranteed fire. Its own modal rather than EventModal:
// the effects act on a city, with their own resolver.

import React, { useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { getEventPackage } from '../../engine/eventEngine';
import { viewCard } from '../../engine/cardRunner';
import { cityRollerId, stepCity } from '../../engine/packageStep';
import type { CityStep } from '../../engine/packageStep';
import { fillEventText } from '../../utils/eventText';
import { COLORS, FONTS, EVENT_TEXT } from '../../utils/theme';
import EventScreen, { EventModalShell } from '../shared/EventScreen';
import EventChoice from '../shared/EventChoice';
import ResultSummary from '../shared/ResultSummary';

export default function CityEventModal() {
  const activeCityEvent = useGameStore(s => s.activeCityEvent);
  const cities = useGameStore(s => s.cities);
  // What a card's locks and odds read: subscribed so it redraws when they change.
  useGameStore(s => s.family);
  useGameStore(s => s.fides);
  useGameStore(s => s.denarii);
  useGameStore(s => s.imperium);
  const gensName = useGameStore(s => s.gensName);
  const gensSurname = useGameStore(s => s.gensSurname);
  const gensPlural = useGameStore(s => s.gensPlural);
  const resolveCityEventChoice = useGameStore(s => s.resolveCityEventChoice);
  const dismissCityEvent = useGameStore(s => s.dismissCityEvent);
  const [picked, setPicked] = useState<{ event: object; choiceId: string }>();
  /** The choice taken, while its result is read. */
  const [taken, setTaken] = useState<
    { event: object; choiceId: string; succeeded?: boolean; step: CityStep }
  >();

  if (!activeCityEvent) return null;

  const pkg = getEventPackage(activeCityEvent.defId);
  const city = cities.find(c => c.id === activeCityEvent.cityId);
  const view = pkg && city && viewCard(pkg, undefined, useGameStore.getState(), undefined, undefined,
    { rollerId: cityRollerId(pkg, city) });
  if (!pkg || !city || !view) return null;

  const roleLabel = pkg.trigger === 'governor' ? "GOVERNOR'S DESK" : "AMBASSADOR'S DESK";
  const filled = (text: string) => fillEventText(text, { gensName, gensSurname, gensPlural });
  // A selection belongs to the event it was made on.
  const selected = view.choices.find(c =>
    picked?.event === activeCityEvent && c.id === picked.choiceId && !c.locked);

  const result = taken?.event === activeCityEvent ? taken : undefined;
  const commit = () => {
    if (!selected) return;
    const step = stepCity(pkg, selected.id, useGameStore.getState());
    if (step && (step.result.text || step.changes.length)) {
      const succeeded = selected.odds === undefined ? undefined : step.result.succeeded;
      setTaken({ event: activeCityEvent, choiceId: selected.id, succeeded, step });
    } else resolveCityEventChoice(selected.id);
  };

  return (
    <EventModalShell>
      <EventScreen
        scrollResetKey={`${activeCityEvent.defId}:${activeCityEvent.cityId}:${!!result}`}
        kicker={`${roleLabel} · ${city.id.toUpperCase()}`}
        title={filled(view.card.title)}
        image={view.card.image}
        action={result
          ? { label: 'Continue', onPress: () => resolveCityEventChoice(result.choiceId) }
          : { label: selected ? filled(selected.label) : 'Choose an answer', onPress: commit, disabled: !selected }}
        onDismiss={result ? undefined : dismissCityEvent}
      >
        <Text style={styles.body}>{filled(view.card.body)}</Text>
        {result ? (
          <ResultSummary
            succeeded={result.succeeded}
            text={result.step.result.text && filled(result.step.result.text)}
            changes={result.step.changes}
          />
        ) : view.choices.map(choice => (
          <EventChoice
            key={choice.id}
            choice={{ ...choice, label: filled(choice.label), detail: choice.detail && filled(choice.detail) }}
            selected={selected?.id === choice.id}
            onPress={() => setPicked({ event: activeCityEvent, choiceId: choice.id })}
          />
        ))}
      </EventScreen>
    </EventModalShell>
  );
}

const styles = StyleSheet.create({
  body: {
    color: COLORS.marble,
    fontFamily: FONTS.body,
    ...EVENT_TEXT,
  },
});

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
import { fillEventText } from '../../utils/eventText';
import { COLORS, FONTS, EVENT_TEXT } from '../../utils/theme';
import EventScreen, { EventModalShell } from '../shared/EventScreen';
import EventChoice from '../shared/EventChoice';

export default function CityEventModal() {
  const activeCityEvent = useGameStore(s => s.activeCityEvent);
  const cities = useGameStore(s => s.cities);
  // What a card's locks read: subscribed so the card redraws when they change.
  useGameStore(s => s.fides);
  useGameStore(s => s.denarii);
  useGameStore(s => s.imperium);
  const gensName = useGameStore(s => s.gensName);
  const gensSurname = useGameStore(s => s.gensSurname);
  const gensPlural = useGameStore(s => s.gensPlural);
  const resolveCityEventChoice = useGameStore(s => s.resolveCityEventChoice);
  const dismissCityEvent = useGameStore(s => s.dismissCityEvent);
  const [picked, setPicked] = useState<{ event: object; choiceId: string }>();

  if (!activeCityEvent) return null;

  const pkg = getEventPackage(activeCityEvent.defId);
  const city = cities.find(c => c.id === activeCityEvent.cityId);
  const view = pkg && viewCard(pkg, undefined, useGameStore.getState());
  if (!pkg || !city || !view) return null;

  const roleLabel = pkg.trigger === 'governor' ? "GOVERNOR'S DESK" : "AMBASSADOR'S DESK";
  const filled = (text: string) => fillEventText(text, { gensName, gensSurname, gensPlural });
  // A selection belongs to the event it was made on.
  const selected = view.choices.find(c =>
    picked?.event === activeCityEvent && c.id === picked.choiceId && !c.locked);

  return (
    <EventModalShell>
      <EventScreen
        scrollResetKey={`${activeCityEvent.defId}:${activeCityEvent.cityId}`}
        kicker={`${roleLabel} · ${city.id.toUpperCase()}`}
        title={filled(view.card.title)}
        image={view.card.image}
        action={{
          label: selected ? filled(selected.label) : 'Choose an answer',
          onPress: () => { if (selected) resolveCityEventChoice(selected.id); },
          disabled: !selected,
        }}
        onDismiss={dismissCityEvent}
      >
        <Text style={styles.body}>{filled(view.card.body)}</Text>
        {view.choices.map(choice => {
          const check = view.card.choices.find(c => c.id === choice.id)!.check;
          const threshold = check && 'atLeast' in check ? `${check.skill} ≥ ${check.atLeast}` : undefined;
          return (
            <EventChoice
              key={choice.id}
              label={filled(choice.label)}
              notes={[choice.detail && filled(choice.detail), threshold].filter(Boolean).join(' · ')}
              locked={choice.locked}
              selected={selected?.id === choice.id}
              onPress={() => setPicked({ event: activeCityEvent, choiceId: choice.id })}
            />
          );
        })}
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

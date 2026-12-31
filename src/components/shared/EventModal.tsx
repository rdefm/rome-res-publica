import React from 'react';
import { useGameStore } from '../../state/gameStore';
import { getEventPackage } from '../../engine/eventEngine';
import PackageCard from './PackageCard';
import { EventModalShell } from './EventScreen';

export default function EventModal() {
  const activeEvent = useGameStore(s => s.activeEvent);
  const resolveEvent = useGameStore(s => s.resolveEvent);
  const dismissEvent = useGameStore(s => s.dismissEvent);

  if (!activeEvent) return null;

  const pkg = getEventPackage(activeEvent.defId);
  if (!pkg) return null;

  return (
    <EventModalShell>
      <PackageCard
        // A new card starts fresh, with no selection, result text or client name carried over.
        key={`${activeEvent.defId}:${activeEvent.cardId}:${activeEvent.firedAtTurn}`}
        pkg={pkg}
        instance={activeEvent}
        onChoiceMade={resolveEvent}
        onDismiss={dismissEvent}
      />
    </EventModalShell>
  );
}

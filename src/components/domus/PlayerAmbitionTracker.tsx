// The ambitions the player chooses for the house and for the pater. Shown in his
// character view and in the Legacy sheet.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { getAmbitionDefinition } from '../../engine/ambitionEngine';
import type { ActiveAmbition } from '../../models/ambition';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { PARCHMENT } from '../shared/ScrollModal';

export default function PlayerAmbitionTracker({ characterId }: { characterId: string }) {
  const ambitions = useGameStore(s => s.ambitions);
  const requestAmbitionChange = useGameStore(s => s.requestAmbitionChange);
  const familyAmbition    = ambitions.find(a => a.status === 'active' && a.scope === 'family');
  const characterAmbition = ambitions.find(a => a.status === 'active' && a.scope === 'character' && a.assignedCharacterId === characterId);
  const completed = ambitions.filter(a => a.status === 'completed');
  const expired   = ambitions.filter(a => a.status === 'expired');

  return (
    <View style={at.container}>
      <Text style={at.heading}>YOUR AMBITIONS</Text>
      <AmbitionSlot
        icon="🏛️"
        emptyLabel="No family ambition set"
        ambition={familyAmbition}
        onPress={() => requestAmbitionChange('family')}
      />
      <AmbitionSlot
        icon="👤"
        emptyLabel="No personal ambition set"
        ambition={characterAmbition}
        onPress={() => requestAmbitionChange('character')}
      />
      {completed.length > 0 && (
        <Text style={at.done}>
          {completed.map(a => `✓ ${getAmbitionDefinition(a.definitionId)?.title ?? a.definitionId} (completed)`).join(' · ')}
        </Text>
      )}
      {expired.length > 0 && (
        <Text style={at.expired}>
          {expired.map(a => `✗ ${getAmbitionDefinition(a.definitionId)?.title ?? a.definitionId} (expired)`).join(' · ')}
        </Text>
      )}
    </View>
  );
}

// Tappable slot for the player's family/personal ambition — shown whether or not one
// is currently active, since tapping either opens the picker to set or change it.
function AmbitionSlot({
  icon, emptyLabel, ambition, onPress,
}: {
  icon: string;
  emptyLabel: string;
  ambition: ActiveAmbition | undefined;
  onPress: () => void;
}) {
  const def = ambition ? getAmbitionDefinition(ambition.definitionId) : undefined;
  const isExpiring = ambition?.turnsRemaining !== undefined && ambition.turnsRemaining <= 5;
  return (
    <TouchableOpacity style={at.row} onPress={onPress} activeOpacity={0.7}>
      <View style={at.rowHeader}>
        <Text style={at.scopeBadge}>{icon}</Text>
        <Text style={at.rowTitle}>{def ? def.title : emptyLabel}</Text>
        {ambition?.turnsRemaining !== undefined && (
          <Text style={[at.turns, isExpiring && at.turnsUrgent]}>{ambition.turnsRemaining}t</Text>
        )}
        <Text style={at.changeHint}>{def ? 'Change ›' : 'Choose ›'}</Text>
      </View>
      {def && <Text style={at.rowDesc}>{def.description}</Text>}
    </TouchableOpacity>
  );
}

const at = StyleSheet.create({
  container:   { marginTop: SPACING.md },
  heading:     { color: COLORS.goldBorder, fontFamily: FONTS.display, fontSize: 11, letterSpacing: 2, marginBottom: SPACING.xs },
  row:         { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.sm, padding: SPACING.sm, marginBottom: SPACING.xs },
  rowHeader:   { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  scopeBadge:  { fontSize: 12 },
  rowTitle:    { color: PARCHMENT.heading, fontFamily: FONTS.display, fontSize: 13, flex: 1 },
  rowDesc:     { color: PARCHMENT.body, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 11 },
  changeHint:  { color: PARCHMENT.gold, fontFamily: FONTS.ui, fontSize: 10 },
  done:        { color: COLORS.laurel, fontFamily: FONTS.ui, fontSize: 11 },
  expired:     { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 11 },
  turns:       { color: PARCHMENT.muted, fontFamily: FONTS.ui, fontSize: 10 },
  turnsUrgent: { color: COLORS.crimson, fontWeight: '700' },
});

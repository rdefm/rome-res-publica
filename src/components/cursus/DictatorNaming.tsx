// The Dictator card's body (v2 ticket 45): who holds the office, and, in an
// emergency, the choice a consul of the house makes. Candidates come best
// first, so the first is the Senate's advice.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import { dictatorCandidates, playerCanName, sittingDictator } from '../../engine/dictatorEngine';
import { PARCHMENT_TEXT } from '../shared/ParchmentCard';
import { COLORS, FONTS, RADIUS, SPACING } from '../../utils/theme';

export default function DictatorNaming() {
  const state = useGameStore(useShallow(s => ({
    family: s.family, clans: s.clans, currentOffice: s.currentOffice, officeHolderId: s.officeHolderId,
    crisis: s.crisis, flags: s.flags, commands: s.commands, lifetimeDignitas: s.lifetimeDignitas,
    campaigning: s.campaigning, campaigningCharacterId: s.campaigningCharacterId,
    tribuneHolder: s.tribuneHolder, tribuneCandidateId: s.tribuneCandidateId,
  })));
  const nameDictator = useGameStore(s => s.nameDictator);

  const sitting = sittingDictator(state);
  if (sitting) return <Text style={styles.holder}>Dictator: {sitting.name}</Text>;
  if (!playerCanName(state)) return null;

  const candidates = dictatorCandidates(state);
  if (candidates.length === 0) return null;

  return (
    <View style={styles.box}>
      <Text style={styles.label}>YOUR CONSUL MAY NAME A DICTATOR</Text>
      {candidates.map((man, i) => (
        <View key={man.id} style={styles.row}>
          <View style={styles.info}>
            <Text style={styles.name}>{man.name}</Text>
            {i === 0 && <Text style={styles.advice}>The Senate's advice</Text>}
          </View>
          <TouchableOpacity style={styles.btn} onPress={() => nameDictator(man.id)}>
            <Text style={styles.btnText}>NAME</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  holder: { color: PARCHMENT_TEXT.heading, fontFamily: FONTS.display, fontSize: 13, marginTop: SPACING.sm },
  box: { marginTop: SPACING.sm, padding: SPACING.sm, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm },
  label: { color: COLORS.goldDim, fontFamily: FONTS.ui, fontSize: 9, letterSpacing: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.sm },
  info: { flex: 1 },
  name: { color: PARCHMENT_TEXT.heading, fontFamily: FONTS.display, fontSize: 13 },
  advice: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.ui, fontSize: 10 },
  btn: { backgroundColor: COLORS.amber + '22', borderWidth: 1, borderColor: COLORS.amber, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.sm, minHeight: 36, justifyContent: 'center' },
  btnText: { color: COLORS.gold, fontFamily: FONTS.display, fontSize: 12, fontWeight: '700' },
});

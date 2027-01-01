// A member of the household staff in the shared character view.

import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import { staffRole, staffServes } from '../../engine/staffEngine';
import PersonSheet from '../person/PersonSheet';
import CharacterView, { ActionRow, SectionHeading } from '../person/CharacterView';
import ConfirmModal from '../shared/ConfirmModal';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS } from '../../utils/theme';

export default function StaffSheet({ staffId, onClose }: { staffId: string; onClose: () => void }) {
  const [person, turn, dismissStaff] = useGameStore(useShallow(s => [
    s.staff.find(x => x.id === staffId), s.turnNumber, s.dismissStaff,
  ] as const));
  const [confirming, setConfirming] = useState(false);
  // One who has left has no sheet.
  if (!person) return null;
  const role = staffRole(person.role)!;

  return (
    <PersonSheet onClose={onClose}>
      <CharacterView
        portrait={<View style={styles.face}><Text style={styles.icon}>{role.icon}</Text></View>}
        name={person.name}
        lines={[
          <InfoTap termId={person.role}>
            <Text style={styles.line}>{role.name} · Age {person.age} · {person.origin}</Text>
          </InfoTap>,
          <InfoTap termId="wage">
            <Text style={styles.line}>{staffServes(person)} · wage {person.wage} a season</Text>
          </InfoTap>,
        ]}
        status={person.wageState
          ? { label: person.wageState === 'leaving' ? 'About to leave · stays if paid' : 'Went unpaid', alert: true }
          : { label: 'At home · free', alert: false }}
        person={person}
        ofHouse={false}
        loyalty={person.loyalty}
        standingCauses={person.loyaltyCauses}
        turn={turn}
        strain={0}
        strainCauses={[]}
        onClose={onClose}
      >
        <SectionHeading title="WHAT YOU CAN DO" termId="household-staff" />
        <ActionRow title="Dismiss" detail="Ends the wage. They will not come back." onPress={() => setConfirming(true)} />
        <ConfirmModal
          visible={confirming}
          title={`Dismiss ${person.name}?`}
          message="They will not come back."
          confirmLabel="Dismiss"
          cancelLabel="Keep"
          destructive
          onCancel={() => setConfirming(false)}
          onConfirm={() => { setConfirming(false); onClose(); dismissStaff(person.id); }}
        />
      </CharacterView>
    </PersonSheet>
  );
}

const styles = StyleSheet.create({
  face: {
    width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderColor: COLORS.goldBorder,
    backgroundColor: COLORS.portraitPlaceholder, alignItems: 'center', justifyContent: 'center',
  },
  icon: { fontSize: 36 },
  line: { color: COLORS.parchmentMid, fontFamily: FONTS.ui, fontSize: 11, lineHeight: 16 },
});

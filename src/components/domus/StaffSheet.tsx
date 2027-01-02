// A member of the household staff in the shared character view.

import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import { assignOptions, dismissalLoss, staffRole, staffServes } from '../../engine/staffEngine';
import PersonSheet from '../person/PersonSheet';
import CharacterView, { ActionRow, SectionHeading } from '../person/CharacterView';
import ConfirmModal from '../shared/ConfirmModal';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS } from '../../utils/theme';

export default function StaffSheet({ staffId, onClose }: { staffId: string; onClose: () => void }) {
  const [person, turn, family, dismissStaff, assignStaff] = useGameStore(useShallow(s => [
    s.staff.find(x => x.id === staffId), s.turnNumber, s.family, s.dismissStaff, s.assignStaff,
    // Redrawn too when the lesson odds could change.
    s.house, s.staff,
  ] as const));
  const [confirming, setConfirming] = useState(false);
  const [assigning, setAssigning] = useState(false);
  // One who has left has no sheet.
  if (!person) return null;
  const role = staffRole(person.role)!;
  const served = role.one && family.find(c => c.id === person.assignedTo);

  if (assigning && role.one) {
    return (
      <PersonSheet onClose={onClose}>
        <SectionHeading title={`WHOM SHALL ${person.name.toUpperCase()} ${role.one.infinitive.toUpperCase()}?`} termId={person.role} />
        {assignOptions(useGameStore.getState(), person).map(o => (
          <ActionRow
            key={o.id ?? 'nobody'}
            title={o.current ? `${o.title} ✓` : o.title}
            detail={o.detail}
            disabled={o.disabled}
            onPress={() => { assignStaff(person.id, o.id); setAssigning(false); }}
          />
        ))}
        <ActionRow title="Back" detail="Change nothing." onPress={() => setAssigning(false)} />
      </PersonSheet>
    );
  }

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
            <Text style={styles.line}>{staffServes(person, family)} · wage {person.wage} a season</Text>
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
        {role.one && (
          <ActionRow
            title={`Change whom they ${role.one.infinitive}`}
            detail={`Now: ${served?.name ?? 'nobody'} · free`}
            onPress={() => setAssigning(true)}
          />
        )}
        <ActionRow title="Dismiss" detail="Ends the wage. They will not come back." onPress={() => setConfirming(true)} />
        <ConfirmModal
          visible={confirming}
          title={`Dismiss ${person.name}?`}
          message={`${dismissalLoss(useGameStore.getState(), person)}They will not come back.`}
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

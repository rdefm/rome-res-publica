// A member of the household staff in the shared character view, with what they
// want, and what can be done for and with them.

import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import { assignOptions, dismissalLoss, HELD_CAPTIVE, moveOdds, ON_LEAVE, staffRole, staffServes } from '../../engine/staffEngine';
import { postLine, ransomOptions } from '../../engine/characterViewEngine';
import { staffAtHome } from '../../engine/dayEngine';
import { giftBarrier } from '../../engine/staffCare';
import { recentCauses } from '../../engine/strainEngine';
import { BALANCE } from '../../data/balance';
import { MONEY } from '../../data/terms';
import PersonAmbition from '../person/PersonAmbition';
import AgreementNote from '../shared/AgreementNote';
import { useReply } from '../shared/useReply';
import PersonSheet from '../person/PersonSheet';
import CharacterView, { ActionRow, SectionHeading } from '../person/CharacterView';
import ConfirmModal from '../shared/ConfirmModal';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS } from '../../utils/theme';

export default function StaffSheet({ staffId, onClose }: { staffId: string; onClose: () => void }) {
  const [person, turn, family, dismissStaff, assignStaff, giftStaff, grantStaffLeave, denarii] = useGameStore(useShallow(s => [
    s.staff.find(x => x.id === staffId), s.turnNumber, s.family, s.dismissStaff, s.assignStaff,
    s.giftStaff, s.grantStaffLeave, s.denarii,
    // Redrawn too when the lesson odds could change.
    s.house, s.staff,
    // And when a post or a ransom could change.
    s.commands, s.fides, s.clans,
  ] as const));
  const [refusing, setRefusing] = useState(false);
  const { replyTo, setReply } = useReply();
  const [confirming, setConfirming] = useState(false);
  const [assigning, setAssigning] = useState(false);
  // One who has left has no sheet.
  if (!person) return null;
  const role = staffRole(person.role)!;
  const served = role.one && family.find(c => c.id === person.assignedTo);
  const { gift, leaveStrain } = BALANCE.staff;
  const noGift = giftBarrier({ denarii });
  const state = useGameStore.getState();
  const post = postLine(state, person.id);
  const ransom = ransomOptions(state, person);

  if (assigning && role.one) {
    return (
      <PersonSheet onClose={onClose}>
        <SectionHeading title={`WHOM SHALL ${person.name.toUpperCase()} ${role.one.infinitive.toUpperCase()}?`} termId={person.role} />
        {assignOptions(useGameStore.getState(), person).map(o => {
          const key = `move:${o.id}`;
          return (
            <View key={o.id ?? 'nobody'}>
              <ActionRow
                title={o.current ? `${o.title} ✓` : o.title}
                detail={o.detail}
                disabled={o.disabled}
                onPress={() => {
                  if (o.current) { setAssigning(false); return; }
                  const refused = assignStaff(person.id, o.id);
                  setReply(key, refused);
                  if (!refused) setAssigning(false);
                }}
              />
              {!o.disabled && <AgreementNote agreement={moveOdds(person, o.id)} reply={replyTo(key)} />}
            </View>
          );
        })}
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
            <Text style={styles.line}>{staffServes(person, family)} · {person.captivity ? 'no wage while held' : `wage ${person.wage} a season`}</Text>
          </InfoTap>,
        ]}
        status={person.captivity
          ? { label: HELD_CAPTIVE, alert: true }
          : person.wageState
          ? { label: person.wageState === 'leaving' ? 'About to leave · stays if paid' : 'Went unpaid', alert: true }
          : person.away
            ? { label: `Away · ${post}`, alert: true }
          : person.onLeave
            ? { label: ON_LEAVE, alert: false }
            : person.leaveBooked
              ? { label: 'Takes time off next season', alert: false }
            : { label: 'At home · free', alert: false }}
        person={person}
        ofHouse={false}
        loyalty={person.loyalty}
        standingCauses={person.loyaltyCauses}
        turn={turn}
        strain={person.strain ?? 0}
        strainCauses={recentCauses(person, turn)}
        onClose={onClose}
      >
        <PersonAmbition
          person={person}
          closeness={{ of: 'relative', value: person.loyalty }}
          canStudy={staffAtHome(useGameStore.getState()).some(s => s.id === person.id)}
          pater={family.find(c => c.isPlayer)}
        />
        <SectionHeading title="WHAT YOU CAN DO" termId={person.captivity ? 'captivity' : 'household-staff'} />
        {ransom.map(({ choice, ...row }) => (
          <ActionRow
            key={choice}
            {...row}
            onPress={() => {
              if (choice === 'refuse') setRefusing(true);
              else (choice === 'pay' ? state.payRansom : state.negotiateRansom)(person.id);
            }}
          />
        ))}
        <ConfirmModal
          visible={refusing}
          title="Refuse the ransom?"
          message={`${ransom.find(r => r.choice === 'refuse')?.detail ?? ''} This cannot be undone.`}
          confirmLabel="Refuse"
          cancelLabel="Not yet"
          destructive
          onCancel={() => setRefusing(false)}
          onConfirm={() => { setRefusing(false); state.refuseRansom(person.id); }}
        />
        <ActionRow
          title="Give a gift"
          detail={person.captivity ? 'Nothing can reach them.' : noGift ?? `Loyalty +${gift.loyalty} · strain −${gift.strain}`}
          cost={`${gift.cost} ${MONEY.title}`}
          disabled={noGift !== null || !!person.captivity}
          onPress={() => giftStaff(person.id)}
        />
        <InfoTap termId="staff-gift"><Text style={styles.line}>What a gift does</Text></InfoTap>
        <ActionRow
          title="Give time off"
          detail={person.leaveBooked
            ? 'Already given: they take it next season.'
            : person.away || person.captivity
              ? 'Not while they are away.'
            : `Strain −${leaveStrain} now. Brings nothing next season, and is still paid.`}
          disabled={!!person.leaveBooked || !!person.away || !!person.captivity}
          onPress={() => grantStaffLeave(person.id)}
        />
        <InfoTap termId="staff-leave"><Text style={styles.line}>What time off costs</Text></InfoTap>
        {role.one && !person.captivity && (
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

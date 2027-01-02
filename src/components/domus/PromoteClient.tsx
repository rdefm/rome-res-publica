// On a client's own sheet: how far they are from being taken into the
// household, and, once there, the choice of role with what is lost and gained
// (plans/v2/mockups/15-household.html).

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import type { Client } from '../../models/client';
import type { HouseholdRoleId, Staff } from '../../models/staff';
import { STAFF_ROLES } from '../../data/staffRoles';
import { BALANCE } from '../../data/balance';
import { MONEY } from '../../data/terms';
import { roleHolder, roleNoun, staffRole, tutorBrings } from '../../engine/staffEngine';
import { dropsCase, mayPromote, promotedStaff } from '../../engine/staffPromote';
import { stewardGain } from '../../engine/staffPay';
import { SKILLS } from '../../engine/characterViewEngine';
import { effectiveSkill } from '../../engine/skillEngine';
import InfoTap from '../shared/InfoTap';
import { PARCHMENT } from '../shared/ScrollModal';
import { COLORS, SPACING, RADIUS } from '../../utils/theme';
import { addsText, Ask, Line, Plain, ReplaceStaff, staffStyles } from './staffParts';

/** What the role would do with them in it. */
function effect(person: Staff): { label: string; value: string } | null {
  if (person.role === 'steward') return { label: 'Adds to the house’s income', value: `+${stewardGain(person)} a season` };
  if (person.role === 'tutor') return { label: 'Adds to lessons', value: tutorBrings(person) };
  const role = staffRole(person.role)!;
  if (!role.adds) return null;
  const whom = role.one ? `whom they ${role.one.infinitive}` : 'you';
  return { label: `Adds to ${whom}`, value: addsText(person) };
}

interface Props {
  client: Client;
  /** What the client gives now, as it is listed on their card. */
  bonuses: string[];
  /** Where they vote, or none. */
  vote: string | null;
  onPromoted: () => void;
}

export default function PromoteClient({ client, bonuses, vote, onPromoted }: Props) {
  const [staff, family, clients, cases, rngSeed, promoteClient] = useGameStore(useShallow(s =>
    [s.staff, s.family, s.clients, s.cases, s.rngSeed, s.promoteClient] as const));
  const [step, setStep] = useState<'progress' | 'choose' | 'replace'>('progress');
  const [role, setRole] = useState<HouseholdRoleId>(
    () => (STAFF_ROLES.find(r => !roleHolder(staff, r.id)) ?? STAFF_ROLES[0]).id,
  );

  const needed = BALANCE.clients.promoteSeasons;
  const seasons = client.attendedSeasons ?? 0;
  const eligible = mayPromote(client);
  const person = promotedStaff({ clients, rngSeed }, client.id, role)!;
  const holder = roleHolder(staff, role);

  const promote = (replace: boolean) => {
    if (promoteClient(client.id, role, replace)) onPromoted();
  };

  if (step === 'replace' && holder) {
    return (
      <ReplaceStaff
        old={holder}
        next={person}
        family={family}
        confirmLabel={`REPLACE ${holder.name.toUpperCase()}`}
        onConfirm={() => promote(true)}
        onKeep={() => setStep('choose')}
      />
    );
  }

  if (step === 'choose' && eligible) {
    const does = effect(person);
    return (
      <View style={styles.block}>
        <Text style={staffStyles.small}>As:</Text>
        <View style={styles.roles}>
          {STAFF_ROLES.map(r => (
            <TouchableOpacity
              key={r.id}
              style={[styles.role, r.id === role && styles.roleOn]}
              onPress={() => setRole(r.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: r.id === role }}
            >
              <Text style={[staffStyles.value, r.id === role && styles.roleOnText]}>
                {r.name}{roleHolder(staff, r.id) ? ' (filled)' : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <InfoTap termId={role}><Text style={staffStyles.small}>What the {roleNoun(role)} does</Text></InfoTap>
        <View style={staffStyles.box}>
          <Text style={staffStyles.small}>YOU LOSE</Text>
          {bonuses.map(b => <Line key={b} label={b} value="gone" />)}
          {vote && <Line label={`Their vote: ${vote}`} value="gone" />}
          {dropsCase({ cases, clients }, client.id) && <Line label="Their law case" value="dropped" />}
        </View>
        <View style={staffStyles.box}>
          <Text style={staffStyles.small}>YOU GAIN</Text>
          {SKILLS.map(s => <Line key={s.id} label={s.label} value={String(effectiveSkill(person, s.id))} />)}
          {does && <Line label={does.label} value={does.value} />}
          <Line label="Loyalty" value={`starts at ${person.loyalty}`} />
          <Line label="A client place" value="freed" />
          <Line label="Role" value={roleNoun(role)} />
          <Line label="Wage" value={`${person.wage} ${MONEY.title} a season`} />
        </View>
        <Ask
          label={holder ? `REPLACE ${holder.name.toUpperCase()} WITH ${client.name.toUpperCase()}` : `TAKE ${client.name.toUpperCase()} ON`}
          onPress={() => (holder ? setStep('replace') : promote(false))}
        />
        <Plain label="Keep as a client" onPress={() => setStep('progress')} />
      </View>
    );
  }

  return (
    <View style={styles.block}>
      <View style={staffStyles.box}>
        <InfoTap termId="promote-client">
          <Line label="Looked after without a break ⓘ" value={`${seasons} of ${needed} seasons attended`} />
        </InfoTap>
        <Text style={staffStyles.small}>
          {'●'.repeat(Math.min(seasons, needed))}{'○'.repeat(Math.max(0, needed - seasons))}
          {'  '}{eligible ? 'Proven.' : 'One neglected season starts the count again.'}
        </Text>
      </View>
      {eligible && <Ask label="TAKE INTO YOUR HOUSEHOLD" onPress={() => setStep('choose')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: SPACING.sm },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginVertical: SPACING.xs },
  role: {
    minHeight: 36, justifyContent: 'center', paddingHorizontal: SPACING.sm,
    borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.lg,
  },
  roleOn: { backgroundColor: COLORS.crimson, borderColor: COLORS.gold },
  roleOnText: { color: COLORS.marble },
});

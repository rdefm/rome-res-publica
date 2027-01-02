// What hiring and promoting into the household both show: lines of figures,
// the buttons under them, and the question asked before a holder is replaced.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import type { Staff } from '../../models/staff';
import type { Character } from '../../models/character';
import { roleNoun, skillName, staffRole, tutorBrings } from '../../engine/staffEngine';
import { stewardGain } from '../../engine/staffPay';
import { SKILLS } from '../../engine/characterViewEngine';
import { effectiveSkill, staffSkillBonus } from '../../engine/skillEngine';
import { hasHiddenTrait } from '../../engine/traitEngine';
import UnclearTrait from '../shared/UnclearTrait';
import { PARCHMENT } from '../shared/ScrollModal';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

/** The skill this one would add to whom they serve, as "+2 Rhetoric". */
export function addsText(person: Staff): string {
  const skill = staffRole(person.role)!.adds!;
  return `+${staffSkillBonus(person, skill)} ${skillName(skill)}`;
}

export function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={staffStyles.line}>
      <Text style={staffStyles.lineText}>{label}</Text>
      <Text style={staffStyles.value}>{value}</Text>
    </View>
  );
}

export function Ask({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={staffStyles.ask} onPress={onPress} accessibilityRole="button">
      <Text style={staffStyles.askText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Plain({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={staffStyles.plain} onPress={onPress} accessibilityRole="button">
      <Text style={staffStyles.buttonText}>{label}</Text>
    </TouchableOpacity>
  );
}

function Column({ heading, person }: { heading: string; person: Staff }) {
  return (
    <View style={staffStyles.col}>
      <Text style={staffStyles.small}>{heading}</Text>
      <Text style={staffStyles.colName}>{person.name}</Text>
      {SKILLS.map(s => <Line key={s.id} label={s.label} value={String(effectiveSkill(person, s.id))} />)}
      <Line label="Wage" value={String(person.wage)} />
      {person.role === 'steward' && <Line label="Income" value={`+${stewardGain(person)}`} />}
      {staffRole(person.role)!.adds && <Line label="Adds" value={addsText(person)} />}
      {person.role === 'tutor' && <Line label="Lessons" value={tutorBrings(person)} />}
      <Line label="Loyalty" value={String(person.loyalty)} />
      {hasHiddenTrait(person) && <UnclearTrait />}
    </View>
  );
}

interface ReplaceProps {
  old: Staff;
  next: Staff;
  family: Character[];
  /** What else happens, after who takes over. */
  note?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onKeep: () => void;
}

export function ReplaceStaff({ old, next, family, note, confirmLabel, onConfirm, onKeep }: ReplaceProps) {
  const verb = staffRole(next.role)!.one?.infinitive;
  const served = verb && family.find(c => c.id === old.assignedTo);
  const after = [served ? `${next.name} takes over, to ${verb} ${served.name}.` : '', note ?? ''].filter(Boolean);
  return (
    <>
      <Text style={staffStyles.italic}>You have a {roleNoun(next.role)}. A house keeps one.</Text>
      <View style={staffStyles.cols}>
        <Column heading="LEAVES" person={old} />
        <Column heading="ARRIVES" person={next} />
      </View>
      {after.length > 0 && <Text style={staffStyles.small}>{after.join(' ')}</Text>}
      <Ask label={confirmLabel} onPress={onConfirm} />
      <Plain label={`Keep ${old.name}`} onPress={onKeep} />
    </>
  );
}

export const staffStyles = StyleSheet.create({
  small: { color: PARCHMENT.body, fontFamily: FONTS.ui, fontSize: 11, lineHeight: 16 },
  italic: { color: PARCHMENT.body, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, lineHeight: 17 },
  box: {
    borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.md,
    padding: SPACING.sm, marginTop: SPACING.sm,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.xs },
  lineText: { color: PARCHMENT.heading, fontFamily: FONTS.ui, fontSize: 11, lineHeight: 18 },
  value: { color: PARCHMENT.heading, fontFamily: FONTS.ui, fontSize: 11, lineHeight: 18, fontWeight: '700' },
  cols: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.sm },
  col: {
    flex: 1, gap: SPACING.xs, padding: SPACING.xs,
    borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.md, backgroundColor: PARCHMENT.pill,
  },
  colName: { color: PARCHMENT.heading, fontFamily: FONTS.bodyRegular, fontSize: 12, fontWeight: '700' },
  buttonText: { color: PARCHMENT.heading, fontFamily: FONTS.bodyRegular, fontSize: 12, fontWeight: '700' },
  ask: {
    minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: SPACING.sm,
    backgroundColor: COLORS.crimson, borderWidth: 2, borderColor: COLORS.gold, borderRadius: RADIUS.md,
  },
  askText: { color: COLORS.marble, fontFamily: FONTS.bodyRegular, fontSize: 12, fontWeight: '700' },
  plain: {
    minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: SPACING.xs,
    borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.md,
  },
});

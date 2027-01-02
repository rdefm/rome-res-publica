// The Household sheet (plans/v2/mockups/15-household.html): a place for each
// role, the search for one, the candidates compared, and the question asked
// before a holder is replaced.

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import type { HouseholdRoleId, Staff } from '../../models/staff';
import type { DomusSheetRef } from '../../models/agenda';
import { HOUSEHOLD_ROLES, type StaffRoleDef } from '../../data/staffRoles';
import { BALANCE } from '../../data/balance';
import { MONEY } from '../../data/terms';
import {
  findCandidate, roleHolder, roleNoun, searchBarrier, searchBlock, shortfallText, staffRole, staffServes,
  searchHelps, tutorBrings, wageShortfall, wagesDue,
} from '../../engine/staffEngine';
import { postLine } from '../../engine/characterViewEngine';
import { drawsWage, stewardGain } from '../../engine/staffPay';
import { SKILLS } from '../../engine/characterViewEngine';
import { effectiveSkill } from '../../engine/skillEngine';
import { getTrait, hasHiddenTrait, knownTraits } from '../../engine/traitEngine';
import SummarySheet from '../shared/SummarySheet';
import InfoTap from '../shared/InfoTap';
import UnclearTrait from '../shared/UnclearTrait';
import { addsText, Line, Plain, ReplaceStaff, staffStyles } from './staffParts';
import { PARCHMENT } from '../shared/ScrollModal';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

type SheetStep =
  | { at: 'places' }
  | { at: 'search'; role: HouseholdRoleId }
  | { at: 'candidates'; role: HouseholdRoleId }
  | { at: 'replace'; candidateId: string };

interface Props {
  onOpen: (sheet: DomusSheetRef) => void;
  onClose: () => void;
}

export default function HouseholdSheet({ onOpen, onClose }: Props) {
  // Redrawn when anything the sheet reads changes.
  useGameStore(useShallow(s => [
    s.turnNumber, s.theatre, s.legacyObjectives, s.endlessMode,
    s.staff, s.staffSearches, s.denarii, s.caseWork, s.seasonPlan, s.summonses, s.senateActed, s.family, s.armies, s.cities, s.commands, s.clans, s.clients,
  ]));
  const state = useGameStore.getState();
  const [view, setView] = useState<SheetStep>({ at: 'places' });
  const [openTrait, setOpenTrait] = useState<string | null>(null);

  const waiting = (role: HouseholdRoleId) => state.staffSearches.find(x => x.role === role)?.candidates;
  const places = () => setView({ at: 'places' });

  const sheet = (title: string, children: React.ReactNode) => (
    <SummarySheet title={title} onClose={onClose}>{children}</SummarySheet>
  );

  function hire(candidate: Staff) {
    if (roleHolder(state.staff, candidate.role)) setView({ at: 'replace', candidateId: candidate.id });
    else if (state.hireStaff(candidate.id)) places();
  }

  function filled(role: StaffRoleDef, person: Staff) {
    const wageState = person.wageState;
    const post = postLine(state, person.id);
    const absent = person.captivity ? 'HELD CAPTIVE' : person.away ? 'AWAY' : null;
    return (
      <TouchableOpacity
        key={person.id}
        style={[styles.card, absent && styles.cardAway, wageState === 'unpaid' && styles.cardUnpaid, wageState === 'leaving' && styles.cardLeaving]}
        onPress={() => onOpen({ kind: 'staff', id: person.id })}
        accessibilityRole="button"
      >
        <Text style={styles.face}>{role.icon}</Text>
        <View style={styles.cardText}>
          <Text style={styles.small}>{role.name.toUpperCase()}</Text>
          <Text style={styles.name}>{person.name}</Text>
          <Text style={[styles.small, absent && !role.many && styles.struck]}>
            {staffServes(person, state.family)}
          </Text>
          {absent && (
            <Text style={[styles.tag, styles.tagAway]}>
              {absent}{post && !person.captivity ? ` · ${post}` : ''}{role.many ? '' : ' · no household bonus'}
            </Text>
          )}
          {wageState && (
            <Text style={[styles.tag, wageState === 'leaving' ? styles.tagLeaving : styles.tagUnpaid]}>
              {wageState === 'leaving' ? 'ABOUT TO LEAVE · stays if paid' : 'UNPAID · loyalty fell'}
            </Text>
          )}
        </View>
        <View style={styles.pay}>
          {drawsWage(person) ? (
            <>
              <Text style={styles.small}>{person.wage} a season</Text>
              <Text style={styles.small}>paid {ordinal(state.staff.filter(drawsWage).indexOf(person) + 1)}</Text>
            </>
          ) : <Text style={styles.small}>no wage while held</Text>}
        </View>
      </TouchableOpacity>
    );
  }

  function empty(role: StaffRoleDef) {
    return (
      <View style={[styles.card, styles.cardEmpty]}>
        <Text style={[styles.face, styles.faded]}>{role.icon}</Text>
        <View style={styles.cardText}>
          <Text style={styles.name}>No {role.name.toLowerCase()}</Text>
          <Text style={styles.small}>{role.does}</Text>
        </View>
        {!waiting(role.id) && (
          <TouchableOpacity style={styles.button} onPress={() => setView({ at: 'search', role: role.id })}>
            <Text style={styles.buttonText}>Search</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  function lieutenants() {
    const role = staffRole('lieutenant')!;
    const kept = state.staff.filter(s => s.role === role.id);
    const count = waiting(role.id)?.length;
    return (
      <View style={styles.lieutenants}>
        <InfoTap termId="lieutenant"><Text style={styles.heading}>LIEUTENANTS</Text></InfoTap>
        {kept.length === 0 && <Text style={styles.small}>None. {role.does}</Text>}
        {kept.map(person => filled(role, person))}
        {count ? (
          <TouchableOpacity style={styles.ask} onPress={() => setView({ at: 'candidates', role: role.id })}>
            <Text style={styles.askText}>{count} CANDIDATES WAITING</Text>
          </TouchableOpacity>
        ) : (
          <Plain
            label={`Search for a lieutenant · a block and ${BALANCE.staff.searchCost} ${MONEY.title}`}
            onPress={() => setView({ at: 'search', role: role.id })}
          />
        )}
      </View>
    );
  }

  if (view.at === 'search') {
    const role = staffRole(view.role)!;
    const barrier = searchBarrier(state);
    const block = searchBlock(state);
    const planned = block && state.seasonPlan[block];
    return sheet(`Search for a ${roleNoun(view.role)}`, (
      <>
        <Text style={styles.italic}>{role.intro}</Text>
        <View style={styles.box}>
          <Line label="Cost" value={`${block ? `your ${block}` : 'a block'} and ${BALANCE.staff.searchCost} ${MONEY.title}`} />
          <Line label="Your strain" value={`+${BALANCE.staff.searchStrain}`} />
          <Line label="You will see" value={`${BALANCE.staff.candidates} candidates`} />
          <Line label="They wait until" value="season’s end" />
        </View>
        <View style={styles.box}>
          <InfoTap termId="better-candidates"><Text style={styles.small}>Would bring better candidates:</Text></InfoTap>
          {searchHelps(state).map(h => (
            <Line key={h.text} label={h.text} value={h.helps ? 'helps' : 'not yet'} />
          ))}
        </View>
        {planned && (
          <Text style={styles.small}>What you planned for your {block} is set aside this season.</Text>
        )}
        {barrier && <Text style={styles.warn}>{barrier}</Text>}
        <TouchableOpacity
          style={[styles.ask, barrier !== null && styles.off]}
          disabled={barrier !== null}
          accessibilityState={{ disabled: barrier !== null }}
          onPress={() => {
            state.searchStaff(view.role, block!);
            setView({ at: 'candidates', role: view.role });
          }}
        >
          <Text style={styles.askText}>SEARCH</Text>
        </TouchableOpacity>
        <Plain label="Back" onPress={places} />
      </>
    ));
  }

  if (view.at === 'candidates' && waiting(view.role)) {
    const open = openTrait ? getTrait(openTrait) : undefined;
    const helped = state.staffSearches.find(x => x.role === view.role)?.helped;
    return sheet(`Candidates for ${roleNoun(view.role)}`, (
      <>
        <InfoTap termId="better-candidates">
          <Text style={styles.small}>
            {helped?.length ? `Better for: ${helped.join(', ')}. ` : ''}Gone at season’s end.
          </Text>
        </InfoTap>
        <View style={styles.cols}>
          {waiting(view.role)!.map(c => (
            <View key={c.id} style={styles.col}>
              <Text style={styles.colName}>{c.name}</Text>
              <Text style={styles.small}>{c.origin} · {c.age}</Text>
              {c.role === 'lieutenant' && <Text style={styles.value}>Has served</Text>}
              {SKILLS.map(s => <Line key={s.id} label={s.label} value={String(effectiveSkill(c, s.id))} />)}
              <InfoTap termId="wage"><Text style={styles.small}>Wage</Text></InfoTap>
              <Text style={styles.value}>{c.wage} a season</Text>
              {c.role === 'steward' && (
                <>
                  <Text style={styles.small}>Would bring</Text>
                  <Text style={styles.value}>+{stewardGain(c)} a season</Text>
                </>
              )}
              {staffRole(c.role)!.adds && (
                <>
                  <Text style={styles.small}>Would add</Text>
                  <Text style={styles.value}>{addsText(c)}</Text>
                </>
              )}
              {c.role === 'tutor' && (
                <>
                  <Text style={styles.small}>Lessons</Text>
                  <Text style={styles.value}>{tutorBrings(c)}</Text>
                </>
              )}
              {knownTraits(c.traits).map(t => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.trait, openTrait === t.id && styles.traitOn]}
                  onPress={() => setOpenTrait(openTrait === t.id ? null : t.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`What ${getTrait(t.id)?.name} does`}
                >
                  <Text style={styles.traitText}>{getTrait(t.id)?.name} ⓘ</Text>
                </TouchableOpacity>
              ))}
              {hasHiddenTrait(c) && <UnclearTrait />}
              <TouchableOpacity style={[styles.button, styles.colButton]} onPress={() => hire(c)}>
                <Text style={styles.buttonText}>Hire</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
        {open && (
          <View style={styles.box}>
            <Text style={styles.value}>{open.name}</Text>
            <Text style={styles.italic}>{open.description}</Text>
          </View>
        )}
        <Plain label="Turn them all down" onPress={() => { state.turnDownStaff(view.role); places(); }} />
        <Text style={styles.small}>The block and the {MONEY.title} are not returned.</Text>
        <Plain label="Back" onPress={places} />
      </>
    ));
  }

  if (view.at === 'replace') {
    const next = findCandidate(state, view.candidateId);
    const old = next && roleHolder(state.staff, next.role);
    if (next && old) {
      return sheet(`Replace your ${roleNoun(next.role)}?`, (
        <ReplaceStaff
          old={old}
          next={next}
          family={state.family}
          note="The other candidates leave."
          confirmLabel={`HIRE ${next.name.toUpperCase()}`}
          onConfirm={() => { state.hireStaff(next.id, true); places(); }}
          onKeep={() => setView({ at: 'candidates', role: next.role })}
        />
      ));
    }
  }

  const short = wageShortfall(state);

  return sheet('Household', (
    <>
      {short && (
        <InfoTap termId="wage"><Text style={styles.warn}>⚠ {shortfallText(short)}</Text></InfoTap>
      )}
      <InfoTap termId="household-staff">
        <Text style={styles.small}>
          Wages {wagesDue(state.staff)} {MONEY.title} a season · a search costs a block and {BALANCE.staff.searchCost} {MONEY.title}
        </Text>
      </InfoTap>
      {HOUSEHOLD_ROLES.map(role => {
        const holder = roleHolder(state.staff, role.id);
        const count = waiting(role.id)?.length;
        return (
          <View key={role.id}>
            <InfoTap termId={role.id}><Text style={styles.heading}>{role.name.toUpperCase()}</Text></InfoTap>
            {holder ? filled(role, holder) : empty(role)}
            {!!count && (
              <TouchableOpacity style={styles.ask} onPress={() => setView({ at: 'candidates', role: role.id })}>
                <Text style={styles.askText}>{count} CANDIDATES WAITING</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}
      {lieutenants()}
    </>
  ));
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n < 4 ? n : 0]}`;

const styles = StyleSheet.create({
  ...staffStyles,
  heading: { color: PARCHMENT.gold, fontFamily: FONTS.display, fontSize: 11, letterSpacing: 2, marginTop: SPACING.md, marginBottom: SPACING.xs },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58, padding: SPACING.sm,
    borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.md, backgroundColor: PARCHMENT.pill,
  },
  cardEmpty: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  cardUnpaid: { borderLeftWidth: 5, borderLeftColor: COLORS.gold },
  cardLeaving: { borderWidth: 2, borderColor: COLORS.crimson },
  cardText: { flex: 1 },
  cardAway: { borderColor: COLORS.awayEdge, backgroundColor: COLORS.awayFill },
  struck: { textDecorationLine: 'line-through' },
  tagAway: { backgroundColor: COLORS.awayEdge, color: COLORS.marble },
  lieutenants: { gap: SPACING.xs },
  pay: { alignItems: 'flex-end' },
  tag: {
    alignSelf: 'flex-start', marginTop: SPACING.xs, paddingHorizontal: SPACING.xs, borderRadius: RADIUS.lg,
    overflow: 'hidden', fontFamily: FONTS.ui, fontSize: 10, fontWeight: '700',
  },
  tagUnpaid: { backgroundColor: COLORS.gold, color: PARCHMENT.heading },
  tagLeaving: { backgroundColor: COLORS.crimson, color: COLORS.marble },
  face: { fontSize: 22 },
  faded: { opacity: 0.35 },
  name: { color: PARCHMENT.heading, fontFamily: FONTS.bodyRegular, fontSize: 13, fontWeight: '700' },
  warn: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 12, marginTop: SPACING.xs },
  colButton: { marginTop: 'auto' },
  trait: {
    minHeight: 30, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.goldBorder, borderRadius: RADIUS.lg,
  },
  traitOn: { borderColor: COLORS.crimson, borderWidth: 2 },
  traitText: { color: PARCHMENT.heading, fontFamily: FONTS.bodyRegular, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  button: {
    minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: SPACING.sm,
    borderWidth: 1, borderColor: COLORS.goldBorder, borderRadius: RADIUS.md,
  },
  off: { opacity: 0.45 },
});

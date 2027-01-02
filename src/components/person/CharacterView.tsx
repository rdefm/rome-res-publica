// The one view of a person (plans/v2/mockups/14-character-view.html): portrait,
// who they are, status, skills, loyalty or regard, strain, and traits. The ambition and
// actions that follow differ by who it is, and are passed in as children, so a
// member of staff can be shown the same way. Reads nothing from the store.

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import type { HeldTrait, LoyaltyStage, StandingCause, TraitSource } from '../../models/character';
import { LOYALTY_STAGE_NAMES, loyaltyStage } from '../../engine/loyaltyEngine';
import type { PersonStatus } from '../../engine/characterViewEngine';
import { SKILLS } from '../../engine/characterViewEngine';
import { skillBreakdown, type SkillHolder, type SkillName } from '../../engine/skillEngine';
import { getTrait, hasHiddenTrait, knownTraits, traitBonusText } from '../../engine/traitEngine';
import { behaviourWarnings } from '../../engine/behaviourEngine';
import { regardFor } from '../../engine/relationshipEngine';
import { BALANCE } from '../../data/balance';
import InfoTap from '../shared/InfoTap';
import UnclearTrait from '../shared/UnclearTrait';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

const TRAIT_SOURCE_LABELS: Record<TraitSource, string> = {
  birth: 'Held from birth',
  event: 'Gained from events',
  behaviour: 'Grown from how they live',
  legacy: 'Earned by a legacy of the house',
  ambition: 'Earned by an ambition fulfilled',
};

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

export function SectionHeading({ title, termId }: { title: string; termId?: string }) {
  const text = <Text style={styles.heading}>{title}</Text>;
  return (
    <View style={styles.headingWrap}>
      {termId ? <InfoTap termId={termId}>{text}</InfoTap> : text}
    </View>
  );
}

export function ActionRow({ title, detail, cost, disabled, onPress }: {
  title: string;
  /** What it does, or why it cannot be done. */
  detail: string;
  cost?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.row, disabled && styles.rowOff]}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
    >
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.small}>{detail}</Text>
      </View>
      {!!cost && <Text style={styles.rowCost}>{cost}</Text>}
    </TouchableOpacity>
  );
}

function Bar({ fill, color, thin }: { fill: number; color: string; thin?: boolean }) {
  return (
    <View style={[styles.track, thin && styles.trackThin]}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, fill))}%`, backgroundColor: color }]} />
    </View>
  );
}

function Skills({ person }: { person: SkillHolder }) {
  const [open, setOpen] = useState<SkillName | null>(null);
  const shown = SKILLS.find(s => s.id === open);
  const breakdown = shown && skillBreakdown(person, shown.id);
  return (
    <>
      <View style={styles.skills}>
        {SKILLS.map(({ id, label }) => {
          // The base as the breakdown shows it, so the colour gives nothing away.
          const { total, parts } = skillBreakdown(person, id);
          const base = parts[0].value;
          return (
            <TouchableOpacity
              key={id}
              style={[styles.skill, open === id && styles.skillOn]}
              onPress={() => setOpen(open === id ? null : id)}
              accessibilityRole="button"
              accessibilityLabel={`${label} ${total}. Show how it is made up`}
              accessibilityState={{ expanded: open === id }}
            >
              <Text style={[styles.skillValue, total < base && styles.bad, total > base && styles.good]}>{total}</Text>
              <Text style={styles.skillName}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {shown && breakdown && (
        <View style={styles.box}>
          {breakdown.parts.map((part, i) => (
            <View key={i} style={styles.line}>
              <Text style={styles.lineText}>{part.label}</Text>
              <Text style={[styles.lineValue, part.source !== 'base' && (part.value < 0 ? styles.bad : styles.good)]}>
                {part.source === 'base' ? part.value : signed(part.value)}
              </Text>
            </View>
          ))}
          <View style={[styles.line, styles.total]}>
            <Text style={styles.lineValue}>{shown.label}</Text>
            <Text style={styles.lineValue}>{breakdown.total}</Text>
          </View>
        </View>
      )}
    </>
  );
}

const seasonsAgo = (turns: number) => (turns <= 0 ? 'this season' : turns === 1 ? 'last season' : `${turns} seasons ago`);

// The glossary ⓘ sits beside each bar, not inside it, so a screen reader can
// reach both.
/** The loyalty or regard bar: the latest cause, and the rest when tapped. */
function Standing({ heading, label, value, fill, color, causes, turn, note }: {
  heading: React.ReactNode;
  /** Spoken for the bar. */
  label: string;
  value: string;
  fill: number;
  color: string;
  causes: StandingCause[];
  turn: number;
  note: string;
}) {
  const [open, setOpen] = useState(false);
  const change = (c: StandingCause) => (
    <Text style={styles.lineText}>
      {c.text} <Text style={c.amount < 0 ? styles.bad : styles.good}>{signed(c.amount)}</Text>
    </Text>
  );
  return (
    <View style={styles.bar}>
      <View style={styles.line}>
        <View style={styles.lineWrap}>{heading}</View>
        <Text style={styles.lineValue}>{value}</Text>
      </View>
      <TouchableOpacity
        style={styles.barTouch}
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={`${label}. Show causes`}
        accessibilityState={{ expanded: open }}
      >
        <Bar fill={fill} color={color} />
        {!open && causes.length > 0 && change(causes[0])}
      </TouchableOpacity>
      {open && (
        <View style={styles.box}>
          {causes.map(c => (
            <View key={`${c.turn}:${c.text}`} style={styles.line}>
              {change(c)}
              <Text style={styles.small}>{seasonsAgo(turn - c.turn)}</Text>
            </View>
          ))}
          <Text style={styles.small}>{causes.length ? note : `Nothing has changed it lately. ${note}`}</Text>
        </View>
      )}
    </View>
  );
}

const STAGE_COLORS: Record<LoyaltyStage, string> = {
  loyal: COLORS.laurel,
  wavering: COLORS.goldBorder,
  defiant: COLORS.crimson,
  estranged: COLORS.crimson,
};

function Loyalty({ value, causes, turn }: { value: number; causes: StandingCause[]; turn: number }) {
  const stage = loyaltyStage(value);
  const word = LOYALTY_STAGE_NAMES[stage];
  return (
    <Standing
      heading={<>
        <InfoTap termId="loyalty"><Text style={[styles.lineText, styles.strong]}>Loyalty</Text></InfoTap>
        <Text style={styles.lineText}> · </Text>
        <InfoTap termId={`loyalty-${stage}`}><Text style={styles.lineText}>{word}</Text></InfoTap>
      </>}
      label={`Loyalty ${value}, ${word}`}
      value={String(value)}
      fill={value}
      color={STAGE_COLORS[stage]}
      causes={causes}
      turn={turn}
      note={stage === 'loyal' ? 'Loyalty runs from 0 to 100.' : 'Every skill is reduced.'}
    />
  );
}

function Regard({ value, causes, turn }: { value: number; causes: StandingCause[]; turn: number }) {
  const word = regardFor(value);
  return (
    <Standing
      heading={
        <InfoTap termId="regard">
          <Text style={styles.lineText}><Text style={styles.strong}>Regard</Text> · {word}</Text>
        </InfoTap>
      }
      label={`Regard ${value}, ${word}`}
      value={value > 0 ? `+${value}` : String(value)}
      fill={(value + 100) / 2}
      color={value < 0 ? COLORS.terracotta : COLORS.laurel}
      causes={causes}
      turn={turn}
      note="Regard runs from −100 to 100."
    />
  );
}

function Strain({ value, causes, warnings }: { value: number; causes: string[]; warnings: string[] }) {
  const { max, warnAt, dangerAt } = BALANCE.strain;
  const word = value >= dangerAt ? 'heavy' : value >= warnAt ? 'watch it' : value > 0 ? 'some' : 'none';
  return (
    <View style={styles.bar}>
      <View style={styles.line}>
        <InfoTap termId="strain">
          <Text style={styles.lineText}>Strain · {word}</Text>
        </InfoTap>
        <Text style={styles.lineValue} accessibilityLabel={'Strain ' + value + ' of ' + max + ', ' + word}>{value}</Text>
      </View>
      <Bar thin fill={(value / max) * 100} color={value >= warnAt ? COLORS.crimson : COLORS.parchmentMid} />
      {causes.length > 0 && <Text style={styles.small}>{causes.join(' · ')}</Text>}
      {warnings.map(w => <Text key={w} style={styles.small}>{w}</Text>)}
    </View>
  );
}

/** `ofHouse`: one of the player's house, for whom season bonuses are paid. */
function Traits({ traits: all, ofHouse }: { traits: HeldTrait[]; ofHouse: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const traits = knownTraits(all);
  const unclear = hasHiddenTrait({ traits: all });
  const held = traits.find(t => t.id === open);
  const def = held && getTrait(held.id);
  const mods = Object.entries(def?.skillModifiers ?? {})
    .map(([skill, value]) => `${signed(value as number)} ${SKILLS.find(s => s.id === skill)?.label ?? skill}`)
    .join(' · ');
  const season = ofHouse ? traitBonusText(def?.resourceBonuses ?? {}) : '';
  if (all.length === 0) return null;
  return (
    <>
      <View style={styles.chips}>
        {traits.map(({ id }) => {
          const trait = getTrait(id);
          const name = trait?.name ?? id;
          return (
            <View key={id} style={styles.chip}>
              {trait && <Text accessibilityLabel={`${name} icon`}>{trait.icon}</Text>}
              <Text style={styles.chipName}>{name}</Text>
              <TouchableOpacity
                style={[styles.chipInfo, open === id && styles.chipInfoOn]}
                onPress={() => setOpen(open === id ? null : id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`What ${name} does`}
                accessibilityState={{ expanded: open === id }}
              >
                <Text style={[styles.chipInfoText, open === id && styles.chipInfoTextOn]}>i</Text>
              </TouchableOpacity>
            </View>
          );
        })}
        {unclear && <UnclearTrait />}
        <InfoTap termId="trait"><Text style={styles.small}>Traits</Text></InfoTap>
      </View>
      {held && def && (
        <View style={styles.box}>
          <Text style={styles.italic}>{def.description}</Text>
          {!!mods && <Text style={styles.small}>{mods}</Text>}
          {!!season && <Text style={styles.small}>{season} each season</Text>}
          <Text style={styles.small}>{TRAIT_SOURCE_LABELS[held.source]}{held.from ? `: ${held.from}` : ''}</Text>
        </View>
      )}
    </>
  );
}

interface Props {
  portrait: React.ReactNode;
  name: string;
  /** Role, age and house; then office. */
  lines: React.ReactNode[];
  status: PersonStatus;
  person: SkillHolder;
  /** A clan leader's regard for the house. */
  regard?: number;
  /** A relative's loyalty; the pater has none. */
  loyalty?: number;
  /** What has lately moved the regard or loyalty, newest first. */
  standingCauses?: StandingCause[];
  /** The current turn, to date the causes. */
  turn: number;
  strain: number;
  /** What has lately raised it. */
  strainCauses: string[];
  /** What high strain does to them; only the paterfamilias suffers for it. */
  strainWarning?: string;
  /** Their traits bring the house its season bonuses. Family only; by default
   *  whoever has no regard. */
  ofHouse?: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export default function CharacterView({
  portrait, name, lines, status, person, regard, loyalty, standingCauses = [], turn, strain, strainCauses,
  strainWarning, ofHouse = regard === undefined, onClose, children,
}: Props) {
  return (
    <View>
      <View style={styles.head}>
        {portrait}
        <View style={styles.who}>
          <Text style={styles.name} accessibilityRole="header">{name}</Text>
          {lines.map((line, i) => (
            <View key={i} style={styles.lineWrap}>
              {typeof line === 'string' ? <Text style={styles.small}>{line}</Text> : line}
            </View>
          ))}
          <Text style={[styles.status, status.alert && styles.statusAlert]}>{status.label}</Text>
        </View>
        <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
          <Text style={styles.closeText}>×</Text>
        </TouchableOpacity>
      </View>
      {!!status.detail && <Text style={[styles.small, styles.bad]}>{status.detail}</Text>}

      <Skills person={person} />
      {regard !== undefined && <Regard value={regard} causes={standingCauses} turn={turn} />}
      {loyalty !== undefined && <Loyalty value={loyalty} causes={standingCauses} turn={turn} />}
      <Strain
        value={strain}
        causes={strainCauses}
        warnings={[...behaviourWarnings(person), ...(strainWarning ? [strainWarning] : [])]}
      />
      <Traits traits={person.traits ?? []} ofHouse={ofHouse} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: SPACING.sm },
  who: { flex: 1, alignItems: 'flex-start' },
  lineWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  name: { color: COLORS.parchmentText, fontFamily: FONTS.display, fontSize: 17 },
  status: {
    color: COLORS.parchmentText, backgroundColor: COLORS.portraitPlaceholder, borderRadius: RADIUS.lg,
    overflow: 'hidden', paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs / 2, marginTop: SPACING.xs,
    fontFamily: FONTS.ui, fontSize: 11, fontWeight: '700',
  },
  statusAlert: { backgroundColor: COLORS.crimson, color: COLORS.marble },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: COLORS.parchmentMid, fontSize: 24 },
  small: { color: COLORS.parchmentMid, fontFamily: FONTS.ui, fontSize: 11, lineHeight: 16 },
  italic: { color: COLORS.parchmentDark, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, lineHeight: 17 },
  strong: { fontWeight: '700' },
  bad: { color: COLORS.crimson },
  good: { color: COLORS.laurel },
  skills: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.sm },
  skill: {
    flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: COLORS.parchmentBorder, borderRadius: RADIUS.md,
  },
  skillOn: { borderColor: COLORS.crimson, borderWidth: 2 },
  skillValue: { color: COLORS.parchmentText, fontFamily: FONTS.ui, fontSize: 20, fontWeight: '700' },
  skillName: { color: COLORS.parchmentMid, fontFamily: FONTS.ui, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },
  box: {
    borderWidth: 1, borderColor: COLORS.parchmentBorder, borderRadius: RADIUS.md,
    padding: SPACING.sm, marginTop: SPACING.xs,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
  total: { borderTopWidth: 1, borderTopColor: COLORS.parchmentBorder },
  lineText: { color: COLORS.parchmentText, fontFamily: FONTS.ui, fontSize: 12, lineHeight: 19 },
  lineValue: { color: COLORS.parchmentText, fontFamily: FONTS.ui, fontSize: 12, fontWeight: '700' },
  bar: { marginTop: SPACING.sm },
  barTouch: { paddingVertical: SPACING.xs },
  track: { height: 9, borderRadius: RADIUS.md, overflow: 'hidden', backgroundColor: COLORS.portraitPlaceholder, marginVertical: SPACING.xs / 2 },
  trackThin: { height: 5 },
  fill: { height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.sm },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, borderWidth: 1, borderColor: COLORS.goldBorder,
    borderRadius: RADIUS.lg, paddingLeft: SPACING.sm, paddingRight: SPACING.xs, paddingVertical: SPACING.xs,
  },
  chipName: { color: COLORS.parchmentText, fontFamily: FONTS.bodyRegular, fontSize: 11, fontWeight: '700' },
  chipInfo: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: COLORS.parchmentMid,
    alignItems: 'center', justifyContent: 'center',
  },
  chipInfoOn: { backgroundColor: COLORS.parchmentText },
  chipInfoText: { color: COLORS.parchmentText, fontFamily: FONTS.body, fontSize: 12, fontWeight: '700' },
  chipInfoTextOn: { color: COLORS.parchment },
  headingWrap: { flexDirection: 'row', marginTop: SPACING.md, marginBottom: SPACING.xs },
  heading: { color: COLORS.goldBorder, fontFamily: FONTS.display, fontSize: 11, letterSpacing: 2 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44, paddingVertical: SPACING.xs,
    borderBottomWidth: 1, borderBottomColor: COLORS.parchmentBorder,
  },
  rowOff: { opacity: 0.5 },
  rowBody: { flex: 1 },
  rowTitle: { color: COLORS.parchmentText, fontFamily: FONTS.bodyRegular, fontSize: 13, fontWeight: '700' },
  rowCost: { color: COLORS.parchmentText, fontFamily: FONTS.ui, fontSize: 12, fontWeight: '700' },
});

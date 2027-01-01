// A relative's or leader's personal ambition in their character view: how much
// is known, and what would show more. Reads nothing from the store.

import React from 'react';
import { Text, StyleSheet } from 'react-native';
import type { PersonalAmbition } from '../../models/ambition';
import { ambitionShown, revealAdvice, KNOWLEDGE_NAMES } from '../../engine/personalAmbitionEngine';
import { SectionHeading } from './CharacterView';
import { COLORS, FONTS } from '../../utils/theme';

export default function PersonAmbition({ person, closeness, canStudy }: {
  person: { personalAmbition?: PersonalAmbition | null };
  closeness: Parameters<typeof revealAdvice>[0];
  canStudy: boolean;
}) {
  const { knowledge, text } = ambitionShown(person);
  return (
    <>
      <SectionHeading title="AMBITION" termId="personal-ambition" />
      <Text style={styles.step}>{KNOWLEDGE_NAMES[knowledge]}</Text>
      {!!text && <Text style={styles.text}>{text}</Text>}
      {knowledge !== 'known' && <Text style={styles.advice}>{revealAdvice(closeness, canStudy && !!person.personalAmbition)}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  step: { color: COLORS.parchmentText, fontFamily: FONTS.display, fontSize: 13 },
  text: { color: COLORS.parchmentDark, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12 },
  advice: { color: COLORS.parchmentMid, fontFamily: FONTS.ui, fontSize: 11, lineHeight: 16 },
});

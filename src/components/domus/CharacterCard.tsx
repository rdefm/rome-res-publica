import { effectiveSkill } from '../../engine/skillEngine';
import { getTrait, traitIds } from '../../engine/traitEngine';
import React from 'react';
import { View, Text, ImageBackground, TouchableOpacity, StyleSheet } from 'react-native';
import type { Character } from '../../models/character';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { PARCHMENT_TEXT } from '../shared/ParchmentCard';
import PortraitRoundel from '../shared/PortraitRoundel';
import InfoTap from '../shared/InfoTap';
import { characterPortraitSubject } from '../../engine/portraitEngine';

const PARCHMENT_IMG = require('../../assets/images/card-parchment-cropped.png');

interface CharacterCardProps {
  character: Character;
  selected: boolean;
  onPress: () => void;
}

function traitColor(trait: string): string {
  switch (trait) {
    case 'aggressive': return COLORS.crimson;
    case 'ambitious':  return '#8B6914';
    case 'cautious':   return COLORS.senatBlue;
    case 'content':    return COLORS.laurel;
    default:           return '#6a5a4a';
  }
}

export default function CharacterCard({ character, selected, onPress }: CharacterCardProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={styles.touchable}
    >
      <ImageBackground
        source={PARCHMENT_IMG}
        resizeMode="cover"
        style={styles.bg}
        imageStyle={styles.bgImage}
      >
        {/* Row: portrait | info */}
        <View style={styles.row}>
          {/* Portrait */}
          <View style={styles.portraitWrap}>
            <PortraitRoundel subject={characterPortraitSubject(character)} size={96} shape="square" frame="plain" />
          </View>

          {/* Text info */}
          <View style={styles.info}>
            <Text style={styles.name}>{character.name}</Text>
            <Text style={styles.role}>
              {character.role.charAt(0).toUpperCase() + character.role.slice(1)} · Age {character.age}
            </Text>
            {character.isPlayer && (
              <InfoTap termId="strain">
                <Text style={styles.stats}>
                  Strain {character.strain ?? 0}{character.illSeasons ? ' · Ill' : ''}
                </Text>
              </InfoTap>
            )}
            <View style={styles.traits}>
              {traitIds(character).map(id => (
                <View key={id} style={[styles.badge, { borderColor: traitColor(id) }]}>
                  <Text style={[styles.badgeText, { color: traitColor(id) }]}>
                    {getTrait(id)?.name ?? id}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.stats}>
              {(['rhetoric', 'martial', 'intrigus'] as const)
                .map(sk => `${sk.slice(0, 3).toUpperCase()} ${effectiveSkill(character, sk)}`)
                .join('  ')}
            </Text>
          </View>
        </View>
      </ImageBackground>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  touchable: {
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    borderRadius: 4,
    overflow: 'hidden',
  },
  bg: {
    // ImageBackground sizes to its children — no explicit height needed
  },
  bgImage: {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  // The single row that holds everything
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.sm + 2,
  },
  portraitWrap: {
    marginRight: SPACING.sm,
    flexShrink: 0,
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: FONTS.display,
    fontSize: 16,
    color: PARCHMENT_TEXT.heading,
  },
  role: {
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
    color: PARCHMENT_TEXT.muted,
    marginTop: 1,
  },
  traits: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  badge: {
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.35)',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  badgeText: {
    fontFamily: FONTS.ui,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  stats: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: PARCHMENT_TEXT.body,
    marginTop: 4,
    letterSpacing: 0.5,
  },
});

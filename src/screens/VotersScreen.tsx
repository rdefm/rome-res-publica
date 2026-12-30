// v2 ticket 39 — where the player stands with the voter blocks, one kind of
// vote at a time. Read-only: the sums are engine/standingEngine.ts.

import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import InfoTap from '../components/shared/InfoTap';
import { useGameStore } from '../state/gameStore';
import { getBlockStandings, standingLeans } from '../engine/standingEngine';
import { VOTE_TYPES } from '../data/voteStanding';
import { VOTE_ASSEMBLIES } from '../data/voteBlocks';
import type { AssemblyId, VoteBlockId, VoteType } from '../models/vote';
import { COLORS, FONTS, SPACING, RADIUS, CONTENT_PADDING_BOTTOM } from '../utils/theme';

const ASSEMBLY_TERMS: Record<AssemblyId, string> = {
  centuries: 'assembly-centuries',
  tribes:    'assembly-tribes',
  plebs:     'assembly-plebs',
};

const BLOCK_TERMS: Record<VoteBlockId, string> = {
  cavalry: 'block-cavalry',
  first:   'block-first-class',
  second:  'block-middle-classes',
  third:   'block-middle-classes',
  fourth:  'block-middle-classes',
  fifth:   'block-middle-classes',
  unarmed: 'block-unarmed',
  city:    'block-city-tribes',
  country: 'block-country-tribes',
};

/** Points to show: a small source never reads as nothing. */
const formatPoints = (points: number) => (points < 1 ? points.toFixed(1) : String(Math.round(points)));

export default function VotersScreen() {
  const [voteType, setVoteType] = useState<VoteType>(VOTE_TYPES[0].id);
  const clients = useGameStore(s => s.clients);
  const obligations = useGameStore(s => s.obligations);
  const clans = useGameStore(s => s.clans);
  const honouredDead = useGameStore(s => s.honouredDead);
  const house = useGameStore(s => s.house);
  const denarii = useGameStore(s => s.denarii);
  const munificenceUsage = useGameStore(s => s.munificenceUsage);
  const turnNumber = useGameStore(s => s.turnNumber);
  const familyRank = useGameStore(s => s.familyRank);

  const { assembly } = VOTE_TYPES.find(t => t.id === voteType)!;
  const { name, patriciansVote } = VOTE_ASSEMBLIES[assembly];
  const standings = getBlockStandings({
    clients, obligations, clans, honouredDead, house, denarii, munificenceUsage, turnNumber, familyRank,
  }, assembly);
  const leans = standingLeans(standings);
  const votesOn = VOTE_TYPES.filter(t => t.assembly === assembly).map(t => t.name).join(' · ');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.selector}>
        {VOTE_TYPES.map(t => (
          <TouchableOpacity
            key={t.id}
            style={[styles.chip, t.id === voteType && styles.chipActive]}
            onPress={() => setVoteType(t.id)}
            activeOpacity={0.75}
          >
            <Text style={[styles.chipText, t.id === voteType && styles.chipTextActive]}>{t.name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <InfoTap termId={ASSEMBLY_TERMS[assembly]}>
        <Text style={styles.heading}>DECIDED BY THE {name.toUpperCase()}</Text>
      </InfoTap>
      {!patriciansVote && familyRank === 'patrician' && (
        <Text style={styles.note}>
          As a patrician you have no vote here. Only your clients and your ties with plebeians speak for you, with far less weight.
        </Text>
      )}

      {standings.map(({ block, sway, sources }) => (
        <View key={block.id} style={styles.card}>
          <View style={styles.row}>
            <InfoTap termId={BLOCK_TERMS[block.id]}>
              <Text style={styles.blockName}>{block.name}</Text>
            </InfoTap>
            <InfoTap termId="sway">
              <Text style={styles.sway}>Sway +{formatPoints(sway)}</Text>
            </InfoTap>
          </View>
          <Text style={styles.meta}>
            {block.units} {block.units === 1 ? 'vote' : 'votes'} · leans {Math.round(leans[block.id]! * 100)}% your way
          </Text>
          <Text style={styles.meta}>Votes on: {votesOn}</Text>
          {sources.length === 0 ? (
            <Text style={styles.none}>Nothing of yours moves them yet.</Text>
          ) : (
            sources.map((source, i) => (
              <View key={`${source.kind}-${i}`} style={styles.row}>
                <Text style={styles.source}>{source.label}</Text>
                <Text style={styles.source}>+{formatPoints(source.points)}</Text>
              </View>
            ))
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: SPACING.md, paddingBottom: CONTENT_PADDING_BOTTOM, gap: SPACING.sm },
  selector: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  chip: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panelSurface,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.sm,
  },
  chipActive: { backgroundColor: COLORS.panelElevated, borderColor: COLORS.gold },
  chipText: { fontFamily: FONTS.ui, fontSize: 11, color: COLORS.dust },
  chipTextActive: { color: COLORS.gold },
  heading: { fontFamily: FONTS.display, fontSize: 12, color: COLORS.gold },
  note: { fontFamily: FONTS.ui, fontSize: 12, color: COLORS.dust },
  card: {
    backgroundColor: COLORS.parchment,
    borderWidth: 2,
    borderColor: COLORS.parchmentBorder,
    padding: SPACING.sm,
    gap: SPACING.xs,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACING.sm },
  blockName: { fontFamily: FONTS.display, fontSize: 14, color: COLORS.parchmentText },
  sway: { fontFamily: FONTS.ui, fontSize: 13, color: COLORS.parchmentText },
  meta: { fontFamily: FONTS.ui, fontSize: 11, color: COLORS.parchmentMid },
  none: { fontFamily: FONTS.ui, fontSize: 12, color: COLORS.parchmentDark },
  source: { fontFamily: FONTS.ui, fontSize: 12, color: COLORS.parchmentDark, flexShrink: 1 },
});

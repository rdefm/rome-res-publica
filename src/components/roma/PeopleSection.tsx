// The People section: the dossier, and the clans as a grid of tiles.

import React from 'react';
import { View, Text, ScrollView, StyleSheet, ImageBackground, Dimensions } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import type { RomaView } from '../../engine/romaSummaryEngine';
import type { RomaSheetRef } from '../../models/agenda';
import ClanGridTile from '../forum/ClanGridTile';
import SummaryRow, { SummaryHeading } from '../shared/SummaryRow';
import { forumAssets } from '../../utils/forumAssets';
import { COLORS, FONTS, SPACING, CONTENT_PADDING_BOTTOM } from '../../utils/theme';

// An explicit pixel height: `aspectRatio` with a percentage width drew the
// banner far taller than asked inside a nested flex chain.
const BANNER_HEIGHT = Math.round(Dimensions.get('window').width / 2);

export default function PeopleSection({ view, onOpen }: {
  view: RomaView;
  onOpen: (sheet: RomaSheetRef) => void;
}) {
  const clans = useGameStore(s => s.clans);
  const campaigning = useGameStore(s => s.campaigning);
  const expandClan = useGameStore(s => s.expandClan);
  const { dossier, hotClans } = view.people;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {forumAssets.headerBanner && (
        <ImageBackground source={forumAssets.headerBanner} style={styles.banner} resizeMode="cover">
          <Text style={styles.title}>FORUM</Text>
          <Text style={styles.subtitle}>
            {campaigning ? 'Campaign Active — Canvass at Midday' : 'Clans & Political Alliances'}
          </Text>
        </ImageBackground>
      )}
      <View style={styles.body}>
        <SummaryRow
          title={dossier.title}
          summary={dossier.summary}
          hot={dossier.hot}
          onPress={() => onOpen(dossier.sheet)}
        />

        <SummaryHeading label="GENTES" />
        <Text style={styles.intro}>
          Each clan is led by individual men of influence. Build relationships with them personally to
          shift their votes and allegiance.
        </Text>
        <View style={styles.grid}>
          {clans.map(clan => (
            <ClanGridTile
              key={clan.id}
              clan={clan}
              hot={hotClans.includes(clan.id)}
              onPress={() => { expandClan(clan.id); onOpen({ kind: 'clan', id: clan.id }); }}
            />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingBottom: CONTENT_PADDING_BOTTOM },
  banner: { width: '100%', height: BANNER_HEIGHT, justifyContent: 'flex-end', padding: SPACING.md, overflow: 'hidden' },
  title: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    color: COLORS.dust,
    fontFamily: FONTS.ui,
    fontSize: 11,
    letterSpacing: 1,
    marginTop: 2,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  body: { padding: SPACING.md },
  intro: {
    color: COLORS.dust,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});

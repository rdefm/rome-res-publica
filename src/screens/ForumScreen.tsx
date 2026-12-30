import React from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  ImageBackground, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../state/gameStore';
import ClanGridTile from '../components/forum/ClanGridTile';
import ClanDetailZone from '../components/forum/ClanDetailZone';
import DossierPanel from '../components/forum/DossierPanel';
import { forumAssets } from '../utils/forumAssets';
import { COLORS, FONTS, SPACING, CONTENT_PADDING_BOTTOM } from '../utils/theme';

// Forum redesign, Chunk C1 (revised) — explicit pixel height computed once
// from screen width, not `aspectRatio` + `width: '100%'`. That combination
// rendered the header banner far taller than its 10:3 ratio (bleeding down
// behind the intro text and the whole clan grid) — the same "percentage-
// based sizing is unreliable inside a nested flex chain" class of bug
// components/shared/FrescoBackground.tsx's own header comment documents
// (it works around it by measuring and rendering at an explicit pixel
// size instead of a percentage/aspectRatio). Same fix here, simpler case:
// full device width is already known synchronously via Dimensions, so no
// onLayout measurement round-trip is needed.
const { width: FORUM_SCREEN_W } = Dimensions.get('window');
// Deliberately taller than the source image's own ~10:3 ratio — resizeMode
// "cover" fills this box by cropping overflow, so a taller box crops more
// off the image's left/right edges, which both enlarges it on screen and
// tightens the crop onto its central focal point (the temple facade).
const HEADER_BANNER_HEIGHT = Math.round(FORUM_SCREEN_W / 2);

// ─── ForumScreen ──────────────────────────────────────────────────────────────

export default function ForumScreen() {
  const clans = useGameStore(s => s.clans);
  const campaigning = useGameStore(s => s.campaigning);
  const expandedClanId = useGameStore(s => s.expandedClanId);
  const expandClan = useGameStore(s => s.expandClan);

  // Forum redesign, Chunk C0 — expandedClanId already models "one clan
  // selected at a time" (plans/forum-redesign.md Finding 1); the grid+detail
  // split below is a pure layout change, no new store state.
  const selectedClan = clans.find(c => c.id === expandedClanId) ?? null;

  // Forum redesign, Chunk C1 (revised) — a fixed-height header banner
  // (10:3, forumAssets.headerBanner) instead of a full-screen background
  // (see forumAssets.ts's header comment for why a full-bleed image was
  // reverted: Forum's scrollable body is almost entirely opaque panels, so
  // most of a tall background would sit permanently hidden behind them).
  // Undefined until real art lands — falls back to today's plain bordered
  // header for that case.
  const headerContent = (
    <>
      <Text style={styles.title}>FORUM</Text>
      <Text style={styles.subtitle}>
        {campaigning ? 'Campaign Active — Canvass at Midday' : 'Clans & Political Alliances'}
      </Text>
    </>
  );

  const screenContent = (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: CONTENT_PADDING_BOTTOM }}
      >
        {/* Phase 4, Chunk P4-B — self-hides when there's nothing to show */}
        <DossierPanel />

        <Text style={styles.sectionLabel}>GENTES — CLAN DIRECTORY</Text>
        <Text style={styles.intro}>
          Each clan is led by individual men of influence. Build relationships with them personally to
          shift their votes and allegiance.
        </Text>

        {/* Forum redesign, Chunk C0 — a fixed, always-visible clan grid
            replaces the old per-clan accordion. Selecting a tile swaps
            ClanDetailZone's content below; the grid itself never scrolls
            away, so switching clans costs zero scrolling past others'
            collapsed cards. */}
        <View style={styles.clanGrid}>
          {clans.map((clan) => (
            <ClanGridTile
              key={clan.id}
              clan={clan}
              isSelected={expandedClanId === clan.id}
              onPress={() => expandClan(clan.id)}
            />
          ))}
        </View>

        {selectedClan ? (
          <ClanDetailZone clan={selectedClan} />
        ) : (
          <Text style={styles.selectHint}>Select a clan above to see its leaders.</Text>
        )}
      </ScrollView>
    </>
  );

  return (
    // Mobile QA fix (2026-07) — the header banner used to be a child of the
    // left/right-inset SafeAreaView below, which meant those insets ate into
    // its width on devices that report one, cropping it short of the true
    // right edge. Every other full-bleed image in the app (Domus/Cursus)
    // sits outside its screen's SafeAreaView for exactly this reason (see
    // FrescoBackground.tsx's own header comment); same fix here, done as a
    // split (banner-or-fallback outside, SafeAreaView around just the
    // scrollable content) rather than removing the SafeAreaView outright, so
    // styles.screen's existing paddingTop/marginTop relationship (see that
    // comment below) is untouched.
    <View style={styles.screen}>
      {forumAssets.headerBanner ? (
        <ImageBackground source={forumAssets.headerBanner} style={styles.headerBanner} resizeMode="cover">
          {headerContent}
        </ImageBackground>
      ) : (
        <View style={styles.header}>
          {headerContent}
        </View>
      )}
      <SafeAreaView style={styles.safeContent} edges={['left', 'right']}>
        {screenContent}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  safeContent: { flex: 1 },
  header: { padding: SPACING.md, borderBottomColor: COLORS.border, borderBottomWidth: 1 },
  // Forum redesign, Chunk C1 (revised) — matches forumAssets.headerBanner's
  // asset. Explicit pixel height (HEADER_BANNER_HEIGHT, computed once
  // above) rather than `aspectRatio` — see that constant's comment for why.
  // Text anchored toward the bottom edge, same "float over the art"
  // treatment DomusScreen's header uses over its fresco.
  headerBanner: {
    width: '100%',
    height: HEADER_BANNER_HEIGHT,
    justifyContent: 'flex-end',
    padding: SPACING.md,
    overflow: 'hidden',
  },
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
  scroll: { flex: 1, padding: SPACING.md },
  sectionLabel: {
    color: COLORS.goldDim,
    fontFamily: FONTS.ui,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: SPACING.xs,
  },
  intro: {
    color: COLORS.dust,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 13,
    marginBottom: SPACING.md,
    lineHeight: 18,
  },
  clanGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  selectHint: {
    color: COLORS.dust,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
    textAlign: 'center',
    marginTop: SPACING.md,
    paddingVertical: SPACING.md,
  },
});

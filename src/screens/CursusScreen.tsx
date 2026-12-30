import React, { useEffect, useState } from 'react';
import {
  View, Text, Image, ScrollView, StyleSheet, TouchableOpacity, Modal, Pressable, LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../state/gameStore';
import { seasonsLeft } from '../engine/officeTerms';
import { OFFICES, TRIBUNE_OFFICE } from '../data/offices';
import type { Character } from '../models/character';
import ParchmentCard, { PARCHMENT_TEXT } from '../components/shared/ParchmentCard';
import CandidateHeader from '../components/cursus/CandidateHeader';
import OfficeCard from '../components/cursus/OfficeCard';
import OfficeActionsModal from '../components/cursus/OfficeActionsModal';
import ActionButton from '../components/cursus/ActionButton';
import StatusSeal from '../components/shared/StatusSeal';
import type { OfficeStatus } from '../engine/officeStatus';
import FrescoBackground from '../components/shared/FrescoBackground';
import GildedPanel from '../components/shared/GildedPanel';
import ElectionPanel from '../components/cursus/ElectionPanel';
import { COLORS, FONTS, SPACING, RADIUS, CONTENT_PADDING_BOTTOM } from '../utils/theme';
import { cursusAssets } from '../utils/cursusAssets';
import InfoTap from '../components/shared/InfoTap';

// ─── Action button + Office card ───────────────────────────────────────────────
// Chunk C4 of cursus-visual-redesign-plan.md — both extracted to
// components/cursus/ (ActionButton.tsx, OfficeCard.tsx). ActionButton is
// still used directly below by TribunePanel; OfficeCard replaces the old
// inline OfficeRung (per-character status via engine/officeStatus.ts, a
// StatusSeal, and a whole-card tap that opens OfficeActionsModal instead of
// the old always-inline action list).

// ─── Tribune panel ─────────────────────────────────────────────────────────────
// Separate from the Cursus ladder — Tribune is a parallel path.

function TribunePanel({ character }: { character: Character }) {
  const tribuneHolder = useGameStore(s => s.tribuneHolder);
  const tribuneImmunity = useGameStore(s => s.tribuneImmunity);
  const tribuneSeasonsServed = useGameStore(s => s.tribuneSeasonsServed);
  const tribuneCandidateId = useGameStore(s => s.tribuneCandidateId);
  const family = useGameStore(s => s.family);
  const declareTribuneCandidate = useGameStore(s => s.declareTribuneCandidate);
  const [modalOpen, setModalOpen] = useState(false);
  // Mobile QA fix (2026-07) — same measured-size fix as OfficeCard.tsx's
  // iconBoxSize/onIconSlotLayout (see that file's comment for why): a
  // percentage/absolute-fill Image inside a stretch-height slot doesn't
  // reliably get a definite box in every renderer.
  const [iconBoxSize, setIconBoxSize] = useState<{ width: number; height: number } | null>(null);
  const onIconSlotLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setIconBoxSize({ width, height });
  };

  const campaigning = useGameStore(s => s.campaigning);
  const campaigningCharacterId = useGameStore(s => s.campaigningCharacterId);
  const isHolder      = tribuneHolder === character.id;
  const isCandidate   = tribuneCandidateId === character.id;
  const someoneElseHolds    = tribuneHolder !== null && tribuneHolder !== character.id;
  const someoneElseRunning  = tribuneCandidateId !== null && tribuneCandidateId !== character.id;
  const holderName    = someoneElseHolds
    ? (family.find((c: Character) => c.id === tribuneHolder)?.name ?? 'Another family member')
    : null;
  const candidateName = someoneElseRunning
    ? (family.find((c: Character) => c.id === tribuneCandidateId)?.name ?? 'Another family member')
    : null;

  // Eligibility: he holds no office of his own. No age bars a candidate.
  const noOtherOffice = !character.officeId;
  // A kinsman may stand while another still holds it: that term ends before the count.
  const tribuneFree   = tribuneCandidateId === null;
  // No man stands in both races.
  const standingElsewhere = campaigning !== null && campaigningCharacterId === character.id;
  const isEligible    = noOtherOffice && tribuneFree && !standingElsewhere && !isHolder && !isCandidate;

  const seasonsLeft = isHolder ? Math.max(0, TRIBUNE_OFFICE.termSeasons - (tribuneSeasonsServed ?? 0)) : 0;
  const tribuneIconImg = cursusAssets.officeIcon(TRIBUNE_OFFICE.id);

  // Chunk G of cursustabuifixesplan.md — TribuneStatus equivalent to
  // engine/officeStatus.ts's OfficeStatus (Tribune isn't on the ladder that
  // engine tracks, so there's no getOfficeStatus() call to reuse here; this
  // mirrors its {status, reason} shape from the eligibility booleans above).
  let tribuneStatus: OfficeStatus;
  let tribuneReason: string | undefined;
  if (isHolder) {
    tribuneStatus = 'held';
  } else if (isCandidate) {
    tribuneStatus = 'active';
  } else if (isEligible) {
    tribuneStatus = 'eligible';
  } else {
    tribuneStatus = 'locked';
    tribuneReason = someoneElseHolds
      ? `Held by ${holderName}`
      : someoneElseRunning
        ? `${candidateName} running`
        : !noOtherOffice
          ? 'Already holds an office'
          : standingElsewhere
            ? 'Standing for another office'
            : undefined;
  }

  return (
    <>
      <TouchableOpacity activeOpacity={0.85} onPress={() => setModalOpen(true)}>
        <ParchmentCard style={tp.container} contentStyle={tp.inner}>
          {/* Mobile QA fix (2026-07) — brought to icon/layout parity with
              OfficeCard.tsx's cardRow/iconSlot: a real office icon (or the
              emoji fallback) now owns the card's full-height left column via
              cardRow's alignItems: 'stretch', instead of a small inline
              emoji in the header row. Everything that used to be a sibling
              of the header row (desc, sealRow, holder/candidate/ineligible
              sections) now lives in rightCol alongside it. */}
          <View style={tp.cardRow}>
            <View style={tp.iconSlot} onLayout={onIconSlotLayout}>
              {tribuneIconImg ? (
                iconBoxSize && (
                  <Image
                    source={tribuneIconImg}
                    style={{ width: iconBoxSize.width, height: iconBoxSize.height }}
                    resizeMode="contain"
                  />
                )
              ) : (
                <Text style={tp.icon}>✊</Text>
              )}
            </View>

            <View style={tp.rightCol}>
              <View style={tp.header}>
                <View style={tp.info}>
                  <InfoTap termId="tribune">
                    <Text style={tp.name}>Tribune of the Plebs</Text>
                  </InfoTap>
                  <Text style={tp.latin}>Tribunus Plebis · Parallel Path</Text>
                  <Text style={tp.meta}>Usual age {TRIBUNE_OFFICE.usualAge} · {TRIBUNE_OFFICE.seats} Tribunes · {TRIBUNE_OFFICE.termSeasons} seasons</Text>
                </View>
                {isHolder && (
                  <View style={tp.badge}><Text style={tp.badgeText}>IN OFFICE</Text></View>
                )}
                {isCandidate && (
                  <View style={[tp.badge, tp.badgePending]}><Text style={tp.badgeText}>CANDIDACY</Text></View>
                )}
                {isEligible && (
                  <TouchableOpacity
                    style={tp.declareBtn}
                    onPress={() => declareTribuneCandidate(character.id)}
                  >
                    <Text style={tp.declareBtnText}>DECLARE</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={tp.desc}>
                Sacred defender of the plebeian people. Not a rung on the Cursus Honorum —
                a separate office that can be held alongside (or instead of) the normal ladder.
              </Text>

              {/* Chunk G — same tapHint-left/StatusSeal-right layout as OfficeCard
                  (Chunk F), bringing Tribune to parity with the ladder offices. */}
              <View style={tp.sealRow}>
                <Text style={tp.tapHint}>Tap for powers ›</Text>
                <StatusSeal status={tribuneStatus} reason={tribuneReason} />
              </View>

              {/* Current holder view */}
              {isHolder && (
                <>
                  <View style={tp.immunity}>
                    <Text style={tp.immunityText}>🛡 Sacrosanct — trial immunity active</Text>
                    <Text style={tp.seasonsLeft}>{seasonsLeft} season{seasonsLeft !== 1 ? 's' : ''} remaining</Text>
                  </View>
                  <View style={tp.actions}>
                    {TRIBUNE_OFFICE.inOfficeActions?.map(action => (
                      <ActionButton key={action.id} action={action} character={character} />
                    ))}
                  </View>
                </>
              )}

              {/* Pending candidacy view — this character is waiting on the election */}
              {isCandidate && (
                <View style={tp.pending}>
                  <Text style={tp.pendingText}>
                    ⏳ Candidacy declared — the plebs vote by tribes in Winter.
                  </Text>
                  <Text style={tp.pendingSub}>
                    Your standing with the city and country tribes decides it.
                  </Text>
                </View>
              )}

              {/* Another family member already holds Tribune */}
              {someoneElseHolds && (
                <Text style={tp.occupied}>{holderName} is serving as Tribune this term.</Text>
              )}

              {/* Another family member is running */}
              {someoneElseRunning && !someoneElseHolds && (
                <Text style={tp.occupied}>{candidateName} has declared candidacy for Tribune.</Text>
              )}

              {/* Not eligible — show reason */}
              {!isHolder && !isCandidate && !someoneElseHolds && !someoneElseRunning && !isEligible && (
                <Text style={tp.ineligible}>
                  {!noOtherOffice
                    ? `${character.name} already holds an office`
                    : 'Not currently available'}
                </Text>
              )}
            </View>
          </View>
        </ParchmentCard>
      </TouchableOpacity>

      <OfficeActionsModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        office={TRIBUNE_OFFICE}
        character={character}
        status={tribuneStatus}
      />
    </>
  );
}

const tp = StyleSheet.create({
  container: { marginBottom: SPACING.sm },
  inner: { padding: SPACING.sm },
  // Mobile QA fix (2026-07) — same cardRow/iconSlot shape as OfficeCard.tsx's
  // rung styles; the icon's actual pixel size is measured via
  // onIconSlotLayout and passed to <Image> as an explicit style inline (see
  // that file's comment for why a percentage/fill value doesn't work here).
  cardRow: { flexDirection: 'row', alignItems: 'stretch' },
  iconSlot: { width: '32%', alignItems: 'center', justifyContent: 'center', marginRight: SPACING.md },
  icon: { fontSize: 64 },
  rightCol: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1 },
  name: { color: PARCHMENT_TEXT.heading, fontFamily: FONTS.display, fontSize: 15, fontWeight: '700' },
  latin: { color: COLORS.goldDim, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 11 },
  meta: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.ui, fontSize: 10, marginTop: 2 },
  desc: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, marginTop: 6, lineHeight: 16 },
  // Chunk G — same values as OfficeCard.tsx's rung.sealRow/rung.tapHint.
  sealRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: SPACING.sm },
  tapHint: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.ui, fontSize: 9, letterSpacing: 0.3, opacity: 0.8 },
  badge: { backgroundColor: COLORS.gold + '22', borderWidth: 1, borderColor: COLORS.gold, borderRadius: 2, paddingHorizontal: 6, paddingVertical: 2 },
  badgePending: { backgroundColor: COLORS.amber + '22', borderColor: COLORS.amber },
  badgeText: { color: COLORS.gold, fontFamily: FONTS.ui, fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.5 },
  immunity: { marginTop: SPACING.sm, padding: SPACING.sm, backgroundColor: 'rgba(80,140,60,0.12)', borderWidth: 1, borderColor: COLORS.laurel + '88', borderRadius: RADIUS.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  immunityText: { color: COLORS.laurel, fontFamily: FONTS.ui, fontSize: 11 },
  seasonsLeft: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.ui, fontSize: 10 },
  actions: { marginTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: SPACING.sm },
  pending: { marginTop: SPACING.sm, padding: SPACING.sm, backgroundColor: COLORS.amber + '18', borderWidth: 1, borderColor: COLORS.amber + '88', borderRadius: RADIUS.sm },
  pendingText: { color: COLORS.amber, fontFamily: FONTS.display, fontSize: 12, fontWeight: '600' },
  pendingSub: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.ui, fontSize: 10, marginTop: 3 },
  occupied: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, marginTop: SPACING.sm },
  // Same shape as OfficeCard.tsx's rung.applyBtn/rung.applyText — Tribune's
  // action button now sits in the header row like every other office card's
  // CAMPAIGN button, not as a full-width block after the description.
  declareBtn: { backgroundColor: COLORS.amber + '22', borderWidth: 1, borderColor: COLORS.amber, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.sm, paddingVertical: 6, minHeight: 36, justifyContent: 'center' },
  declareBtnText: { color: COLORS.gold, fontFamily: FONTS.display, fontSize: 12, fontWeight: '700' },
  ineligible: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, marginTop: SPACING.sm, opacity: 0.7 },
});

// ─── Office action result modal ───────────────────────────────────────────────

function OfficeActionResultModal() {
  const result = useGameStore(s => s.lastOfficeActionResult);
  const clearOfficeActionResult = useGameStore(s => s.clearOfficeActionResult);

  return (
    <Modal
      visible={result !== null}
      transparent
      animationType="fade"
      onRequestClose={clearOfficeActionResult}
    >
      <Pressable style={orm.backdrop} onPress={clearOfficeActionResult}>
        <Pressable style={orm.card} onPress={() => {}}>
          {/* Prevent backdrop tap from propagating through the card */}
          <Text style={orm.actionName}>{result?.actionName ?? ''}</Text>
          <View style={orm.divider} />
          <Text style={orm.text}>{result?.text ?? ''}</Text>
          <TouchableOpacity style={orm.btn} onPress={clearOfficeActionResult}>
            <Text style={orm.btnText}>Understood</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const orm = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  card: {
    backgroundColor: '#1e1a12',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 400,
  },
  actionName: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: SPACING.sm,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  text: {
    color: PARCHMENT_TEXT.heading,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: SPACING.lg,
  },
  btn: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.gold + '22',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  btnText: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 13,
    fontWeight: '700',
  },
});

// ─── CursusScreen ─────────────────────────────────────────────────────────────

export default function CursusScreen() {
  const cursusLog = useGameStore(s => s.cursusLog);
  const family = useGameStore(s => s.family);
  const familyRank = useGameStore(s => s.familyRank);
  const campaigning = useGameStore(s => s.campaigning);
  const campaigningCharacterId = useGameStore(s => s.campaigningCharacterId);
  const tribuneCandidateId = useGameStore(s => s.tribuneCandidateId);

  const player = family.find(c => c.isPlayer);
  const [selectedCharId, setSelectedCharId] = useState(player?.id ?? '');
  const selectedChar = family.find(c => c.id === selectedCharId) ?? player;

  // An agenda reminder names the man it is about.
  const officesCharacterRequest = useGameStore(s => s.officesCharacterRequest);
  const requestOfficesCharacter = useGameStore(s => s.requestOfficesCharacter);
  useEffect(() => {
    if (officesCharacterRequest) {
      setSelectedCharId(officesCharacterRequest);
      requestOfficesCharacter(null);
    }
  }, [officesCharacterRequest]);
  const tribuneSeasonsServed = useGameStore(s => s.tribuneSeasonsServed);
  const officeDef = [...OFFICES, TRIBUNE_OFFICE].find((o) => o.id === selectedChar?.officeId);
  const officeSeasons = selectedChar ? seasonsLeft(selectedChar, tribuneSeasonsServed) : 0;

  return (
    // FrescoBackground is the outermost element (mirrors DomusScreen's own
    // ImageBackground-then-SafeAreaView pattern) — padding for the resource
    // bar goes on ITS style prop, not on the SafeAreaView, so the image/scrim
    // still render edge-to-edge behind the resource bar while the actual
    // content (header/CandidateHeader/ScrollView) gets pushed down below it.
    <FrescoBackground style={styles.screen}>
      <SafeAreaView style={styles.screen} edges={['left', 'right']}>
        <View style={styles.header}>
          {officeDef ? (
            <>
              <Text style={styles.title}>{officeDef.icon} {officeDef.name.toUpperCase()}</Text>
              <Text style={styles.flavor}>{officeDef.flavor}</Text>
              <Text style={styles.subtitle}>{officeSeasons} season{officeSeasons !== 1 ? 's' : ''} remaining</Text>
            </>
          ) : (
            <>
              <Text style={styles.title}>CURSUS HONORUM</Text>
              <Text style={styles.subtitle}>The Path of Honour</Text>
            </>
          )}
        </View>

        <CandidateHeader selected={selectedCharId} onSelect={setSelectedCharId} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={{ paddingBottom: CONTENT_PADDING_BOTTOM }}
        >
          {selectedChar && campaigning && campaigningCharacterId === selectedChar.id && (
            <ElectionPanel character={selectedChar} officeId={campaigning} />
          )}
          {selectedChar && tribuneCandidateId === selectedChar.id && (
            <ElectionPanel character={selectedChar} officeId="tribune" />
          )}

          <Text style={styles.sectionLabel}>OFFICES</Text>
          {selectedChar && OFFICES.map((office) => (
            <OfficeCard key={office.id} officeId={office.id} character={selectedChar} />
          ))}

          {/* Tribune section — parallel path, separate from the ladder.
              A patrician house is never offered it. */}
          {familyRank === 'plebeian' && selectedChar && (
            <>
              <Text style={[styles.sectionLabel, { marginTop: SPACING.md }]}>TRIBUNE OF THE PLEBS</Text>
              <TribunePanel character={selectedChar} />
            </>
          )}

          {cursusLog.length > 0 && (
            <>
              <Text style={[styles.sectionLabel, { marginTop: SPACING.md }]}>POLITICAL RECORD</Text>
              {[...cursusLog].reverse().map((entry) => (
                <View key={entry.id} style={styles.logEntry}>
                  <Text style={styles.logTurn}>{entry.turn}</Text>
                  <Text style={styles.logText}>{entry.text}</Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>

        <OfficeActionResultModal />
      </SafeAreaView>
    </FrescoBackground>
  );
}

const styles = StyleSheet.create({
  // No backgroundColor here (matches DomusScreen's own unstyled `safeArea`)
  // — an opaque fill here would paint over FrescoBackground's image/scrim
  // for this entire box, leaving only the thin strip above it (behind the
  // resource bar) actually showing the fresco. FrescoBackground already
  // supplies its own COLORS.bg fallback when no asset is present, so
  // nothing is lost in that case either.
  screen: { flex: 1 },
  // Chunk C5 — floats directly over FrescoBackground, no panel/border behind it
  // (matches DomusScreen's own "header floats over the fresco" precedent);
  // the scrim (FrescoBackground's own gradient) carries legibility instead.
  header: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  title: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 2,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    color: PARCHMENT_TEXT.muted,
    fontFamily: FONTS.ui,
    fontSize: 11,
    letterSpacing: 1,
    marginTop: 2,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  // Chunk H of cursustabuifixesplan.md — flavor sits directly in the header,
  // over the fresco with no card behind it (same as title/subtitle above),
  // but never got their textShadow treatment; PARCHMENT_TEXT.heading is a
  // dark-brown token meant for use inside a light parchment card, so
  // without a shadow it's nearly unreadable against the fresco's darker
  // regions — same root cause as sectionLabel below.
  flavor: {
    color: PARCHMENT_TEXT.heading,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 13,
    marginTop: 3,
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
    marginBottom: SPACING.sm,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  logEntry: { borderLeftWidth: 2, borderLeftColor: COLORS.border, paddingLeft: SPACING.sm, marginBottom: SPACING.sm },
  // logEntry has no background — its border-strip rows sit directly on the
  // fresco (same as flavor/sectionLabel above), audited per Chunk H step 3.
  logTurn: {
    color: COLORS.goldDim,
    fontFamily: FONTS.ui,
    fontSize: 10,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  logText: {
    color: PARCHMENT_TEXT.muted,
    fontFamily: FONTS.body,
    fontSize: 12,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
});

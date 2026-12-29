// StartMenuScreen — a two-card picker (one per visible entry of
// START_DEFINITIONS), then a difficulty step. Debug bypass retained.

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ImageBackground,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../state/gameStore';
import { saveProvider, hasSave, importSave, IncompatibleSaveError } from '../state/saveLoad';
import { START_DEFINITIONS, DIFFICULTY_DEFINITIONS } from '../data/startDefinitions';
import { BALANCE } from '../data/balance';
import type { DifficultyId } from '../models/gameStart';
import { COLORS, FONTS, SPACING, RADIUS } from '../utils/theme';
import HallOfAncestorsScreen from './HallOfAncestorsScreen';
import InfoTap from '../components/shared/InfoTap';
import ConfirmModal from '../components/shared/ConfirmModal';

const RANK_LABELS = { patrician: 'Patrician', plebeian: 'Plebeian' } as const;

const BG = (() => {
  try { return require('../assets/images/menu-bg.png'); } catch { return null; }
})();

export default function StartMenuScreen() {
  const startGame                   = useGameStore(s => s.startGame);
  const [loading, setLoading]       = useState(false);
  const [saveExists, setSaveExists] = useState(false);
  // Phase 3, Chunk P3-E — Hall of Ancestors entry point.
  const [showHall, setShowHall]     = useState(false);
  // Phase 5, Chunk P5-G — the difficulty-picker step. Set once a
  // family card is tapped; startGame doesn't fire until the picker confirms.
  const [pendingStart, setPendingStart] = useState<{ def: typeof START_DEFINITIONS[number]; mode: 'senator' | 'debug' } | null>(null);
  // Alert.alert no-ops on react-native-web, so these single-button info
  // alerts route through a real ConfirmModal instead (see ConfirmModal's
  // own header comment).
  const [infoModal, setInfoModal] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    hasSave().then(setSaveExists).catch(() => setSaveExists(false));
  }, []);

  if (showHall) {
    return <HallOfAncestorsScreen onBack={() => setShowHall(false)} />;
  }

  if (pendingStart) {
    return (
      <DifficultyPickerScreen
        familyName={pendingStart.def.name}
        onBack={() => setPendingStart(null)}
        onConfirm={(difficulty) => {
          startGame(pendingStart.def.id, pendingStart.mode, difficulty);
          setPendingStart(null);
        }}
      />
    );
  }

  async function handleLoad() {
    setLoading(true);
    try {
      const saved = await saveProvider.load();
      if (saved) {
        useGameStore.getState().loadGame(saved);
      } else {
        setInfoModal({ title: 'No save found', message: 'No saved game was found on this device.' });
      }
    } catch (e) {
      setInfoModal({ title: 'Load failed', message: e instanceof IncompatibleSaveError ? e.message : 'Could not load save file.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    setLoading(true);
    try {
      const saved = await importSave();
      if (saved) useGameStore.getState().loadGame(saved);
    } catch (e) {
      setInfoModal({ title: 'Import failed', message: e instanceof IncompatibleSaveError ? e.message : 'Could not import save file.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <ImageBackground
      source={BG ?? undefined}
      style={styles.bg}
      resizeMode="cover"
      imageStyle={{ backgroundColor: COLORS.terracotta }}
    >
      <SafeAreaView style={styles.safe}>

        {/* ── Title ── */}
        <View style={styles.titleBlock}>
          <Text style={styles.title}>ROME</Text>
          <Text style={styles.subtitle}>RES PUBLICA</Text>
          <View style={styles.titleRule} />
        </View>

        {/* ── Start picker ── */}
        <ScrollView style={styles.cardsScroll} contentContainerStyle={styles.cardsBlock}>
          <Text style={styles.sectionLabel}>BEGIN</Text>

          {START_DEFINITIONS.filter(def => !def.hidden).map(def => (
            <TouchableOpacity
              key={def.id}
              style={styles.startCard}
              onPress={() => setPendingStart({ def, mode: 'senator' })}
              activeOpacity={0.82}
            >
              <Text style={styles.cardName}>{def.name}</Text>
              <InfoTap termId={def.rank} style={styles.rankTap}>
                <Text style={styles.cardSubtitle}>{RANK_LABELS[def.rank]}</Text>
              </InfoTap>
              <Text style={styles.cardDesc}>Problem: {def.problem}</Text>
              <Text style={styles.cardDesc}>Path: {def.path}</Text>
              <Text style={styles.cardDesc}>Power: {def.power}</Text>
            </TouchableOpacity>
          ))}

          {/* Debug bypass — small, below the main cards */}
          <TouchableOpacity
            style={styles.debugBtn}
            onPress={() => startGame('standard', 'debug')}
            activeOpacity={0.7}
          >
            <Text style={styles.debugText}>⚙ Debug Mode</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* ── Continue / Load section ── */}
        <View style={styles.loadBlock}>
          <Text style={styles.sectionLabel}>CONTINUE</Text>
          <TouchableOpacity
            style={[styles.loadBtn, saveExists && styles.loadBtnActive]}
            onPress={handleLoad}
            activeOpacity={0.75}
          >
            {loading
              ? <ActivityIndicator color={COLORS.gold} />
              : <Text style={[styles.loadLabel, saveExists && styles.loadLabelActive]}>
                  {saveExists ? 'Continue' : 'Load Game'}
                </Text>
            }
          </TouchableOpacity>
          <TouchableOpacity style={styles.loadBtn} onPress={handleImport} activeOpacity={0.75}>
            <Text style={styles.loadLabel}>Import Save File</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.loadBtn} onPress={() => setShowHall(true)} activeOpacity={0.75}>
            <Text style={styles.loadLabel}>Hall of Ancestors</Text>
          </TouchableOpacity>
        </View>

      </SafeAreaView>

      <ConfirmModal
        visible={!!infoModal}
        title={infoModal?.title ?? ''}
        message={infoModal?.message ?? ''}
        onConfirm={() => setInfoModal(null)}
      />
    </ImageBackground>
  );
}

// ─── Difficulty picker (Phase 5, Chunk P5-G) ─────────────────────────────────
// A step in the new-game flow after family selection (every start). Three cards, each showing the
// preset's name, one-line fiction, and its literal multipliers read live
// from BALANCE.difficulty. Aequus is pre-selected/highlighted by default;
// fixed for the run once confirmed (design invariant — no mid-run switch
// outside the DebugPanel dev override).
function DifficultyPickerScreen({
  familyName,
  onBack,
  onConfirm,
}: {
  familyName: string;
  onBack: () => void;
  onConfirm: (difficulty: DifficultyId) => void;
}) {
  const [selected, setSelected] = useState<DifficultyId>('aequus');

  return (
    <ImageBackground
      source={BG ?? undefined}
      style={styles.bg}
      resizeMode="cover"
      imageStyle={{ backgroundColor: COLORS.terracotta }}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>DIFFICULTY</Text>
          <Text style={styles.subtitle}>{familyName.toUpperCase()}</Text>
          <View style={styles.titleRule} />
        </View>

        <ScrollView style={styles.cardsScroll} contentContainerStyle={styles.cardsBlock}>
          <InfoTap termId="difficulty" style={{ alignSelf: 'flex-start' }}>
            <Text style={styles.sectionLabel}>CHOOSE — FIXED FOR THE RUN</Text>
          </InfoTap>

          {DIFFICULTY_DEFINITIONS.map(diff => {
            const mult = BALANCE.difficulty[diff.id];
            const isSelected = selected === diff.id;
            return (
              <TouchableOpacity
                key={diff.id}
                style={[styles.startCard, isSelected && styles.startCardSelected]}
                onPress={() => setSelected(diff.id)}
                activeOpacity={0.82}
              >
                <Text style={styles.cardName}>{diff.name}</Text>
                <Text style={styles.cardSubtitle}>{diff.tagline}</Text>
                <Text style={styles.cardDesc}>
                  Income ×{mult.incomeMult} · Crisis pressure ×{mult.crisisMult}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.loadBlock}>
          <TouchableOpacity
            style={[styles.loadBtn, styles.loadBtnActive]}
            onPress={() => onConfirm(selected)}
            activeOpacity={0.75}
          >
            <Text style={[styles.loadLabel, styles.loadLabelActive]}>Begin</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.loadBtn} onPress={onBack} activeOpacity={0.75}>
            <Text style={styles.loadLabel}>‹ Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg:   { flex: 1 },
  safe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },

  // ── Title ────────────────────────────────────────────────────────────────
  titleBlock: { alignItems: 'center', marginTop: SPACING.xl },
  title: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 52,
    fontWeight: 'bold',
    color: COLORS.gold,
    letterSpacing: 8,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 6,
  },
  subtitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia-Italic' : 'serif',
    fontStyle: 'italic',
    fontSize: 16,
    color: COLORS.marble,
    letterSpacing: 6,
    marginTop: 4,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  titleRule: {
    width: 120, height: 1,
    backgroundColor: COLORS.gold,
    marginTop: SPACING.md,
    opacity: 0.6,
  },

  // ── Shared section label ──────────────────────────────────────────────────
  sectionLabel: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    fontSize: 10,
    letterSpacing: 4,
    color: COLORS.goldDim,
    textTransform: 'uppercase',
    marginBottom: SPACING.sm,
  },

  // ── Start cards ───────────────────────────────────────────────────────────
  cardsScroll: { flexGrow: 0 },
  cardsBlock: { gap: SPACING.sm, paddingBottom: SPACING.sm },
  rankTap: { alignSelf: 'flex-start' },

  startCard: {
    backgroundColor: 'rgba(26,23,20,0.88)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  startCardSelected: {
    borderColor: COLORS.goldDim,
    borderWidth: 1.5,
  },

  cardName: {
    fontFamily: FONTS.display,
    fontSize: 17,
    color: COLORS.marble,
    fontWeight: '700',
    marginBottom: 2,
  },
  cardSubtitle: {
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
    color: COLORS.dust,
    marginBottom: 6,
  },
  cardDesc: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.dust,
    lineHeight: 17,
  },
  // Debug bypass
  debugBtn: { alignItems: 'center', paddingVertical: SPACING.xs, marginTop: 2 },
  debugText: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    fontSize: 11,
    color: COLORS.goldDim,
    letterSpacing: 0.5,
  },

  // ── Load / Import ─────────────────────────────────────────────────────────
  loadBlock: { gap: SPACING.xs },

  loadBtn: {
    backgroundColor: 'rgba(26,23,20,0.6)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 2,
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
  },
  loadBtnActive: {
    borderColor: COLORS.goldDim,
    backgroundColor: 'rgba(26,23,20,0.85)',
  },
  loadLabel: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    fontSize: 14,
    color: COLORS.dust,
    letterSpacing: 1,
  },
  loadLabelActive: {
    color: COLORS.gold,
    fontWeight: '600',
  },
});
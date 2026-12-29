import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ImageBackground, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../state/gameStore';
import FamilyTree from '../components/domus/FamilyTree';
import CharacterActionModal from '../components/domus/CharacterActionModal';
import DomesticDirectivesTray from '../components/domus/DomesticDirectivesTray';
import LegatumPanel from '../components/domus/LegatumPanel';
import ClientelaPanel from '../components/domus/ClientelaPanel';
import PatronLadderPanel from '../components/domus/PatronLadderPanel';
import SectionTabs, { useSection, SectionDef } from '../components/shared/SectionTabs';
import type { FamiliaSection } from '../models/agenda';
import { COLORS, SPACING, CONTENT_PADDING_BOTTOM, RESOURCE_BAR_HEIGHT } from '../utils/theme';

const BG_DOMUS = require('../assets/images/bg-domus.png');

const SECTIONS: SectionDef<FamiliaSection>[] = [
  { key: 'family',  label: 'FAMILY' },
  { key: 'clients', label: 'CLIENTS' },
];

export default function FamiliaScreen() {
  const family = useGameStore(s => s.family);
  const selectedCharacterId = useGameStore(s => s.selectedCharacterId);
  const selectCharacter = useGameStore(s => s.selectCharacter);
  const [section, setSection] = useSection(SECTIONS);
  const [modalChar, setModalChar] = useState<string | null>(null);

  const modalCharObj = family.find((c) => c.id === modalChar) ?? null;

  function handlePress(id: string) {
    selectCharacter(id);
    setModalChar(id);
  }

  return (
    <ImageBackground
      source={BG_DOMUS}
      style={styles.screen}
      resizeMode="cover"
      imageStyle={{ backgroundColor: COLORS.terracotta }}
    >
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>FAMILIA</Text>
        </View>

        <SectionTabs sections={SECTIONS} active={section} onChange={setSection} />

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {section === 'family' && (
            <>
              <FamilyTree selectedCharacterId={selectedCharacterId} onPressCharacter={handlePress} />
              <DomesticDirectivesTray />
              <LegatumPanel />
            </>
          )}

          {section === 'clients' && (
            <>
              <PatronLadderPanel />
              <ClientelaPanel />
            </>
          )}

          <View style={{ height: CONTENT_PADDING_BOTTOM }} />
        </ScrollView>

        {modalCharObj && (
          <CharacterActionModal
            character={modalCharObj}
            visible={!!modalChar}
            onClose={() => setModalChar(null)}
          />
        )}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: RESOURCE_BAR_HEIGHT },
  safeArea: { flex: 1 },
  header: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  headerTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 28,
    color: COLORS.gold,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
});

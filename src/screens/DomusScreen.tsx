import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ImageBackground,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../state/gameStore';
import Floorplan from '../components/domus/Floorplan';
import CaseFiles from '../components/shared/CaseFiles';
import DebugPanel from '../components/shared/DebugPanel';
import { COLORS, FONTS, SPACING, CONTENT_PADDING_BOTTOM, RESOURCE_BAR_HEIGHT } from '../utils/theme';

const BG_DOMUS = require('../assets/images/bg-domus.png');

export default function DomusScreen() {
  const gensName = useGameStore(s => s.gensName);
  const debugMode = useGameStore(s => s.debugMode);

  return (
    <ImageBackground
      source={BG_DOMUS}
      style={styles.screen}
      resizeMode="cover"
      imageStyle={{ backgroundColor: COLORS.terracotta }}
    >
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        {/* Floating header — no panel behind it, floats over fresco */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>DOMUS {gensName.toUpperCase()}</Text>
          <Text style={styles.headerSubtitle}>The House</Text>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          <CaseFiles />
          <Floorplan />
          {debugMode && <DebugPanel />}
          <View style={{ height: CONTENT_PADDING_BOTTOM }} />
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: RESOURCE_BAR_HEIGHT,
  },
  safeArea: {
    flex: 1,
  },
  // Header floats over the fresco — no background panel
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
  headerSubtitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia-Italic' : 'serif',
    fontStyle: 'italic',
    fontSize: 14,
    color: COLORS.marble,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    marginTop: 2,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
});

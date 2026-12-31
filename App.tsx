import React, { useEffect, useState } from 'react';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, StyleSheet, View, AppState } from 'react-native';

import DomusScreen from './src/screens/DomusScreen';
import FamiliaScreen from './src/screens/FamiliaScreen';
import RomaScreen from './src/screens/RomaScreen';
import ProvinciaeScreen from './src/screens/ProvinciaeScreen';
import SeasonOverlay from './src/components/shared/SeasonOverlay';
import ResourceBar from './src/components/shared/ResourceBar';
import EventModal from './src/components/shared/EventModal';
import CityEventModal from './src/components/provinciae/CityEventModal';
import AmbitionSelectionModal from './src/components/shared/AmbitionSelectionModal';
import BirthNamingModal from './src/components/domus/BirthNamingModal';
import AgendaTablet from './src/components/shared/AgendaTablet';
import WelcomeBackModal from './src/components/shared/WelcomeBackModal';
import BattleScreen from './src/screens/BattleScreen';
import EpilogueScreen from './src/screens/EpilogueScreen';
import TrialSessionModal from './src/components/cursus/TrialSessionModal';
import EngagementInterstitial from './src/components/provinciae/EngagementInterstitial';
import AchievementToast from './src/components/shared/AchievementToast';
import type { TabName } from './src/models/agenda';
import { generateAgenda } from './src/engine/agendaEngine';
import { renderTabIcon, renderTabLabel, TabBarBackground, tabBarStyle } from './src/components/shared/TabBar';
import StartMenuScreen from './src/screens/StartMenuScreen';
import { COLORS } from './src/utils/theme';
import { useGameStore } from './src/state/gameStore';
import { loadEarnedAchievements } from './src/state/achievementStore';

const Tab = createBottomTabNavigator();

// ─── Error boundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: string | null }
> {
  state = { error: null };
  static getDerivedStateFromError(e: Error) { return { error: e.message + '\n\n' + e.stack }; }
  render() {
    if (this.state.error) {
      return (
        <View style={eb.container}>
          <Text style={eb.heading}>RENDER ERROR</Text>
          <Text style={eb.body}>{this.state.error}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const eb = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 20, paddingTop: 60 },
  heading:   { color: COLORS.gold, fontSize: 16, fontWeight: '700', marginBottom: 12, fontFamily: 'System' },
  body:      { color: COLORS.marble, fontSize: 11, fontFamily: 'monospace', lineHeight: 16 },
});

// ─── Tab navigator ────────────────────────────────────────────────────────────

// Campaign Map plan, Chunk C7 — Orbis's tab-icon badge (unseen campaign
// activity) needs a live store subscription; the plain renderTabIcon
// function screenOptions otherwise calls has no React context to read from.
function TabIcon({ tab, focused }: { tab: TabName; focused: boolean }) {
  const hasCampaignActivity = useGameStore(s => tab === 'Orbis' && s.campaignLog !== null);
  return (
    <View style={{ flex: 1 }}>
      {renderTabIcon(tab, focused, hasCampaignActivity)}
    </View>
  );
}

function AppNavigator() {
  const insets = useSafeAreaInsets();
  const barHeight = tabBarStyle.height + insets.bottom;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon tab={route.name as TabName} focused={focused} />,
        tabBarLabel: () => null,
        // Single Image covers the full bar — no per-item background needed
        tabBarBackground: () => <TabBarBackground height={barHeight} />,
        tabBarStyle: {
          ...tabBarStyle,
          paddingBottom: insets.bottom,
          height: barHeight,
        },
        tabBarItemStyle: {
          paddingVertical: 0,
          paddingHorizontal: 0,
          flex: 1,
          backgroundColor: 'transparent',
        },
      })}
    >
      <Tab.Screen name="Domus"      component={DomusScreen} />
      <Tab.Screen name="Familia"    component={FamiliaScreen} />
      <Tab.Screen name="Roma"       component={RomaScreen} />
      <Tab.Screen name="Orbis"      component={ProvinciaeScreen} />
    </Tab.Navigator>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

function GameRoot() {
  const gameStarted = useGameStore(s => s.gameStarted);
  const voteCountPending = useGameStore(s => s.voteCountPending);

  // ── Navigation ref — used by the uiNavRequest deep-link handler ─────────────
  const navRef = useNavigationContainerRef();

  // ── Welcome-back recap (local state — not in store) ────────────────────────
  const [showWelcomeBack, setShowWelcomeBack] = useState(false);

  // ── Laurels — warm the cross-run earned-achievements cache once, well
  //    before a player can realistically reach a season end (P5-F). ────────
  useEffect(() => {
    loadEarnedAchievements();
  }, []);

  // ── AppState listener — autosave on background, welcome-back on foreground ──
  useEffect(() => {
    const TWELVE_HOURS = 12 * 60 * 60 * 1000;

    const subscription = AppState.addEventListener('change', nextAppState => {
      const storeState = useGameStore.getState();
      const { saveProvider: sp } = require('./src/state/saveLoad');

      if (nextAppState === 'background' || nextAppState === 'inactive') {
        // Save on background — UI fields are stripped inside saveLoad.save()
        sp.save(storeState).catch((e: Error) =>
          console.warn('[P1-D] Background save failed:', e)
        );
        storeState.tickLastActive();
      } else if (nextAppState === 'active') {
        const elapsed = Date.now() - storeState.lastActiveAt;
        if (
          storeState.gameStarted &&
          storeState.lastSeasonLedger &&
          elapsed > TWELVE_HOURS
        ) {
          setShowWelcomeBack(true);
        }
        storeState.tickLastActive();
      }
    });

    return () => subscription.remove();
  }, []);

  // ── uiNavRequest deep-link handler ──────────────────────────────────────────
  // When an agenda item is tapped, agendaEngine sets uiNavRequest via
  // requestNavigation(). We consume it here, switch tabs, apply payload,
  // then clear the request.
  const uiNavRequest  = useGameStore(s => s.uiNavRequest);
  const clearNavRequest = useGameStore(s => s.clearNavRequest);
  const selectCharacter = useGameStore(s => s.selectCharacter);
  const selectTrialForBasilica = useGameStore(s => s.selectTrialForBasilica);
  const requestCuriaSubTab = useGameStore(s => s.requestCuriaSubTab);
  const requestOfficesCharacter = useGameStore(s => s.requestOfficesCharacter);
  const requestCuriaBillTarget = useGameStore(s => s.requestCuriaBillTarget);
  const requestSection = useGameStore(s => s.requestSection);

  useEffect(() => {
    if (!uiNavRequest) return;
    if (!navRef.isReady()) return;

    // Navigate to the target tab
    navRef.navigate(uiNavRequest.tab as never);
    if (uiNavRequest.section) requestSection(uiNavRequest.section);

    // Apply payload — selectedCharacterId and trialId (Phase 4, P4-D) are the
    // only confirmed store fields so far. provinceId: tab landing only per
    // plan §P1-C v1 scope.
    // TODO (P1-C+): add selectedLeaderId, expandedClanId, provinceId deep-links
    //               once the relevant screen store fields are confirmed.
    if (uiNavRequest.selectedCharacterId) {
      selectCharacter(uiNavRequest.selectedCharacterId);
      if (uiNavRequest.section === 'offices') requestOfficesCharacter(uiNavRequest.selectedCharacterId);
    }
    if (uiNavRequest.trialId) {
      // Curia Tab Redesign, Chunk C4 — trials live in Roma's Senate section (NEGOTIA),
      // where this deep-link already lands, so CuriaScreen's own effect on
      // selectedTrialId opens the Basilica sheet in place; there is nothing
      // left to un-strand (Finding 13 — basilicaReturnTab retired).
      selectTrialForBasilica(uiNavRequest.trialId);
    }

    // Curia Tab Redesign, Chunk C2 — a Senate deep-link also picks the right
    // sub-tab. billId also carries a specific bill to scroll to/highlight,
    // consumed and cleared by Chunk C3's real LegesView.
    if (uiNavRequest.section === 'senate') {
      if (uiNavRequest.billId)  requestCuriaSubTab('leges');
      if (uiNavRequest.trialId) requestCuriaSubTab('negotia');
      if (uiNavRequest.billId)  requestCuriaBillTarget(uiNavRequest.billId);
    }

    clearNavRequest();
  }, [uiNavRequest]);

  // ── AgendaTablet auto-open ──────────────────────────────────────────────────
  // Uses a Zustand subscription rather than a useEffect deps array.
  // A deps-array effect fires once per React render batch; if seasonOverlayVisible
  // clears in the same batch as turnNumber changes, the effect can miss the window.
  // A subscription fires after EVERY store commit, always reading current state.
  useEffect(() => {
    const checkAndMaybeOpen = () => {
      const s = useGameStore.getState();
      if (!s.gameStarted)                              return;
      if (s.agendaVisible)                             return;
      if (s.seasonOverlayVisible)                      return;
      if (s.activeEvent)                               return;
      if (s.pendingBirthNaming)                        return;
      if ((s.pendingAmbitionScopes ?? []).length > 0)  return;
      if (s.trials.some(t => t.status === 'in_session')) return; // Phase 4, P4-E — trial day
      if (s.agendaViewedTurn >= s.turnNumber)          return;

      const items = generateAgenda(s);
      if (items.length > 0 || s.turnNumber <= 8) {
        s.showAgenda();
      }
    };

    const unsub = useGameStore.subscribe(checkAndMaybeOpen);
    return unsub; // clean up on unmount
  }, []); // intentionally empty — subscription lives for component lifetime

  // ── Render ──────────────────────────────────────────────────────────────────

  if (!gameStarted) {
    return <StartMenuScreen />;
  }

  return (
    <NavigationContainer ref={navRef}>
      <View style={styles.root}>
        <StatusBar style="light" backgroundColor={COLORS.bg} />
        <ResourceBar />
        <AppNavigator />
        {/* Modal priority: EventModal → AmbitionSelectionModal → BirthNamingModal → AgendaTablet → WelcomeBackModal.
            BirthNamingModal was imported but never mounted here until this fix — pendingBirthNaming
            was being set correctly by turnSequencer's passive birth check, but with no modal ever
            rendering, confirmBirthNaming (which actually appends the child to `family`) could never
            fire, and the stuck pendingBirthNaming silently blocked every future birth roll too
            (turnSequencer's `s.pendingBirthNaming === null` gate). Self-gated on pendingBirthNaming,
            same idiom as AmbitionSelectionModal, so its position here is order-of-priority only.
            BattleScreen is its own full-screen native Modal (Military Overhaul M5) — it takes
            over the whole screen whenever a battle is staging/active, regardless of DOM order.
            TrialSessionModal (Phase 4, P4-E) is the same idiom — a full-screen native Modal
            self-gated on a trial with status 'in_session'; turnSequencer only ever puts one
            trial in session at a time (fileProsecution/shouldTriggerTrial both enforce a single
            active trial system-wide), so it never stacks with itself, though it can in principle
            coincide with a same-season random event (both are native Modals; no explicit
            deferral was added for this rare overlap, same looseness this codebase already
            tolerates elsewhere). EpilogueScreen (Phase 3, P3-E)
            self-gates on runFinished — takes over the whole screen once a run ends, same idiom,
            outranking everything else here since nothing is actionable once a run is finished.
            EngagementInterstitial (Campaign Map plan, Chunk C7) is the same full-screen-Modal
            idiom, self-gated on pendingEngagements[0] — TEMPORARY (see that component's own
            header comment): C8 replaces its single "Trust the Legate" button with a real
            tactical-vs-abstract choice, not this component's mounting or gating. */}
        {/* Mounted once here, so the season summary shows on every tab. */}
        <SeasonOverlay />
        {/* Held back until the votes are counted, so no modal covers the count. */}
        {!voteCountPending && (
          <>
            <EventModal />
            <CityEventModal />
            <AmbitionSelectionModal />
            <BirthNamingModal />
            <AgendaTablet />
            <WelcomeBackModal
              visible={showWelcomeBack}
              onDismiss={() => setShowWelcomeBack(false)}
            />
            <TrialSessionModal />
            <EngagementInterstitial />
            <BattleScreen />
            <EpilogueScreen />
          </>
        )}
        <AchievementToast />
      </View>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <GameRoot />
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
});

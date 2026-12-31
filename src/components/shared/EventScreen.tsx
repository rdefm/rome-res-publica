// The layout of an event card: large art under its title, the text and choices,
// and a confirm button. Full screen, with the button and Dismiss fixed below the
// scroll; `inline` draws it as a panel inside another sheet (a case file).

import React from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, ImageBackground, Modal, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { eventArt } from '../../utils/eventArt';
import {
  COLORS, FONTS, SPACING, RADIUS, EVENT_ART_HEIGHT, withAlpha,
} from '../../utils/theme';

const INLINE_ART_HEIGHT = 160;

export function EventModalShell({ children }: { children: React.ReactNode }) {
  return <Modal visible animationType="fade" presentationStyle="fullScreen">{children}</Modal>;
}

interface EventScreenProps {
  inline?: boolean;
  /** A change of page starts the scroll from the top again. */
  scrollResetKey?: string;
  kicker?: string;
  title: string;
  image: string;
  action: { label: string; onPress: () => void; disabled?: boolean };
  onDismiss?: () => void;
  children: React.ReactNode;
}

export default function EventScreen(props: EventScreenProps) {
  return props.inline ? <Panel {...props} /> : <FullScreen {...props} />;
}

function FullScreen({ scrollResetKey, kicker, title, image, action, onDismiss, children }: EventScreenProps) {
  const insets = useSafeAreaInsets();
  const art = eventArt(image);
  return (
    // On Android the modal already sits below the status bar.
    <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? insets.top : 0 }]}>
      <ScrollView key={scrollResetKey} style={styles.scroll}>
        <ImageBackground source={art} style={styles.art} resizeMode="cover">
          <LinearGradient
            colors={[withAlpha(COLORS.bg, 0), withAlpha(COLORS.bg, 0.95)]}
            style={styles.heading}
          >
            {!!kicker && <Text style={styles.kicker}>{kicker}</Text>}
            <Text style={styles.title}>{title}</Text>
          </LinearGradient>
        </ImageBackground>
        <View style={styles.content}>{children}</View>
      </ScrollView>
      <View style={[styles.bar, { paddingBottom: SPACING.sm + insets.bottom }]}>
        <Confirm {...action} />
        {onDismiss && (
          <TouchableOpacity style={styles.dismiss} onPress={onDismiss}>
            <Text style={styles.dismissText}>Dismiss</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function Panel({ kicker, title, image, action, children }: EventScreenProps) {
  const art = eventArt(image);
  return (
    <View style={styles.panel}>
      {!!kicker && <Text style={styles.kicker}>{kicker}</Text>}
      {art !== undefined && (
        <ImageBackground source={art} style={styles.panelArt} resizeMode="cover" />
      )}
      <Text style={styles.panelTitle}>{title}</Text>
      {children}
      <Confirm {...action} />
    </View>
  );
}

function Confirm({ label, onPress, disabled }: EventScreenProps['action']) {
  return (
    <TouchableOpacity
      testID="event-confirm"
      style={[styles.confirm, disabled && styles.confirmDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Text style={styles.confirmText}>{label.toUpperCase()}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    flex: 1,
  },
  art: {
    height: EVENT_ART_HEIGHT,
    justifyContent: 'flex-end',
    backgroundColor: COLORS.panelElevated,
    borderBottomWidth: 3,
    borderColor: COLORS.goldBorder,
  },
  heading: {
    paddingTop: SPACING.xl,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  kicker: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 11,
    letterSpacing: 2,
  },
  title: {
    color: COLORS.marble,
    fontFamily: FONTS.display,
    fontSize: 26,
  },
  content: {
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  bar: {
    paddingTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panelSurface,
  },
  confirm: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
    backgroundColor: COLORS.crimsonDark,
    borderWidth: 2,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.md,
  },
  confirmDisabled: {
    opacity: 0.4,
  },
  confirmText: {
    color: COLORS.marble,
    fontFamily: FONTS.display,
    fontSize: 15,
    textAlign: 'center',
  },
  dismiss: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissText: {
    color: COLORS.dust,
    fontFamily: FONTS.ui,
    fontSize: 12,
    letterSpacing: 1,
  },
  panel: {
    backgroundColor: COLORS.panelSurface,
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  panelArt: {
    height: INLINE_ART_HEIGHT,
    borderWidth: 3,
    borderColor: COLORS.goldBorder,
  },
  panelTitle: {
    color: COLORS.gold,
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
});

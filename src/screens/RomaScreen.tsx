// Roma: people (the clans and their leaders), the Senate (bills, laws, trials,
// war and peace), offices, and the voter blocks. The first three sections are
// the v1 Forum, Curia and Cursus screens, until later tickets replace them.

import React, { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import ForumScreen from './ForumScreen';
import CuriaScreen from './CuriaScreen';
import CursusScreen from './CursusScreen';
import VotersScreen from './VotersScreen';
import SectionTabs, { useSection, SectionDef } from '../components/shared/SectionTabs';
import type { RomaSection } from '../models/agenda';
import { COLORS, SPACING, RESOURCE_BAR_HEIGHT } from '../utils/theme';

const SECTIONS: SectionDef<RomaSection>[] = [
  { key: 'people',  label: 'PEOPLE' },
  { key: 'senate',  label: 'SENATE' },
  { key: 'offices', label: 'OFFICES' },
  { key: 'voters',  label: 'VOTERS' },
];

const SECTION_SCREENS: Record<RomaSection, React.ComponentType> = {
  people:  ForumScreen,
  senate:  CuriaScreen,
  offices: CursusScreen,
  voters:  VotersScreen,
};

export default function RomaScreen() {
  const [section, setSection] = useSection(SECTIONS);
  // A section stays mounted once opened, so switching away keeps its state.
  const opened = useRef(new Set<RomaSection>()).current;
  opened.add(section);

  return (
    <View style={styles.screen}>
      <SectionTabs sections={SECTIONS} active={section} onChange={setSection} />
      {SECTIONS.filter(({ key }) => opened.has(key)).map(({ key }) => {
        const Section = SECTION_SCREENS[key];
        return (
          <View key={key} style={key === section ? styles.section : styles.hidden}>
            <Section />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg, paddingTop: RESOURCE_BAR_HEIGHT + SPACING.sm },
  section: { flex: 1 },
  hidden: { display: 'none' },
});

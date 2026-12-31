// The law cases the family has open: a way in from the house, and each case's
// file — the time left, what has been found, and the leads still to follow.
// Rules live in engine/caseEngine.

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { viewCard } from '../../engine/cardRunner';
import { caseInstance, caseLapsed, caseTimeLeft } from '../../engine/caseEngine';
import type { OpenCase } from '../../models/event';
import { getEventPackage } from '../../engine/eventEngine';
import { fillRoles } from '../../engine/castEngine';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import ScrollModal, { PARCHMENT } from './ScrollModal';
import PackageCard from './PackageCard';
import InfoTap from './InfoTap';

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** The file's card title, with its cast named. */
function titleOf(open: OpenCase): string {
  const pkg = getEventPackage(open.defId)!;
  const card = pkg.cards.find(c => c.id === pkg.caseFile!.card)!;
  return fillRoles(card.title, open.cast, 'name');
}

export default function CaseFiles() {
  const all = useGameStore(s => s.cases);
  // A case whose client has gone lapses at the season's end; its file is shut now.
  const gone = useGameStore(s => s.cases.filter(c => caseLapsed(s, getEventPackage(c.defId)!)).map(c => c.defId).join());
  const cases = all.filter(c => !gone.split(',').includes(c.defId));
  const [openId, setOpenId] = useState<string | null>(null);
  const open = cases.find(c => c.defId === openId);

  return (
    <>
      {cases.map(c => (
        <TouchableOpacity key={c.defId} style={styles.entry} onPress={() => setOpenId(c.defId)}>
          <Text style={styles.entryLabel}>CASE FILE</Text>
          <Text style={styles.entryTitle}>{titleOf(c)}</Text>
        </TouchableOpacity>
      ))}
      {open && <CaseFile open={open} onClose={() => setOpenId(null)} />}
    </>
  );
}

function CaseFile({ open, onClose }: { open: OpenCase; onClose: () => void }) {
  const chooseInCase = useGameStore(s => s.chooseInCase);
  // A lead's report shows as an event card, which covers the file.
  const reading = useGameStore(s => s.activeEvent !== null);
  const time = useGameStore(s => JSON.stringify(caseTimeLeft(s, open)));
  const findings = useGameStore(s => JSON.stringify(open.reports.map(id => {
    const pkg = getEventPackage(open.defId)!;
    return viewCard(pkg, id, s, open.cast, open.caseState)!.card;
  })));
  const { now, total, seasons } = JSON.parse(time) as ReturnType<typeof caseTimeLeft>;
  const pkg = getEventPackage(open.defId)!;

  if (reading) return null;

  return (
    <ScrollModal visible onClose={onClose} title="CASE FILE">
      <View style={styles.summary}>
        <InfoTap termId="case-file">
          <Text style={styles.time}>Time left: {count(total, 'lead')}</Text>
        </InfoTap>
        <Text style={styles.detail}>
          {now} this season · hearing in {count(seasons, 'season')}
        </Text>
        <Text style={styles.detail}>Each lead takes your {pkg.caseFile!.blocks.join(' or ')}.</Text>
      </View>

      {(JSON.parse(findings) as { id: string; title: string; body: string }[]).map(card => (
        <View key={card.id} style={styles.finding}>
          <Text style={styles.findingTitle}>{card.title}</Text>
          <Text style={styles.detail}>{card.body}</Text>
        </View>
      ))}

      <PackageCard
        inline
        pkg={pkg}
        instance={caseInstance(pkg, open)}
        onChoiceMade={choiceId => chooseInCase(open.defId, choiceId)}
      />

      <TouchableOpacity style={styles.close} onPress={onClose}>
        <Text style={styles.closeText}>Close the file</Text>
      </TouchableOpacity>
    </ScrollModal>
  );
}

const styles = StyleSheet.create({
  entry: {
    backgroundColor: PARCHMENT.pill,
    borderWidth: 2,
    borderColor: PARCHMENT.border,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    minHeight: 44,
  },
  entryLabel: {
    fontFamily: FONTS.display,
    fontSize: 11,
    color: PARCHMENT.body,
  },
  entryTitle: {
    fontFamily: FONTS.display,
    fontSize: 15,
    color: PARCHMENT.heading,
  },
  summary: {
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  time: {
    fontFamily: FONTS.display,
    fontSize: 15,
    color: PARCHMENT.heading,
  },
  detail: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: PARCHMENT.body,
  },
  finding: {
    borderTopWidth: 1,
    borderColor: PARCHMENT.border,
    paddingVertical: SPACING.sm,
    gap: SPACING.xs,
  },
  findingTitle: {
    fontFamily: FONTS.display,
    fontSize: 12,
    color: PARCHMENT.heading,
  },
  close: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: COLORS.parchmentText,
  },
});

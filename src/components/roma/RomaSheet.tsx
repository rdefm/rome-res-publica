// The one sheet open over Roma: the full panel behind a summary row or a clan.

import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import type { RomaSheetRef } from '../../models/agenda';
import { VOTE_ASSEMBLIES } from '../../data/voteBlocks';
import { isAtWar } from '../../engine/commandEngine';
import { getDesperationTier } from '../../engine/warEngine';
import SummarySheet from '../shared/SummarySheet';
import InfoTap from '../shared/InfoTap';
import LawCard from '../curia/LawCard';
import TrialBanner from '../curia/TrialBanner';
import WarPeaceRow from '../curia/WarPeaceRow';
import CommandPanel from '../curia/CommandPanel';
import MunificentiaView from '../curia/MunificentiaView';
import OfficesPanel from '../cursus/OfficesPanel';
import ClanDetailZone from '../forum/ClanDetailZone';
import DossierPanel from '../forum/DossierPanel';
import VotersPanel from './VotersPanel';
import { COLORS, FONTS, SPACING } from '../../utils/theme';

function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

function Laws() {
  const activeLaws = useGameStore(s => s.activeLaws);
  return (
    <>
      <InfoTap termId="leges-in-vigore">
        <Text style={styles.label}>LEGES IN VIGORE</Text>
      </InfoTap>
      {(activeLaws ?? []).length === 0 && <Empty text="No law is in force." />}
      {(activeLaws ?? []).map(law => <LawCard key={law.billId} law={law} />)}
    </>
  );
}

function Trials() {
  const none = useGameStore(s => !s.trials.some(t => t.status !== 'resolved' || t.outcome));
  return none ? <Empty text="No cases stand before the courts." /> : <TrialBanner />;
}

function War() {
  const atPeace = useGameStore(s => s.commands.length === 0 && !isAtWar(s)
    && !(s.wars ?? []).some(w => w.active && getDesperationTier(w.warScore) !== 'none'));
  if (atPeace) return <Empty text="Rome is at peace." />;
  return (
    <>
      <WarPeaceRow />
      <CommandPanel />
    </>
  );
}

function Dossier() {
  const none = useGameStore(s => !s.secrets.some(x => (x.status === 'held' || x.status === 'extorting')
    && (x.holder === 'player' || (x.subject.kind === 'family' && x.discovered))));
  return none ? <Empty text="You hold no secrets, and know of none held against you." /> : <DossierPanel />;
}

const TITLES = {
  laws: 'Laws in force',
  trials: 'Trials',
  war: 'War and peace',
  works: 'Games and public works',
  dossier: 'Dossiers and secrets',
  offices: 'Offices',
} as const;

export default function RomaSheet({ sheet, onClose }: { sheet: RomaSheetRef; onClose: () => void }) {
  const clan = useGameStore(s => sheet.kind === 'clan' ? s.clans.find(c => c.id === sheet.id) : undefined);
  const title = sheet.kind === 'clan' ? clan?.name ?? 'Clan'
    : sheet.kind === 'voters' ? VOTE_ASSEMBLIES[sheet.id].name
    : TITLES[sheet.kind];

  return (
    <SummarySheet title={title} dark onClose={onClose}>
      {sheet.kind === 'laws' && <Laws />}
      {sheet.kind === 'trials' && <Trials />}
      {sheet.kind === 'war' && <War />}
      {sheet.kind === 'works' && <MunificentiaView />}
      {sheet.kind === 'dossier' && <Dossier />}
      {sheet.kind === 'offices' && <OfficesPanel key={sheet.id} characterId={sheet.id} />}
      {sheet.kind === 'voters' && <VotersPanel key={sheet.id} assembly={sheet.id} />}
      {sheet.kind === 'clan' && clan && <ClanDetailZone clan={clan} />}
    </SummarySheet>
  );
}

const styles = StyleSheet.create({
  label: { color: COLORS.goldDim, fontFamily: FONTS.ui, fontSize: 11, letterSpacing: 2, marginBottom: SPACING.sm },
  empty: { color: COLORS.dust, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 13, marginBottom: SPACING.sm },
});

// A candidacy as it stands: each candidate against the winning line, or on a
// crowded board the player's place and the cut-off.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { OFFICES, TRIBUNE_OFFICE } from '../../data/offices';
import { VOTE_ASSEMBLIES } from '../../data/voteBlocks';
import { getAncestryVotes, getSpoilsBonus } from '../../engine/houseEngine';
import { getHighestOffice } from '../../engine/electionEngine';
import { characterPortraitSubject, leaderPortraitSubject } from '../../engine/portraitEngine';
import type { Character } from '../../models/character';
import type { OfficeId } from '../../models/office';
import GildedPanel from '../shared/GildedPanel';
import PortraitRoundel from '../shared/PortraitRoundel';
import InfoTap from '../shared/InfoTap';
import CampaignMoves from './CampaignMoves';
import { effortOf, raceOf, seasonsToCount } from '../../engine/campaignMovesEngine';
import { useElectionProjection } from './useElectionProjection';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

interface Props {
  character: Character;
  officeId: OfficeId;
}

export default function ElectionPanel({ character, officeId }: Props) {
  const projection = useElectionProjection(officeId, character.id);
  const seasonIndex = useGameStore(s => s.seasonIndex);
  const house = useGameStore(s => s.house);
  const turnNumber = useGameStore(s => s.turnNumber);
  const effort = useGameStore(s => effortOf(s, raceOf(officeId)));

  const office = [...OFFICES, TRIBUNE_OFFICE].find(o => o.id === officeId);
  if (!projection || !office) return null;

  const { rows, seats, line, cutOff, playerRank, large } = projection;
  const winning = playerRank <= seats;
  const player = rows[playerRank - 1];
  const until = seasonsToCount(effort, seasonIndex);
  const when = until === 1
    ? '⏳ Election resolves this season'
    : `⏳ Election in ${until} seasons`;
  const spoils = getSpoilsBonus(house, turnNumber).votes > 0;
  const ancestry = getAncestryVotes(house) > 0;
  const barScale = Math.max(line, ...rows.map(r => r.units), 1);

  return (
    <GildedPanel style={styles.panel}>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1}>CAMPAIGN: {office.name.toUpperCase()}</Text>
        <Text style={[styles.rankBadge, winning ? styles.rankBadgeWin : styles.rankBadgeLose]}>
          {winning ? `✓ Est. #${playerRank}` : `✗ Est. #${playerRank}`}
        </Text>
      </View>

      <Text style={styles.metaText}>
        {when} · {seats} Seat{seats !== 1 ? 's' : ''} · {VOTE_ASSEMBLIES[office.assembly!].name}
      </Text>
      <InfoTap termId="winning-line">
        <Text style={styles.metaText}>Winning line: {line} voting units</Text>
      </InfoTap>
      {spoils && (
        <InfoTap termId="war-spoils">
          <Text style={styles.metaText}>War spoils on your doorposts help you.</Text>
        </InfoTap>
      )}
      {ancestry && (
        <InfoTap termId="stemmata">
          <Text style={styles.metaText}>Your family tree helps you.</Text>
        </InfoTap>
      )}

      {large ? (
        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            Your place: #{playerRank} of {rows.length}, with {player.units} units.
          </Text>
          <Text style={styles.summaryText}>Last seat (#{seats}): {cutOff} units.</Text>
        </View>
      ) : (
        <View style={styles.board}>
          {rows.map((row, i) => {
            const elected = i < seats;
            const color = row.isPlayer
              ? (elected ? COLORS.gold : COLORS.amber)
              : (elected ? COLORS.laurel : COLORS.crimson);
            const highest = row.leader && getHighestOffice(row.leader.heldOffices);
            const subtitle = row.isPlayer
              ? 'Your candidate'
              : highest
                ? `Ex-${highest.charAt(0).toUpperCase() + highest.slice(1)} · ${row.clanName}`
                : row.clanName ?? 'No great house';
            const subject = row.isPlayer
              ? characterPortraitSubject(character)
              : leaderPortraitSubject(row.leader ?? { id: row.id, name: row.name, age: 40 }, row.clanId ?? '');

            return (
              <React.Fragment key={row.id}>
                {i === seats && (
                  <View style={styles.seatDivider}>
                    <View style={styles.seatDividerLine} />
                    <Text style={styles.seatDividerLabel}>— last seat —</Text>
                    <View style={styles.seatDividerLine} />
                  </View>
                )}
                <View style={styles.candidateRow}>
                  <PortraitRoundel subject={subject} size={32} frame={row.isPlayer ? 'gold' : 'plain'} />
                  <View style={styles.candidateInfo}>
                    <Text style={[styles.candidateName, row.isPlayer && { color: COLORS.gold }]} numberOfLines={1}>
                      {row.name}
                    </Text>
                    <Text style={styles.candidateClan} numberOfLines={1}>{subtitle}</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${(row.units / barScale) * 100}%`, backgroundColor: color }]} />
                    <View style={[styles.lineMark, { left: `${(line / barScale) * 100}%` }]} />
                  </View>
                  <Text style={styles.units}>{row.units}</Text>
                </View>
              </React.Fragment>
            );
          })}
        </View>
      )}
      <CampaignMoves race={raceOf(officeId)} />
    </GildedPanel>
  );
}

const styles = StyleSheet.create({
  panel: { marginBottom: SPACING.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.xs },
  title: { flex: 1, color: COLORS.gold, fontFamily: FONTS.display, fontSize: 15, letterSpacing: 0.5, fontWeight: '700', marginRight: SPACING.sm },
  rankBadge: { fontFamily: FONTS.display, fontSize: 11, fontWeight: '700', paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs, borderRadius: RADIUS.sm },
  rankBadgeWin: { color: COLORS.laurel, backgroundColor: COLORS.laurel + '33' },
  rankBadgeLose: { color: COLORS.crimson, backgroundColor: COLORS.crimson + '33' },
  metaText: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11 },
  summary: { marginTop: SPACING.sm },
  summaryText: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 13, marginTop: 2 },
  board: { marginTop: SPACING.sm },
  candidateRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm, gap: SPACING.sm },
  candidateInfo: { width: 100 },
  candidateName: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 12 },
  candidateClan: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 9, letterSpacing: 0.3 },
  barTrack: { flex: 1, height: 6, backgroundColor: COLORS.bg, borderRadius: 3, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  barFill: { height: '100%', borderRadius: 3 },
  lineMark: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: COLORS.marble },
  units: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, width: 30, textAlign: 'right' },
  seatDivider: { flexDirection: 'row', alignItems: 'center', marginVertical: SPACING.xs },
  seatDividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  seatDividerLabel: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 8, letterSpacing: 0.5, marginHorizontal: SPACING.xs },
});

// ─── PersonMemory (v2 ticket 14) ─────────────────────────────────────────────
// What a named person wants, how they regard the house, and what is remembered
// between them. Sits on the parchment of LeaderDetailPanel.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { ClanLeader } from '../../models/clan';
import type { Obligation } from '../../models/relationship';
import { useGameStore } from '../../state/gameStore';
import { senateMemory } from '../../engine/senateDebateEngine';
import { wantOf, regardFor, isFading, memoryWith } from '../../engine/relationshipEngine';
import { PARCHMENT_TEXT } from '../shared/ParchmentCard';
import InfoTap from '../shared/InfoTap';
import { FONTS, SPACING, COLORS } from '../../utils/theme';

const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

function statusOf(o: Obligation, turnNumber: number, gone: boolean): string {
  if (o.settled) return o.settled.how === 'spent' ? 'repaid' : 'set aside';
  if (gone) return `died with ${o.personName}`;
  const owed = o.direction === 'theyOwe' ? 'owed to you' : 'you owe this';
  if (!isFading(o, turnNumber)) return owed;
  return `${owed} · ${o.inherited ? 'inherited' : 'old'}, fading`;
}

export default function PersonMemory({ leader, clanId }: { leader: ClanLeader; clanId: string }) {
  const obligations = useGameStore(s => s.obligations);
  const clans = useGameStore(s => s.clans);
  const turnNumber = useGameStore(s => s.turnNumber);
  const session = senateMemory(useGameStore(s => s.senateMove), leader.id);
  const livingIds = new Set(clans.flatMap(c => c.leaders.map(l => l.id)));
  const memory = memoryWith(obligations, leader.id, clanId, livingIds);

  return (
    <View style={pm.container}>
      <Text style={pm.line}>Wants {wantOf(leader)}.</Text>
      <Text style={pm.line}>Regard: <Text style={pm.strong}>{regardFor(leader.relationship)}</Text></Text>

      <InfoTap termId="favours">
        <Text style={pm.heading}>WHAT IS REMEMBERED</Text>
      </InfoTap>
      {session && <Text style={pm.reason}>{session}</Text>}
      {memory.length === 0 && !session && <Text style={pm.empty}>Nothing yet is owed either way.</Text>}
      {memory.map(o => {
        const gone = !livingIds.has(o.personId);
        const dim = !!o.settled || gone || isFading(o, turnNumber);
        return (
          <View key={o.id} style={pm.row}>
            <Text style={[pm.reason, dim && pm.dim]}>{o.reason}</Text>
            <Text style={pm.meta}>
              {SEASON_NAMES[o.madeSeasonIndex]} {Math.abs(o.madeYear)} BC · {statusOf(o, turnNumber, gone)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const pm = StyleSheet.create({
  container: { marginBottom: SPACING.sm },
  line: { color: PARCHMENT_TEXT.heading, fontFamily: FONTS.body, fontSize: 12, lineHeight: 17 },
  strong: { fontWeight: '700' },
  heading: { color: PARCHMENT_TEXT.gold, fontFamily: FONTS.display, fontSize: 11, fontWeight: '700', marginTop: SPACING.sm },
  empty: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12 },
  row: { borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingVertical: SPACING.xs },
  reason: { color: PARCHMENT_TEXT.heading, fontFamily: FONTS.body, fontSize: 12 },
  dim: { color: PARCHMENT_TEXT.muted, fontStyle: 'italic' },
  meta: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.ui, fontSize: 10 },
});

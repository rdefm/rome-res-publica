import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
} from 'react-native';
import { useGameStore } from '../../state/gameStore';
import type { ClientType, Client, ClientBonus } from '../../models/client';
import { getCityClientDef } from '../../data/cityClients';
import { getCityDefinition } from '../../data/cityDefinitions';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { MONEY } from '../../data/terms';
import { BALANCE } from '../../data/balance';
import { VOTE_ASSEMBLIES } from '../../data/voteBlocks';
import type { AssemblyId, VoteBlockId } from '../../models/vote';
import { clientNeed, clientUse, clientStanding, type ClientStanding } from '../../engine/clientEngine';
import PromoteClient from './PromoteClient';

// ─── Asset map ───────────────────────────────────────────────────────────────

const PORTRAIT_ASSETS: Record<ClientType, ReturnType<typeof require> | null> = {
  muscle: (() => {
    try { return require('../../assets/images/portrait-client-muscle.png'); } catch { return null; }
  })(),
  publicSupport: (() => {
    try { return require('../../assets/images/portrait-client-support.png'); } catch { return null; }
  })(),
  votingSway: (() => {
    try { return require('../../assets/images/portrait-client-votes.png'); } catch { return null; }
  })(),
};

const TYPE_COLORS: Record<ClientType, string> = {
  muscle: COLORS.crimson,
  publicSupport: COLORS.laurel,
  votingSway: COLORS.gold,
};

/** Resolves the province name a provincial client was recruited from, for display. */
function getProvincialClientProvinceName(client: Client): string | null {
  const defId = client.provincialClientDefId;
  if (!defId) return null;
  const def = getCityClientDef(defId);
  if (!def) return null;
  return getCityDefinition(def.provinceId)?.name ?? def.provinceId;
}

// ─── Bonus pill labels ────────────────────────────────────────────────────────

const BONUS_LABELS: Record<keyof ClientBonus, string> = {
  gold:               `🪙 ${MONEY.title}`,
  fides:              '🤝 Fides',
  lifetimeDignitas:   '⭐ Dignitas',
  trialDefenseBonus:  '🛡 Defence',
  corruptionShield:   '🔒 Corruption',
  rhetoricalBonus:    '📜 Rhetoric',
  martialBonus:       '⚔ Martial',
  intrigusBonus:      '🗡 Intrigus',
  votingSwayBonus:    '🗳 Votes',
};

function BonusPills({ bonus }: { bonus: ClientBonus }) {
  const entries = Object.entries(bonus) as [keyof ClientBonus, number][];
  if (entries.length === 0) return null;

  return (
    <View style={styles.bonusPillRow}>
      {entries.map(([key, value]) => (
        <View key={key} style={styles.bonusPill}>
          <Text style={styles.bonusPillText}>
            {BONUS_LABELS[key]} +{value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const STANDING_LABELS: Record<ClientStanding, string> = {
  attended: 'Attended',
  waiting:  'Waiting to be received',
  warned:   'Neglected · close to leaving',
  distant:  'In their province · needs no greeting',
};

const blockName = (assembly: AssemblyId, id: VoteBlockId) =>
  VOTE_ASSEMBLIES[assembly].blocks.find(b => b.id === id)?.name;

// ─── Client detail card ───────────────────────────────────────────────────────

function ClientDetailCard({ client, borderColor, subtitle }: { client: Client; borderColor: string; subtitle?: string }) {
  const asset = PORTRAIT_ASSETS[client.type];
  const displaySubtitle = subtitle ?? client.flavourTitle;
  const { standing, attention } = clientStanding(client);

  return (
    <View style={[styles.clientDetailCard, { borderColor }]}>
      {/* Portrait */}
      <View style={[styles.portrait, { borderColor }]}>
        {asset ? (
          <Image source={asset} style={styles.portraitImage} />
        ) : (
          <View style={styles.portraitFallback} />
        )}
      </View>

      {/* Info */}
      <View style={styles.clientInfo}>
        <Text style={styles.clientName} numberOfLines={1}>
          {client.name}
          {displaySubtitle ? <Text style={styles.clientFlavourTitle}> · {displaySubtitle}</Text> : null}
        </Text>
        {client.flavourText ? (
          <Text style={styles.clientFlavourText} numberOfLines={2}>{client.flavourText}</Text>
        ) : null}
        <Text style={styles.clientLine}>Needs: {clientNeed(client)}</Text>
        <Text style={styles.clientLine}>Use: {clientUse(client)}</Text>
        {client.wealthClass && client.tribe ? (
          <Text style={styles.clientLine}>
            Votes: {blockName('centuries', client.wealthClass)} · {blockName('tribes', client.tribe)}
          </Text>
        ) : null}
        <BonusPills bonus={client.bonus} />
        <Text style={[styles.clientLine, standing === 'warned' && styles.clientWarned]}>
          {STANDING_LABELS[standing]}
          {standing === 'distant' ? '' : ` · ${attention}/${BALANCE.clients.attention.max}`}
        </Text>
      </View>
    </View>
  );
}

// ─── One client ──────────────────────────────────────────────────────────────

export default function ClientPanel({ clientId, onPromoted }: { clientId: string; onPromoted: () => void }) {
  const client = useGameStore(s => s.clients.find(c => c.id === clientId));
  if (!client) return null;
  const provincial = client.isProvincialClient;

  const bonuses = (Object.entries(client.bonus) as [keyof ClientBonus, number][])
    .map(([key, value]) => `${BONUS_LABELS[key]} +${value}`);
  const vote = client.wealthClass && client.tribe
    ? `${blockName('centuries', client.wealthClass)} · ${blockName('tribes', client.tribe)}`
    : null;

  return (
    <>
      <ClientDetailCard
        client={client}
        borderColor={provincial ? COLORS.denariiColor : TYPE_COLORS[client.type]}
        subtitle={(provincial && getProvincialClientProvinceName(client)) || undefined}
      />
      {!provincial && (
        <PromoteClient key={client.id} client={client} bonuses={bonuses} vote={vote} onPromoted={onPromoted} />
      )}
    </>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({

  // ── Client detail card ────────────────────────────────────────────────────
  clientDetailCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.panelElevated,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    alignItems: 'flex-start',
  },
  portrait: {
    width: 56,
    height: 56,
    borderWidth: 2,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    marginRight: SPACING.sm,
    flexShrink: 0,
  },
  portraitImage: {
    width: 56,
    height: 56,
    resizeMode: 'cover',
  },
  portraitFallback: {
    width: 56,
    height: 56,
    backgroundColor: COLORS.panelSurface,
  },
  clientInfo: {
    flex: 1,
  },
  clientName: {
    fontFamily: FONTS.display,
    fontSize: 13,
    color: COLORS.marble,
    fontWeight: '600',
  },
  clientFlavourTitle: {
    fontFamily: FONTS.ui,
    fontSize: 11,
    color: COLORS.dust,
    fontWeight: 'normal',
  },
  clientFlavourText: {
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 11,
    color: COLORS.dust,
    marginTop: 2,
  },

  clientLine: {
    fontFamily: FONTS.ui,
    fontSize: 11,
    color: COLORS.dust,
    marginTop: SPACING.xs,
  },
  clientWarned: {
    color: COLORS.crimson,
  },

  // ── Bonus pills ────────────────────────────────────────────────────────────
  bonusPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  bonusPill: {
    backgroundColor: COLORS.laurel,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bonusPillText: {
    fontFamily: FONTS.ui,
    fontSize: 10,
    color: COLORS.marble,
  },
});

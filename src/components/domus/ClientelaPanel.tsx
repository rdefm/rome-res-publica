import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
} from 'react-native';
import { useGameStore } from '../../state/gameStore';
import type { ClientType, Client, ClientBonus } from '../../models/client';
import { getCityClientDef } from '../../data/cityClients';
import { getCityDefinition } from '../../data/cityDefinitions';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { MONEY } from '../../data/terms';
import InfoTap from '../shared/InfoTap';
import { BALANCE } from '../../data/balance';
import { VOTE_ASSEMBLIES } from '../../data/voteBlocks';
import type { AssemblyId, VoteBlockId } from '../../models/vote';
import { clientNeed, clientUse, clientStanding, type ClientStanding } from '../../engine/clientEngine';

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

// ─── Type configuration ───────────────────────────────────────────────────────

const TYPE_CONFIG: Record<ClientType, {
  emoji: string;
  label: string;
  borderColor: string;
}> = {
  muscle:        { emoji: '🛡️', label: 'MUSCLE',         borderColor: COLORS.crimson },
  publicSupport: { emoji: '📣', label: 'PUBLIC SUPPORT',  borderColor: COLORS.laurel },
  votingSway:    { emoji: '🗳️', label: 'VOTING SWAY',     borderColor: COLORS.gold },
};

const CLIENT_TYPE_ORDER: ClientType[] = ['muscle', 'publicSupport', 'votingSway'];

const PROVINCIAL_CONFIG = { emoji: '🏛️', label: 'PROVINCIAL', borderColor: COLORS.denariiColor };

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

// ─── Tracker row ──────────────────────────────────────────────────────────────

function TrackerRow({ type, clients }: { type: ClientType; clients: Client[] }) {
  const config = TYPE_CONFIG[type];
  const typeClients = clients.filter(c => c.type === type);
  const count = typeClients.length;

  return (
    <View style={styles.trackerRow}>
      <View style={styles.rowHeader}>
        <Text style={styles.rowLabel}>{config.emoji} {config.label}</Text>
        <Text style={styles.rowCount}>[{count}]</Text>
      </View>

      {count === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>None yet</Text>
        </View>
      ) : (
        typeClients.map(client => (
          <ClientDetailCard
            key={client.id}
            client={client}
            borderColor={config.borderColor}
          />
        ))
      )}
    </View>
  );
}

// ─── Provincial clients row ────────────────────────────────────────────────────
// Provincial clients (recruited from the Provinciae tab) carry a different bonus
// shape than the three household categories above, so they get their own row
// rather than being forced into MUSCLE/PUBLIC SUPPORT/VOTING SWAY.

function ProvincialClientsRow({ clients }: { clients: Client[] }) {
  const provincialClients = clients.filter(c => c.isProvincialClient);
  const count = provincialClients.length;

  return (
    <View style={styles.trackerRow}>
      <View style={styles.rowHeader}>
        <Text style={styles.rowLabel}>{PROVINCIAL_CONFIG.emoji} {PROVINCIAL_CONFIG.label}</Text>
        <Text style={styles.rowCount}>[{count}]</Text>
      </View>

      {count === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>None yet</Text>
        </View>
      ) : (
        provincialClients.map(client => (
          <ClientDetailCard
            key={client.id}
            client={client}
            borderColor={PROVINCIAL_CONFIG.borderColor}
            subtitle={getProvincialClientProvinceName(client) ?? undefined}
          />
        ))
      )}
    </View>
  );
}

// ─── Main panel ──────────────────────────────────────────────────────────────

export default function ClientelaPanel() {
  const clients = useGameStore(s => s.clients);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <InfoTap termId="client">
        <Text style={styles.panelHeader}>CLIENTELA — YOUR NETWORK</Text>
      </InfoTap>

      {CLIENT_TYPE_ORDER.map(type => (
        <TrackerRow key={type} type={type} clients={clients} />
      ))}
      <ProvincialClientsRow clients={clients} />
    </ScrollView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
  },
  panelHeader: {
    color: COLORS.goldDim,
    fontFamily: FONTS.ui,
    fontSize: 10,
    letterSpacing: 10,
    textTransform: 'uppercase',
    marginBottom: SPACING.lg,
  },

  // ── Tracker row ────────────────────────────────────────────────────────────
  trackerRow: {
    marginBottom: SPACING.lg,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  rowLabel: {
    fontFamily: FONTS.display,
    fontSize: 14,
    color: COLORS.marble,
  },
  rowCount: {
    fontFamily: FONTS.ui,
    fontSize: 12,
    color: COLORS.gold,
  },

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

  // ── Empty state ────────────────────────────────────────────────────────────
  emptyCard: {
    height: 56,
    backgroundColor: COLORS.panelElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.ui,
    fontSize: 10,
    color: COLORS.dust,
  },
});

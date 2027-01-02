import { effectiveSkill } from '../../engine/skillEngine';
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import type { Clan, ClanLeader } from '../../models/clan';
import { useShallow } from 'zustand/react/shallow';
import { leavesTheHouse, marriageCandidates, noMarriageReason, proposedPartner } from '../../engine/marriageEngine';
import { getTrait } from '../../engine/traitEngine';
import { useGameStore } from '../../state/gameStore';
import { getUnlockedReputationActions, computeReputationDelta } from '../../engine/reputationEngine';
import { gatherOdds, isDeterred } from '../../engine/secretEngine';
import { FileProsecutionPickerModal } from './DossierPanel';
import { BALANCE } from '../../data/balance';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import PortraitRoundel from '../shared/PortraitRoundel';
import { leaderPortraitSubject } from '../../engine/portraitEngine';
import { PARCHMENT_TEXT } from '../shared/ParchmentCard';
import PersonSheet from '../person/PersonSheet';
import CharacterView, { ActionRow, SectionHeading } from '../person/CharacterView';
import { recentCauses } from '../../engine/strainEngine';
import { leaderOfficeLine, leaderStatus } from '../../engine/characterViewEngine';
import PersonAmbition from '../person/PersonAmbition';
import InfoTap from '../shared/InfoTap';
import AgreementNote from '../shared/AgreementNote';
import { useReply } from '../shared/useReply';
import { agreementOdds } from '../../engine/requestEngine';
import PersonMemory from './PersonMemory';
import { BIAS_LABELS } from '../../data/terms';

// ─── Gather Intelligence family-member picker (Phase 4, P4-A) ────────────────
// Inline modal list, per the plan's "a simple inline list is fine this
// chunk" — the richer Cursus/Basilica candidate-picker treatment lands with
// the Basilica screen in P4-D.

function IntelPickerModal({
  visible,
  leader,
  onClose,
  onPick,
}: {
  visible: boolean;
  leader: ClanLeader;
  onClose: () => void;
  /** The reply if the agent refuses, or null. */
  onPick: (agentId: string) => string | null;
}) {
  const family = useGameStore(s => s.family);
  const staff = useGameStore(s => s.staff);
  const eligible = family.filter(c => c.age >= 18);
  const groundwork = leader.intelGroundwork ?? 0;
  const { replyTo, setReply } = useReply();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={ip.overlay} activeOpacity={1} onPress={onClose}>
        <View style={ip.modal}>
          <Text style={ip.title}>WHO GATHERS INTELLIGENCE?</Text>
          {eligible.length === 0 && (
            <Text style={ip.empty}>No adult family member available to send.</Text>
          )}
          <ScrollView>
          {eligible.map(c => {
            const { chance, why } = gatherOdds(staff, c, groundwork);
            return (
              <View key={c.id}>
                <TouchableOpacity
                  style={ip.row}
                  onPress={() => {
                    const reply = onPick(c.id);
                    setReply(c.id, reply);
                    if (!reply) onClose();
                  }}
                >
                  <View style={ip.rowInner}>
                    <Text style={ip.rowName}>{c.isPlayer ? '⭐ ' : ''}{c.name}</Text>
                    <Text style={ip.rowSub}>Intrigus {effectiveSkill(c, 'intrigus')}</Text>
                    {!!why && <Text style={ip.rowSub}>{why}</Text>}
                  </View>
                  <Text style={ip.rowChance}>{Math.round(chance * 100)}%</Text>
                </TouchableOpacity>
                <AgreementNote dark agreement={agreementOdds(c, { kind: 'intrigue' })} reply={replyTo(c.id)} />
              </View>
            );
          })}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const ip = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modal: {
    backgroundColor: COLORS.panelElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    maxHeight: '80%',
  },
  title: {
    color: COLORS.goldDim,
    fontFamily: FONTS.ui,
    fontSize: 10,
    letterSpacing: 2,
    marginBottom: SPACING.sm,
  },
  empty: {
    color: COLORS.dust,
    fontFamily: FONTS.body,
    fontStyle: 'italic',
    fontSize: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowInner: { flex: 1 },
  rowName: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 14 },
  rowSub: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, marginTop: 2 },
  rowChance: { color: COLORS.gold, fontFamily: FONTS.ui, fontSize: 13, fontWeight: '700' },
});

// ─── Marriage picker (characters ticket 15) ──────────────────────────────────
// Each relative free to marry, who the clan would offer them, and the chance
// they agree.

function MarriagePickerModal({
  visible,
  leader,
  clan,
  onClose,
}: {
  visible: boolean;
  leader: ClanLeader;
  clan: Clan;
  onClose: () => void;
}) {
  useGameStore(useShallow(s => [
    s.family, s.cities, s.armies, s.regency, s.rngSeed, s.turnNumber,
  ]));
  const state = useGameStore.getState();
  const arrangeMarriageForum = state.arrangeMarriageForum;
  const { replyTo, setReply } = useReply();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={ip.overlay} activeOpacity={1} onPress={onClose}>
        <View style={ip.modal}>
          <Text style={ip.title}>WHO WILL MARRY?</Text>
          <ScrollView>
          {marriageCandidates(state).map(c => {
            const partner = proposedPartner(state, clan, leader.id, c);
            const traits = partner.traits.map(t => getTrait(t.id)?.name).join(', ');
            return (
              <View key={c.id}>
                <TouchableOpacity
                  style={ip.row}
                  onPress={() => {
                    const reply = arrangeMarriageForum(leader.id, c.id);
                    setReply(c.id, reply);
                    if (!reply) onClose();
                  }}
                >
                  <View style={ip.rowInner}>
                    <Text style={ip.rowName}>{c.name}</Text>
                    <Text style={ip.rowSub}>
                      Would marry {partner.name}, {partner.age} · {traits}
                    </Text>
                    <Text style={ip.rowSub}>
                      {leavesTheHouse(c) ? 'Leaves your house for theirs.' : 'Brings a wife into your house.'}
                    </Text>
                  </View>
                </TouchableOpacity>
                <AgreementNote
                  dark
                  agreement={agreementOdds(c, { kind: 'marriage', partnerTraits: partner.traits })}
                  reply={replyTo(c.id)}
                />
              </View>
            );
          })}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── LeaderDetailPanel ────────────────────────────────────────────────────────

function LeaderDetailPanel({ leader, clanId, onClose }: {
  leader: ClanLeader;
  clanId: string;
  onClose: () => void;
}) {
  const pater = useGameStore(s => s.family.find(c => c.isPlayer));
  const fides = useGameStore(s => s.fides);
  const familyReputations = useGameStore(s => s.familyReputations);
  const clans = useGameStore(s => s.clans);
  const turnNumber = useGameStore(s => s.turnNumber);
  const secrets = useGameStore(s => s.secrets);
  const trials = useGameStore(s => s.trials);
  const commands = useGameStore(s => s.commands);
  const buyInfluence = useGameStore(s => s.buyInfluence);
  const forgeAlliance = useGameStore(s => s.forgeAlliance);
  const noOneToMarry = useGameStore(s => noMarriageReason(s));
  const gatherIntelligence = useGameStore(s => s.gatherIntelligence);
  const [intelPickerOpen, setIntelPickerOpen] = useState(false);
  const [marriagePickerOpen, setMarriagePickerOpen] = useState(false);
  const [prosecutionPickerOpen, setProsecutionPickerOpen] = useState(false);

  const repScore = familyReputations[clanId] ?? 0;
  const unlockedActions = getUnlockedReputationActions(repScore);

  // Phase 4, Chunk P4-B — Dossier summary line. Undiscovered Secrets held
  // against the family never surface here.
  const youHoldCount = secrets.filter(
    s => s.holder === 'player' && s.subject.kind === 'leader' && s.subject.leaderId === leader.id && s.status === 'held'
  ).length;
  const theyHoldCount = secrets.filter(
    s => s.holder === leader.id && s.subject.kind === 'family' && s.discovered && (s.status === 'held' || s.status === 'extorting')
  ).length;
  const deterred = isDeterred(leader.id, secrets);
  const secretsLine =
    deterred ? 'Standoff — you each hold something on the other.'
    : youHoldCount > 0 && theyHoldCount > 0 ? `You hold ${youHoldCount}, he holds ${theyHoldCount} — see the Dossier.`
    : youHoldCount > 0 ? `You hold ${youHoldCount} on him — see the Dossier.`
    : theyHoldCount > 0 ? `He holds ${theyHoldCount} on your family — see the Dossier.`
    : null;

  // Phase 4, Chunk P4-C — corruption-gated filing path (distinct from the
  // Dossier's criminal-Secret path — see DossierPanel.HeldByYouRow). Shown
  // whenever the corruption threshold qualifies, regardless of whether the
  // player also holds a Secret on this leader (fileProsecution prefers the
  // stronger Secret-evidence path automatically when both are available).
  const corruptionFilingEligible = (leader.corruptionScore ?? 0) >= BALANCE.trials.corruptionChargeThreshold;
  const trialAlreadyActive = trials.some(t => t.status !== 'resolved');

  const allianceMarriageLocked = !unlockedActions.includes('propose_alliance_marriage');
  const allianceMarriageLockReason = `Requires "Cordial" standing (Rep ≥ 35). Current: ${repScore > 0 ? '+' : ''}${repScore}.`;

  // Reputation swing scales with this leader's share of their clan's total
  // voting bloc — see engine/reputationEngine.ts computeReputationDelta.
  const clan = clans.find(c => c.id === clanId);
  const clanTotalVotes = clan?.leaders.reduce((sum, l) => sum + l.votes, 0) ?? 0;
  const repFor = (relationshipDelta: number) => computeReputationDelta(relationshipDelta, leader.votes, clanTotalVotes);

  return (
    <PersonSheet onClose={onClose}>
      <CharacterView
        portrait={<PortraitRoundel subject={leaderPortraitSubject(leader, clanId)} size={76} frame="gold" />}
        name={leader.name}
        lines={[
          `${leader.title} · ${leader.rank === 'patrician' ? 'Patrician' : 'Plebeian'} · Age ${leader.age}${clan ? ` · ${clan.name}` : ''}`,
          `${leaderOfficeLine(leader)} · ${leader.sphere} · ${leader.votes} votes`,
          <InfoTap termId="family-alliances">
            <Text style={ld.lean}>Leans {BIAS_LABELS[leader.bias]}</Text>
          </InfoTap>,
        ]}
        status={leaderStatus({ commands }, leader)}
        person={leader}
        regard={leader.relationship}
        standingCauses={leader.regardCauses}
        turn={turnNumber}
        strain={leader.strain ?? 0}
        strainCauses={recentCauses(leader, turnNumber)}
        onClose={onClose}
      >
        <PersonAmbition
          person={leader}
          closeness={{ of: 'leader', value: leader.relationship }}
          canStudy={!leader.proscribed}
          pater={pater}
        />

        <SectionHeading title="WHAT YOU CAN DO" />
        <ActionRow
          title="Buy Influence"
          cost="10 Fides"
          detail={`Regard +5. Reputation +${repFor(5)}.`}
          disabled={fides < 10}
          onPress={() => buyInfluence(leader.id)}
        />
        <ActionRow
          title="Forge Alliance"
          cost="20 Fides"
          detail={`Needs regard 30. 2-season alliance. Reputation +${repFor(12)}.`}
          disabled={fides < 20 || leader.relationship < 30}
          onPress={() => forgeAlliance(leader.id)}
        />
        <ActionRow
          title={`${allianceMarriageLocked ? '🔒 ' : ''}Arrange Marriage`}
          cost="20 Fides"
          detail={allianceMarriageLocked ? allianceMarriageLockReason
            : noOneToMarry ?? `Needs regard 20. Standing improves. Reputation +${repFor(20)}.`}
          disabled={allianceMarriageLocked || noOneToMarry !== null || fides < 20 || leader.relationship < 20}
          onPress={() => setMarriagePickerOpen(true)}
        />
        <ActionRow
          title={leader.blackmail ? 'Counter Blackmail' : 'Gather Intelligence'}
          cost={`${BALANCE.secrets.gatherCostFides} Fides`}
          detail="Send a family member to dig for compromising material. Chance depends on who you send."
          disabled={fides < BALANCE.secrets.gatherCostFides}
          onPress={() => setIntelPickerOpen(true)}
        />
        {corruptionFilingEligible && (
          <ActionRow
            title={trialAlreadyActive ? 'The courts are occupied' : 'File Prosecution'}
            cost={`${BALANCE.trials.fileCostFides} Fides`}
            detail={`Corruption ${leader.corruptionScore ?? 0} — grounds enough to bring formal charges.`}
            disabled={fides < BALANCE.trials.fileCostFides || trialAlreadyActive}
            onPress={() => setProsecutionPickerOpen(true)}
          />
        )}

        <Text style={ld.bio}>{leader.bio}</Text>
        {secretsLine && (
          <>
            <SectionHeading title="FAVOURS AND SECRETS" />
            <Text style={ld.secretsLine}>{secretsLine}</Text>
          </>
        )}
        <PersonMemory leader={leader} clanId={clanId} />
      </CharacterView>

      <IntelPickerModal
        visible={intelPickerOpen}
        leader={leader}
        onClose={() => setIntelPickerOpen(false)}
        onPick={(agentId) => gatherIntelligence(leader.id, agentId)}
      />
      {clan && marriagePickerOpen && (
        <MarriagePickerModal
          visible
          leader={leader}
          clan={clan}
          onClose={() => setMarriagePickerOpen(false)}
        />
      )}
      <FileProsecutionPickerModal
        visible={prosecutionPickerOpen}
        leaderId={leader.id}
        onClose={() => setProsecutionPickerOpen(false)}
      />
    </PersonSheet>
  );
}

const ld = StyleSheet.create({
  lean: { color: COLORS.parchmentMid, fontFamily: FONTS.ui, fontSize: 11 },
  bio: { color: PARCHMENT_TEXT.muted, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12, marginVertical: SPACING.sm, lineHeight: 17 },
  secretsLine: { color: PARCHMENT_TEXT.gold, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 11, marginBottom: SPACING.sm },
});

export default LeaderDetailPanel;

// The consuls' commands (v2 ticket 44): who holds each, its officer posts,
// petitioning a consul, and answering petitions as one.
import { adviserOdds } from '../../engine/adviserEngine';
import { effectiveSkill } from '../../engine/skillEngine';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';
import { useGameStore } from '../../state/gameStore';
import { commandHolderName, findLeader, isAtWar } from '../../engine/commandEngine';
import {
  postBarrier, petitionOdds, canServeInRanks, postsFilled, isStaffOfficer, type Officer, type PostState,
} from '../../engine/officerEngine';
import { awayCost, roleNoun } from '../../engine/staffEngine';
import { OFFICER_POSTS, OFFICER_POST_KINDS } from '../../data/officerPosts';
import { MONEY } from '../../data/terms';
import type { Command } from '../../models/command';
import InfoTap from '../shared/InfoTap';
import AgreementNote from '../shared/AgreementNote';
import { useReply } from '../shared/useReply';
import { agreementOdds } from '../../engine/requestEngine';

const percent = (odds: number) => `${Math.round(odds * 100)}%`;

function ActionButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity style={[styles.btn, disabled && styles.btnDisabled]} onPress={onPress} disabled={disabled}>
      <Text style={styles.btnLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

/** Why posts are closed to one of the staff, each reason once. */
function closedPosts(state: PostState, command: Command, person: Officer): string[] {
  const reasons = new Map<string, string[]>();
  for (const kind of OFFICER_POST_KINDS) {
    const barrier = postBarrier(state, command, person, kind);
    if (barrier) reasons.set(barrier, [...(reasons.get(barrier) ?? []), OFFICER_POSTS[kind].name]);
  }
  return [...reasons].map(([reason, posts]) => (posts.length === OFFICER_POST_KINDS.length
    ? `${reason}.`
    : `${posts.join(', ').replace(/^./, c => c.toUpperCase())}: ${reason}.`));
}

function CommandCard({ command }: { command: Command }) {
  const family = useGameStore(s => s.family);
  const clans = useGameStore(s => s.clans);
  const obligations = useGameStore(s => s.obligations);
  const commands = useGameStore(s => s.commands);
  const senate = useGameStore(s => s.senate);
  const tribuneHolder = useGameStore(s => s.tribuneHolder);
  const lifetimeDignitas = useGameStore(s => s.lifetimeDignitas);
  const staff = useGameStore(s => s.staff);
  const year = useGameStore(s => s.year);
  const turnNumber = useGameStore(s => s.turnNumber);
  const seasonIndex = useGameStore(s => s.seasonIndex);
  const petitionForPost = useGameStore(s => s.petitionForPost);
  const appointOfficer = useGameStore(s => s.appointOfficer);
  const answerPetition = useGameStore(s => s.answerPetition);
  const { replyTo, setReply } = useReply();

  const state = { family, staff, clans, obligations, commands, senate, tribuneHolder, lifetimeDignitas, year, turnNumber, seasonIndex };
  const ours = command.holderOwner === 'player';
  const seasonsLeft = command.expiresSeason - turnNumber;

  return (
    <View style={styles.card}>
      <Text style={styles.rowLabel}>
        {commandHolderName(state, command)}{command.extended ? ' (extended)' : ''}
      </Text>
      <Text style={styles.rowSub}>
        War chest {command.warChest} {MONEY.many} · {seasonsLeft > 0
          ? `${seasonsLeft} season${seasonsLeft !== 1 ? 's' : ''} left`
          : 'held over until the Senate votes'}
      </Text>
      {command.posts.map((post, i) => (
        <Text key={i} style={styles.rowSub}>
          {post.name}: {OFFICER_POSTS[post.kind].name}{post.side === 'staff' ? ' · away at war' : ''}
        </Text>
      ))}

      {command.petitions.map(petition => {
        const name = findLeader(clans, petition.leaderId)?.name;
        const full = postsFilled(command, petition.kind) >= OFFICER_POSTS[petition.kind].seats;
        return (
          <View key={petition.id} style={styles.man}>
            <Text style={styles.rowSub}>{name} asks that a kinsman be {OFFICER_POSTS[petition.kind].name}.</Text>
            <View style={styles.buttons}>
              <ActionButton label="Grant" disabled={full} onPress={() => answerPetition(command.id, petition.id, true)} />
              <ActionButton label="Refuse" onPress={() => answerPetition(command.id, petition.id, false)} />
            </View>
          </View>
        );
      })}

      {[...family, ...staff].map((man: Officer) => {
        const open = OFFICER_POST_KINDS.filter(kind => postBarrier(state, command, man, kind) === null);
        // One of the staff is always listed, with why they cannot go.
        const member = isStaffOfficer(man) ? man : null;
        if (!member && open.length === 0) return null;
        const title = member
          ? `${man.name} · ${member.role === 'lieutenant' ? 'Lieutenant' : `Your ${roleNoun(member.role)}`} · Martial ${effectiveSkill(man, 'martial')}`
          : `${man.name} · Martial ${effectiveSkill(man, 'martial')}`;
        if (command.refused.includes(man.id)) {
          return <Text key={man.id} style={styles.rowSub}>{man.name} has been refused.</Text>;
        }
        const cost = member && open.length > 0 ? awayCost(state, member) : '';
        return (
          <View key={man.id} style={styles.man}>
            <Text style={styles.manName}>{title}</Text>
            {open.map(kind => (
              <View key={kind} style={styles.buttons}>
                {ours ? (
                  <ActionButton label={`Name ${OFFICER_POSTS[kind].name}`} onPress={() => setReply(man.id, appointOfficer(command.id, man.id, kind))} />
                ) : (
                  <>
                    <ActionButton
                      label={`Petition for ${OFFICER_POSTS[kind].name} (${percent(petitionOdds(state, command, man, kind, false))})`}
                      onPress={() => setReply(man.id, petitionForPost(command.id, man.id, kind, false))}
                    />
                    <ActionButton
                      label={`As a favour (${percent(petitionOdds(state, command, man, kind, true))})`}
                      onPress={() => setReply(man.id, petitionForPost(command.id, man.id, kind, true))}
                    />
                  </>
                )}
              </View>
            ))}
            {member && closedPosts(state, command, member).map(line => (
              <Text key={line} style={styles.rowSub}>{line}</Text>
            ))}
            {!!cost && <Text style={styles.rowSub}>{cost}</Text>}
            {!ours && !isStaffOfficer(man) && adviserOdds(man).map(f => (
              <Text key={f.label} style={styles.rowSub}>{f.label} +{f.bonus}% to a petition</Text>
            ))}
            {/* The chance is the same for every post; each is still answered on its own. */}
            {open.length > 0 && (
              <AgreementNote dark agreement={agreementOdds(man, { kind: 'post', post: open[0] })} reply={replyTo(man.id)} />
            )}
          </View>
        );
      })}
    </View>
  );
}

export default function CommandPanel() {
  const wars = useGameStore(s => s.wars);
  const family = useGameStore(s => s.family);
  const year = useGameStore(s => s.year);
  const commands = useGameStore(s => s.commands);
  const serveInRanks = useGameStore(s => s.serveInRanks);
  const tribuneHolder = useGameStore(s => s.tribuneHolder);
  const { replyTo, setReply } = useReply();

  const recruits = family.filter(c => canServeInRanks({ family, year, wars, tribuneHolder }, c));
  if (commands.length === 0 && !isAtWar({ wars })) return null;

  return (
    <View style={styles.panel}>
      <InfoTap termId="the-command">
        <Text style={styles.panelTitle}>THE CONSULS' COMMANDS</Text>
      </InfoTap>
      {commands.length === 0 && <Text style={styles.rowSub}>The consuls take their commands at season's end.</Text>}
      <InfoTap termId="officer-posts">
        <Text style={styles.rowSub}>Officer posts</Text>
      </InfoTap>
      {commands.map(command => <CommandCard key={command.id} command={command} />)}

      {recruits.length > 0 && (
        <View style={styles.man}>
          <InfoTap termId="war-service">
            <Text style={styles.rowSub}>A man who has never served cannot be tribune or prefect.</Text>
          </InfoTap>
          {recruits.map(c => (
            <View key={c.id}>
              <View style={styles.buttons}>
                <ActionButton label={`Send ${c.name} to the legions`} onPress={() => setReply(c.id, serveInRanks(c.id))} />
              </View>
              <AgreementNote dark agreement={agreementOdds(c, { kind: 'service' })} reply={replyTo(c.id)} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: COLORS.panelSurface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.md },
  panelTitle: { color: COLORS.goldDim, fontFamily: FONTS.ui, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 4 },
  card: { backgroundColor: COLORS.panelElevated, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: SPACING.sm, marginBottom: SPACING.sm },
  rowLabel: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 13, fontWeight: '600' },
  rowSub: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, marginTop: 2 },
  man: { marginTop: SPACING.sm },
  manName: { color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  btn: { backgroundColor: COLORS.panelSurface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.sm, paddingVertical: 6 },
  btnDisabled: { opacity: 0.4 },
  btnLabel: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 12 },
});

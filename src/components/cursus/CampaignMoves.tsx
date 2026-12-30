// The moves open before a race is counted: speak, call in a favour, bribe and,
// for a house with a man in office, name an omen. Each shows what it changes
// and what it risks. Rules: engine/campaignMovesEngine.

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import {
  bribeOptions, favourCallOptions, omenOption, speechOptions, type MoveOption,
} from '../../engine/campaignMovesEngine';
import type { ContestId, SpeechTarget, VoteBlockId } from '../../models/vote';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

function Chips<T extends string>({ options, picked, onPick, label }: {
  options: (MoveOption & { id: T; odds?: number })[];
  picked: T | null;
  onPick: (id: T) => void;
  label?: (option: MoveOption & { odds?: number }) => string;
}) {
  return (
    <View style={styles.chips}>
      {options.map(o => (
        <TouchableOpacity
          key={o.id}
          style={[styles.chip, picked === o.id && styles.chipOn, !!o.locked && styles.dim]}
          accessibilityState={{ selected: picked === o.id }}
          onPress={() => onPick(o.id)}
        >
          <Text style={styles.chipText}>{label ? label(o) : o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** What the picked option changes and risks, and the button that does it. */
function Confirm({ option, verb, onPress }: { option?: MoveOption; verb: string; onPress: () => void }) {
  if (!option) return null;
  return (
    <View>
      <Text style={styles.changes}>{option.changes}</Text>
      <Text style={styles.risks}>Risks: {option.risks}</Text>
      {option.locked ? (
        <Text style={styles.risks}>{option.locked}</Text>
      ) : (
        <TouchableOpacity style={styles.button} onPress={onPress}>
          <Text style={styles.buttonText}>{verb}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function CampaignMoves({ race }: { race: ContestId }) {
  const state = useGameStore(useShallow(s => ({
    campaigning: s.campaigning, campaigningCharacterId: s.campaigningCharacterId,
    tribuneCandidateId: s.tribuneCandidateId, campaignEfforts: s.campaignEfforts, family: s.family,
    campaignVotes: s.campaignVotes, clans: s.clans, obligations: s.obligations, familyRank: s.familyRank, denarii: s.denarii,
    currentOffice: s.currentOffice, tribuneHolder: s.tribuneHolder, cities: s.cities, armies: s.armies,
    bills: s.bills,
  })));
  const speakForCampaign = useGameStore(s => s.speakForCampaign);
  const callCampaignFavour = useGameStore(s => s.callCampaignFavour);
  const bribeBlock = useGameStore(s => s.bribeBlock);
  const nameOmen = useGameStore(s => s.nameOmen);
  const [speechTo, setSpeechTo] = useState<SpeechTarget | null>(null);
  const [favourFrom, setFavourFrom] = useState<string | null>(null);
  const [bribeAt, setBribeAt] = useState<VoteBlockId | null>(null);

  const speeches = speechOptions(state, race);
  const favours = favourCallOptions(state, race);
  const bribes = bribeOptions(state, race);
  const omen = omenOption(state, race);
  const speech = speeches.find(o => o.id === speechTo);

  return (
    <View style={styles.moves}>
      <InfoTap termId="campaign-moves">
        <Text style={styles.heading}>BEFORE THE COUNT</Text>
      </InfoTap>

      <Text style={styles.label}>Speak</Text>
      <Chips options={speeches} picked={speechTo} onPick={setSpeechTo} label={o => `${o.label} ${o.odds}%`} />
      {speech && speech.factors.map(f => (
        <Text key={f.label} style={styles.factor}>{f.label}: +{f.bonus}</Text>
      ))}
      <Confirm option={speech} verb="Make the speech" onPress={() => speakForCampaign(race, speechTo!)} />

      <Text style={styles.label}>Call in a favour</Text>
      {favours.length === 0 && <Text style={styles.factor}>No one you can call on owes you a favour.</Text>}
      <Chips options={favours} picked={favourFrom} onPick={setFavourFrom} />
      <Confirm
        option={favours.find(o => o.id === favourFrom)}
        verb="Call it in"
        onPress={() => callCampaignFavour(race, favourFrom!)}
      />

      <Text style={styles.label}>Bribe</Text>
      <Chips options={bribes} picked={bribeAt} onPick={setBribeAt} />
      <Confirm option={bribes.find(o => o.id === bribeAt)} verb="Pay them" onPress={() => bribeBlock(race, bribeAt!)} />

      {omen && (
        <>
          <Text style={styles.label}>Omens</Text>
          <Confirm option={omen} verb={omen.label} onPress={() => nameOmen(race)} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  moves: { marginTop: SPACING.sm },
  heading: { color: COLORS.gold, fontFamily: FONTS.display, fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  label: { color: COLORS.marble, fontFamily: FONTS.display, fontSize: 13, marginTop: SPACING.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: SPACING.xs },
  chip: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs,
  },
  chipOn: { borderColor: COLORS.gold, backgroundColor: COLORS.gold + '33' },
  dim: { opacity: 0.4 },
  chipText: { color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 11 },
  factor: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 10, marginTop: 2 },
  changes: { color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 11, marginTop: SPACING.xs },
  risks: { color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 11, marginTop: 2 },
  button: {
    alignSelf: 'flex-start', marginTop: SPACING.xs, borderWidth: 1, borderColor: COLORS.gold,
    borderRadius: RADIUS.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs,
  },
  buttonText: { color: COLORS.gold, fontFamily: FONTS.ui, fontSize: 12, fontWeight: '700' },
});

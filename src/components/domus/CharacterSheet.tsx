// A relative's character view: their ambition and what can be done with them.

import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import type { Character } from '../../models/character';
import { getAmbitionDefinition } from '../../engine/ambitionEngine';
import { characterStatus, officeLine, ransomOptions, trainingOptions } from '../../engine/characterViewEngine';
import { canEverServe, serveBarrier } from '../../engine/officerEngine';
import { characterPortraitSubject } from '../../engine/portraitEngine';
import PersonSheet from '../person/PersonSheet';
import CharacterView, { ActionRow, SectionHeading } from '../person/CharacterView';
import { recentCauses, dangerText } from '../../engine/strainEngine';
import PortraitRoundel from '../shared/PortraitRoundel';
import ConfirmModal from '../shared/ConfirmModal';
import PlayerAmbitionTracker from './PlayerAmbitionTracker';
import { COLORS, FONTS } from '../../utils/theme';

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The whole state, redrawn only when something the view reads has changed. */
function useViewState() {
  useGameStore(useShallow(s => [
    s.family, s.fides, s.denarii, s.trainedThisSeason, s.cities, s.armies,
    s.commands, s.clans, s.wars, s.year, s.tribuneHolder, s.gensName, s.turnNumber,
  ]));
  return useGameStore.getState();
}

function Ambition({ character }: { character: Character }) {
  const ambitions = useGameStore(s => s.ambitions);
  const active = ambitions
    .filter(a => a.assignedCharacterId === character.id && a.status === 'active')
    .flatMap(a => getAmbitionDefinition(a.definitionId) ?? []);
  return (
    <>
      <SectionHeading title="AMBITION" termId="ambition" />
      {active.map(def => (
        <View key={def.id}>
          <Text style={styles.title}>{def.title}</Text>
          <Text style={styles.text}>{def.description}</Text>
        </View>
      ))}
      {active.length === 0 && (
        <Text style={styles.text}>
          {character.ambition ? `Aspires to: ${character.ambition.type.replace(/_/g, ' ')}` : 'No current ambition'}
        </Text>
      )}
    </>
  );
}

function Actions({ character }: { character: Character }) {
  const state = useViewState();
  const [confirmingRefusal, setConfirmingRefusal] = useState(false);
  const ransom = ransomOptions(state, character);
  const ransomActions = { pay: state.payRansom, negotiate: state.negotiateRansom };
  const offersService = !character.isPlayer && canEverServe(character);
  const barrier = serveBarrier(state, character);

  return (
    <>
      <SectionHeading title="WHAT YOU CAN DO" termId={character.captivity ? 'captivity' : 'base-skill'} />
      {ransom.map(({ choice, ...row }) => (
        <ActionRow
          key={choice}
          {...row}
          onPress={() => (choice === 'refuse' ? setConfirmingRefusal(true) : ransomActions[choice](character.id))}
        />
      ))}
      {trainingOptions(state, character).map(({ skill, ...row }) => (
        <ActionRow key={skill} {...row} onPress={() => state.trainCharacter(character.id, skill)} />
      ))}
      {offersService && (
        <ActionRow
          title="Send to the legions"
          detail={barrier ?? 'A campaign season in the ranks. Only a man who has served can be tribune or prefect.'}
          disabled={barrier !== null}
          onPress={() => state.serveInRanks(character.id)}
        />
      )}
      <ConfirmModal
        visible={confirmingRefusal}
        title="Refuse the ransom?"
        message={`${ransom.find(r => r.choice === 'refuse')?.detail ?? ''} This cannot be undone.`}
        confirmLabel="Refuse"
        cancelLabel="Not yet"
        destructive
        onCancel={() => setConfirmingRefusal(false)}
        onConfirm={() => { setConfirmingRefusal(false); state.refuseRansom(character.id); }}
      />
    </>
  );
}

export default function CharacterSheet({ characterId, onClose }: { characterId: string; onClose: () => void }) {
  const state = useViewState();
  const character = state.family.find(c => c.id === characterId);
  if (!character) return null;

  return (
    <PersonSheet onClose={onClose}>
      <CharacterView
        key={character.id}
        portrait={<PortraitRoundel subject={characterPortraitSubject(character)} size={76} />}
        name={character.name}
        lines={[
          `${character.isPlayer ? 'You · ' : ''}${capitalise(character.role)} · Age ${character.age} · Gens ${state.gensName}`,
          officeLine(state, character),
        ]}
        status={characterStatus(state, character)}
        person={character}
        loyalty={character.isPlayer ? undefined : character.loyalty}
        standingCauses={character.loyaltyCauses}
        turn={state.turnNumber}
        strain={character.strain ?? 0}
        strainCauses={recentCauses(character, state.turnNumber)}
        strainWarning={character.isPlayer ? dangerText() : undefined}
        onClose={onClose}
      >
        {character.isPlayer
          ? <PlayerAmbitionTracker characterId={character.id} />
          : <Ambition character={character} />}
        <Actions character={character} />
      </CharacterView>
    </PersonSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: COLORS.parchmentText, fontFamily: FONTS.display, fontSize: 13 },
  text: { color: COLORS.parchmentDark, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 12 },
});

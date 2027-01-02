// A relative's character view: their ambition and what can be done with them.

import React, { useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../../state/gameStore';
import type { Character } from '../../models/character';
import { characterStatus, officeLine, ransomOptions, trainingOptions } from '../../engine/characterViewEngine';
import { isAtHome } from '../../engine/campEngine';
import { tutorOf } from '../../engine/staffAssign';
import { canEverServe, serveBarrier } from '../../engine/officerEngine';
import { characterPortraitSubject } from '../../engine/portraitEngine';
import PersonSheet from '../person/PersonSheet';
import CharacterView, { ActionRow, SectionHeading } from '../person/CharacterView';
import { recentCauses, dangerText } from '../../engine/strainEngine';
import PortraitRoundel from '../shared/PortraitRoundel';
import ConfirmModal from '../shared/ConfirmModal';
import AgreementNote from '../shared/AgreementNote';
import { useReply } from '../shared/useReply';
import { agreementOdds } from '../../engine/requestEngine';
import PersonAmbition from '../person/PersonAmbition';
import PlayerAmbitionTracker from './PlayerAmbitionTracker';
import { hasComeOfAge } from '../../engine/personalAmbitionEngine';
import { marriageLine } from '../../engine/marriageEngine';
import InfoTap from '../shared/InfoTap';
import { COLORS, FONTS } from '../../utils/theme';

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The whole state, redrawn only when something the view reads has changed. */
function useViewState() {
  useGameStore(useShallow(s => [
    s.family, s.fides, s.denarii, s.trainedThisSeason, s.cities, s.armies,
    s.commands, s.clans, s.wars, s.year, s.tribuneHolder, s.gensName, s.turnNumber, s.staff,
  ]));
  return useGameStore.getState();
}

function Actions({ character }: { character: Character }) {
  const state = useViewState();
  const [confirmingRefusal, setConfirmingRefusal] = useState(false);
  const { replyTo, setReply } = useReply();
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
      {trainingOptions(state, character).map(({ skill, agreement, ...row }) => (
        <React.Fragment key={skill}>
          <ActionRow {...row} onPress={() => setReply(skill, state.trainCharacter(character.id, skill))} />
          <AgreementNote agreement={agreement} reply={replyTo(skill)} />
        </React.Fragment>
      ))}
      {offersService && (
        <>
          <ActionRow
            title="Send to the legions"
            detail={barrier ?? 'A campaign season in the ranks. Only a man who has served can be tribune or prefect.'}
            disabled={barrier !== null}
            onPress={() => setReply('service', state.serveInRanks(character.id))}
          />
          <AgreementNote
            agreement={barrier === null ? agreementOdds(character, { kind: 'service' }) : null}
            reply={replyTo('service')}
          />
        </>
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
  const marriageText = marriageLine(state, character);
  const tutor = tutorOf(state.staff, character.id);

  return (
    <PersonSheet onClose={onClose}>
      <CharacterView
        key={character.id}
        portrait={<PortraitRoundel subject={characterPortraitSubject(character)} size={76} />}
        name={character.name}
        lines={[
          `${character.isPlayer ? 'You · ' : ''}${capitalise(character.role)} · Age ${character.age} · Gens ${state.gensName}`,
          officeLine(state, character),
          ...(tutor ? [
            <InfoTap termId="tutor">
              <Text style={styles.marriage}>Taught by {tutor.name}, tutor</Text>
            </InfoTap>,
          ] : []),
          ...(marriageText ? [
            <InfoTap termId="clan-marriage">
              <Text style={styles.marriage}>{marriageText}</Text>
            </InfoTap>,
          ] : []),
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
          : hasComeOfAge(character) && (
            <PersonAmbition
              person={character}
              closeness={{ of: 'relative', value: character.loyalty }}
              canStudy={isAtHome(state, character)}
              pater={state.family.find(c => c.isPlayer)}
            />
          )}
        <Actions character={character} />
      </CharacterView>
    </PersonSheet>
  );
}

const styles = StyleSheet.create({
  marriage: { color: COLORS.parchmentMid, fontFamily: FONTS.ui, fontSize: 11 },
});

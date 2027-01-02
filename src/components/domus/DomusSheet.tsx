// The one sheet open over Domus. Rooms, shops and people have their own
// scroll; the rest sit in the summary sheet.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { describeHouse } from '../../engine/floorplanEngine';
import type { DomusSheetRef } from '../../models/agenda';
import RoomSheet, { TabernaSheet } from './RoomSheet';
import CharacterSheet from './CharacterSheet';
import HouseholdSheet from './HouseholdSheet';
import StaffSheet from './StaffSheet';
import PlayerAmbitionTracker from './PlayerAmbitionTracker';
import FamilyTree from './FamilyTree';
import DomesticDirectivesTray from './DomesticDirectivesTray';
import LegatumDetail from './LegatumPanel';
import PatronLadderPanel from './PatronLadderPanel';
import ClientPanel from './ClientelaPanel';
import SummarySheet from '../shared/SummarySheet';
import InfoTap from '../shared/InfoTap';
import { PARCHMENT } from '../shared/ScrollModal';
import { FONTS, SPACING } from '../../utils/theme';

interface Props {
  sheet: DomusSheetRef;
  onOpen: (sheet: DomusSheetRef) => void;
  onClose: () => void;
}

function Room({ id, onOpen, onClose }: Omit<Props, 'sheet'> & { id: string }) {
  // Redrawn with the state the room's sheet reads through the floorplan.
  const drawn = useGameStore(s => JSON.stringify(describeHouse(s).find(r => r.id === id)));
  if (!drawn) return null;
  return (
    <RoomSheet
      room={JSON.parse(drawn)}
      onClose={onClose}
      onPickPerson={personId => onOpen({ kind: 'character', id: personId })}
    />
  );
}

/** The family as cards, with the ancestors whose masks hang in the house. */
function Tree({ onOpen }: { onOpen: (sheet: DomusSheetRef) => void }) {
  const selectedCharacterId = useGameStore(s => s.selectedCharacterId);
  const selectCharacter = useGameStore(s => s.selectCharacter);
  const honouredDead = useGameStore(s => s.honouredDead);

  return (
    <>
      <FamilyTree
        selectedCharacterId={selectedCharacterId}
        onPressCharacter={id => { selectCharacter(id); onOpen({ kind: 'character', id }); }}
      />
      {honouredDead.length > 0 && (
        <View style={styles.ancestors}>
          <InfoTap termId="imagines">
            <Text style={styles.heading}>ANCESTORS</Text>
          </InfoTap>
          {honouredDead.map(d => (
            <Text key={d.id} style={styles.body}>
              🎭 {d.name}{d.age ? `, died at ${d.age}` : ''}, {d.rememberedDetail}.
            </Text>
          ))}
        </View>
      )}
    </>
  );
}

function Legacy() {
  const paterId = useGameStore(s => s.family.find(c => c.isPlayer)?.id);
  return (
    <>
      <LegatumDetail />
      {paterId && <PlayerAmbitionTracker characterId={paterId} />}
    </>
  );
}

export default function DomusSheet({ sheet, onOpen, onClose }: Props) {
  const clientName = useGameStore(s =>
    sheet.kind === 'client' ? s.clients.find(c => c.id === sheet.id)?.name : undefined);

  switch (sheet.kind) {
    case 'room':
      return <Room id={sheet.id} onOpen={onOpen} onClose={onClose} />;
    case 'shop':
      return <TabernaSheet slot={sheet.slot} onClose={onClose} />;
    case 'character':
      return <CharacterSheet characterId={sheet.id} onClose={onClose} />;
    case 'household':
      return <HouseholdSheet onOpen={onOpen} onClose={onClose} />;
    case 'staff':
      // Closing goes back to the household they were opened from.
      return <StaffSheet staffId={sheet.id} onClose={() => onOpen({ kind: 'household' })} />;
    case 'tree':
      return <SummarySheet title="Family tree and ancestors" onClose={onClose}><Tree onOpen={onOpen} /></SummarySheet>;
    case 'directives':
      return <SummarySheet title="Domestic directives" onClose={onClose}><DomesticDirectivesTray /></SummarySheet>;
    case 'legacy':
      return <SummarySheet title="Legacy and ambition" onClose={onClose}><Legacy /></SummarySheet>;
    case 'patron':
      return <SummarySheet title="Your patron ladder" onClose={onClose}><PatronLadderPanel /></SummarySheet>;
    case 'client':
      // A client who has left has no sheet.
      if (!clientName) return null;
      return (
        <SummarySheet title={clientName} onClose={onClose}>
          {/* Once promoted they are found in the household. */}
          <ClientPanel clientId={sheet.id} onPromoted={() => onOpen({ kind: 'household' })} />
        </SummarySheet>
      );
  }
}

const styles = StyleSheet.create({
  ancestors: { marginTop: SPACING.sm },
  heading: { color: PARCHMENT.gold, fontFamily: FONTS.ui, fontSize: 10, letterSpacing: 2, marginBottom: SPACING.xs },
  body: { color: PARCHMENT.body, fontFamily: FONTS.body, fontSize: 13, marginBottom: SPACING.xs },
});

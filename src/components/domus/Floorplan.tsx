import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import { describeHouse, type FloorplanRoom } from '../../engine/floorplanEngine';
import { getHouseLocationDefinition } from '../../data/houseLocations';
import { getHouseBusinessDefinition } from '../../data/houseBusinesses';
import type { Character } from '../../models/character';
import type { RoomId } from '../../models/house';
import RoomSheet, { TabernaSheet } from './RoomSheet';
import CharacterActionModal from './CharacterActionModal';
import InfoTap from '../shared/InfoTap';
import { PARCHMENT_TEXT } from '../shared/ParchmentCard';
import { BIAS_LABELS } from '../../data/terms';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

// Row heights of the plan, street to garden; a room's height is the sum of
// the rows it spans.
const ROW_HEIGHTS = [64, 84, 84, 76, 92, 82];
const COLUMNS = 4;

function rowTop(row: number): number {
  return ROW_HEIGHTS.slice(0, row).reduce((sum, h) => sum + h, 0);
}

function box(col: number, row: number, colSpan: number, rowSpan: number) {
  return {
    left: `${(col / COLUMNS) * 100}%` as const,
    width: `${(colSpan / COLUMNS) * 100}%` as const,
    top: rowTop(row),
    height: rowTop(row + rowSpan) - rowTop(row),
  };
}

function Occupants({ people }: { people: Character[] }) {
  if (people.length === 0) return null;
  return (
    <View style={styles.occupants}>
      {people.map(c => (
        <View key={c.id} style={styles.roundel} accessibilityLabel={c.name}>
          <Text style={styles.initial}>{c.name.charAt(0)}</Text>
        </View>
      ))}
    </View>
  );
}

/** The street front: the door, with the rented shopfronts either side of it. */
function tabernaBox(index: number, count: number, door: FloorplanRoom) {
  const left = Math.ceil(count / 2);
  const onLeft = index < left;
  const sideCols = onLeft ? door.col : COLUMNS - door.col - door.colSpan;
  const onSide = onLeft ? left : count - left;
  const width = sideCols / onSide;
  const col = onLeft ? index * width : door.col + door.colSpan + (index - left) * width;
  return box(col, door.row, width, door.rowSpan);
}

export default function Floorplan() {
  // The plan reads most of the state (through the agenda), so subscribe to
  // what would be drawn and rebuild only when that changes.
  const drawn = useGameStore(s => JSON.stringify(describeHouse(s).map(r => [
    r.caption,
    r.occupants.map(o => [o.id, o.name]),
    r.alerts,
    r.furnishings.map(f => f.id),
  ])));
  const rooms = useMemo(() => describeHouse(useGameStore.getState()), [drawn]);
  const family = useGameStore(s => s.family);
  const locationId = useGameStore(s => s.house.locationId);
  const shops = useGameStore(s => s.house.shops);
  const [openRoom, setOpenRoom] = useState<RoomId | null>(null);
  const [openShop, setOpenShop] = useState<number | null>(null);
  const [person, setPerson] = useState<string | null>(null);

  const location = getHouseLocationDefinition(locationId);
  const door = rooms.find(r => r.id === 'door')!;
  const room = rooms.find(r => r.id === openRoom) ?? null;
  const personObj = family.find(c => c.id === person) ?? null;

  return (
    <View>
      {location && (
        <InfoTap termId="family-house">
          <Text style={styles.address}>
            {location.name}
            {location.biasAlignment ? ` · leans to the ${BIAS_LABELS[location.biasAlignment]}` : ''}
          </Text>
        </InfoTap>
      )}
      <Text style={styles.street}>THE STREET</Text>

      <View style={{ height: rowTop(ROW_HEIGHTS.length) }}>
        {shops.map((type, i) => (
          <TouchableOpacity
            key={`taberna-${i}`}
            style={[styles.cell, tabernaBox(i, shops.length, door)]}
            onPress={() => setOpenShop(i)}
            activeOpacity={0.75}
          >
            <View style={styles.room}>
              <Text style={styles.name}>Taberna</Text>
              <Text style={styles.caption}>
                {type ? getHouseBusinessDefinition(type)?.name : 'empty'}
              </Text>
            </View>
          </TouchableOpacity>
        ))}

        {rooms.map(r => (
          <TouchableOpacity
            key={r.id}
            style={[styles.cell, box(r.col, r.row, r.colSpan, r.rowSpan)]}
            onPress={() => setOpenRoom(r.id)}
            activeOpacity={0.75}
          >
            <View style={[styles.room, r.alerts.length > 0 && styles.roomAlert]}>
              <Text style={styles.name}>{r.name}</Text>
              <Text style={styles.caption} numberOfLines={2}>{r.caption}</Text>
              {r.furnishings.length > 0 && (
                <Text style={styles.furnishings} numberOfLines={1}>
                  {r.furnishings.map(f => f.planLabel).join(' · ')}
                </Text>
              )}
              {r.alerts.length > 0 && (
                <Text style={styles.alert} numberOfLines={r.rowSpan > 1 ? 3 : 1}>
                  ❗ {r.alerts[0].detail}
                </Text>
              )}
              <Occupants people={r.occupants} />
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {room && (
        <RoomSheet
          room={room}
          onClose={() => setOpenRoom(null)}
          onPickPerson={(id) => { setOpenRoom(null); setPerson(id); }}
        />
      )}
      {openShop !== null && (
        <TabernaSheet slot={openShop} onClose={() => setOpenShop(null)} />
      )}
      {personObj && (
        <CharacterActionModal character={personObj} visible onClose={() => setPerson(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  address: {
    color: COLORS.marble, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 13,
  },
  street: {
    color: COLORS.dust, fontFamily: FONTS.ui, fontSize: 10, letterSpacing: 4,
    textAlign: 'center', marginVertical: SPACING.xs,
  },
  cell: { position: 'absolute', padding: SPACING.xs / 2 },
  room: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.parchment,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: SPACING.xs,
    overflow: 'hidden',
  },
  roomAlert: { borderColor: COLORS.gold, borderWidth: 3 },
  name: { color: PARCHMENT_TEXT.heading, fontFamily: FONTS.display, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  caption: {
    color: PARCHMENT_TEXT.body, fontFamily: FONTS.body, fontStyle: 'italic', fontSize: 10, textAlign: 'center',
  },
  furnishings: { color: PARCHMENT_TEXT.heading, fontFamily: FONTS.ui, fontSize: 9, textAlign: 'center' },
  alert: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 9, textAlign: 'center' },
  occupants: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACING.xs, marginTop: SPACING.xs },
  roundel: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: COLORS.crimson, alignItems: 'center', justifyContent: 'center',
  },
  initial: { color: COLORS.marble, fontFamily: FONTS.ui, fontSize: 11, fontWeight: '700' },
});

import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useGameStore } from '../../state/gameStore';
import type { FloorplanRoom } from '../../engine/floorplanEngine';
import { getHouseLocationDefinition } from '../../data/houseLocations';
import { HOUSE_BUSINESS_DEFINITIONS, getHouseBusinessDefinition } from '../../data/houseBusinesses';
import type { BusinessDefinition, BusinessType, RoomId } from '../../models/house';
import type { AgendaTarget } from '../../models/agenda';
import HousePickerModal from './HousePickerModal';
import { HOUSE_FURNISHINGS } from '../../data/houseFurnishings';
import ScrollModal, { PARCHMENT } from '../shared/ScrollModal';
import InfoTap from '../shared/InfoTap';
import { domusAssets } from '../../utils/domusAssets';
import { BIAS_LABELS, MONEY } from '../../data/terms';
import { BALANCE } from '../../data/balance';
import { getGrainCapacity, getSpoilsValue, isHeavyDisplay, lacksMask } from '../../engine/houseEngine';
import { canGiveGrain, clientNeed } from '../../engine/clientEngine';
import { COLORS, FONTS, SPACING, RADIUS } from '../../utils/theme';

/** Where each room leads. Rooms with nothing to do yet have no entry. */
const ROOM_LINKS: Partial<Record<RoomId, { label: string; target: AgendaTarget }[]>> = {
  door: [{ label: 'See your clients', target: { tab: 'Domus', section: 'clients' } }],
  atrium: [{ label: 'See the family', target: { tab: 'Domus', section: 'family' } }],
  tablinum: [
    { label: 'Your lands and holdings', target: { tab: 'Orbis', section: 'holdings' } },
    { label: 'Business in the Senate', target: { tab: 'Roma', section: 'senate' } },
  ],
  triclinium: [{ label: 'Choose a guest to invite', target: { tab: 'Roma', section: 'people' } }],
};

function LocationNotes({ locationId }: { locationId: string }) {
  const location = getHouseLocationDefinition(locationId);
  if (!location) return null;
  const banner = domusAssets.houseBanner(location.id);
  const { dignitasPerSeason, factionRelPerSeason } = location.locationBonus;
  return (
    <View>
      {banner && <Image source={banner} style={styles.banner} resizeMode="cover" />}
      <Text style={styles.body}>{location.flavorText}</Text>
      {!!dignitasPerSeason && <Text style={styles.bonus}>+{dignitasPerSeason} Dignitas/season</Text>}
      {!!factionRelPerSeason && location.biasAlignment && (
        <Text style={styles.bonus}>
          +{factionRelPerSeason} relationship/season with {BIAS_LABELS[location.biasAlignment]} leaders
        </Text>
      )}
    </View>
  );
}

/** The offer to mend the roof, while it leaks. */
function RoofRepair() {
  const leaking = useGameStore(s => s.house.roofLeaking);
  const denarii = useGameStore(s => s.denarii);
  const mendRoof = useGameStore(s => s.mendRoof);
  if (!leaking) return null;
  const cost = BALANCE.house.roofRepairCost;
  const canMend = denarii >= cost;

  return (
    <View>
      <InfoTap termId="roof-leak">
        <Text style={[styles.rowTitle, styles.heading]}>The roof leaks</Text>
      </InfoTap>
      <TouchableOpacity
        style={[styles.row, styles.alertRow, !canMend && styles.rowDisabled]}
        disabled={!canMend}
        onPress={mendRoof}
      >
        <Text style={styles.rowTitle}>Mend the roof</Text>
        <Text style={styles.body}>-{BALANCE.house.roofDignitasPerSeason} Dignitas each season it is left.</Text>
        <Text style={styles.link}>
          {canMend ? `Mend for ${cost} ${MONEY.title}` : `${cost} ${MONEY.title} (need ${cost - denarii} more)`}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/** What the jars hold, and the clients in Rome it can be given to. */
function GrainStores() {
  const house = useGameStore(s => s.house);
  const clients = useGameStore(s => s.clients);
  const giveGrain = useGameStore(s => s.giveGrain);
  const turn = useGameStore(s => s.turnNumber);
  const capacity = getGrainCapacity(house);
  if (capacity === 0) return null;
  const { lowAt, handoutFides } = BALANCE.house.grain;
  const inRome = clients.filter(c => !c.isProvincialClient);

  return (
    <View>
      <InfoTap termId="grain-jars">
        <Text style={[styles.rowTitle, styles.heading]}>Grain: {house.grain} of {capacity} measures</Text>
      </InfoTap>
      {house.grain <= lowAt && (
        <Text style={styles.warning}>
          {house.grain === 0 ? 'The jars are empty' : 'Grain is low'}. The next harvest fills them.
        </Text>
      )}
      {inRome.map(c => {
        const wanted = canGiveGrain(c, turn);
        const enabled = wanted && house.grain > 0;
        return (
          <TouchableOpacity
            key={c.id}
            style={[styles.row, !enabled && styles.rowDisabled]}
            disabled={!enabled}
            onPress={() => giveGrain(c.id)}
          >
            <Text style={styles.rowTitle}>{c.name}</Text>
            <Text style={styles.body}>{clientNeed(c)}</Text>
            <Text style={styles.link}>
              {!wanted ? 'Attended' : enabled ? `Give a measure (+${handoutFides} Fides)` : 'No grain to give'}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** The arms fixed up by the door and in the right ala. Nothing here is for
 *  sale, and nothing can be taken down. Until there are any, the ala says how
 *  they are won. */
function Spoils({ roomId }: { roomId: RoomId }) {
  const spoils = useGameStore(s => s.house.spoils);
  const turnNumber = useGameStore(s => s.turnNumber);
  if (spoils.length === 0 && roomId !== 'ala-right') return null;

  return (
    <View>
      <InfoTap termId="war-spoils">
        <Text style={[styles.rowTitle, styles.heading]}>War spoils</Text>
      </InfoTap>
      {spoils.length === 0 && (
        <Text style={styles.body}>
          None yet. A clear or crushing victory with one of your family in command brings them home.
        </Text>
      )}
      {spoils.map(s => {
        const { fides, votes } = getSpoilsValue(s, turnNumber);
        return (
          <View key={s.id} style={styles.row}>
            <Text style={styles.rowTitle}>Spoils of {s.battleName}</Text>
            <Text style={styles.body}>
              Won by {s.wonBy}. +{BALANCE.house.spoils.dignitasOnVictory} Dignitas when brought home.
            </Text>
            <Text style={styles.bonus}>+{fides} Fides/season · +{votes} election votes</Text>
          </View>
        );
      })}
    </View>
  );
}

/** What the room can be fitted with, bought or not. */
function Furnishings({ roomId }: { roomId: RoomId }) {
  const house = useGameStore(s => s.house);
  const owned = house.furnishings;
  const stored = house.storedFurnishings;
  const putAwayFurnishing = useGameStore(s => s.putAwayFurnishing);
  const bringOutFurnishing = useGameStore(s => s.bringOutFurnishing);
  const dismissFurnishing = useGameStore(s => s.dismissFurnishing);
  const { censureChancePerYear, censureDignitas } = BALANCE.house.display;
  const denarii = useGameStore(s => s.denarii);
  const buyFurnishing = useGameStore(s => s.buyFurnishing);
  const honouredDead = useGameStore(s => s.honouredDead);
  const offered = HOUSE_FURNISHINGS.filter(f => f.roomId === roomId);
  if (offered.length === 0) return null;

  return (
    <View>
      <InfoTap termId="furnishing">
        <Text style={[styles.rowTitle, styles.heading]}>Furnishings</Text>
      </InfoTap>
      {offered.map(f => {
        const bought = owned.includes(f.id);
        const away = stored.includes(f.id);
        const needsMask = !bought && lacksMask(f, honouredDead);
        const canBuy = !bought && !needsMask && denarii >= f.cost;
        const title = <Text style={styles.rowTitle}>{f.name}</Text>;
        return (
          <TouchableOpacity
            key={f.id}
            style={[styles.row, !bought && !canBuy && styles.rowDisabled]}
            disabled={!canBuy}
            onPress={() => buyFurnishing(f.id)}
          >
            {f.glossaryTermId ? <InfoTap termId={f.glossaryTermId}>{title}</InfoTap> : title}
            <Text style={styles.body}>{f.description}</Text>
            <Text style={styles.bonus}>{f.effectText}</Text>
            {(!bought || away) && !!f.effect.display && isHeavyDisplay(house, f.id) && (
              <Text style={styles.warning}>
                Warning: with this your house makes a heavy show. Each new year there is a {Math.round(censureChancePerYear * 100)}% chance of censure: -{censureDignitas} Dignitas.
                {f.removal ? ' Cutting back on it only counts after the coming new year.' : ' What is bought cannot be put away again.'}
              </Text>
            )}
            {house.recentlyShown.includes(f.id) && (away || !bought) && !!f.effect.display && (
              <Text style={styles.body}>Talk of it still counts until the new year.</Text>
            )}
            <Text style={styles.link}>
              {away ? 'Put away'
                : bought ? 'Bought'
                : needsMask ? 'Needs at least one ancestor mask'
                : canBuy ? `Buy for ${f.cost} ${MONEY.title}`
                : `${f.cost} ${MONEY.title} (need ${f.cost - denarii} more)`}
            </Text>
            {bought && f.removal && (
              <TouchableOpacity
                style={styles.action}
                onPress={() => (f.removal === 'dismiss' ? dismissFurnishing
                  : away ? bringOutFurnishing : putAwayFurnishing)(f.id)}
              >
                <Text style={styles.vacate}>
                  {f.removal === 'dismiss' ? `Dismiss (nothing back; ${f.cost} ${MONEY.title} to replace)`
                    : away ? 'Bring out again' : 'Put away'}
                </Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

interface RoomSheetProps {
  room: FloorplanRoom;
  onClose: () => void;
  onPickPerson: (characterId: string) => void;
}

/** One room of the house: who is in it, what needs attention, where it leads. */
export default function RoomSheet({ room, onClose, onPickPerson }: RoomSheetProps) {
  const locationId = useGameStore(s => s.house.locationId);
  const honouredDead = useGameStore(s => s.honouredDead);
  const requestNavigation = useGameStore(s => s.requestNavigation);
  const links = ROOM_LINKS[room.id] ?? [];

  function go(target: AgendaTarget) {
    onClose();
    requestNavigation(target);
  }

  return (
    <ScrollModal visible onClose={onClose} title={room.name} subtitle={room.caption}>
      {room.glossaryTermId ? (
        <InfoTap termId={room.glossaryTermId}>
          <Text style={[styles.body, styles.tapped]}>{room.description}</Text>
        </InfoTap>
      ) : (
        <Text style={styles.body}>{room.description}</Text>
      )}

      {room.id === 'door' && <LocationNotes locationId={locationId} />}

      {room.id === 'ala-left' && (
        <InfoTap termId="imagines">
          <View style={styles.tapped}>
            {honouredDead.length === 0 && (
              <Text style={styles.body}>No one of your family who held high office has died yet.</Text>
            )}
            {honouredDead.map(d => (
              <Text key={d.id} style={styles.body}>
                🎭 {d.name}{d.age ? `, died at ${d.age}` : ''}, {d.rememberedDetail}.
              </Text>
            ))}
          </View>
        </InfoTap>
      )}

      {room.alerts.map(item => (
        <TouchableOpacity
          key={item.id}
          style={[styles.row, styles.alertRow]}
          // Something that is dealt with here in the house has nowhere to lead.
          disabled={!item.target || (item.target.tab === 'Domus' && (item.target.section ?? 'house') === 'house')}
          onPress={() => item.target && go(item.target)}
        >
          <Text style={styles.rowTitle}>❗ {item.title}</Text>
          <Text style={styles.body}>{item.detail}</Text>
        </TouchableOpacity>
      ))}

      {room.occupants.map(c => (
        <TouchableOpacity key={c.id} style={styles.row} onPress={() => onPickPerson(c.id)}>
          <Text style={styles.rowTitle}>{c.name}</Text>
        </TouchableOpacity>
      ))}

      {room.id === 'atrium' && <RoofRepair />}

      {room.id === 'stores' && <GrainStores />}

      {(room.id === 'door' || room.id === 'ala-right') && <Spoils roomId={room.id} />}

      <Furnishings roomId={room.id} />

      {links.map(link => (
        <TouchableOpacity key={link.label} style={styles.row} onPress={() => go(link.target)}>
          <Text style={styles.link}>{link.label} ›</Text>
        </TouchableOpacity>
      ))}
    </ScrollModal>
  );
}

function businessBonusSummary(business: BusinessDefinition): string {
  const parts: string[] = [];
  if (business.bonus.gold) parts.push(`+${business.bonus.gold} ${MONEY.title}/season`);
  if (business.bonus.fides) parts.push(`+${business.bonus.fides} Fides/season`);
  if (business.bonus.corruptionShield) parts.push(`-${business.bonus.corruptionShield} corruption gain/season`);
  return parts.join(' · ');
}

/** One shopfront: rent it to a business, or vacate it. */
export function TabernaSheet({ slot, onClose }: { slot: number; onClose: () => void }) {
  const businessType = useGameStore(s => s.house.shops[slot]);
  const rentShop = useGameStore(s => s.rentShop);
  const vacateShop = useGameStore(s => s.vacateShop);
  const improveShop = useGameStore(s => s.improveShop);
  const improved = useGameStore(s => s.house.improvedShops.includes(slot));
  const denarii = useGameStore(s => s.denarii);
  const { cost, goldPerSeason, fireChancePerSeason } = BALANCE.house.tabernaImprovement;
  const canImprove = !improved && denarii >= cost;
  const business = businessType ? getHouseBusinessDefinition(businessType) : undefined;

  if (!business) {
    return (
      <HousePickerModal
        title="Rent a Taberna"
        termId="storefront"
        subtitle="A shop room beside your front door"
        items={HOUSE_BUSINESS_DEFINITIONS.map(b => ({
          id: b.type, name: b.name, cost: b.cost, flavorText: b.flavorText, bonusSummary: businessBonusSummary(b),
        }))}
        onPick={(type) => { rentShop(slot, type as BusinessType); onClose(); }}
        onClose={onClose}
      />
    );
  }
  return (
    <ScrollModal visible onClose={onClose} title={business.name} subtitle="Taberna">
      <InfoTap termId="storefront">
        <Text style={[styles.body, styles.tapped]}>{business.flavorText}</Text>
      </InfoTap>
      <Text style={styles.bonus}>{businessBonusSummary(business)}</Text>
      <TouchableOpacity
        style={[styles.row, !improved && !canImprove && styles.rowDisabled]}
        disabled={!canImprove}
        onPress={() => improveShop(slot)}
      >
        <Text style={styles.rowTitle}>{improved ? 'Improved' : 'Improve the shop'}</Text>
        <Text style={styles.bonus}>+{goldPerSeason} {MONEY.title}/season</Text>
        <Text style={styles.body}>
          Braziers and more stock bring a risk of fire: {Math.round(fireChancePerSeason * 100)}% each season. A fire destroys the improvement; the tenant stays.
        </Text>
        {!improved && (
          <Text style={styles.link}>
            {canImprove ? `Improve for ${cost} ${MONEY.title}` : `${cost} ${MONEY.title} (need ${cost - denarii} more)`}
          </Text>
        )}
      </TouchableOpacity>
      <TouchableOpacity style={styles.row} onPress={() => { vacateShop(slot); onClose(); }}>
        <Text style={styles.vacate}>Vacate</Text>
      </TouchableOpacity>
    </ScrollModal>
  );
}

const styles = StyleSheet.create({
  // InfoTap lays its children out in a row, so long text must be let shrink.
  tapped: { flexShrink: 1 },
  banner: { width: '100%', height: 120, borderRadius: RADIUS.md, marginBottom: SPACING.sm },
  body: { color: PARCHMENT.body, fontFamily: FONTS.body, fontSize: 13, lineHeight: 19, marginBottom: SPACING.xs },
  bonus: { color: COLORS.laurel, fontFamily: FONTS.ui, fontSize: 11, marginBottom: SPACING.xs },
  row: {
    borderWidth: 1, borderColor: PARCHMENT.border, borderRadius: RADIUS.md,
    backgroundColor: PARCHMENT.pill, padding: SPACING.sm, marginTop: SPACING.sm,
  },
  alertRow: { borderColor: COLORS.crimson },
  rowDisabled: { opacity: 0.5 },
  heading: { marginTop: SPACING.md },
  action: { minHeight: 44, justifyContent: 'center' },
  warning: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 11, marginBottom: SPACING.xs },
  rowTitle: { color: PARCHMENT.heading, fontFamily: FONTS.display, fontSize: 14, fontWeight: '700' },
  link: { color: PARCHMENT.gold, fontFamily: FONTS.ui, fontSize: 13, fontWeight: '700' },
  vacate: { color: COLORS.crimson, fontFamily: FONTS.ui, fontSize: 13, fontWeight: '700' },
});

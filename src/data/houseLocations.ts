import type { HouseLocationDefinition } from '../models/house';

// ─── Family House — neighborhoods ────────────────────────────────────────────
// 4 locations, low → high prestige. Palatine is the only one with
// shopSlots: 0 ("all except Palatine have storefronts"). The player cannot
// move; the other locations are kept for story-driven moves.

export const HOUSE_LOCATION_DEFINITIONS: HouseLocationDefinition[] = [
  {
    id: 'subura',
    name: 'Subura',
    latinName: 'Subura',
    prestige: 'low',
    shopSlots: 2,
    biasAlignment: 'populares',
    locationBonus: { factionRelPerSeason: 2 },
    flavorText: 'A crowded, noisy warren of shops and tenements below the Esquiline — cheap, commercial, and never quiet. The people here remember who lives among them.',
  },
  {
    id: 'aventine',
    name: 'Aventine Hill',
    latinName: 'Aventinus',
    prestige: 'low',
    shopSlots: 3,
    biasAlignment: 'populares',
    locationBonus: { factionRelPerSeason: 1 },
    flavorText: "Traditionally the plebeians' own hill, home to the temple of Ceres and a long memory of secession. A respectable address for a family that means to be seen among the people.",
  },
  {
    id: 'caelian',
    name: 'Caelian Hill',
    latinName: 'Caelius',
    prestige: 'mid',
    shopSlots: 2,
    biasAlignment: null,
    locationBonus: {},
    flavorText: 'A quieter hill of established households, neither fashionable nor humble. No particular faction claims it — which some families prefer.',
  },
  {
    id: 'palatine',
    name: 'Palatine Hill',
    latinName: 'Palatium',
    prestige: 'high',
    shopSlots: 0,
    biasAlignment: 'optimates',
    locationBonus: { dignitasPerSeason: 2, factionRelPerSeason: 2 },
    flavorText: "Rome's most prestigious address, where the old consular families keep their houses. No shopfronts sully these walls — but every senator who matters can find your door.",
  },
];

export function getHouseLocationDefinition(id: string): HouseLocationDefinition | undefined {
  return HOUSE_LOCATION_DEFINITIONS.find(l => l.id === id);
}

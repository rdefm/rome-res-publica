import type { FurnishingDefinition } from '../models/house';
import { MONEY } from './terms';

// ─── Family House — furnishings ──────────────────────────────────────────────
// Things a room of the fixed plan can be fitted with, bought once and kept with
// the house. Adding one is an entry here: gameStore.buyFurnishing and the room
// sheet read this list. ALL prices and effect values are PLACEHOLDERS until
// balanced.

const BENCH_CLIENT_SLOTS = 2; // PLACEHOLDER

export const HOUSE_FURNISHINGS: FurnishingDefinition[] = [
  {
    id: 'door-benches',
    roomId: 'door',
    name: 'Benches by the door',
    planLabel: 'benches',
    cost: 100, // PLACEHOLDER
    description: `Stone benches along the street front, where clients can wait for the morning greeting. Bought once, in ${MONEY.many}, and they stay with the house.`,
    effectText: `Room for ${BENCH_CLIENT_SLOTS} more clients`,
    effect: { clientSlots: BENCH_CLIENT_SLOTS },
  },
];

export function getFurnishingDefinition(id: string): FurnishingDefinition | undefined {
  return HOUSE_FURNISHINGS.find(f => f.id === id);
}

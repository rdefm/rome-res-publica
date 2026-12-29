import type { SummonsDef } from '../models/day';

// Chances and costs are PLACEHOLDERS until the design lead sets real numbers.
// They live here because this module is loaded before BALANCE exists (balance.ts
// reaches dayEngine through an import cycle).

/** Order is precedence: where two want the same block, the first has it. */
export const SUMMONSES: SummonsDef[] = [
  {
    id: 'senate-session',
    block: 'midday',
    kind: 'summons',
    title: 'The Senate sits',
    reason: 'The consul calls the fathers. Staying away will be noticed.',
    attended: 'You took your place among the fathers.',
    conditions: [],
    chance: 0.25,
    refusal: { dignitas: 3 },
  },
  {
    id: 'guest-friend',
    block: 'afternoon',
    kind: 'visitor',
    title: 'A guest-friend arrives',
    reason: "A man your father swore hospitality with is at the door. He cannot be turned away.",
    attended: 'You gave your guest-friend the afternoon.',
    conditions: [],
    chance: 0.1,
  },
];

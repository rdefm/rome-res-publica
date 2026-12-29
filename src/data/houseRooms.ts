import type { RoomPlan } from '../models/house';

// ─── Family House — the floor plan ───────────────────────────────────────────
// A typical inward-facing atrium house, partly based on later examples. Rooms
// keep fixed places; listed top (the street) to bottom (the garden). The
// tabernae are not listed: they sit either side of the door and come from
// house.shops.

export const HOUSE_PLAN: RoomPlan[] = [
  { id: 'door', name: 'Door', col: 1, row: 0, colSpan: 2, rowSpan: 1,
    description: 'The street door. Clients gather here for the morning greeting.' },
  { id: 'cubiculum-master', caption: 'master', name: 'Cubiculum', col: 0, row: 1, colSpan: 1, rowSpan: 1,
    description: 'The bedchamber of the head of the house and his wife.', glossaryTermId: 'cubiculum' },
  { id: 'atrium', caption: 'shrine · loom · strongbox', name: 'Atrium', col: 1, row: 1, colSpan: 2, rowSpan: 3,
    description: 'The open hall around the rain basin, with the household shrine, the loom and the strongbox.', glossaryTermId: 'atrium' },
  { id: 'cubiculum-daughters', caption: 'daughters', name: 'Cubiculum', col: 3, row: 1, colSpan: 1, rowSpan: 1,
    description: 'The bedchamber of the daughters.', glossaryTermId: 'cubiculum' },
  { id: 'cubiculum-sons', caption: 'sons', name: 'Cubiculum', col: 0, row: 2, colSpan: 1, rowSpan: 1,
    description: 'The bedchamber of the sons.', glossaryTermId: 'cubiculum' },
  { id: 'cubiculum-spare', caption: 'spare', name: 'Cubiculum', col: 3, row: 2, colSpan: 1, rowSpan: 1,
    description: 'A spare bedchamber, for a brother or sister of the house.', glossaryTermId: 'cubiculum' },
  { id: 'ala-left', name: 'Ala', col: 0, row: 3, colSpan: 1, rowSpan: 1,
    description: 'An alcove off the atrium, where the masks of ancestors who held high office hang.', glossaryTermId: 'ala' },
  { id: 'ala-right', caption: 'bare walls', name: 'Ala', col: 3, row: 3, colSpan: 1, rowSpan: 1,
    description: 'The second alcove off the atrium.', glossaryTermId: 'ala' },
  { id: 'stores', caption: 'grain and oil', name: 'Stores', col: 0, row: 4, colSpan: 1, rowSpan: 1,
    description: 'Grain, oil and wine against the lean months.' },
  { id: 'tablinum', caption: 'accounts and letters', name: 'Tablinum', col: 1, row: 4, colSpan: 2, rowSpan: 1,
    description: 'The room between atrium and garden where the head of the house works: accounts, letters and business.', glossaryTermId: 'tablinum' },
  { id: 'triclinium', caption: '3 couches', name: 'Dining room', col: 3, row: 4, colSpan: 1, rowSpan: 1,
    description: 'Three couches for the evening meal and its guests.' },
  { id: 'kitchen', caption: 'the hearth', name: 'Kitchen', col: 0, row: 5, colSpan: 1, rowSpan: 1,
    description: 'A hearth, a few pots and the smoke of the day.' },
  { id: 'hortus', caption: 'kitchen garden', name: 'Hortus', col: 1, row: 5, colSpan: 3, rowSpan: 1,
    description: 'The walled kitchen garden, with a quiet bench.', glossaryTermId: 'hortus' },
];

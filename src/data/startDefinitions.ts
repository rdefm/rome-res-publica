import { MAMERTINE_SUMMONS_ID } from './senateDebate';
import type { StartDefinition, DifficultyId } from '../models/gameStart';
import { SERGII_FAMILY } from './startingFamily';
import { BALANCE } from './balance';
import { outsideSeat } from '../engine/censorEngine';

// ─── Start definitions ────────────────────────────────────────────────────────
//
// One entry per start. StartMenuScreen renders each one.
// The new-game store action shallow-merges stateOverrides over INITIAL_STATE.

export const START_DEFINITIONS: StartDefinition[] = [
  {
    // The default start: its family and resources are INITIAL_STATE's own.
    id: 'standard',
    name: 'Junii Bruti',
    rank: 'plebeian',
    problem: 'A rising house with something to prove.',
    path: 'The Tribunate, then higher office.',
    power: 'As Tribune: the veto, laws put to the plebs, and personal protection.',
    stateOverrides: {
      familyRank: 'plebeian',
      clients: [{
        id: 'client-start-naevius', name: 'Naevius', type: 'publicSupport',
        flavourTitle: 'Tenant farmer',
        flavourText: 'He works a plot of yours and speaks well of the house in the market.',
        bonus: { fides: 2 }, acquiredTurn: 0, wealthClass: 'fifth', tribe: 'country',
      }],
    },
  },
  {
    id: 'sergii',
    name: 'Gens Sergia',
    rank: 'patrician',
    problem: 'An old name and faded fortunes.',
    path: 'Priesthoods, offices and one of the two consulships.',
    power: 'Ancestry and connections.',
    stateOverrides: {
      familyRank: 'patrician',
      clients: [{
        id: 'client-start-cilo', name: 'Cilo', type: 'publicSupport',
        flavourTitle: 'Freedman',
        flavourText: 'Freed by your father, he still calls at the door each morning.',
        bonus: { fides: 2 }, acquiredTurn: 0, wealthClass: 'fourth', tribe: 'city',
      }],
      // Real magistrates of the gens (Livy book 4–5 period). Their link to
      // this household is the game's own.
      honouredDead: [
        { id: 'sergius-fidenas-lucius', name: 'Lucius Sergius Fidenas', turnNumber: 0, rememberedDetail: 'twice consul' },
        { id: 'sergius-fidenas-manius', name: 'Manius Sergius Fidenas', turnNumber: 0, rememberedDetail: 'twice military tribune with consular power' },
      ],
      gensId: 'sergii',
      // Only the Sergii pater sits in the Senate, so only he is called.
      summonses: [{ defId: MAMERTINE_SUMMONS_ID, block: 'midday', declined: false }],
      // Junior senators from the start; the Brutii are outside the Senate.
      senate: { ...outsideSeat(), status: 'member' },
      gensSurname: 'Sergius',
      gensName: 'Sergia',
      gensPlural: 'Sergii',
      family: SERGII_FAMILY,
      denarii: BALANCE.newGame.sergii.startingDenarii,
      fides: BALANCE.newGame.sergii.startingFides,
      lifetimeDignitas: BALANCE.newGame.sergii.startingLifetimeDignitas,
      familyReputations: BALANCE.newGame.sergii.startingClanReputations,
    },
  },
];

// ─── Difficulty presets (Phase 5, Chunk P5-G) ────────────────────────────────
//
// Display copy only — the multiplier values themselves live in
// BALANCE.difficulty (single source of truth, so the picker's "literal
// numbers" requirement is always read live, never duplicated as copy text).
// A step in the new-game flow after family selection, for every start.

export interface DifficultyDefinition {
  id: DifficultyId;
  name: string;
  /** One-line fiction shown under the name, e.g. "the Fates are kind". */
  tagline: string;
}

export const DIFFICULTY_DEFINITIONS: DifficultyDefinition[] = [
  { id: 'clemens', name: 'Clemens', tagline: 'the Fates are kind' },
  { id: 'aequus',  name: 'Aequus',  tagline: 'Rome as she is' },
  { id: 'ferox',   name: 'Ferox',   tagline: 'the Republic shows no mercy' },
];

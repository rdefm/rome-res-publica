import type { StartDefinition, DifficultyId } from '../models/gameStart';
import { ALT_FAMILIES } from './altFamilies';
import { SERGII_FAMILY } from './startingFamily';
import { BALANCE } from './balance';

// ─── Start definitions ────────────────────────────────────────────────────────
//
// One entry per start. StartMenuScreen renders the ones not marked `hidden`.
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
    stateOverrides: { familyRank: 'plebeian' },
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
      gensId: 'sergii',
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
  // ─── v1 alternate families — data kept, no longer offered ─────────────────
  {
    id: 'duilia',
    name: 'Gens Duilia',
    rank: 'plebeian',
    problem: 'Money, and a name nobody knows.',
    path: 'Buy a way in.',
    power: 'Wealth.',
    hidden: true,
    stateOverrides: {
      familyRank: 'plebeian',
      gensId: ALT_FAMILIES.duilia.gensId,
      gensSurname: ALT_FAMILIES.duilia.gensSurname,
      gensName: ALT_FAMILIES.duilia.gensName,
      gensPlural: ALT_FAMILIES.duilia.gensPlural,
      family: ALT_FAMILIES.duilia.family,
      denarii: ALT_FAMILIES.duilia.denarii,
      fides: ALT_FAMILIES.duilia.fides,
      lifetimeDignitas: ALT_FAMILIES.duilia.lifetimeDignitas,
      familyReputations: ALT_FAMILIES.duilia.familyReputations,
      ownedAssets: ALT_FAMILIES.duilia.ownedAssets,
    },
  },
  {
    id: 'manlia',
    name: 'Gens Manlia',
    rank: 'patrician',
    problem: 'A disgraced name.',
    path: 'Win it back.',
    power: 'Ability.',
    hidden: true,
    stateOverrides: {
      familyRank: 'patrician',
      gensId: ALT_FAMILIES.manlia.gensId,
      gensSurname: ALT_FAMILIES.manlia.gensSurname,
      gensName: ALT_FAMILIES.manlia.gensName,
      gensPlural: ALT_FAMILIES.manlia.gensPlural,
      family: ALT_FAMILIES.manlia.family,
      denarii: ALT_FAMILIES.manlia.denarii,
      fides: ALT_FAMILIES.manlia.fides,
      lifetimeDignitas: ALT_FAMILIES.manlia.lifetimeDignitas,
      familyReputations: ALT_FAMILIES.manlia.familyReputations,
      ownedAssets: ALT_FAMILIES.manlia.ownedAssets,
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

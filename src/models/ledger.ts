// ─── Season ledger ────────────────────────────────────────────────────────────
//
// Snapshot of one season's net changes. Captured in gameStore.endSeason() by
// diffing state before and after processSeason() (P1-D wires the capture logic).
// Displayed in SeasonOverlay and the welcome-back recap (P1-D).

import type { BlockResult, StrainChange } from './day';

export interface ResourceDeltas {
  fides: number;
  denarii: number;
  imperium: number;
  lifetimeDignitas: number;
}

export interface CrisisDeltas {
  war: number;
  unrest: number;
  constitution: number;
  economy: number;
}

export interface RomeDeltas {
  stability: number;
  plebs: number;
  treasury: number;
}

export interface SeasonLedger {
  turnNumber: number;
  /** Human-readable label, e.g. "264 BC · Spring". */
  seasonLabel: string;
  year: number;
  /** Net per-resource change for the season (processSeason delta only in v1). */
  resourceDeltas: ResourceDeltas;
  /** Net per-track crisis level change. */
  crisisDeltas: CrisisDeltas;
  /** Net per-stat Rome change. */
  romeDeltas: RomeDeltas;
  /**
   * Up to 5 narrative headlines: election results, bills passed/failed,
   * trial outcomes, births, crisis tier crossings.
   * Derived from the log entries written during the same processSeason call.
   */
  headlines: string[];
  /** The pater's strain over the season; absent if he did not live through it. */
  strain?: StrainChange;
  /** What each chosen block of the pater's day led to. */
  blocks: BlockResult[];
  /** Phase 5, Chunk P5-F — Laurel ids newly earned this season (empty unless
   *  evaluateAchievements found one). Ids only, not display data — Laurels
   *  speak in the system's own voice, one register above Philon's ledger
   *  narration, so AchievementToast renders them itself by looking each id
   *  up in ACHIEVEMENT_DEFINITIONS rather than this ledger carrying prose. */
  earnedLaurels: string[];
  /** The censors' warnings and rulings this season. */
  censors: string[];
  /** The household's income, what the steward added and what the staff were
   *  paid. Absent when the house has no staff. */
  staffPay?: {
    /** Without the steward's gain. */
    income: number;
    steward?: { name: string; gain: number };
    wagesPaid: number;
  };
  /** Trait bonuses paid and traits gained or lost. Absent from ledgers saved
   *  before they were reported. */
  traits?: string[];
}

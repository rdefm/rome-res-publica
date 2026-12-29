// ─── Start ID ─────────────────────────────────────────────────────────────────

/**
 * Identifies which start configuration launched the current game.
 * Phase 5, Chunk P5-E added 'duilia'/'manlia' — the anticipated "alternate
 * family" extension this type's own comment predicted. `startId` is written
 * to GameState but never read/compared anywhere else in the codebase
 * (verified) — StartMenuScreen just renders a picker card per definition —
 * so extending this union is safe.
 */
export type StartId = 'standard' | 'sergii' | 'duilia' | 'manlia';

// ─── Gens ID (Phase 5, Chunk P5-E) ───────────────────────────────────────────

/**
 * Which starting family a run uses. Stored on GameState directly (not
 * derived from StartId at read time) since 'standard' is
 * 'brutii' — see src/data/altFamilies.ts for Duilia/Manlia's full data and
 * unlock predicates.
 */
export type GensId = 'brutii' | 'sergii' | 'duilia' | 'manlia';

// ─── Family rank ─────────────────────────────────────────────────────────────

/** Patrician or plebeian. A patrician can never hold the Tribunate. */
export type FamilyRank = 'patrician' | 'plebeian';

// ─── Difficulty ID (Phase 5, Chunk P5-G) ─────────────────────────────────────

/**
 * Chosen at new game (a picker step after family selection), fixed for the
 * run, recorded on GameState and AncestorRecord. Applies at exactly two
 * seams — resourceEngine.calcResourceIncome's incomeMult and
 * crisisEngine.calcIndividualEscalation's crisisMult — see data/balance.ts's
 * BALANCE.difficulty for the multiplier values and
 * data/startDefinitions.ts's DIFFICULTY_DEFINITIONS for display copy.
 */
export type DifficultyId = 'clemens' | 'aequus' | 'ferox';

// ─── Start definition ─────────────────────────────────────────────────────────

export interface StartDefinition {
  id: StartId;
  /** Short name shown as the card header. */
  name: string;
  rank: FamilyRank;
  /** What the picker card states about a start, in plain words. */
  problem: string;
  path: string;
  power: string;
  /** Kept as data but not offered in the picker (the v1 Duilia/Manlia starts). */
  hidden?: boolean;
  /**
   * Shallow-merged over INITIAL_STATE when this start begins a new game.
   * Typed as a loose record to avoid a circular dependency with gameStore.ts.
   * All values must be valid GameState field values; enforced at the call site.
   * Phase 5, Chunk P5-E — this was documented but never actually applied by
   * startGame; wired up this chunk (the exact extension point Duilia/Manlia
   * needed).
   */
  stateOverrides?: Record<string, unknown>;
}

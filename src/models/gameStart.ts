// ─── Start ID ─────────────────────────────────────────────────────────────────

/**
 * Identifies which start configuration launched the current game.
 */
export type StartId = 'standard' | 'sergii';

// ─── Gens ID (Phase 5, Chunk P5-E) ───────────────────────────────────────────

/**
 * Which starting family a run uses. Stored on GameState directly (not
 * derived from StartId at read time) since 'standard' is 'brutii'.
 */
export type GensId = 'brutii' | 'sergii';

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
  /**
   * Shallow-merged over INITIAL_STATE when this start begins a new game.
   * Typed as a loose record to avoid a circular dependency with gameStore.ts.
   * All values must be valid GameState field values; enforced at the call site.
   */
  stateOverrides?: Record<string, unknown>;
}

// ─── The pater's day ──────────────────────────────────────────────────────────
//
// A season is told through four blocks of the paterfamilias's day, one choice
// each.

export type BlockId = 'morning' | 'midday' | 'afternoon' | 'evening';

export type DayOptionId = 'receive-clients' | 'accounts' | 'teach-son' | 'rest';

export interface BlockChoice {
  option: DayOptionId;
  /** The son being taught. */
  targetId?: string;
}

/** null = the block is left empty. */
export type SeasonPlan = Record<BlockId, BlockChoice | null>;

/** Why a block's choice was cleared, for the blocks where one was. */
export type PlanNotices = Partial<Record<BlockId, string>>;

export interface DayOption {
  choice: BlockChoice;
  title: string;
  gains: string;
  costs: string;
  risks: string;
}

/** One line of the season summary: what a block's choice led to. */
export interface BlockResult {
  block: BlockId;
  title: string;
  outcome: string;
}

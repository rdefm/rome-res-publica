import type { EventCondition } from './event';

// ─── The pater's day ──────────────────────────────────────────────────────────
//
// A season is told through four blocks of the paterfamilias's day, one choice
// each.

export type BlockId = 'morning' | 'midday' | 'afternoon' | 'evening';

export type DayOptionId =
  | 'receive-clients' | 'attend-senate' | 'attend-assembly' | 'canvass' | 'accounts' | 'teach-son' | 'rest' | 'dinner-tie' | 'dinner-favour'
  // The one he finds out about is the choice's target.
  | 'study-ambition'
  // Away from Rome: camp routine, and the in-Rome choices done by letter.
  | 'inspect-troops' | 'plan-strategy' | 'send-scouts' | 'drill' | 'supplies'
  | 'letter-clients' | 'letter-accounts' | 'letter-son' | 'letter-favour';

export interface BlockChoice {
  option: DayOptionId;
  /** The son being taught, or the block being canvassed (`race:block`). */
  targetId?: string;
  /** Clan leaders invited to dine; one only when a favour is asked. */
  guestIds?: string[];
  /** 'votes', 'loan', or the id of a written favour package. */
  favourId?: string;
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

/** Something that can take a block out of the pater's hands. */
export interface SummonsDef {
  id: string;
  block: BlockId;
  kind: 'summons' | 'visitor';
  title: string;
  /** Why the block is taken. */
  reason: string;
  /** The season summary's line when the pater answers it. */
  attended: string;
  conditions: EventCondition[];
  /** Comes only to a pater who sits in the Senate. */
  senatorsOnly?: boolean;
  /** A sitting of the Senate: answering it is attending the Senate. */
  senateSitting?: boolean;
  /** Chance of coming in any one season, 0–1. */
  chance: number;
  /** What staying away costs. Absent means it cannot be refused. */
  refusal?: { dignitas: number };
}

/** A summons standing over a block this season. */
export interface Summons {
  defId: string;
  block: BlockId;
  /** The pater means to stay away. */
  declined: boolean;
}

/** Where a season takes the pater's strain. */
export interface StrainChange {
  before: number;
  after: number;
}

/** One line of the season summary: what a block's choice led to. */
export interface BlockResult {
  block: BlockId;
  title: string;
  outcome: string;
}

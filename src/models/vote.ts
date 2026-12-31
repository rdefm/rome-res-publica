export type AssemblyId = 'centuries' | 'tribes' | 'plebs';

export type VoteBlockId =
  | 'cavalry' | 'first' | 'second' | 'third' | 'fourth' | 'fifth' | 'unarmed'
  | 'city' | 'country';

/** What can be put to a vote. data/voteStanding.ts says who decides each. */
export type VoteType = 'consul' | 'war' | 'capital' | 'quaestor' | 'law' | 'tribune' | 'plebiscite';

export type SwaySourceKind = 'clients' | 'favour' | 'tie' | 'ancestors' | 'spoils' | 'spending';

export interface SwaySource {
  kind: SwaySourceKind;
  label: string;
  /** Points of lean: 10 moves a block's chance of a yes by 10%. */
  points: number;
}

/** The player's sway with one block. */
export interface BlockStanding {
  block: VoteBlock;
  sway: number;
  sources: SwaySource[];
}

export interface VoteBlock {
  id: VoteBlockId;
  name: string;
  /** Voting units (centuries or tribes). Each casts one vote per seat or question. */
  units: number;
  /** Chance a unit says yes when nothing sways the block, 0–1. */
  baseLean: number;
}

export interface Assembly {
  id: AssemblyId;
  name: string;
  patriciansVote: boolean;
  /** In voting order. */
  blocks: VoteBlock[];
}

/** Chance of a yes per block, 0–1. A block left out uses its baseLean. */
export type QuestionLeans = Partial<Record<VoteBlockId, number>>;

/** Relative pull of each candidate per block. A candidate left out weighs 1. */
export type ElectionLeans = Partial<Record<VoteBlockId, Record<string, number>>>;

export interface Election {
  candidates: string[];
  seats: number;
}

interface CountStep {
  blockId: VoteBlockId;
  /** Units counted from this block; fewer than it holds if the count ended here. */
  counted: number;
}

export interface QuestionStep extends CountStep {
  yes: number;
  no: number;
  yesTotal: number;
  noTotal: number;
}

export interface ElectionStep extends CountStep {
  votes: Record<string, number>;
  totals: Record<string, number>;
  /** Candidates who reached the winning line in this block, in order. */
  elected: string[];
}

export interface QuestionCount {
  kind: 'question';
  assembly: AssemblyId;
  steps: QuestionStep[];
  /** Null when the count was stopped. */
  carried: boolean | null;
  stopped: boolean;
}

export interface ElectionCount {
  kind: 'election';
  assembly: AssemblyId;
  steps: ElectionStep[];
  elected: string[];
  stopped: boolean;
}

// ─── Campaigns ───────────────────────────────────────────────────────────────

/** A house may run one magistracy race and one Tribune race at once. */
export type RaceId = 'magistracy' | 'tribune';

/** Where a speech is aimed. */
export type SpeechTarget = VoteBlockId | 'all';

/** What has been done for one race. Persisted. */
export interface CampaignEffort {
  /** Sway won or lost per block by canvassing, speaking and bribes. */
  blockSway: Partial<Record<VoteBlockId, number>>;
  /** Leaders pledged to a Tribune race; a magistracy's are in campaignVotes. */
  pledges: string[];
  spoke: boolean;
  /** Leaders whose favour was called in. */
  favoursCalled: string[];
  bribed: VoteBlockId[];
  /** An omen put the count off by one season. */
  omen: boolean;
  /** The Winter it was due has passed, so it is counted at the next season end. */
  countOwed: boolean;
}

/** A contest with moves before its count: a race, or a question before an assembly. */
export type ContestId = RaceId | `bill:${string}`;

export type CampaignEfforts = Partial<Record<ContestId, CampaignEffort>>;

export type SenateAdvice = 'for' | 'against' | 'divided';

/** A question as it was last settled, kept for the season so the count can be read. */
export interface QuestionResult {
  billId: string;
  name: string;
  /** Null for a matter the Senate alone decides (only ever a veto). */
  assembly: AssemblyId | null;
  advice: SenateAdvice;
  outcome: 'carried' | 'rejected' | 'vetoed';
  playerSide?: 'yes' | 'no';
  /** The enemy behind an NPC Tribune's veto; absent for the player's own. */
  vetoedBy?: string;
  /** Absent when vetoed before the count, or when the Senate decided. */
  count?: QuestionCount;
  /** The support the Senate weighed, when it alone decided. */
  senate?: { support: number; bar: number };
  /** What the outcome changes, in plain words. */
  changes: string[];
}

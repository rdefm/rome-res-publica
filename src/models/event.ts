import type { HouseholdRoleId } from './staff';
import type { LoyaltyStage } from './character';
import type { ClientType } from './client';
import type { CrisisTrackId } from './crisis';
import type { BlockId, DayOptionId } from './day';

// ─── Condition operators ─────────────────────────────────────────────────────

export type ConditionOperator = 'gt' | 'lt' | 'gte' | 'lte' | 'eq';

// ─── Event conditions ────────────────────────────────────────────────────────

export type EventCondition =
  | { type: 'clientCount'; clientType: ClientType; op: ConditionOperator; value: number }
  | { type: 'hasClient'; clientType: ClientType }
  | { type: 'resource'; key: 'fides' | 'lifetimeDignitas' | 'denarii' | 'crisisLevel'; op: ConditionOperator; value: number }
  | { type: 'rome'; key: 'stability' | 'plebs' | 'treasury'; op: ConditionOperator; value: number }
  | { type: 'season'; index: 0 | 1 | 2 | 3 }   // 0=Spring 1=Summer 2=Autumn 3=Winter
  | { type: 'office'; held: string }             // matches heldOffice id in player character
  | { type: 'crisisTrack'; track: CrisisTrackId; op: ConditionOperator; value: number }
  | { type: 'multiCrisis'; conditions: Array<{ track: CrisisTrackId; op: ConditionOperator; value: number }> }
  // ── Phase 1 (P1-E) — new condition types ─────────────────────────────────
  | { type: 'flag'; key: string; equals: boolean }
  | { type: 'asset'; definitionId: string }
  /** The house has this furnishing in use (or, `equals: false`, has not). */
  | { type: 'furnishing'; id: string; equals: boolean }
  | { type: 'campaigning' }
  | { type: 'governing' }
  /** `who` holds the trait (or, `equals: false`, does not): a cast role or
   *  'pater'; absent asks whether anyone in the house does. */
  | { type: 'trait'; id: string; equals: boolean; who?: string }
  /** `who`'s strain compared with `value`; `who` as for a trait. */
  | { type: 'strain'; op: ConditionOperator; value: number; who?: string }
  /** A relative at that loyalty stage, or a worse one if `orWorse`. */
  | { type: 'loyalty'; stage: LoyaltyStage; orWorse?: boolean; who?: string }
  /** The household role is filled (or, `filled: false`, is empty). */
  | { type: 'staff'; role: HouseholdRoleId; filled: boolean }
  /** It is still `yearBC` BC or earlier. */
  | { type: 'until'; yearBC: number }
  /** The pater spent this block of the season on this. */
  | { type: 'dayChoice'; block: BlockId; option: DayOptionId };

// ─── Skill check ─────────────────────────────────────────────────────────────

export interface SkillCheck {
  characterId: string;
  skill: SkillName;
  difficulty: number;
}

export type SkillName = 'rhetoric' | 'martial' | 'intrigus';

// ─── Cast and follow-ups (v2) ────────────────────────────────────────────────

/** A real person filling a package role. The name is kept so a card can still
 *  speak of someone who has since gone. */
export interface CastMember {
  source: 'family' | 'client' | 'leader' | 'staff';
  id: string;
  name: string;
}

/** Role name → who fills it. */
export type EventCast = Record<string, CastMember>;

/** A running event's variables, by name (v2 ticket 21). */
export type CaseValue = boolean | number | string;
export type CaseState = Record<string, CaseValue>;

/** A package card waiting for its season. */
export interface ScheduledFollowUp {
  defId: string;
  cardId: string;
  /** Shown instead if anyone in the cast has gone; absent drops the card. */
  fallbackCardId?: string;
  dueTurn: number;
  cast?: EventCast;
  /** As it stood when the card was scheduled. */
  caseState?: CaseState;
  targetCharacterId: string;
}

// ─── Law cases (v2 ticket 22) ────────────────────────────────────────────────

/** A case the player has taken and not yet brought to its hearing. */
export interface OpenCase {
  defId: string;
  /** When the case arrived; the rolled truth and the checks come from it. */
  firedAtTurn: number;
  /** The season the hearing arrives. */
  hearingTurn: number;
  cast?: EventCast;
  caseState?: CaseState;
  /** Ids of the cards that reported each lead followed, oldest first. */
  reports: string[];
  targetCharacterId: string;
}

/** A block of this season spent on a case. */
export interface CaseWork {
  block: BlockId;
  defId: string;
  /** The lead followed. */
  lead: string;
  /** Set when the block went on a search for staff and not on a case. */
  search?: HouseholdRoleId;
}

// ─── Event instance ──────────────────────────────────────────────────────────

export interface EventInstance {
  defId: string;
  firedAtTurn: number;
  /** Package events only: the card being shown. Absent means the first. */
  cardId?: string;
  /** Package events with roles only. */
  cast?: EventCast;
  /** Package events with state only; absent until the first choice. */
  caseState?: CaseState;
  /** Law cases only: the report cards of the leads followed, kept so that an
   *  adjourned case reopens with its findings. */
  caseReports?: string[];
  targetCharacterId: string;
  clientName?: string;
  clientType?: ClientType;
  bodyText?: string;
  /** Overrides def.title when set — dynamic interstitials (P2-B tier-up, P2-D
   *  leader death, P2-F grand acts) via injectNoticeEvent. */
  title?: string;
  /** Package events only: what code fills {placeholders} with (data/codeEvents). */
  values?: Record<string, string>;
}

import type { StandingCause } from './character';
import type { BehaviourCounts, HeldTrait, StrainCause } from './character';
import type { LapsedAmbition, PersonalAmbition } from './ambition';
import type { FamilyRank } from './gameStart';

export type LeaderBias = 'optimates' | 'populares' | 'military' | 'tradition' | 'commerce';
export type ClanStanding = 'ally' | 'neutral' | 'hostile' | 'rival';

export interface ClanLeaderSkills {
  rhetoric: number;   // 0–10. Drives NPC election score and career advancement.
  martial: number;    // 0–10. Used in military campaign scoring.
  intrigus: number;   // 0–10. Used in intrigue and blackmail checks.
}

export interface ClanLeader {
  id: string;
  name: string;
  title: string;
  emoji: string;
  age: number;
  sphere: string;
  relationship: number;   // -100 to 100 (to player)
  /** What has lately moved their regard, newest first. */
  regardCauses?: StandingCause[];
  favour: number;         // 0–5 pips
  blackmail: boolean;
  bias: LeaderBias;
  votes: number;          // bloc votes this leader controls; added to player score when canvassed
  bio: string;
  /** What he wants, and what the player knows of it. Absent on a new successor
   *  until the season's end (engine/personalAmbitionEngine.ts). */
  personalAmbition?: PersonalAmbition | null;
  ambitionLapsed?: LapsedAmbition;
  alliance?: boolean;
  /** Set by arrangeMarriageForum (Forum). Anchors relationship decay at 55 (P2-D) — the
   *  bond does not carry over to a successor if this leader dies (patronEngine/reputationEngine). */
  married?: boolean;
  rank: FamilyRank;

  // ── NPC career system ─────────────────────────────────────────────────────
  skills: ClanLeaderSkills;
  heldOffices: string[];            // office IDs completed (used for prerequisite checks)
  currentOffice: string | null;     // office ID currently being served
  turnsLeftInOffice: number | null; // seasons remaining in current term

  // ── Judicial / political status ───────────────────────────────────────────
  /**
   * Set to true by the Dictator's Proscription action or nota-censoria consequences.
   * While true: vote contribution is treated as 0 in electionEngine.resolveElection.
   * In practice this is permanent for proscription; nota-censoria uses a timed flag instead.
   */
  proscribed?: boolean;

  // ── Phase 4, Chunk P4-A — Secrets ─────────────────────────────────────────
  /** 0–0.3 (BALANCE.secrets.groundworkCap). Rises by groundworkPerFailure on
   *  each failed Gather Intelligence attempt against this leader (persists,
   *  no decay v1), feeding back into gatherChance. Reset to 0 on a success.
   *  Optional/absent (read as 0) so pre-P4-A saves load unchanged. */
  intelGroundwork?: number;

  // ── Phase 4, Chunk P4-B — Secrets, reverse direction ───────────────────────
  /** This leader's own progress toward generating a Secret against the
   *  player's family — the mirror of intelGroundwork (which tracks the
   *  PLAYER's progress against THIS leader). Same 0–groundworkCap shape and
   *  no-decay persistence, feeding npcGatherTick's chance. Rises on a failed
   *  npcGatherTick roll same as any groundwork; also jumps by
   *  BALANCE.secrets.extortRetaliationGroundwork when the player's own
   *  Extort verb against this leader is exposed — "immediately gains
   *  groundwork toward a counter-Secret." Not in the plan's literal P4-A/B
   *  model field lists, but required to make that consequence mechanically
   *  real (npcGatherTick had no per-leader memory on this side before). */
  familyGroundwork?: number;

  // ── Phase 4, Chunk P4-C — Trials ────────────────────────────────────────────
  /** 0–100, mirrors Character.corruptionScore. Feeds the player's
   *  corruption-gated prosecution-filing path (BALANCE.trials.corruptionChargeThreshold).
   *  Real and seasonal, not a static seed: trialEngine.tickLeaderCorruption
   *  accrues it for leaders who've held praetor/consul and roll "actively
   *  governing" a province this season, via the taxation-notch abstraction
   *  described in that function's header comment — no NPC-governorship
   *  infrastructure exists in this codebase, so this is a leader-side proxy,
   *  not a simulation of who economically controls which province.
   *  Optional/absent (read as 0) so pre-P4-C saves load unchanged. */
  corruptionScore?: number;

  // ── Phase 4, Chunk P4-E — Trial beats ───────────────────────────────────────
  /** Every trait he holds, from data/traits.ts — the same list and shape as a
   *  family Character's. Their skill changes are worked out live, so `skills`
   *  is the base without them. Optional; absent means none. */
  traits?: HeldTrait[];

  /** 0–100, as Character.strain. Absent = 0. */
  strain?: number;
  strainCauses?: StrainCause[];
  /** As Character.behaviour. */
  behaviour?: BehaviourCounts;

  // portrait-fixes.md Chunk 6 — assigned once (gameStore.startGame, or at
  // reputationEngine.generateSuccessor) via engine/portraitEngine.ts's
  // assignPortraitVariant, then permanent for this leader's lifetime.
  // Absent = not yet assigned (an existing save from before this field
  // existed) — portraitKeyFor falls back to the old id-hash in that case.
  portraitVariant?: number;
}

export interface Clan {
  id: string;
  name: string;
  /** Nominative masculine gens name (e.g. "Cornelius"), used to name procedurally
   *  generated successors (P2-D). Derived once here rather than parsed from leader
   *  names at runtime. */
  gensName: string;
  sigil: string;
  /** Forum redesign, Chunk C1 — a per-clan visual accent (theme.ts token
   *  value, e.g. COLORS.senateBlue), used by ClanGridTile/ClanDetailZone.
   *  Optional: a save from before this field existed simply has no accent,
   *  and consumers fall back to a neutral default — same convention as
   *  ClanLeader.portraitVariant just above (this file's own precedent). */
  accentColor?: string;
  influence: number; // 0–100
  desc: string;
  leaders: ClanLeader[];
}

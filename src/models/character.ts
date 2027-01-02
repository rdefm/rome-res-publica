import type { Staff } from './staff';
import { TroopUnit } from './troop';
import type { OfficeId } from './office';
import type { LapsedAmbition, PersonalAmbition } from './ambition';

export type PersonalityTrait = 'aggressive' | 'content' | 'ambitious' | 'cautious';
/** How a person came by a trait. */
export type TraitSource = 'birth' | 'event' | 'behaviour' | 'legacy' | 'ambition';

export interface HeldTrait {
  /** An id in data/traits.ts's TRAIT_DEFINITIONS. */
  id: string;
  source: TraitSource;
  /** What gave it: an event's title, an ambition, a legacy milestone. */
  from?: string;
  /** The player cannot see it yet. It has its effect all the same. */
  hidden?: boolean;
}

/** Something that raised a person's strain, and the turn it did. */
export interface StrainCause {
  text: string;
  turn: number;
}

/** A way of living that can grow into a trait (engine/behaviourEngine.ts). */
export type BehaviourId = 'drink' | 'piety' | 'impiety';
/** Seasons counted towards each. */
export type BehaviourCounts = Partial<Record<BehaviourId, number>>;

// ─── Military Overhaul M4 — captivity status ─────────────────────────────────
// Wounded status is deliberately NOT a Character field — see musterEngine.ts's
// header comment for why (reuses the existing generic `<key>-cooldown` flags
// decay pass in turnSequencer.ts instead of a new per-character field/tick).

export interface CaptivityState {
  status: 'awaiting_ransom' | 'imprisoned';
  demandDenarii: number;
  capturedTurn: number;
}

/** The four stages of a relative's loyalty (engine/loyaltyEngine.ts). */
export type LoyaltyStage = 'loyal' | 'wavering' | 'defiant' | 'estranged';

/** Something that moved a relative's loyalty or a leader's regard. */
export interface StandingCause {
  text: string;
  amount: number;
  turn: number;
}

export interface CharacterSkills {
  rhetoric: number;   // 0–10. Drives Fides income.
  martial: number;    // 0–10. Military campaigns and governor effectiveness.
  intrigus: number;   // 0–10. Corruption shield, blackmail, intelligence.
}

export interface Character {
  id: string;
  name: string;
  // 'brother'/'sister' — Phase 5, Chunk P5-E — a sibling of the paterfamilias
  // (same generation, not his child); deliberately excluded from getHeirOrder (inheritanceEngine.ts),
  // which allowlists 'son'/'daughter'/'spouse' explicitly rather than
  // filtering-out known roles, so a sibling is correctly never heir-eligible
  // without any extra guard needed. No exhaustive switch on `.role` exists
  // anywhere in the codebase (verified), so this is a safe additive change.
  // 'wife' — a woman married into the house who is not the pater's wife: a
  // son's or brother's wife, or a widow of a former pater. Never an heir.
  role: 'paterfamilias' | 'spouse' | 'son' | 'daughter' | 'brother' | 'sister' | 'wife';
  isPlayer: boolean;
  age: number;
  skills: CharacterSkills;
  /** Every trait he holds. Their skill changes are worked out live
   *  (engine/skillEngine.ts); `skills` is the base without them. */
  traits: HeldTrait[];
  /** What they want for themselves, and what the player knows of it. Never the
   *  pater's: his are the ones the player chooses. */
  personalAmbition?: PersonalAmbition | null;
  ambitionLapsed?: LapsedAmbition;
  /** A clan marriage (engine/marriageEngine.ts). It holds while the partner is
   *  one of the family. */
  marriage?: { clanId: string; partnerId: string };
  /** 0–100, to the pater. His own is not used: he has none. */
  loyalty: number;
  /** What has lately moved it, newest first. */
  loyaltyCauses?: StandingCause[];

  // Added for multi-feature systems (spec Section 0.2)
  officeId: string | null;                      // his own office (null if none)
  /** Seasons left in his term. Absent for the Tribunate, counted apart. */
  officeSeasons?: number;
  /** Ids of once-per-term office actions he has used. Cleared by grantOffice,
   *  so each new term starts fresh. */
  termActionsUsed?: string[];
  /** Phase 4, Chunk P4-A — historical record of offices this character has won,
   *  appended at the same moment GameState.heldOffices is (election victory in
   *  turnSequencer.ts / Tribune grant in gameStore.ts), not at term end. Feeds
   *  getOfficeStatus and secretEngine's provincial_plunder eligibility gate. */
  heldOffices: OfficeId[];
  corruptionScore: number;                      // 0–100, triggers prosecution risk
  reputationScores: Record<string, number>;     // clanId → -100 to 100 (Feature 2)

  // Imperium fields
  formalImperium: number;    // 0–3, set by office engine when character holds magistracy
  militaryImperium: number;  // 0–3, derived from personal troop base (calculated in troopEngine)

  // Military fields (Chunk H)
  raisedLegions: TroopUnit[];  // Personal legions raised by this character. Persist across postings.
  veterans: TroopUnit[];        // Veterans from survived campaigns. Never lost between postings.

  // Military Overhaul M4 — optional so existing Character object literals
  // (startingFamily.ts, birth/inheritance) don't all need updating; absent
  // is equivalent to null (not captured).
  captivity?: CaptivityState | null;

  // Military Overhaul M8 — unit lifecycle. Tracks who last commanded this
  // character's own troops in a set-piece battle, so musterEngine.ts can
  // detect a commander change (-10 loyalty) at the NEXT battle write-back.
  // Optional/absent = "no battle fought yet under this system" (not treated
  // as a change on the first battle). See musterEngine.ts's header comment
  // for the full "commander changed" interpretation.
  lastLoyaltyCommanderId?: string | null;

  // portrait-fixes.md Chunk 6 — assigned once (gameStore.startGame, or at
  // birth/marriage) via engine/portraitEngine.ts's assignPortraitVariant,
  // then permanent for this character's lifetime. Absent = not yet assigned
  // (a bespoke-override character, or an existing save from before this
  // field existed) — portraitKeyFor falls back to the old id-hash in that
  // case, so this is safe to add without a migration.
  portraitVariant?: number;

  /** The years (negative = BC) he served with the legions. Absent = never. */
  warService?: number[];

  /** 0–100. Absent = 0. The pater's is built by his day's blocks
   *  (dayEngine.strainForecast), everyone else's by strainEngine.passStrain. */
  strain?: number;
  /** What has lately raised it. */
  strainCauses?: StrainCause[];
  /** Seasons counted towards each behaviour trait. Absent = none. */
  behaviour?: BehaviourCounts;
  // Carried only while this character is the pater. Absent = 0.
  /** Seasons of illness still to pass. */
  illSeasons?: number;

  // Child growth curve (2026-07) — set at birth, and on the starting son and
  // daughter; absent for everyone else (the player, those married in), who
  // have no age-bracket cap or training gate. inheritanceEngine.isGrowingUp
  // is the single check everywhere that reads this field. The two ids are
  // this character's parents at birth, looked up fresh each time (not
  // snapshotted) so a parent training up later raises the live target —
  // see inheritanceEngine.computeChildSkillTargets.
  parentIds?: [string, string];
  /** The household staff who serve them. Worked out from `staff` on every
   *  write to the store (staffAssign.attendFamily); the save does not keep it. */
  attendants?: Staff[];
}

// ─── Phase 3, Chunk P3-C — Succession ────────────────────────────────────────

/** Set on GameState when the paterfamilias dies (natural age-based death or
 *  battle death — both routed through inheritanceEngine.detectPaterfamiliasDeath
 *  into the same scripted sequence, the succession-*.json packages). Consumed by
 *  gameStore.succeedPaterfamilias, which clears it. */
export interface PendingSuccession {
  deceasedId: string;
  deceasedName: string;
  deceasedAge: number;
  /** One template-light line for the death card — robust to a paterfamilias
   *  with no notable offices/traits. See inheritanceEngine.ts. */
  rememberedDetail: string;
  /** Priority order (eldest son > eldest daughter > eldest spouse, then
   *  every other eligible relative) — [0] is the default heir offered in
   *  the confirmation card; the rest are the "name a different heir"
   *  choices. Empty if no eligible heir exists — P3-D's extinction path:
   *  the cadet-branch continuation offer (or, on a second extinction, the
   *  dark ending) instead of the normal funeral/heir chain. */
  eligibleHeirIds: string[];
}

/** Set on GameState while the confirmed heir is under
 *  BALANCE.succession.regencyMinorAge. Cleared at the yearly rollover once
 *  the heir comes of age. */
export interface Regency {
  heirId: string;
  regentId: string | null;
  /** GameState.year the heir turns regencyMinorAge — regency clears then. */
  untilYear: number;
}

// ─── Phase 3, Chunk P3-D — Cadet Branch ──────────────────────────────────────
// A collateral Brutia relative, generated once at run start and tracked
// minimally — NOT a member of the playable `family` array (keeps Domus
// uncluttered and him non-controllable) until/unless he is ever promoted via
// gameStore's continueAsCadet: effect-string token (inheritanceEngine.
// promoteCadetToParterfamilias). Folded into this file rather than a new
// models/cadet.ts — a single small interface, consistent with keeping
// family-domain types together (PendingSuccession/Regency above).

export interface CadetBranch {
  id: string;
  /** Brutia gens + a praenomen from LEADER_PRAENOMINA (reputationEngine.ts's
   *  existing successor-generator pool) — see inheritanceEngine.generateCadet. */
  name: string;
  age: number;
  skills: CharacterSkills;
  /** One personality trait for flavour — not mechanically applied (this is
   *  an NPC, not a playable Character; no skill-modifier pass runs on him). */
  trait: PersonalityTrait;
  /** One authored-ish line assembled from trait/stats, used by
   *  the evt-cadet-visit package. */
  characterization: string;
  /** How many times evt-cadet-visit has fired this run — caps at
   *  BALANCE.cadet.maxVisits. */
  metCount: number;
  /** 0–100, the player's rapport with the cadet line. */
  standing: number;
  /** False once he has died of old age — see the yearly-rollover aging
   *  tick (turnSequencer.ts). A dead cadet does not disable the extinction
   *  safety net: detectPaterfamiliasDeath's caller lazily regenerates a
   *  fresh one at extinction time rather than maintaining a continuously
   *  "topped up" living backup (D4's documented lifecycle choice). */
  alive: boolean;
}

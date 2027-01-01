// ─── Army Models ─────────────────────────────────────────────────────────────
// Campaign Map plan ("The Consul's Map"), Chunk C2. Armies exist as
// first-class state — a NEW, parallel model to the existing personal-legion
// system (Character.raisedLegions/veterans: TroopUnit[], models/troop.ts),
// not a replacement of it.
//
// DEVIATION FROM THE PLAN TEXT (documented per the plan's own §0 instruction
// to flag deviations with reasons): the plan's C2 draft says Army "replaces"
// TroopUnit via "a one-shot migration... or note it and skip." TroopUnit is
// not a legacy stub — it's the live output of the already-built Legate's
// Line M4 (strategic<->battle bridge) and M8 (unit lifecycle) chunks: 32
// files touch character.raisedLegions/veterans, including musterEngine.ts's
// full battle-outcome write-back (casualties, captures, veterancy
// promotion, elephant-steady tracking, commander-change loyalty, ransom,
// the triumph pathway) and the Senate unsanctioned-levy response. Migrating
// all of that onto a new Army-owns-troops model now, before C8 (the battle
// bridge) exists to need it, would be large and risky for a payoff not
// usable until C5 (movement) anyway. Decision (agreed with the user before
// this chunk's code landed): Army is new and additional, for state-owned,
// rival-commander, and Carthage armies. Personal troops fold into Army
// later — C4 (winning a command) or C8 (the real battle bridge), decided
// with real context then, not guessed here.
//
// No logic here — pure types, per the project's model/data/engine layering.

import type { UnitClass, Veterancy } from './battle';
import type { RegionId } from './theatre';

/** One unit within an Army — the M1 BattleUnit shape (Legate's Line, already
 *  built — see the Baseline assumption note in the campaign map plan)
 *  plus strategic-layer fields. One type serves both layers: a future
 *  battle-bridge chunk projects the BattleUnit-shaped fields directly
 *  (id/unitClass/strength/veterancy/loyalty/elephantSteady/sourceRef) rather
 *  than translating from a differently-scaled record, the way
 *  musterEngine.ts currently must for TroopUnit (see that file's own
 *  header comment on TroopUnit's 1–10 strength scale vs BattleUnit's 0–100). */
export interface ArmyUnit {
  id: string;
  unitClass: UnitClass;
  /** 0–100, % of full cohort strength remaining — matches BattleUnit.strength
   *  exactly, not TroopUnit's 1–10 "combat effectiveness" scale. */
  strength: number;
  veterancy: Veterancy;
  /** 0–100. */
  loyalty: number;
  elephantSteady: boolean;
  /** Link back to a strategic-layer levy record, if this unit was ever
   *  projected from one. Unused by anything in this chunk — declared for
   *  forward compatibility with whichever future chunk unifies the two
   *  troop representations. */
  sourceRef?: string;
  homeRegion: RegionId;
  raisedBy: 'state' | 'player' | 'npc';
  raisedSeason: number;
  /** Chunk C8 — full parity with TroopUnit's own M8 lifecycle fields
   *  (musterEngine.ts/troop.ts), so a theatre battle promotes an Army's
   *  veterancy the same way a personal legion's already does
   *  (engine/battle/armyBattleBridge.ts's promotedArmyVeterancy/
   *  applyArmyLifecycleUpdates). A unit built before this chunk (older
   *  saves) has neither field — every reader defaults campaignsSurvived
   *  to 0 and wonCrushingVictory to false, never throws on their absence. */
  campaignsSurvived: number;
  wonCrushingVictory: boolean;
}

export type ArmyOwner = 'player' | 'rome_state' | 'rome_rival' | 'carthage';

/** Campaign Map plan, Chunk C5 — a validated movement order. `path` always
 *  starts with the army's CURRENT location (path[0] === army.location) and
 *  ends at the destination; a sea-lane hop, if present, is always the FINAL
 *  edge (movementEngine.isValidPath enforces this — "one lane per season").
 *  `intent` is 'attack' iff the final region is occupied by a hostile army
 *  at order-issue time (movementEngine.reachable computes this) — the move
 *  order into an occupied region IS the attack (design invariant 4).
 *  Nothing resolves this order yet; C7 owns resolution (movement, storms,
 *  engagements) and clears it afterward. */
export interface MovementOrder {
  path: RegionId[];
  forcedMarch: boolean;
  intent: 'move' | 'attack';
  /** Chunk C6 — originally set only by the campaign AI's RAID behavior;
   *  player raid orders (movementEngine.buildMovementOrder's `raiding` param,
   *  gated on the destination's `raidable` — non-friendly-controlled) set it
   *  too. A raid doesn't seek control: if the destination is undefended,
   *  C7's resolution applies an economy/relationship sting instead of
   *  leaving the army there (the AI also sends itself home next season —
   *  see campaignAi.chooseSeasonOrders — a behavior the player isn't
   *  auto-piloted into, they just issue their own next order). If the
   *  destination turns out to be defended, the raid escalates into a real
   *  engagement instead of bouncing, with the defender suffering a
   *  surprise/morale power penalty (BALANCE.campaign.abstract
   *  .raidSurpriseDefenderPenaltyMult) — see campaignResolver.ts's move
   *  loop and resolveEngagement. Undefined for every non-raiding order —
   *  treated as false. */
  raiding?: boolean;
}

export interface Army {
  id: string;
  /** Free text for now (e.g. "Legio I" from a debug spawn). Chunk C3's real
   *  muster flow owns the "Legio I Campana"-style auto-naming convention the
   *  plan describes — not built here, since it needs a real raising context
   *  (home region, ordinal among existing armies) this chunk's debug spawn
   *  doesn't have. */
  name: string;
  owner: ArmyOwner;
  /** Character id, legate id (Legate's Line's procedurally-generated
   *  `legate-<clanId>-<n>` ids — see engine/battle/musterEngine.ts's
   *  offerableLegates), or enemy-general id (data/enemyGenerals.ts). null =
   *  leaderless — may garrison but never attack (design invariant 5). */
  commanderId: string | null;
  location: RegionId;
  /** Which specific city within `location` this army is garrisoned at or
   *  besieging — flavor/siege-framing only (region stays the atomic unit for
   *  movement/adjacency/control-flip, per the campaign map plan's Chunk C1
   *  movement-model note). null only for a not-yet-placed debug army;
   *  real armies always have one, defaulting to their region's sole city
   *  (single-city regions) or "seat" city (multi-city regions). */
  stationedCityId: string | null;
  units: ArmyUnit[];
  stance: 'give_battle' | 'avoid_battle';
  ordersThisSeason: MovementOrder | null;
  fatigued: boolean;
  unpaidSeasons: number;
  /** It has marched at least once. A consul's army draws an omen only on
   *  setting out. */
  setOut?: boolean;
  /** A battle plan laid in camp; lends the commander martial this season. */
  planned?: boolean;
  /** Scouts are out: no raid surprises this army this season. */
  scouted?: boolean;
}

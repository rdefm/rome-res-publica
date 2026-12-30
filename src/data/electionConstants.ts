// The election numbers that balance.ts also lists. A leaf file: balance.ts
// must not import electionEngine.ts, which reads BALANCE.

export const PLAYER_BASE_SCORE        = 25;
export const CANVASS_FIDES_COST       = 3;
export const CANVASS_MIN_RELATIONSHIP = 25;
export const CANVASS_EVENT_CHANCE     = 0.15;

export const OFFICE_PRESTIGE: Record<string, number> = {
  vigintivirate: 2,
  quaestor:      5,
  tribune:       6,
  aedile:        8,
  praetor:       12,
  consul:        20,
  censor:        22,
  dictator:      25,
};

// ─── P2-E — summit-curve levers (FIRST-PASS / UNVERIFIED) ────────────────────
// The plan's target win-rate curve (vigintivirate/quaestor easy, praetor/consul
// genuine summits) isn't reachable from seats-and-prestige alone, since NPC
// score didn't previously vary by the office being contested. These multipliers
// are reasoned from the score formulas, not measured by playtest or simulation
// (see rome-phase2-implementation-plan.md's "## Tuning log" — no sim harness was
// built this pass; the user chose first-pass-only tuning). Revisit with real
// data before trusting the exact percentages in the plan's target table.

/** Multiplies calcNpcElectionScore for rivals at each office — reflects the
 *  electorate/rival field naturally getting tougher at higher offices,
 *  additive to (not a replacement for) the existing held-office prestige term. */
export const RIVAL_STRENGTH_BY_OFFICE_RANK: Record<string, number> = {
  vigintivirate: 1.0,
  quaestor:      1.0,
  tribune:       1.05,
  aedile:        1.1,
  praetor:       1.3,
  consul:        1.5,
  censor:        1.5,
  dictator:      1.5,
};

/** Fides cost of canvassLeader, scaled by office band — makes a full canvassing
 *  run for the top offices a genuine investment, not just a harder roll. */
export const CANVASS_FIDES_COST_BY_OFFICE_RANK: Record<string, number> = {
  vigintivirate: CANVASS_FIDES_COST,
  quaestor:      CANVASS_FIDES_COST,
  tribune:       4,
  aedile:        4,
  praetor:       6,
  consul:        10,
  censor:        10,
  dictator:      10,
};

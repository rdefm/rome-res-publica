# 55 — Review that ambition rewards are wired up

**What to build:** A report, not a fix. For every ambition, confirm that it can be completed as described and that each reward and expiry penalty takes effect in a game. Report back every one that does not.

**Blocked by:** None. Ticket 54 covers the completion rule of `second_consul`.

**Relevant files:** `src/data/ambitionDefinitions.ts`, `src/engine/turnSequencer.ts` (ambition tick and rewards), `src/engine/ambitionEngine.ts`, `src/components/shared/AmbitionSelectionModal.tsx`, `src/data/traits.ts`

**Status:** ready-for-agent

## To check

- [ ] Each completion condition type matches the ambition's description
- [ ] Rewards: `gold`, `lifetimeDignitas`, `fides`, `imperium`, `reputationBonus`, `assetId`, `traitId`, `chainAmbitionId`
- [ ] Penalties on expiry: `gold`, `lifetimeDignitas`, `familyTrustDelta`, `reputationPenalty`
- [ ] The reward text on the selection screen matches what is paid

## Known before starting

From a search of the code, not reproduced by a test:

- `traitId` appears to be read only by the selection screen, so `great_orator` is never granted.
- `chainAmbitionId` appears to be read only by the selection screen ("Chains to new ambition"), so no chain happens.
- `reputationPenalty` appears not to be applied on expiry.

Update from characters ticket 05:

- `traitId` is now granted to the ambition's person (`turnSequencer.ts` ambition tick; `__tests__/traitEffects.test.ts`).
- `great_orator` says "Raise Rhetoric to 8" but completes on holding 80 Fides (`ambitionDefinitions.ts`). Include it in the condition check.
- A character ambition is assigned to the paterfamilias, and succession does not clear it. If he dies first it can still complete: the Fides is paid, no one gets the trait and nothing says so. Needs the design lead's decision: lapse, pass to the heir, or report the trait as lost.

## Report

Append under `## Comments`: one row per condition type, reward and penalty, saying whether it works, with the evidence (a test or `file:line`). For each that does not, say what the player loses and suggest a fix. Do not change game behaviour; fixes go in their own tickets once the design lead has decided, since each one changes live play.

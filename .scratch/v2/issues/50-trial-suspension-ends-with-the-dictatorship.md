# 50 — Trial suspension ends with the dictatorship

**What to build:** "Suspend All Trials" lasts only as long as the Dictator's term.

**Blocked by:** None — can start immediately.

**Relevant files:** `src/data/offices.ts` (`suspend-trials`), `src/engine/trialEngine.ts` (`dictatorTrialSuspension`, about line 542), `src/engine/turnSequencer.ts` (office term tick), `src/engine/inheritanceEngine.ts` (the holder dies), `src/engine/dictatorEngine.ts`, `__tests__/dictatorEngine.test.ts`

**Status:** ready-for-agent

- [ ] The suspension is cleared when the Dictator's term ends
- [ ] It is cleared if the Dictator dies in office
- [ ] Trials can be brought against the house again afterwards

## Cause (found in ticket 45, 30 Dec 2026)

The action sets the `dictatorTrialSuspension` flag and nothing clears it, so one use stops new trials for the rest of the game, including under an heir.

## Check while building

- The action's text says it suspends all *active* trials. The flag is only read where a new trial is started, so a trial already under way appears to carry on. Ask before changing which of the two it does.
- A Dictator who refuses to resign loses the office slot when the term ticks out. Ask whether the suspension lasts while he overstays.

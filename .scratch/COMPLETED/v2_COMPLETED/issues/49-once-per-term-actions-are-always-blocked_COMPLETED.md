# 49 — Once-per-term office actions are always blocked

**What to build:** Make the once-per-term actions usable: once in each term, and again in the next.

**Blocked by:** None — can start immediately.

**Relevant files:** `src/engine/officeActionEngine.ts` (the `flag` gate, about line 144), `src/data/offices.ts` (`resolve-crisis`, and the consul action gated on `consultatumUsedThisTerm`), `src/state/gameStore.ts` (`takeOfficeAction` syncs `consultatumUsedThisTerm`), `src/engine/turnSequencer.ts` (term tick), `src/engine/dictatorEngine.ts` (a Dictator's term begins), `__tests__/officeActionEngine.test.ts`, `__tests__/dictatorEngine.test.ts`

**Status:** ready-for-agent

- [x] The Dictator's Emergency Crisis Resolution can be used once in a term
- [x] The consul's `consultatumUsedThisTerm` action can be used once in a term
- [x] Both are available again in a new term
- [x] A test uses each action from a new game's flags, without setting the flag first

## Cause (found in ticket 45, 30 Dec 2026)

Both actions are gated on a flag that must equal `false`. The gate compares strictly, a new game's `flags` is empty, and nothing sets either flag to `false`, so `undefined === false` fails. Neither flag is cleared when a term ends, so treating a missing flag as `false` alone would make each action once per game.

This turns on actions that have never worked in play.

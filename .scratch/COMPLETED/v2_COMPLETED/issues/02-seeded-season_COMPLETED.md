# 02 — Seeded season: the same save gives the same season

**What to build:** Each new game gets a run seed that is saved with it. Ending a season from the same save twice gives the same events, election results, births and deaths. This is the first half of go-live spec 05: add the seeded path alongside the current one and move the season sequencer and event selection onto it. Old saves need no migration; bump the save version and reject older ones with a clear message.

**Blocked by:** None — can start immediately.

**Relevant files:** `specs/go-live/05-seeded-rng.md`, `src/utils/seededRng.ts`, `src/engine/turnSequencer.ts`, `src/engine/eventEngine.ts`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`, `__tests__/saveLoad.test.ts`, `__tests__/p5g.test.ts`

**Status:** ready-for-agent

- [ ] A run seed is set at new game and persisted
- [ ] Independent streams per system, so an extra roll in one does not shift another
- [ ] Same state and seed give a deep-equal `processSeason` result
- [ ] Every roll made directly in the sequencer and event selection comes from the seed
- [ ] A save from before this change is rejected with a clear message, not half-loaded

# 07 — Cast and follow-ups

**What to build:** An event casts real people into its roles, so the same event can return with different faces, and a choice can schedule a card that arrives some seasons later with the same cast.

**Blocked by:** 06 — First card from a data file, with visible odds.

**Relevant files:** `src/engine/eventEngine.ts`, `src/engine/turnSequencer.ts`, `src/models/event.ts`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`

**Status:** ready-for-agent

- [ ] Roles are filled from family, clients and clan leaders by rule
- [ ] Card text and effects use the cast
- [ ] An event whose roles cannot be filled is not eligible
- [ ] A follow-up arrives after the set number of seasons and survives save and reload
- [ ] A follow-up whose cast member has died has a defined fallback card or is dropped
- [ ] Lint fails on an unfilled role

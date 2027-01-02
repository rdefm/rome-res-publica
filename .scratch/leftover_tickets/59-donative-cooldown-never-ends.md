# 59 — A donative can be given only once, ever

**What to build:** A donative is meant to be once a year (`gameStore`, `donative-cooldown-<characterId>`), but the season tick only counts down keys ending in `-cooldown`, so the flag never clears. The same fault was fixed for `wounded-cooldown-<id>` (ticket 57).

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/turnSequencer.ts` (cooldown decay), `src/state/gameStore.ts` (donative)

**Spec:** none; found during ticket 57

**Status:** needs-triage

- [ ] A donative is possible again after a year
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

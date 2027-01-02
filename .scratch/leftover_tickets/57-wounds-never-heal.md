# 57 — A battle wound never heals

**What to build:** A man wounded in battle should recover after `BALANCE.battle.wounds.durationTurns` seasons. The flag is written as `wounded-cooldown-<id>`, but the season tick only counts down keys that *end* in `-cooldown` (`turnSequencer.ts`), so it never moves and the Martial penalty is permanent. The wound notice promises otherwise. Applies to relatives and to staff captains.

**Blocked by:** None — can start immediately. Confirm with the design lead first: fixing it changes how play feels, including saves with an old wound.

**Relevant files:** `src/engine/turnSequencer.ts` (cooldown decay), `src/engine/battle/{musterEngine,armyBattleBridge}.ts`

**Spec:** none; found during household staff ticket 16

**Status:** needs-triage

- [ ] A wound wears off after its stated seasons
- [ ] Wounds already in a save wear off too
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

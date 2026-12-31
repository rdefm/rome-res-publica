# 05 — The vote count is animated

**What to build:** At season end the player watches each vote being counted, as in `plans/v2/mockups/12-three-tabs.html`.

**Blocked by:** None — can start immediately

**Relevant files:** `plans/v2/mockups/12-three-tabs.html`, `src/engine/voteEngine.ts`, `src/models/vote.ts`, `src/data/voteBlocks.ts`, `src/engine/turnSequencer.ts`, `src/components/shared/SeasonOverlay.tsx`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Centuries and tribes count block by block and stop when a side has a majority, matching the recorded result
- [ ] Tap skips to the result
- [ ] Ends on Carried or Rejected and states what that changes
- [ ] Senate-only bills keep their current rule (support score); the animation only presents the result, with no invented head count rule
- [ ] Several votes in one season play one after another
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 04

- A question can now be counted with no player input (no Senate attendance, so `playerSide` may be undefined). The count and its result must read well with no side backed.

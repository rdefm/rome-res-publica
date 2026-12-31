# 07 — Convert war, succession, cadet, Claudius and compromising events

**What to build:** These story events become packages that can be edited in the tool, playing exactly as before.

**Blocked by:** 06

**Relevant files:** `src/data/{warEvents,successionEvents,cadetEvents,claudiusArc,compromisingEvents}.ts`, `src/data/packages/`, `src/data/eventPools.ts`, `src/engine/turnSequencer.ts`, `src/engine/warEngine.ts`, `src/components/shared/DebugPanel.tsx`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Every event in these files opens in the tool
- [ ] Triggers, injected body text and consequences are unchanged
- [ ] Old definitions removed for converted events
- [ ] Debug panel still lists them
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 04

- The Mamertine appeal card (`raiseMamertineQuestion` token) backs yes or no without "Attend the Senate". Left that way on purpose as a story choice; keep it unless the design lead says otherwise.
- `__tests__/senateDebate.test.ts` ("a run without the debate hears the envoys as before") failed once in a full run and passed on every rerun. Suspected cause, not confirmed: it starts a game with no fixed seed. Fix it here if it shows up while converting war events.

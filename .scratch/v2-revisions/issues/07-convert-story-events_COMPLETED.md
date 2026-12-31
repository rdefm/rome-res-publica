# 07 — Convert war, succession, cadet, Claudius and compromising events

**What to build:** These story events become packages that can be edited in the tool, playing exactly as before.

**Blocked by:** 06

**Relevant files:** `src/data/{warEvents,successionEvents,cadetEvents,claudiusArc,compromisingEvents}.ts`, `src/data/packages/`, `src/data/eventPools.ts`, `src/engine/turnSequencer.ts`, `src/engine/warEngine.ts`, `src/components/shared/DebugPanel.tsx`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [x] Every event in these files opens in the tool
- [x] Triggers, injected body text and consequences are unchanged
- [x] Old definitions removed for converted events
- [x] Debug panel still lists them
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 04

- The Mamertine appeal card (`raiseMamertineQuestion` token) backs yes or no without "Attend the Senate". Left that way on purpose as a story choice; keep it unless the design lead says otherwise.
- `__tests__/senateDebate.test.ts` ("a run without the debate hears the envoys as before") failed once in a full run and passed on every rerun. Suspected cause, not confirmed: it starts a game with no fixed seed. Fix it here if it shows up while converting war events.

## Notes from ticket 06

- Claudius: `evt-claud-01`'s "defy" jumps straight to `evt-claud-02` (`nextEventId`). A package only has `next` within itself (or a queued `nextEvent:`), so merge the two into one package. Update the ids in `gameStore.applyCodeConsequences`, and keep a pending `evt-claud-02` in an existing save working.
- List each package with consequences in code in `src/data/codeEvents.ts`. Lint then limits its first card's choices to wording changes. It only checks the first card, and `applyCodeConsequences` matches by choice id on any card, so extend the lint if a code-handled choice sits on a later card.
- Fixed skill checks are `check: { skill, atLeast }`; `successText` becomes `success.text`.

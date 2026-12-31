# 08 — Convert notice events

**What to build:** The weight-zero announcement cards in the main events file become packages editable in the tool.

**Blocked by:** 06

**Relevant files:** `src/data/events.ts` (the `weight: 0` entries), `src/data/packages/`, `src/engine/eventEngine.ts` (`injectNoticeEvent`), `src/engine/{turnSequencer,commandEngine,dictatorEngine,secretEngine}.ts`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Every notice opens in the tool
- [ ] Runtime title and body overrides still apply
- [ ] Old definitions removed for converted events
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

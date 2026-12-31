# 11 — Remove the old event format

**What to build:** Only packages remain: the old definition type, its runner path and its card are deleted.

**Blocked by:** 07, 08, 09, 10

**Relevant files:** `src/engine/eventEngine.ts`, `src/data/eventPools.ts`, `src/models/event.ts`, `src/components/shared/{EventCard,EventModal,DebugPanel}.tsx`, `src/state/saveLoad.ts`, `SITEMAP.md`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] No old event definitions or code paths remain
- [ ] An existing save with a pending or queued old event loads and resolves
- [ ] `SITEMAP.md` updated
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

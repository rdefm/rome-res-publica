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

## Notes from ticket 06

- `PackageCard` copies two things from `EventCard`: naming a client before he is taken on, and showing result text before Continue. Deleting `EventCard` ends the duplication; keep both behaviours in `PackageCard`.

## Notes from ticket 07

- `scripts/eventAudit.ts` counts only `EventDef`s, so the converted season events have dropped out of its random-pool figures. Make it read packages.
- `SCRIPTED_EVENT_POOLS` in `data/eventPools.ts` is now empty; remove it with the pools.

## Notes from ticket 08

- Nothing in `src` raises these packages, before or after conversion: `evt-gracchan-moment`, `evt-sacrosanctity-declared`, `evt-conspiracy-against-dictator`, `evt-borrowed-name-followup`, `evt-legion-deserters-reported`, `evt-legion-deserters-covered`, `evt-rivals-agent-turned`, `evt-rivals-agent-failed`, `evt-rivals-agent-ignored`. Design lead to decide: wire them up or delete them.
- The `evt-gracchan-moment` choices were written with effects that never applied; they are recorded in each choice's `comments`. Decide with the above whether they should apply.


# 10 — Convert city events

**What to build:** City events become editable in the event tool and keep their city-specific triggers and effects.

**Blocked by:** 06

**Relevant files:** `src/data/cityEvents.ts`, `src/models/city.ts`, `src/engine/cityEngine.ts`, `src/components/provinciae/CityEventModal.tsx`, `src/data/packages/`, `tools/event-tool/`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Every city event opens in the tool
- [ ] Relationship, infrastructure, corruption and cost effects are unchanged
- [ ] Saves with a pending city event still load
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

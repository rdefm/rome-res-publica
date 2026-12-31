# 09 — Convert the random event pool

**What to build:** The remaining main events become packages editable in the tool. A one-off conversion script is the expected route.

**Blocked by:** 06

**Relevant files:** `src/data/events.ts`, `src/data/packages/`, `src/data/eventPools.ts`, `tools/event-tool/`, `scripts/`

**Spec:** `.scratch/v2-revisions/spec.md`

**Status:** ready-for-agent

- [ ] Every remaining event in the file opens in the tool
- [ ] Conditions, weights, seasons, client requirements, chains and skill checks behave as before
- [ ] A test confirms the converted set matches the old set in ids and effects
- [ ] Old definitions removed for converted events
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

## Notes from ticket 08

- The weight-0 cards are already packages. `evt-spring-planting` still reaches `evt-autumn-repayment` by `nextEventId`; make it `nextEvent:` or merge the two (then add a `FORMER_EVENTS` entry).
- A choice with `nextEventId` never applies its own effects. In a package both would apply, so drop the effects to keep behaviour.

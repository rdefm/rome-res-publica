# 20 — A finished campaign leaves its city

**What to build:** A city can be campaigned in again once its campaign is over, including after a lost revolt. A finished campaign is cleared at the season end after it finishes, once the Triumph check has seen it, so a revolt still active can be answered at once. Today it is never cleared: a new campaign is refused, the Orbis row keeps saying one is under way, and a failed Triumph can be tabled again in a later year.

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/turnSequencer.ts` (steps 9g, 9g-ii, 9h), `src/state/gameStore.ts` (`startCampaign`, `activeCampaignExists`), `src/engine/orbisSummaryEngine.ts` (`campaignRows`), `src/components/provinciae/MilitaryTab.tsx` (revolt banner, resolved card), `__tests__/warRoom.test.ts`

**Spec:** none; found during ticket 19

**Status:** ready-for-agent

- [ ] A revolt that survives a campaign can be answered with a new one
- [ ] A finished campaign is gone after the following season end, on the Orbis row as well
- [ ] A won campaign still gets its Triumph petition, and only once
- [ ] A save holding a finished campaign clears it
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

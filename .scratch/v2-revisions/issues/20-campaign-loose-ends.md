# 20 — Campaign loose ends after the War Room

**What to build:** Settle what ticket 19 found next to the War Room and left alone.

**Blocked by:** nothing

**Relevant files:** `src/engine/campaignEngine.ts` (`concludeCampaign`, `resolveOfficerOutcome`, `MORALE`), `src/engine/turnSequencer.ts` (steps 9g, 9g-ii, 9h), `src/state/gameStore.ts` (`startCampaign`, `resolveOfficerDecision`), `src/components/provinciae/MilitaryTab.tsx`, `src/engine/orbisSummaryEngine.ts` (`campaignRows`)

**Spec:** none; found during ticket 19

**Status:** needs-triage

## Found

1. A finished campaign is never cleared from its city. `startCampaign` refuses while one is there, so a city can be campaigned in once. After a War Room defeat the revolt stays active with no way to answer it. The Orbis row keeps saying "Campaign under way". Step 9h also re-reads the finished campaign every season, so a failed Triumph can be tabled again in a later year.
2. An officer's rewards are never given. `resolveOfficerOutcome` (Martial, Imperium, a veteran trait) has no callers, on either a Senate commander's campaign or the house's.
3. The War Room's "Let Loot" costs nothing. The code once said it would hurt the city's relationship; no figure was ever set.

4. Nothing checks for a dead or captive commander. A dead one leaves the War Room committable as "Unknown" (Martial 0, levy only) and it can still be won; a captive keeps commanding with his Martial and cohorts.
5. Nor for an officer: a captive can volunteer, and a dead officer's decisions stay open and still add progress.
6. A set-piece victory (`musterEngine.ts`) marks the campaign won without `concludeCampaign`: the revolt stays, and an unfinished officer is not released, so the Orbis row stays gold.

## To decide

- When is a finished campaign cleared, and should a lost revolt be retried?
- Should officers earn the rewards, and which?
- What should looting cost?
- What becomes of a campaign whose commander is dead or captive?

## Done when

- [ ] A revolt that survives a campaign can be answered again
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

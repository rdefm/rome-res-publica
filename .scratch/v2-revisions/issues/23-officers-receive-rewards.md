# 23 — Officers receive their rewards

**What to build:** A man who served as officer comes home with Martial experience, Imperium and perhaps a veteran trait, scaled by how many of his three decisions succeeded, using the reward figures already written and never called. He receives them when the campaign ends, once, whether a Senate commander or a man of the house led it.

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/campaignEngine.ts` (`resolveOfficerOutcome`, `concludeCampaign`), `src/engine/turnSequencer.ts` (steps 9g, 9g-ii), `src/state/gameStore.ts` (`commitCampaignSeason`, `resolveOfficerDecision`), `src/components/provinciae/MilitaryTab.tsx` (`VolunteerSection` wording)

**Spec:** none; found during ticket 19

**Status:** ready-for-agent

- [ ] An officer receives his rewards when the campaign ends, by any route
- [ ] The season report or log says what he gained
- [ ] The volunteer panel's wording names what he can gain
- [ ] The campaign's own result is not rolled a second time by the reward code
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

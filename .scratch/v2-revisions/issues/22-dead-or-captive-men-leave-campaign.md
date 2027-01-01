# 22 — Dead or captive men leave a campaign

**What to build:** A man who has died or been taken captive takes no further part in a campaign. Losing the commander loses the campaign, with the usual results of a defeat. Losing the officer only frees the place. A captive cannot command or volunteer. Today a dead commander's campaign can still be committed and won, a captive keeps commanding, and a dead officer's decisions still add progress.

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/campaignEngine.ts` (`officerCandidates`, `houseCampaignOpen`, `concludeCampaign`), `src/engine/turnSequencer.ts` (step 9g-ii), `src/state/gameStore.ts` (`startCampaign`, `commitCampaignSeason`, `volunteerOfficer`, `resolveOfficerDecision`), `src/components/provinciae/MilitaryTab.tsx`

**Spec:** none; found during ticket 19

**Status:** ready-for-agent

- [ ] A campaign whose commander has died or been captured ends in defeat and says why
- [ ] A dead or captured officer's place is freed and adds no more progress
- [ ] A captive is offered neither command nor an officer place
- [ ] A save with such a campaign is put right without a player action on the dead man
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

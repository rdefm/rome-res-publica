# 19 — The War Room's "commit season" button does nothing

**What to build:** A campaign led by a man of the house either plays out through the War Room, or the War Room is replaced by something that does. Its Orbis row is gold when it waits on the player.

**Blocked by:** nothing

**Relevant files:** `src/screens/ProvinciaeScreen.tsx` (`onCommitCampaignSeason={() => {}}`), `src/components/provinciae/MilitaryTab.tsx` (War Room, `VolunteerSection`), `src/components/provinciae/CitySheet.tsx`, `src/engine/campaignEngine.ts` (`resolveCampaignSeason`, `CampaignAllocation`), `src/state/gameStore.ts` (`startCampaign`), `src/engine/turnSequencer.ts` (step 9g), `src/engine/orbisSummaryEngine.ts` (`campaignRows`), `SITEMAP.md` §4

**Spec:** none; found during ticket 16

**Status:** needs-triage

## The bug

`startCampaign` makes the city's governor the commander when he is one of the house. The military tab then shows the War Room, but the screen passes an empty function as its commit handler.

`campaignEngine.resolveCampaignSeason` has no callers. (`campaignResolver.ts` has a function of the same name; it is a different, working system.) Step 9g only resolves campaigns with no commander of the house. The one other thing that closes such a campaign is a set-piece victory (`engine/battle/musterEngine.ts`).

So a campaign the house commands does not progress from the War Room.

## Also affected

`VolunteerSection` is offered only on commanded campaigns, and step 9g skips those. A man volunteered there can make his three decisions, but the campaign result they should drive is never applied. Since ticket 16, the Orbis row turns gold to invite this.

## To decide

- Wire the War Room to `resolveCampaignSeason`, or remove it and resolve commanded campaigns another way (season end, or the campaign map)?
- Should a commanded campaign take an officer at all?
- Until then, should the gold flag for a volunteer place be taken off?

## Done when

- [x] A campaign the house commands can reach an outcome in ordinary play
- [x] No control on the military tab does nothing
- [x] The Orbis campaign row is gold when the War Room, or its replacement, waits on the player, and not otherwise
- [x] A save with such a campaign under way loads and can finish it
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

## Decided (2027-01-01)

- The War Room is wired: one commit a season, won at 100 progress, lost after 6 seasons; enemy strength left grades the victory.
- Officers stay on the house's campaigns; each success adds progress. The row stays gold while a place is open.
- Every commander gets a provincial levy; cohorts add to it.

Loose ends: ticket 20.

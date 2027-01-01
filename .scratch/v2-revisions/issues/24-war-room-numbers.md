# 24 — Settle the War Room's numbers

**What to build:** The figures ticket 19 set as placeholders are confirmed as they stand: a provincial levy of strength 10, +10 progress per officer success, a decisive victory at 20 enemy strength or less and a plain one up to 50, and no Triumph for a pyrrhic victory. Letting the army loot now costs the city 5 relationship, and the War Room says so. The Orbis row stays gold while an officer place is open.

**Blocked by:** None — can start immediately

**Relevant files:** `src/data/balance.ts` (`warRoom`), `src/engine/campaignEngine.ts` (`MORALE`, `resolveCampaignSeason`), `src/state/gameStore.ts` (`commitCampaignSeason`), `src/components/provinciae/MilitaryTab.tsx` (morale choices), `src/engine/orbisSummaryEngine.ts`

**Spec:** none; found during ticket 19

**Status:** ready-for-agent

- [ ] A season committed with looting lowers the city's relationship by 5
- [ ] The loot choice shows that cost before it is committed
- [ ] The figures are no longer marked as placeholders
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

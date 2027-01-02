# 21 — A set-piece victory closes the campaign properly

**What to build:** Winning the set-piece battle of a campaign the house commands ends it as a decisive victory: progress is full, the revolt is over and any officer is released. The battle already gives its own rewards, so the War Room's Dignitas, relationship and veterancy results are not added on top. Today the campaign is marked won but the revolt stays and the officer's decisions stay open.

**Blocked by:** None — can start immediately

**Relevant files:** `src/engine/battle/musterEngine.ts` (the block marking `activeCampaign` resolved), `src/engine/campaignEngine.ts` (`concludeCampaign`)

**Spec:** none; found during ticket 19

**Status:** ready-for-agent

- [ ] After the victory the city is not in revolt and no officer is attached
- [ ] The Orbis row no longer turns gold for it
- [ ] The house is rewarded once, by the battle
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

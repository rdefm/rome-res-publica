# 14 — People and favours

**What to build:** Roma lets the player open a named person and see what they want, how they regard the house, what is remembered between them (who owes whom, why, when) and what can be done. Obligations matter more than the score and fade without vanishing.

**Blocked by:** 08 — v2 new game: two starts and four tabs.

**Relevant files:** `src/models/clan.ts`, `src/data/startingClans.ts`, `src/components/forum/LeaderDetailPanel.tsx`, `src/screens/ForumScreen.tsx`, `src/state/gameStore.ts`, `src/state/saveLoad.ts`, `plans/v2/mockups/08-relationship.html`

**Status:** ready-for-agent

- [ ] Each person has a stated want
- [ ] Favours owed and owing are listed with reason and season
- [ ] Event effects can create, spend and cancel an obligation
- [ ] A choice can require spending a favour
- [ ] Old obligations show as fading and keep a trace

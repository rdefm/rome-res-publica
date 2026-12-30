# 42 — Canvassing and moves before the count

**What to build:** Day-block choices that campaign for a vote, and the moves available before it is counted.

**Blocked by:** 41 — Elections on the vote engine.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/engine/dayEngine.ts`, `src/data/dayOptions.ts`

**Status:** ready-for-agent

- [ ] A campaign lasts one or two seasons; midday canvasses a block, evening dinners work on leaders
- [ ] Speak (a seeded check), call in a favour, bribe (risky)
- [ ] Omens only for an office-holder
- [ ] Each move shows what it changes and what it risks

## Notes from ticket 38 (vote engine)

- Exile mid-count (spec: a man on a capital charge) uses `stopCount`, which can only cut between blocks. The tribes and plebs have two blocks, and a lopsided centuries vote also ends after two steps, so there are few moments to leave. If that is too coarse, the engine needs finer steps.
- No ticket in 38-44 yet lists exile or the capital-trial vote in its checklist.
- From ticket 39: `standingEngine` already counts an open favour owed to the player as sway (the leader's followers). Decide whether calling it in adds to that or replaces it, and spend the favour.
- From ticket 39: favours owed to the player come from events (`pkg-clan-leader-short` is the first).
- Design lead (30 Dec 2026): a leader's regard for the player makes them more likely to vote as the player asks, and to argue for the player's side when giving a speech.

## Left over from ticket 41 (elections on the vote engine)

- The canvassing panel's "rival candidate" warning (and its double roll) comes from `generateRivals`, which lists only the top two or three named leaders and ignores youth. `buildElection` counts the whole field, so a real opponent may carry no warning. Make the warning follow the field in the count. Files: `src/screens/ForumScreen.tsx` (`CanvassingPanel`), `src/engine/electionEngine.ts`, `canvassLeader` in `src/state/gameStore.ts`.
- The to-do list suggests standing for an office only from its `usualAge` (`genElectionOpportunity` in `src/engine/agendaEngine.ts`), although no age bars a candidate. Decide whether it should also suggest younger candidates, and if so say what youth costs them.

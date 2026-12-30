# 44 — Consuls command, officers petition

**What to build:** The consuls take the war command and the command vote is removed. Consuls fill officer posts from petitioners and favours.

**Blocked by:** 41 — Elections on the vote engine.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/engine/commandEngine.ts`, `src/models/command.ts`, `src/engine/musterEngine.ts`, `src/engine/turnSequencer.ts`, `src/components/curia/CommandPanel.tsx`

**Status:** ready-for-agent

- [x] The command vote and its state are removed
- [x] Military tribune and prefect for anyone who has served; legate for senators
- [x] Martial skill, regard, family, service and favours decide
- [x] A petition can be refused; asking as a favour improves the odds and creates a debt
- [x] A player consul receives petitions
- [x] Extending a command is a Senate question

What an officer does on campaign is ticket 36.

## Notes from ticket 42 (canvassing)

- The command vote is now the only user of the old canvassing pieces: `canvassForCommand`, `calcCanvassRoll`, `CANVASS_MIN_RELATIONSHIP`, `BALANCE.campaign.command.canvassFidesCost` and the buttons in `LeaderDetailPanel.tsx` and `CommandAssemblyModal.tsx`. They can go with it.
- A favour is spent with `settleObligation(..., 'theyOwe', 'spent', turn)`; calling one for votes is in `campaignMovesEngine.callFavour`.

## Notes from ticket 43 (law and war votes)

- "Extending a command is a Senate question": a `Bill` with `vote: 'senate'` is decided on support and never goes to an assembly. A bill with no `vote` goes to the tribes.
- A bill with `playerSubmitted` or a yes from the player counts as backed, so an enemy can have it vetoed (`vetoEngine.npcVeto`) and the player Tribune can veto it.
- Give the new bill a `name`: vetoed and failed questions are remembered by name (`failedThisYear`).
- `vetoEngine.stanceOf` says who is for or against a measure.
- `CampaignMoves` and `campaignMovesEngine` now take a `ContestId` (a race or `bill:<id>`).
- The save version is 27.

## Decided during the build (design lead)

- Each consul takes his own command.
- A record is kept of who has served. While at war a man of the house aged 17+ can be sent to the ranks.
- A post is record-only until ticket 36.

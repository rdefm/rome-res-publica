# 44 — Consuls command, officers petition

**What to build:** The consuls take the war command and the command vote is removed. Consuls fill officer posts from petitioners and favours.

**Blocked by:** 41 — Elections on the vote engine.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/engine/commandEngine.ts`, `src/models/command.ts`, `src/engine/musterEngine.ts`, `src/engine/turnSequencer.ts`, `src/components/curia/CommandPanel.tsx`

**Status:** ready-for-agent

- [ ] The command vote and its state are removed
- [ ] Military tribune and prefect for anyone who has served; legate for senators
- [ ] Martial skill, regard, family, service and favours decide
- [ ] A petition can be refused; asking as a favour improves the odds and creates a debt
- [ ] A player consul receives petitions
- [ ] Extending a command is a Senate question

What an officer does on campaign is ticket 36.

## Notes from ticket 42 (canvassing)

- The command vote is now the only user of the old canvassing pieces: `canvassForCommand`, `calcCanvassRoll`, `CANVASS_MIN_RELATIONSHIP`, `BALANCE.campaign.command.canvassFidesCost` and the buttons in `LeaderDetailPanel.tsx` and `CommandAssemblyModal.tsx`. They can go with it.
- A favour is spent with `settleObligation(..., 'theyOwe', 'spent', turn)`; calling one for votes is in `campaignMovesEngine.callFavour`.

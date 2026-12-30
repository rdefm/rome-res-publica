# 39 — Standing with the voter blocks

**What to build:** The player's sway with each block, built from ordinary play, and a screen in Roma that shows it. A selector at the top picks the type of vote.

**Blocked by:** 38 — The vote engine.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/engine/clientEngine.ts`, `src/engine/houseEngine.ts`, `src/engine/relationshipEngine.ts`, `src/state/saveLoad.ts`, `plans/v2/mockups/07-roma.html`

**Status:** ready-for-agent

- [x] Clients have a wealth class and a district, and count less if neglected
- [x] Favours, ancestors, spoils, money and games move the blocks the spec names
- [x] A patrician moves plebs blocks at much less weight, through plebeian clients and ties
- [x] The selector offers each type of vote and shows only the blocks that decide it
- [x] Each block shows the sway, its sources and what it votes on
- [x] Glossary entries for the assemblies and blocks

## Notes from ticket 38 (vote engine)

- `voteEngine` does not apply the plebs rules: `VOTE_ASSEMBLIES.plebs.patriciansVote` is only a flag. The sway worked out here has to leave patricians out of the plebs vote and give a patrician much less weight there, through the leans passed to the engine.

## Follow-up decisions (30 Dec 2026)

- Favours owed to the player are granted by specific events; `pkg-clan-leader-short` is the first.
- Clients store their wealth class and tribe.
- Clan leaders are marked patrician or plebeian.
- Money counts once spent on a public act, and fades; coin in hand does not count.
- A leader's regard acts when asked or in speeches (ticket 42), not as standing sway.

## Still open

- No kind of client votes in the cavalry or first class.

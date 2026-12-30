# 39 — Standing with the voter blocks

**What to build:** The player's sway with each block, built from ordinary play, and a screen in Roma that shows it. A selector at the top picks the type of vote.

**Blocked by:** 38 — The vote engine.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/engine/clientEngine.ts`, `src/engine/houseEngine.ts`, `src/engine/relationshipEngine.ts`, `src/state/saveLoad.ts`, `plans/v2/mockups/07-roma.html`

**Status:** ready-for-agent

- [ ] Clients have a wealth class and a district, and count less if neglected
- [ ] Favours, ancestors, spoils, money and games move the blocks the spec names
- [ ] A patrician moves plebs blocks at much less weight, through plebeian clients and ties
- [ ] The selector offers each type of vote and shows only the blocks that decide it
- [ ] Each block shows the sway, its sources and what it votes on
- [ ] Glossary entries for the assemblies and blocks

# 41 — Elections on the vote engine

**What to build:** Move magistracy elections onto the vote engine and retire the v1 score ranking.

**Blocked by:** 39 — Standing with the voter blocks.

**Relevant files:** `.scratch/v2/spec.md` (Assemblies, Senate entry and war command), `src/engine/electionEngine.ts`, `src/data/offices.ts`, `src/screens/CursusScreen.tsx`

**Status:** ready-for-agent

- [ ] Each office is elected by its assembly
- [ ] A patrician is never offered the Tribunate
- [ ] No minimum age bars a candidate; youth lowers sway
- [ ] Ten Tribunes, one-year terms
- [ ] One praetor at the start; a second from about 242 BC
- [ ] The family tree counts in every election
- [ ] Candidates show against the winning line; large boards show only the player's place and the cut-off
- [ ] Losing costs what was spent and some standing

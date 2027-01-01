# 02 — See who is standing

**What to build:** Before a count, rival leaders declare that they are standing. The player sees who is running for each office and from which clan, and the count holds only those who declared, plus outsiders.

**Blocked by:** 01

**Relevant files:** `src/engine/{electionEngine,omenEngine,turnSequencer,campaignMovesEngine}.ts`, `src/data/electionCandidates.ts`, `src/components/cursus/`, `src/state/saveLoad.ts`

**Status:** needs-info

Revisit after ticket 01, which may change who can declare.

Today a rival's career and the player's count are separate: each Winter a leader has a dice chance of taking up their next office, and the count lists every eligible leader as a rival. So a leader who heeds an ill omen is reported as not standing, yet can appear in the player's count that season, and beat them.

Decided by the design lead (2027-01-01): the player sees at least which rival clans have members running.

To settle: when rivals declare, and how long the player has before the count.

- [ ] The player can see, before the count, which rivals are standing for each office and their clans
- [ ] The count holds those who declared and outsiders, and no one else
- [ ] A rival's omen comes when they would declare; one who heeds it is not in the count
- [ ] The same seed and commands give the same state after a save and reload
- [ ] A save made before this ticket still loads

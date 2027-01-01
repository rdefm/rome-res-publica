# 03 — Rivals win office only by winning the count

**What to build:** A rival takes an office only by being elected to it. Every elected office but consul is decided by votes, including those the player is not contesting, and the player is told who won.

**Blocked by:** 02

**Relevant files:** `src/engine/{electionEngine,voteEngine,turnSequencer}.ts`

**Status:** needs-info

Revisit after ticket 01.

The Winter dice roll that hands rivals their next office goes. The Tribunes are counted separately today; say how they are treated.

- [ ] No rival takes an elected office without winning its count
- [ ] Offices the player is not contesting are counted too, and the winners are reported
- [ ] Rival careers still advance at a sensible pace over a long game
- [ ] The same seed and commands give the same state after a save and reload

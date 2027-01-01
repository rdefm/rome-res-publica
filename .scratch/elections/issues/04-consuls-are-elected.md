# 04 — Consuls are elected

**What to build:** Both consulships are filled by election, like any other office. Candidacies draw omens as any do, and each winner takes their command as now.

**Blocked by:** 03

**Relevant files:** `src/engine/{commandEngine,electionEngine,turnSequencer,omenEngine}.ts`

**Status:** needs-info

Revisit after ticket 01.

Today the player's candidate can win a consulship by vote, but rival consuls are appointed: each season any empty seat goes to the best-placed leader, former praetors first, then age, then strength. No one declares, so no rival consul meets an omen.

Decided by the design lead (2027-01-01): consuls work as any election.

To settle: how a seat is filled after a death in mid-year, and what happens if too few are eligible at the start of a game.

- [ ] Rival consuls are elected, and the player sees who is standing
- [ ] A rival who heeds an ill omen is not in the consular count
- [ ] Rome is never left short of a consul for longer than the settled rule allows
- [ ] Commands, war chests and officer posts still follow the consuls
- [ ] A save made before this ticket still loads, with its sitting consuls intact

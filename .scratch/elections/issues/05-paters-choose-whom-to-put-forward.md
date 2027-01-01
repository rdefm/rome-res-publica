# 05 — Paters choose whom to put forward

**What to build:** Each rival pater decides which of their people stands for which office, by rules agreed with the design lead, so that a clan's candidacies read as choices.

**Blocked by:** 02

**Relevant files:** `src/engine/electionEngine.ts`, `src/models/clan.ts`, `src/data/{startingClans,balance}.ts`

**Status:** needs-info

Revisit after ticket 01, which decides what a pater has to choose from.

To settle: what a pater weighs (age, skill, office already held, rivalry with the player, how many to run at once).

- [ ] A clan's candidates are chosen by its pater, not by each leader's own chance
- [ ] The rules are written down and the numbers are in balance data
- [ ] The same seed and commands give the same state after a save and reload

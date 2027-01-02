# 11 — Staff age, retire, die and pass to the heir

**What to build:** Staff grow a year older each year with the family, and in time retire or die. When the pater dies they stay with the house and serve the heir.

**Blocked by:** 05 (Tutor)

**Relevant files:** `src/engine/inheritanceEngine.ts` (`mortalityChance`, `rollsDead`, `applySuccession`, `listInheritance`, `promoteCadetToParterfamilias`), `src/engine/{turnSequencer,staffEngine}.ts`, `src/data/balance.ts`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

Agreed with the design lead on 2027-01-01: on succession all staff lose a little loyalty. Use the family's mortality approach.

- [ ] Staff age at the yearly rollover
- [ ] A death or retirement is in the season report, and frees the role and ends its bonus and wage
- [ ] Staff survive succession with a small, explained loss of loyalty, and the inheritance summary lists them
- [ ] An adviser or bodyguard of the dead pater is left unassigned, and the player is told
- [ ] The same holds when a cadet branch takes over
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

# 09 — Spymaster

**What to build:** The player can hire a spymaster for the house. They add to the pater's Intrigus, improve the house's espionage and its defence against others, and help to learn ambitions, hostile agents and hidden traits.

**Blocked by:** 06 (Bodyguard), 08 (Better candidates and hidden traits)

**Relevant files:** `src/data/staffRoles.ts`, `src/engine/secretEngine.ts` (`gatherChance`, `attemptGather`, `npcGatherTick`, `attemptDiscredit`), `src/engine/{staffEngine,skillEngine,personalAmbitionEngine}.ts`, `src/components/forum/{LeaderDetailPanel,DossierPanel}.tsx`

**Spec:** `.scratch/household-staff/spec.md`

**Status:** ready-for-agent

The spymaster is never required for the espionage that exists today.

- [ ] The pater's skill breakdown names the spymaster and the Intrigus bonus
- [ ] Gathering secrets shows the spymaster's part in its odds
- [ ] Rivals gather less against a house with a spymaster from the same seed, and the player is told when an attempt is uncovered
- [ ] Ambitions and staff's hidden traits are learned sooner
- [ ] Without a spymaster every existing action works as before
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] A save made before this ticket still loads; new save fields are in the schema
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

**From ticket 02:** only the steward is in `src/data/staffRoles.ts`, so the Household sheet shows one place. Add this role's entry there to give it its place and search (`does` text, skill ranges, names, origins), and a glossary entry under the role's id.

**From ticket 07:** `revealChance` and `studyChance` already take a `help` chance, filled from `adviserEngine.adviserLearning`; add the spymaster’s there, and to the reason shown in `dayEngine.studyTargets` and `PersonAmbition`.

**From ticket 08:** hidden traits come out in `staffAssign.revealTraits` at season's end, at `BALANCE.staff.hiddenRevealChance`. Raise that chance there for a house with a spymaster.

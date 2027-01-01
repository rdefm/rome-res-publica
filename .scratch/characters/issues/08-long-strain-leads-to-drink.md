# 08 — Long strain leads to drink

**What to build:** A person under heavy strain for several seasons takes to drink. The player is warned first and can prevent it. The same rule holds for relatives, the pater and clan leaders.

**Blocked by:** 06, 07

**Relevant files:** `src/engine/{strainEngine,turnSequencer,agendaEngine}.ts`, `src/models/{character,clan,ledger}.ts`, `src/data/balance.ts`, `src/components/shared/LedgerBlock.tsx`, `src/state/saveLoad.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Build the behaviour counter so that ticket 19 can add the omen rules.
- The counter falls when strain does.

- [ ] Long heavy strain warns first, in the season report and the character view, and then gives Heavy Drinker
- [ ] Lowering strain after the warning prevents it
- [ ] Holds for a relative, the pater and a clan leader
- [ ] The report gives the cause
- [ ] The counter survives a save and reload
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 07: everyone but the pater changes strain in `strainEngine.passStrain`, called from `processSeason` after the season's deaths; the pater's still moves in `dayEngine`. `passStrain` already names relatives who newly reach `warnAt` or `dangerAt` in the headlines.

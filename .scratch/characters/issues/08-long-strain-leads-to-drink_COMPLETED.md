# 08 — Long strain leads to drink

**What to build:** A person under heavy strain for several seasons takes to drink. The player is warned first and can prevent it. The same rule holds for relatives, the pater and clan leaders.

**Blocked by:** 06, 07

**Relevant files:** `src/engine/{strainEngine,turnSequencer,agendaEngine}.ts`, `src/models/{character,clan,ledger}.ts`, `src/data/balance.ts`, `src/components/shared/LedgerBlock.tsx`, `src/state/saveLoad.ts`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Build the behaviour counter so that ticket 19 can add the omen rules.
- The counter falls when strain does.

- [x] Long heavy strain warns first, in the season report and the character view, and then gives Heavy Drinker
- [x] Lowering strain after the warning prevents it
- [x] Holds for a relative, the pater and a clan leader
- [x] The report gives the cause
- [x] The counter survives a save and reload
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors

- From ticket 07: everyone but the pater changes strain in `strainEngine.passStrain`, called from `processSeason` after the season's deaths; the pater's still moves in `dayEngine`. `passStrain` already names relatives who newly reach `warnAt` or `dangerAt` in the headlines.

## Done

- Decided by the design lead on 2027-01-01: every season ending in heavy strain (75+) counts, even while strain is falling, and a season below 75 takes one off. Adults (17+) only. Warned at 2, drinks at 4.
- Numbers are placeholders in `BALANCE.behaviour`.
- Ticket 19 adds its rules to `RULES` in `engine/behaviourEngine.ts` and its ids to `BehaviourId`.
- Follows from the counting rule: easing is only 5 a season, so a relative at 85 or more when warned drinks unless an event lowers their strain. The player has no direct way to lower a leader's strain.
- A captive's strain still counts; a captive pater's is frozen and he cannot rest.

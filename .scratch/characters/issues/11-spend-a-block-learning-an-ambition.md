# 11 — Spend a block learning an ambition

**What to build:** The pater can spend a block of his day finding out what one relative or leader wants. Events can reveal it too.

**Blocked by:** 10

**Relevant files:** `src/data/{dayBlocks,balance}.ts`, `src/models/day.ts`, `src/engine/{dayEngine,ambitionEngine,effectRegistry,packageLint,actionImpactText}.ts`, `src/components/shared/SeasonPlanModal.tsx`, `src/state/saveLoad.ts`, `tools/event-tool/`

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- Show the chance before choosing. It uses the pater's Intrigus and how close the person is.
- No limit on how often, beyond the block it costs.
- Like other blocks of work, it adds strain.

- [ ] A block can be spent on a chosen relative or leader, and success moves knowledge one step
- [ ] The chance shown matches the rule
- [ ] The season report says what was learned
- [ ] The character view points to this option while the ambition is not known
- [ ] An event outcome can move knowledge, and the event tool, content check and choice-impact text handle it
- [ ] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [ ] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [ ] `npm test` and `npx tsc --noEmit` pass with zero errors
